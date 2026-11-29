import type { CharacterConfig } from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import {
  getPassiveById,
  getSpecialById,
  getWeaponById,
} from "@/features/skills/registry";
import type {
  SkillSlotSnapshot,
  SpecialConfig,
  TensionStackRules,
} from "@/features/skills/types";
import type { StageConfig } from "@/features/stages/types";

import type {
  CameraState,
  DamageNumberEntity,
  EnemyEntity,
  GameEngineCallbacks,
  GameEngineConfig,
  HudSnapshot,
  LevelUpChoiceItem,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  RunResult,
  SpecialBarrageStrikeEntity,
  SpecialWarningPayload,
  XpGemEntity,
} from "../types";
import { CombatSystem } from "./combat-system";
import { InputManager } from "./input-manager";
import { clamp, compactInPlace, randomSigned } from "./math";
import {
  computeEffectiveMoveSpeed,
  findTensionRules,
} from "./player-buff-system";
import { computeRequiredXp, ProgressionSystem } from "./progression-system";
import { Renderer } from "./renderer";
import { SpatialGrid } from "./spatial-grid";
import { WaveManager } from "./wave-manager";

const MAX_DT_SECONDS = 0.05;
const HUD_EMIT_INTERVAL_SECONDS = 0.1;
const CAMERA_FOLLOW_SPEED = 10;
const PLAYER_DEFAULT_RADIUS = 16;
const DEFAULT_MAX_SPECIAL_GAUGE = 100;
const DEFAULT_MAX_TENSION_STACKS = 20;
const DEFAULT_TENSION_AURA_COLOR = "#F5B700";
const MIN_SPECIAL_WARNING_UI_SECONDS = 0.2;
const MIN_SPECIAL_CUT_IN_UI_SECONDS = 0.85;
const SPECIAL_CUT_IN_UI_TAIL_SECONDS = 0.45;

const isEntityAlive = (entity: { alive: boolean }): boolean => entity.alive;

const createInitialPlayer = (character: CharacterConfig): PlayerState => {
  const special = getSpecialById(character.specialId);
  const signaturePassive = getPassiveById(character.signaturePassiveId);

  return {
    characterId: character.id,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: PLAYER_DEFAULT_RADIUS,
    hp: character.baseStats.maxHp,
    maxHp: character.baseStats.maxHp,
    level: 1,
    xp: 0,
    requiredXp: computeRequiredXp(1),
    moveSpeed: character.baseStats.moveSpeed,
    attackPower: character.baseStats.attackPower,
    attackSpeed: character.baseStats.attackSpeed,
    critRate: character.baseStats.critRate,
    critMultiplier: character.baseStats.critMultiplier,
    pickupRadius: character.baseStats.pickupRadius,
    invincibleTimer: 0,
    hitFlashTimer: 0,
    aimAngle: 0,
    aimWorldX: 80,
    aimWorldY: 0,
    facing: "right",
    animState: "idle",
    animTimer: 0,
    specialGauge: 0,
    maxSpecialGauge: special?.maxGauge ?? DEFAULT_MAX_SPECIAL_GAUGE,
    specialUses: 0,
    tensionStacks: 0,
    maxTensionStacks:
      signaturePassive?.tensionRules?.maxStacks ?? DEFAULT_MAX_TENSION_STACKS,
    tensionDecayTimer: 0,
    tensionSinceLastKill: 0,
    visual: {
      placeholderColor: character.visual.placeholderColor,
      placeholderShape: character.visual.placeholderShape,
      accentColor: character.visual.accentColor,
      spriteConfig: character.visual.spriteConfig,
    },
  };
};

const createInitialWeapons = (
  character: CharacterConfig,
): SkillSlotSnapshot[] => {
  const signatureWeapon = getWeaponById(character.signatureWeaponId);
  if (signatureWeapon === undefined) {
    return [];
  }

  return [
    {
      id: signatureWeapon.id,
      name: signatureWeapon.name,
      level: 1,
      maxLevel: signatureWeapon.maxLevel,
      category: signatureWeapon.category,
    },
  ];
};

const createInitialPassives = (
  character: CharacterConfig,
): SkillSlotSnapshot[] => {
  const signaturePassive = getPassiveById(character.signaturePassiveId);
  if (signaturePassive === undefined) {
    return [];
  }

  return [
    {
      id: signaturePassive.id,
      name: signaturePassive.name,
      level: 1,
      maxLevel: signaturePassive.maxLevel,
      category: signaturePassive.category,
    },
  ];
};

export class GameEngine {
  private readonly character: CharacterConfig;
  private readonly specialConfig: SpecialConfig | null;
  private readonly stage: StageConfig;
  private readonly callbacks: GameEngineCallbacks;
  private readonly renderer: Renderer;
  private readonly inputManager: InputManager;
  private readonly combatSystem = new CombatSystem();
  private readonly progressionSystem = new ProgressionSystem();
  private readonly enemyGrid = new SpatialGrid<EnemyEntity>(96);
  private readonly waveManager: WaveManager;

  private options: SaveOptions;
  private readonly player: PlayerState;
  private readonly camera: CameraState;
  private readonly weapons: SkillSlotSnapshot[];
  private readonly passives: SkillSlotSnapshot[];
  private tensionRules: TensionStackRules | null;

  private readonly enemies: EnemyEntity[] = [];
  private readonly projectiles: ProjectileEntity[] = [];
  private readonly barrageStrikes: SpecialBarrageStrikeEntity[] = [];
  private readonly xpGems: XpGemEntity[] = [];
  private readonly damageNumbers: DamageNumberEntity[] = [];
  private readonly particles: ParticleEntity[] = [];

  private elapsedSeconds = 0;
  private kills = 0;
  private timeScale = 1;
  private isSpecialActive = false;
  private specialCutInRemaining = 0;
  private specialCutInUiRemaining = 0;
  private specialWarningRemaining = 0;
  private specialBarrageRemaining = 0;
  private specialBarrageSpawnTimer = 0;
  private isRunning = false;
  private isPaused = false;
  private pendingLevelUps = 0;
  private isLevelUpModalOpen = false;
  private currentLevelUpChoices: readonly LevelUpChoiceItem[] = [];
  private hasEnded = false;
  private isDestroyed = false;

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private hudAccumulator = 0;

  constructor(config: GameEngineConfig) {
    this.character = config.character;
    this.specialConfig = getSpecialById(config.character.specialId) ?? null;
    this.stage = config.stage;
    this.options = config.options;
    this.callbacks = config.callbacks ?? {};

    this.renderer = new Renderer(config.canvas);
    this.inputManager = new InputManager(config.canvas, {
      onSpecialTrigger: this.handleSpecialTrigger,
      onPauseToggle: this.handlePauseToggle,
      onFocusLost: this.handleFocusLost,
    });
    this.waveManager = new WaveManager(config.stage);

    this.player = createInitialPlayer(config.character);
    this.weapons = createInitialWeapons(config.character);
    this.passives = createInitialPassives(config.character);
    this.tensionRules = findTensionRules(this.passives);
    this.progressionSystem.recomputePlayerStats(
      this.player,
      config.character.baseStats,
      this.passives,
    );
    this.player.hp = this.player.maxHp;

    const rect = config.canvas.getBoundingClientRect();
    const initialWidth = Math.max(1, Math.round(rect.width || window.innerWidth));
    const initialHeight = Math.max(
      1,
      Math.round(rect.height || window.innerHeight),
    );

    this.camera = {
      x: this.player.x,
      y: this.player.y,
      viewportWidth: initialWidth,
      viewportHeight: initialHeight,
      shakeTimer: 0,
      shakeDuration: 0,
      shakeIntensity: 0,
      shakeOffsetX: 0,
      shakeOffsetY: 0,
    };

    this.renderer.resize(initialWidth, initialHeight);
  }

  public start(): void {
    if (this.isDestroyed || this.isRunning || this.hasEnded) {
      return;
    }

    this.isRunning = true;
    this.isPaused = false;
    this.lastFrameTime = performance.now();
    this.hudAccumulator = 0;
    this.emitHudSnapshot();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  public pause(): void {
    if (this.isDestroyed || this.isPaused || this.hasEnded) {
      return;
    }

    this.isPaused = true;
    this.inputManager.clearKeys();
    this.emitHudSnapshot();
  }

  public resume(): void {
    if (this.isDestroyed || !this.isPaused || this.hasEnded) {
      return;
    }

    this.isPaused = false;
    this.lastFrameTime = performance.now();
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.isLevelUpModalOpen || this.hasEnded) {
      return;
    }
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  public selectLevelUpChoice(choiceId: string): void {
    if (this.isDestroyed || this.hasEnded || !this.isLevelUpModalOpen) {
      return;
    }

    const chosen = this.currentLevelUpChoices.find(
      (item) => item.id === choiceId,
    );
    if (chosen !== undefined) {
      this.progressionSystem.applyChoice(
        chosen,
        this.player,
        this.character.baseStats,
        this.weapons,
        this.passives,
      );
      this.tensionRules = findTensionRules(this.passives);
    }

    this.isLevelUpModalOpen = false;
    this.currentLevelUpChoices = [];

    if (this.pendingLevelUps > 0) {
      this.tryOpenNextLevelUp();
      return;
    }

    this.resume();
  }

  public setTimeScale(scale: number): void {
    if (!Number.isFinite(scale)) {
      return;
    }
    this.timeScale = Math.max(0, scale);
  }

  public updateOptions(options: SaveOptions): void {
    this.options = options;
    if (!options.screenShake) {
      this.camera.shakeTimer = 0;
      this.camera.shakeOffsetX = 0;
      this.camera.shakeOffsetY = 0;
    }
  }

  public triggerScreenShake(intensity: number, durationSeconds: number): void {
    if (!this.options.screenShake || intensity <= 0 || durationSeconds <= 0) {
      return;
    }

    if (intensity >= this.camera.shakeIntensity || this.camera.shakeTimer <= 0) {
      this.camera.shakeIntensity = intensity;
      this.camera.shakeDuration = durationSeconds;
      this.camera.shakeTimer = durationSeconds;
    }
  }

  public resize(width: number, height: number): void {
    if (this.isDestroyed) {
      return;
    }

    this.renderer.resize(width, height);
    const viewport = this.renderer.getViewportSize();
    this.camera.viewportWidth = viewport.width;
    this.camera.viewportHeight = viewport.height;

    if (this.isRunning) {
      this.renderFrame();
    }
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      hp: Math.ceil(this.player.hp),
      maxHp: Math.ceil(this.player.maxHp),
      xp: Math.floor(this.player.xp),
      requiredXp: this.player.requiredXp,
      level: this.player.level,
      elapsedSeconds: this.elapsedSeconds,
      durationSeconds: this.stage.durationSeconds,
      kills: this.kills,
      weapons: this.weapons.map((slot) => ({ ...slot })),
      passives: this.passives.map((slot) => ({ ...slot })),
      specialGauge: Math.min(this.player.maxSpecialGauge, this.player.specialGauge),
      maxSpecialGauge: this.player.maxSpecialGauge,
      isSpecialReady: this.player.specialGauge >= this.player.maxSpecialGauge,
      isSpecialActive: this.isSpecialActive,
      tensionStacks: this.player.tensionStacks,
      maxTensionStacks: this.player.maxTensionStacks,
      isPaused: this.isPaused,
    };
  }

  public destroy(): void {
    if (this.isDestroyed) {
      return;
    }

    this.isDestroyed = true;
    this.isRunning = false;

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.combatSystem.reset();
    this.progressionSystem.reset();
    this.enemyGrid.clear();
    this.waveManager.reset();
    this.inputManager.destroy();
    this.renderer.destroy();
  }

  private readonly loop = (now: number): void => {
    if (this.isDestroyed || !this.isRunning) {
      return;
    }

    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const clampedDt = clamp(rawDt, 0, MAX_DT_SECONDS);

    if (!this.isPaused) {
      const scaledDt = clampedDt * this.timeScale;
      this.update(clampedDt, scaledDt);
    }

    if (this.isDestroyed || !this.isRunning) {
      return;
    }

    this.renderFrame();
    this.rafId = window.requestAnimationFrame(this.loop);
  };

  private update(unscaledDt: number, scaledDt: number): void {
    this.elapsedSeconds += scaledDt;

    this.updatePlayer(scaledDt);
    this.updateCamera(unscaledDt);
    this.updateAim();
    this.updateSpecial(unscaledDt, scaledDt);
    this.updateOverlayTimers(unscaledDt, scaledDt);

    this.waveManager.update({
      dt: scaledDt,
      elapsedSeconds: this.elapsedSeconds,
      player: this.player,
      camera: this.camera,
      enemies: this.enemies,
      enemyGrid: this.enemyGrid,
      onSpecialWarning: this.handleSpecialWarning,
    });

    this.updateEnemyTimers(scaledDt);

    this.combatSystem.update({
      dt: scaledDt,
      player: this.player,
      weapons: this.weapons,
      tensionRules: this.tensionRules,
      enemyGrid: this.enemyGrid,
      projectiles: this.projectiles,
      barrageStrikes: this.barrageStrikes,
      damageNumbers: this.damageNumbers,
      particles: this.particles,
      showDamageNumbers: this.options.showDamageNumbers,
      onEnemyKilled: this.handleEnemyKilled,
      onPlayerDamaged: this.handlePlayerDamaged,
      onBarrageImpact: this.handleBarrageImpact,
    });

    const gainedLevels = this.progressionSystem.updateXpGems(
      scaledDt,
      this.player,
      this.xpGems,
    );

    compactInPlace(this.enemies, isEntityAlive);
    compactInPlace(this.projectiles, isEntityAlive);
    compactInPlace(this.barrageStrikes, isEntityAlive);
    compactInPlace(this.xpGems, isEntityAlive);
    compactInPlace(this.damageNumbers, isEntityAlive);
    compactInPlace(this.particles, isEntityAlive);

    if (this.player.hp <= 0) {
      this.finishGame(false);
      return;
    }

    if (this.elapsedSeconds >= this.stage.durationSeconds) {
      this.elapsedSeconds = this.stage.durationSeconds;
      this.finishGame(true);
      return;
    }

    if (gainedLevels > 0) {
      this.pendingLevelUps += gainedLevels;
      this.tryOpenNextLevelUp();
      return;
    }

    this.hudAccumulator += unscaledDt;
    if (this.hudAccumulator >= HUD_EMIT_INTERVAL_SECONDS) {
      this.hudAccumulator %= HUD_EMIT_INTERVAL_SECONDS;
      this.emitHudSnapshot();
    }
  }

  private updatePlayer(dt: number): void {
    const move = this.inputManager.getMovementVector();
    const effectiveMoveSpeed = computeEffectiveMoveSpeed(
      this.player,
      this.tensionRules,
    );

    this.player.vx = move.x * effectiveMoveSpeed;
    this.player.vy = move.y * effectiveMoveSpeed;

    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    if (this.player.invincibleTimer > 0) {
      this.player.invincibleTimer = Math.max(0, this.player.invincibleTimer - dt);
    }
    if (this.player.hitFlashTimer > 0) {
      this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    }

    const isMoving = move.x !== 0 || move.y !== 0;
    if (this.player.hitFlashTimer > 0) {
      this.player.animState = "hit";
    } else if (this.isSpecialActive) {
      this.player.animState = "special";
    } else {
      this.player.animState = isMoving ? "walk" : "idle";
    }

    this.player.animTimer += dt;
  }

  private updateEnemyTimers(dt: number): void {
    for (const enemy of this.enemies) {
      if (!enemy.alive) {
        continue;
      }
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }
      enemy.animTimer += dt;
    }
  }

  private updateCamera(unscaledDt: number): void {
    const followFactor = 1 - Math.exp(-CAMERA_FOLLOW_SPEED * unscaledDt);
    this.camera.x += (this.player.x - this.camera.x) * followFactor;
    this.camera.y += (this.player.y - this.camera.y) * followFactor;

    if (this.camera.shakeTimer > 0 && this.options.screenShake) {
      this.camera.shakeTimer = Math.max(0, this.camera.shakeTimer - unscaledDt);
      const progress =
        this.camera.shakeDuration > 0
          ? this.camera.shakeTimer / this.camera.shakeDuration
          : 0;
      const currentMagnitude = this.camera.shakeIntensity * progress;
      this.camera.shakeOffsetX = Math.round(
        randomSigned() * currentMagnitude,
      );
      this.camera.shakeOffsetY = Math.round(
        randomSigned() * currentMagnitude,
      );
    } else {
      this.camera.shakeOffsetX = 0;
      this.camera.shakeOffsetY = 0;
    }
  }

  private updateAim(): void {
    const mouseWorld = this.inputManager.getMouseWorldPosition(this.camera);
    this.player.aimWorldX = mouseWorld.x;
    this.player.aimWorldY = mouseWorld.y;

    const dx = mouseWorld.x - this.player.x;
    const dy = mouseWorld.y - this.player.y;
    if (dx !== 0 || dy !== 0) {
      this.player.aimAngle = Math.atan2(dy, dx);
      if (Math.abs(dx) > 1) {
        this.player.facing = dx < 0 ? "left" : "right";
      }
    }
  }

  private renderFrame(): void {
    this.renderer.render({
      stage: this.stage,
      camera: this.camera,
      player: this.player,
      enemies: this.enemies,
      projectiles: this.projectiles,
      barrageStrikes: this.barrageStrikes,
      xpGems: this.xpGems,
      damageNumbers: this.damageNumbers,
      particles: this.particles,
      specialWarnings: this.waveManager.getActiveWarnings(),
      elapsedSeconds: this.elapsedSeconds,
      tensionAuraColor:
        this.tensionRules?.auraColor ?? DEFAULT_TENSION_AURA_COLOR,
      mouseScreen: this.inputManager.getMouseScreenPosition(),
    });
  }

  private tryOpenNextLevelUp(): void {
    if (
      this.isDestroyed ||
      this.hasEnded ||
      this.isLevelUpModalOpen ||
      this.pendingLevelUps <= 0
    ) {
      return;
    }

    this.pendingLevelUps -= 1;
    this.isLevelUpModalOpen = true;
    this.isPaused = true;
    this.inputManager.clearKeys();

    const choices = this.progressionSystem.generateChoices(
      this.weapons,
      this.passives,
    );
    this.currentLevelUpChoices = choices;
    this.emitHudSnapshot();

    this.callbacks.onLevelUp?.({
      level: this.player.level,
      choices,
    });
  }

  private finishGame(cleared: boolean): void {
    if (this.hasEnded) {
      return;
    }

    this.hasEnded = true;
    this.isRunning = false;
    this.isSpecialActive = false;
    this.specialCutInRemaining = 0;
    this.specialCutInUiRemaining = 0;
    this.specialWarningRemaining = 0;
    this.specialBarrageRemaining = 0;
    this.setTimeScale(1);
    this.inputManager.clearKeys();

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.emitHudSnapshot();
    this.renderFrame();

    const result: RunResult = {
      stageId: this.stage.id,
      characterId: this.player.characterId,
      cleared,
      survivalSeconds: Math.min(this.elapsedSeconds, this.stage.durationSeconds),
      kills: this.kills,
      level: this.player.level,
      specialUses: this.player.specialUses,
      weapons: this.weapons.map((slot) => ({ ...slot })),
      passives: this.passives.map((slot) => ({ ...slot })),
    };

    this.callbacks.onGameEnd?.(result);
  }

  private emitHudSnapshot(): void {
    this.callbacks.onHudUpdate?.(this.getHudSnapshot());
  }

  private addSpecialGauge(amount: number): void {
    if (
      amount <= 0 ||
      this.isSpecialActive ||
      this.player.specialGauge >= this.player.maxSpecialGauge
    ) {
      return;
    }

    this.player.specialGauge = Math.min(
      this.player.maxSpecialGauge,
      this.player.specialGauge + amount,
    );

    if (this.player.specialGauge >= this.player.maxSpecialGauge) {
      this.emitHudSnapshot();
    }
  }

  private updateOverlayTimers(unscaledDt: number, scaledDt: number): void {
    if (this.specialWarningRemaining > 0) {
      this.specialWarningRemaining = Math.max(
        0,
        this.specialWarningRemaining - scaledDt,
      );
      if (this.specialWarningRemaining <= 0) {
        this.callbacks.onSpecialWarning?.(null);
      }
    }

    if (this.specialCutInUiRemaining > 0) {
      this.specialCutInUiRemaining = Math.max(
        0,
        this.specialCutInUiRemaining - unscaledDt,
      );
      if (this.specialCutInUiRemaining <= 0) {
        this.callbacks.onSpecialCutIn?.(null);
      }
    }
  }

  private updateSpecial(unscaledDt: number, scaledDt: number): void {
    if (this.specialConfig === null) {
      return;
    }

    if (!this.isSpecialActive) {
      this.addSpecialGauge(this.specialConfig.chargePerSecond * scaledDt);
      return;
    }

    // Cut-in slow-motion phase uses unscaled real time so it lasts exactly cutInDurationSeconds
    if (this.specialCutInRemaining > 0) {
      this.specialCutInRemaining = Math.max(
        0,
        this.specialCutInRemaining - unscaledDt,
      );
      if (this.specialCutInRemaining <= 0) {
        this.setTimeScale(1);
      }
      return;
    }

    // Barrage phase: rain bombs around the live mouse cursor world position
    const { barrage } = this.specialConfig;
    this.specialBarrageRemaining = Math.max(
      0,
      this.specialBarrageRemaining - scaledDt,
    );
    this.specialBarrageSpawnTimer -= scaledDt;

    while (
      this.specialBarrageSpawnTimer <= 0 &&
      this.specialBarrageRemaining > 0
    ) {
      this.specialBarrageSpawnTimer += barrage.intervalSeconds;
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * barrage.targetScatterRadius;
      const targetX = this.player.aimWorldX + Math.cos(angle) * radius;
      const targetY = this.player.aimWorldY + Math.sin(angle) * radius;

      this.combatSystem.spawnBarrageStrike(
        this.barrageStrikes,
        targetX,
        targetY,
        this.specialConfig,
      );
    }

    if (this.specialBarrageRemaining <= 0) {
      this.isSpecialActive = false;
      this.emitHudSnapshot();
    }
  }

  private readonly handleEnemyKilled = (enemy: EnemyEntity): void => {
    this.kills += 1;
    if (this.specialConfig !== null && !this.isSpecialActive) {
      this.addSpecialGauge(this.specialConfig.chargePerKill);
    }
    this.progressionSystem.spawnXpGem(
      this.xpGems,
      enemy.x,
      enemy.y,
      enemy.xpValue,
    );
  };

  private readonly handlePlayerDamaged = (
    _damage: number,
    shakeIntensity: number,
    shakeDuration: number,
  ): void => {
    this.triggerScreenShake(shakeIntensity, shakeDuration);
    this.emitHudSnapshot();
  };

  private readonly handleBarrageImpact = (
    shakeIntensity: number,
    shakeDuration: number,
  ): void => {
    this.triggerScreenShake(shakeIntensity, shakeDuration);
  };

  private readonly handleSpecialWarning = (
    payload: SpecialWarningPayload,
  ): void => {
    this.specialWarningRemaining = Math.max(
      MIN_SPECIAL_WARNING_UI_SECONDS,
      payload.durationSeconds,
    );
    this.callbacks.onSpecialWarning?.(payload);
  };

  private readonly handleSpecialTrigger = (): void => {
    if (
      this.hasEnded ||
      this.isPaused ||
      this.isLevelUpModalOpen ||
      this.isSpecialActive ||
      this.specialConfig === null ||
      this.player.specialGauge < this.player.maxSpecialGauge
    ) {
      return;
    }

    this.player.specialGauge = 0;
    this.player.specialUses += 1;
    this.player.invincibleTimer = Math.max(
      this.player.invincibleTimer,
      this.specialConfig.invincibleSeconds,
    );
    this.player.animState = "special";

    this.isSpecialActive = true;
    this.specialCutInRemaining = this.specialConfig.cutInDurationSeconds;
    this.specialCutInUiRemaining = Math.max(
      MIN_SPECIAL_CUT_IN_UI_SECONDS,
      this.specialConfig.cutInDurationSeconds + SPECIAL_CUT_IN_UI_TAIL_SECONDS,
    );
    this.specialBarrageRemaining = this.specialConfig.barrage.durationSeconds;
    this.specialBarrageSpawnTimer = 0;
    this.setTimeScale(this.specialConfig.cutInTimeScale);

    this.callbacks.onSpecialCutIn?.({
      characterId: this.character.id,
      characterName: this.character.name,
      specialName: this.specialConfig.name,
      cutInText: this.specialConfig.cutInText,
      durationSeconds: this.specialConfig.cutInDurationSeconds,
    });
    this.emitHudSnapshot();
  };

  private readonly handleFocusLost = (): void => {
    if (
      this.isDestroyed ||
      !this.isRunning ||
      this.hasEnded ||
      this.isPaused ||
      this.isLevelUpModalOpen
    ) {
      return;
    }
    this.pause();
  };

  private readonly handlePauseToggle = (): void => {
    if (this.hasEnded || this.isLevelUpModalOpen) {
      return;
    }
    if (this.callbacks.onPauseToggle !== undefined) {
      this.callbacks.onPauseToggle();
      return;
    }
    this.togglePause();
  };
}

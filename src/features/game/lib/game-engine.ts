import type { CharacterConfig } from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import { getSpecialById } from "@/features/skills/registry";
import type {
  SkillSlotSnapshot,
  TensionStackRules,
} from "@/features/skills/types";
import type { StageConfig } from "@/features/stages/types";

import type {
  CameraState,
  DamageNumberEntity,
  EnemyEntity,
  GameAudioEvent,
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
import {
  clearCameraShake,
  createCameraState,
  resizeCamera,
  triggerCameraShake,
  updateCamera,
} from "./camera-controller";
import { CombatSystem, type CombatUpdateContext } from "./combat-system";
import { InputManager } from "./input-manager";
import { clamp, compactInPlace } from "./math";
import {
  computeEffectiveMoveSpeed,
  findTensionRules,
} from "./player-buff-system";
import { ProgressionSystem } from "./progression-system";
import { Renderer } from "./renderer";
import {
  cloneSkillSlots,
  createInitialPassives,
  createInitialPlayer,
  createInitialWeapons,
} from "./run-factory";
import { SpatialGrid } from "./spatial-grid";
import { SpecialSystem } from "./special-system";
import {
  spawnFootstepDustParticle,
  spawnTensionMaxSparkle,
} from "./vfx-system";
import { WaveManager } from "./wave-manager";
import { resetXpGemIds, spawnXpGem, updateXpGems } from "./xp-system";

const MAX_DT_SECONDS = 0.05;
const HUD_EMIT_INTERVAL_SECONDS = 0.1;
const DEFAULT_TENSION_AURA_COLOR = "#F5B700";
const MIN_SPECIAL_WARNING_UI_SECONDS = 0.2;
const FOOTSTEP_DUST_INTERVAL_SECONDS = 0.16;
const TENSION_SPARKLE_INTERVAL_SECONDS = 0.18;
const DAMAGE_VIGNETTE_DURATION_SECONDS = 0.28;

const isEntityAlive = (entity: { isAlive: boolean }): boolean => entity.isAlive;

export class GameEngine {
  private readonly character: CharacterConfig;
  private readonly stage: StageConfig;
  private readonly callbacks: GameEngineCallbacks;
  private readonly renderer: Renderer;
  private readonly inputManager: InputManager;
  private readonly combatSystem = new CombatSystem();
  private readonly progressionSystem = new ProgressionSystem();
  private readonly specialSystem: SpecialSystem;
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
  private specialWarningRemaining = 0;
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
  private footstepDustTimer = 0;
  private tensionSparkleTimer = 0;
  private damageVignetteTimer = 0;

  constructor(config: GameEngineConfig) {
    this.character = config.character;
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
    this.specialSystem = new SpecialSystem(
      getSpecialById(config.character.specialId) ?? null,
    );

    this.player = createInitialPlayer(config.character);
    this.weapons = createInitialWeapons(config.character);
    this.passives = createInitialPassives(config.character);
    this.tensionRules = findTensionRules(this.passives);
    this.progressionSystem.recomputeStats(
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

    this.camera = createCameraState(
      this.player.x,
      this.player.y,
      initialWidth,
      initialHeight,
    );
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
      if (this.tensionRules !== null) {
        this.player.maxTensionStacks = this.tensionRules.maxStacks;
      }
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
      clearCameraShake(this.camera);
    }
  }

  public triggerScreenShake(intensity: number, durationSeconds: number): void {
    triggerCameraShake(
      this.camera,
      intensity,
      durationSeconds,
      this.options.screenShake,
    );
  }

  public resize(width: number, height: number): void {
    if (this.isDestroyed) {
      return;
    }

    this.renderer.resize(width, height);
    const viewport = this.renderer.getViewportSize();
    resizeCamera(this.camera, viewport.width, viewport.height);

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
      weapons: cloneSkillSlots(this.weapons),
      passives: cloneSkillSlots(this.passives),
      specialGauge: Math.min(this.player.maxSpecialGauge, this.player.specialGauge),
      maxSpecialGauge: this.player.maxSpecialGauge,
      isSpecialReady: this.player.specialGauge >= this.player.maxSpecialGauge,
      isSpecialActive: this.specialSystem.isSpecialActive(),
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
    this.specialSystem.reset();
    this.progressionSystem.reset();
    resetXpGemIds();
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
    if (this.damageVignetteTimer > 0) {
      this.damageVignetteTimer = Math.max(
        0,
        this.damageVignetteTimer - unscaledDt,
      );
    }

    this.updatePlayer(scaledDt);
    updateCamera(
      this.camera,
      this.player.x,
      this.player.y,
      unscaledDt,
      this.options.screenShake,
    );
    this.updateAim();

    this.specialSystem.update({
      unscaledDt,
      scaledDt,
      player: this.player,
      barrageStrikes: this.barrageStrikes,
      onTimeScaleChange: this.handleTimeScaleChange,
      onSpecialCutIn: this.callbacks.onSpecialCutIn,
      onHudDirty: this.handleHudDirty,
    });
    this.updateWarningTimer(scaledDt);

    this.waveManager.update({
      dt: scaledDt,
      elapsedSeconds: this.elapsedSeconds,
      player: this.player,
      camera: this.camera,
      enemies: this.enemies,
      enemyGrid: this.enemyGrid,
      onSpecialWarning: this.handleSpecialWarning,
    });

    const combatContext: CombatUpdateContext = {
      dt: scaledDt,
      player: this.player,
      weapons: this.weapons,
      tensionRules: this.tensionRules,
      enemyGrid: this.enemyGrid,
      projectiles: this.projectiles,
      damageNumbers: this.damageNumbers,
      particles: this.particles,
      showDamageNumbers: this.options.showDamageNumbers,
      onWeaponFired: this.handleWeaponFired,
      onEnemyDamaged: this.handleEnemyDamaged,
      onEnemyKilled: this.handleEnemyKilled,
      onPlayerDamaged: this.handlePlayerDamaged,
      onBarrageImpact: this.handleBarrageImpact,
    };

    this.specialSystem.updateBarrageStrikes(
      scaledDt,
      this.barrageStrikes,
      (strike) => this.combatSystem.resolveBarrageImpact(strike, combatContext),
    );
    this.combatSystem.update(combatContext);

    const gainedLevels = updateXpGems(
      scaledDt,
      this.player,
      this.xpGems,
      this.handleXpCollected,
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
    if (isMoving) {
      this.footstepDustTimer += dt;
      if (this.footstepDustTimer >= FOOTSTEP_DUST_INTERVAL_SECONDS) {
        this.footstepDustTimer %= FOOTSTEP_DUST_INTERVAL_SECONDS;
        spawnFootstepDustParticle(
          this.particles,
          this.player.x,
          this.player.y + this.player.radius - 2,
          move.x,
          move.y,
        );
      }
    } else {
      this.footstepDustTimer = FOOTSTEP_DUST_INTERVAL_SECONDS * 0.5;
    }

    if (
      this.player.maxTensionStacks > 0 &&
      this.player.tensionStacks >= this.player.maxTensionStacks
    ) {
      this.tensionSparkleTimer += dt;
      if (this.tensionSparkleTimer >= TENSION_SPARKLE_INTERVAL_SECONDS) {
        this.tensionSparkleTimer %= TENSION_SPARKLE_INTERVAL_SECONDS;
        spawnTensionMaxSparkle(
          this.particles,
          this.player.x,
          this.player.y,
          this.player.radius,
          this.tensionRules?.auraColor ?? DEFAULT_TENSION_AURA_COLOR,
        );
      }
    } else {
      this.tensionSparkleTimer = 0;
    }

    if (this.player.hitFlashTimer > 0) {
      this.player.animState = "hit";
    } else if (this.specialSystem.isSpecialActive()) {
      this.player.animState = "special";
    } else {
      this.player.animState = isMoving ? "walk" : "idle";
    }

    this.player.animTimer += dt;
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

  private updateWarningTimer(scaledDt: number): void {
    if (this.specialWarningRemaining <= 0) {
      return;
    }
    this.specialWarningRemaining = Math.max(
      0,
      this.specialWarningRemaining - scaledDt,
    );
    if (this.specialWarningRemaining <= 0) {
      this.callbacks.onSpecialWarning?.(null);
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
      damageVignetteAlpha:
        this.damageVignetteTimer > 0
          ? this.damageVignetteTimer / DAMAGE_VIGNETTE_DURATION_SECONDS
          : 0,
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
    this.emitAudioEvent("level_up");

    this.callbacks.onLevelUp?.({
      level: this.player.level,
      choices,
    });
  }

  private finishGame(isCleared: boolean): void {
    if (this.hasEnded) {
      return;
    }

    this.hasEnded = true;
    this.isRunning = false;
    this.specialWarningRemaining = 0;
    this.specialSystem.reset();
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
      isCleared,
      survivalSeconds: Math.min(this.elapsedSeconds, this.stage.durationSeconds),
      kills: this.kills,
      level: this.player.level,
      specialUses: this.player.specialUses,
      weapons: cloneSkillSlots(this.weapons),
      passives: cloneSkillSlots(this.passives),
    };

    this.callbacks.onGameEnd?.(result);
  }

  private emitHudSnapshot(): void {
    this.callbacks.onHudUpdate?.(this.getHudSnapshot());
  }

  private emitAudioEvent(event: GameAudioEvent): void {
    try {
      this.callbacks.onAudioEvent?.(event);
    } catch {
      // Never allow audio callback failures to interrupt the game loop
    }
  }

  private readonly handleTimeScaleChange = (scale: number): void => {
    this.setTimeScale(scale);
  };

  private readonly handleHudDirty = (): void => {
    this.emitHudSnapshot();
  };

  private readonly handleWeaponFired = (): void => {
    this.emitAudioEvent("throw");
  };

  private readonly handleEnemyDamaged = (isCrit: boolean): void => {
    this.emitAudioEvent(isCrit ? "crit" : "hit");
  };

  private readonly handleXpCollected = (): void => {
    this.emitAudioEvent("xp");
  };

  private readonly handleEnemyKilled = (enemy: EnemyEntity): void => {
    this.kills += 1;
    if (this.specialSystem.onEnemyKilled(this.player)) {
      this.emitHudSnapshot();
    }
    this.emitAudioEvent("kill");
    spawnXpGem(this.xpGems, enemy.x, enemy.y, enemy.xpValue);
  };

  private readonly handlePlayerDamaged = (
    _damage: number,
    shakeIntensity: number,
    shakeDuration: number,
  ): void => {
    this.damageVignetteTimer = DAMAGE_VIGNETTE_DURATION_SECONDS;
    this.triggerScreenShake(shakeIntensity, shakeDuration);
    this.emitAudioEvent("player_hit");
    this.emitHudSnapshot();
  };

  private readonly handleBarrageImpact = (
    shakeIntensity: number,
    shakeDuration: number,
  ): void => {
    this.triggerScreenShake(shakeIntensity, shakeDuration);
    this.emitAudioEvent("barrage_impact");
  };

  private readonly handleSpecialWarning = (
    payload: SpecialWarningPayload,
  ): void => {
    this.specialWarningRemaining = Math.max(
      MIN_SPECIAL_WARNING_UI_SECONDS,
      payload.durationSeconds,
    );
    this.emitAudioEvent("warning");
    this.callbacks.onSpecialWarning?.(payload);
  };

  private readonly handleSpecialTrigger = (): void => {
    if (this.hasEnded || this.isPaused || this.isLevelUpModalOpen) {
      return;
    }

    const didTrigger = this.specialSystem.tryTrigger(
      this.player,
      this.character,
      {
        onTimeScaleChange: this.handleTimeScaleChange,
        onSpecialCutIn: this.callbacks.onSpecialCutIn,
      },
    );
    if (didTrigger) {
      this.emitAudioEvent("special_cutin");
      this.emitHudSnapshot();
    }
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

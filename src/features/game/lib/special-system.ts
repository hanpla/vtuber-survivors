import type { CharacterConfig } from "@/features/characters/types";
import type {
  BarrageSpecialConfig,
  SpecialConfig,
} from "@/features/skills/types";

import type {
  PlayerState,
  SpecialBarrageStrikeEntity,
  SpecialCutInPayload,
} from "../types";

const MIN_SPECIAL_CUT_IN_UI_SECONDS = 0.85;
const SPECIAL_CUT_IN_UI_TAIL_SECONDS = 0.45;
const BARRAGE_FALL_HEIGHT = 520;
const BARRAGE_IMPACT_VISUAL_SECONDS = 0.55;
const BARRAGE_SPIN_RAD_PER_SEC = 10;

export type SpecialTriggerCallbacks = {
  onTimeScaleChange: (scale: number) => void;
  onSpecialCutIn?: (payload: SpecialCutInPayload | null) => void;
};

export type SpecialUpdateContext = {
  unscaledDt: number;
  scaledDt: number;
  player: PlayerState;
  barrageStrikes: SpecialBarrageStrikeEntity[];
  onTimeScaleChange: (scale: number) => void;
  onSpecialCutIn?: (payload: SpecialCutInPayload | null) => void;
  onHudDirty: () => void;
};

export class SpecialSystem {
  private readonly specialConfig: SpecialConfig | null;
  private isActive = false;
  private cutInRemaining = 0;
  private cutInUiRemaining = 0;
  private barrageRemaining = 0;
  private barrageSpawnTimer = 0;
  private nextBarrageId = 1;

  constructor(specialConfig: SpecialConfig | null) {
    this.specialConfig = specialConfig;
  }

  public isSpecialActive(): boolean {
    return this.isActive;
  }

  public addGauge(player: PlayerState, amount: number): boolean {
    if (
      amount <= 0 ||
      this.isActive ||
      player.specialGauge >= player.maxSpecialGauge
    ) {
      return false;
    }

    player.specialGauge = Math.min(
      player.maxSpecialGauge,
      player.specialGauge + amount,
    );

    return player.specialGauge >= player.maxSpecialGauge;
  }

  public onEnemyKilled(player: PlayerState): boolean {
    if (this.specialConfig === null || this.isActive) {
      return false;
    }
    return this.addGauge(player, this.specialConfig.chargePerKill);
  }

  public tryTrigger(
    player: PlayerState,
    character: CharacterConfig,
    callbacks: SpecialTriggerCallbacks,
  ): boolean {
    if (
      this.isActive ||
      this.specialConfig === null ||
      player.specialGauge < player.maxSpecialGauge
    ) {
      return false;
    }

    player.specialGauge = 0;
    player.specialUses += 1;
    player.invincibleTimer = Math.max(
      player.invincibleTimer,
      this.specialConfig.invincibleSeconds,
    );
    player.animState = "special";

    this.isActive = true;
    this.cutInRemaining = this.specialConfig.cutInDurationSeconds;
    this.cutInUiRemaining = Math.max(
      MIN_SPECIAL_CUT_IN_UI_SECONDS,
      this.specialConfig.cutInDurationSeconds + SPECIAL_CUT_IN_UI_TAIL_SECONDS,
    );
    if (this.specialConfig.kind === "barrage") {
      this.barrageRemaining = this.specialConfig.barrage.durationSeconds;
      this.barrageSpawnTimer = 0;
    }

    callbacks.onTimeScaleChange(this.specialConfig.cutInTimeScale);
    callbacks.onSpecialCutIn?.({
      characterId: character.id,
      characterName: character.name,
      specialName: this.specialConfig.name,
      cutInText: this.specialConfig.cutInText,
      durationSeconds: this.specialConfig.cutInDurationSeconds,
    });

    return true;
  }

  public update(context: SpecialUpdateContext): void {
    const {
      unscaledDt,
      scaledDt,
      player,
      barrageStrikes,
      onTimeScaleChange,
      onSpecialCutIn,
      onHudDirty,
    } = context;

    if (this.cutInUiRemaining > 0) {
      this.cutInUiRemaining = Math.max(0, this.cutInUiRemaining - unscaledDt);
      if (this.cutInUiRemaining <= 0) {
        onSpecialCutIn?.(null);
      }
    }

    if (this.specialConfig === null) {
      return;
    }

    if (!this.isActive) {
      if (this.addGauge(player, this.specialConfig.chargePerSecond * scaledDt)) {
        onHudDirty();
      }
      return;
    }

    // Cut-in slow-motion phase uses unscaled real time so it lasts exactly cutInDurationSeconds
    if (this.cutInRemaining > 0) {
      this.cutInRemaining = Math.max(0, this.cutInRemaining - unscaledDt);
      if (this.cutInRemaining <= 0) {
        onTimeScaleChange(1);
      }
      return;
    }

    // Active special execution dispatched by SpecialConfig.kind
    if (this.specialConfig.kind === "barrage") {
      this.updateBarragePhase(
        scaledDt,
        player,
        barrageStrikes,
        this.specialConfig,
        onHudDirty,
      );
    }
  }

  private updateBarragePhase(
    scaledDt: number,
    player: PlayerState,
    barrageStrikes: SpecialBarrageStrikeEntity[],
    special: BarrageSpecialConfig,
    onHudDirty: () => void,
  ): void {
    const { barrage } = special;
    this.barrageRemaining = Math.max(0, this.barrageRemaining - scaledDt);
    this.barrageSpawnTimer -= scaledDt;

    while (this.barrageSpawnTimer <= 0 && this.barrageRemaining > 0) {
      this.barrageSpawnTimer += barrage.intervalSeconds;
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * barrage.targetScatterRadius;
      const targetX = player.aimWorldX + Math.cos(angle) * radius;
      const targetY = player.aimWorldY + Math.sin(angle) * radius;

      this.spawnBarrageStrike(barrageStrikes, targetX, targetY, special);
    }

    if (this.barrageRemaining <= 0) {
      this.isActive = false;
      onHudDirty();
    }
  }

  public updateBarrageStrikes(
    dt: number,
    barrageStrikes: SpecialBarrageStrikeEntity[],
    onStrikeImpact: (strike: SpecialBarrageStrikeEntity) => void,
  ): void {
    for (const strike of barrageStrikes) {
      if (!strike.isAlive) {
        continue;
      }

      strike.elapsedSeconds += dt;
      strike.rotation += BARRAGE_SPIN_RAD_PER_SEC * dt;

      if (
        !strike.hasImpacted &&
        strike.elapsedSeconds >= strike.telegraphSeconds
      ) {
        strike.hasImpacted = true;
        onStrikeImpact(strike);
      }

      if (
        strike.hasImpacted &&
        strike.elapsedSeconds >=
          strike.telegraphSeconds + strike.impactVisualSeconds
      ) {
        strike.isAlive = false;
      }
    }
  }

  public reset(): void {
    this.isActive = false;
    this.cutInRemaining = 0;
    this.cutInUiRemaining = 0;
    this.barrageRemaining = 0;
    this.barrageSpawnTimer = 0;
    this.nextBarrageId = 1;
  }

  private spawnBarrageStrike(
    barrageStrikes: SpecialBarrageStrikeEntity[],
    targetX: number,
    targetY: number,
    special: BarrageSpecialConfig,
  ): void {
    const { barrage, icon } = special;
    const variant = Math.random() < 0.6 ? "tambourine" : "note";
    const spriteUrl =
      variant === "tambourine"
        ? barrage.projectileSpriteUrl
        : barrage.noteSpriteUrl;

    barrageStrikes.push({
      id: this.allocateBarrageId(),
      targetX,
      targetY,
      startY: targetY - BARRAGE_FALL_HEIGHT,
      impactRadius: barrage.impactRadius,
      baseDamage: barrage.baseDamage,
      knockbackForce: barrage.knockbackForce,
      elapsedSeconds: 0,
      telegraphSeconds: barrage.telegraphSeconds,
      impactVisualSeconds: BARRAGE_IMPACT_VISUAL_SECONDS,
      hasImpacted: false,
      variant,
      spriteUrl,
      rotation: Math.random() * Math.PI * 2,
      color: icon.color,
      accentColor: icon.accentColor,
      isAlive: true,
    });
  }

  private allocateBarrageId(): number {
    const id = this.nextBarrageId;
    this.nextBarrageId += 1;
    return id;
  }
}

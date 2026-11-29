import { getEnemyById } from "@/features/stages/registry";
import type {
  NormalWavePhase,
  SpecialWaveEvent,
  StageConfig,
} from "@/features/stages/types";

import type {
  ActiveSpecialWarning,
  CameraState,
  EnemyEntity,
  PlayerState,
  ResolvedLineRushDirection,
  SpecialWarningPayload,
} from "../types";
import {
  applySoftSeparation,
  updateEnemies,
  updateEnemyTimers,
} from "./enemy-ai";
import {
  computeViewportEdgeSpawn,
  createEnemyEntity,
  DEFAULT_CIRCLE_SIEGE_RADIUS,
  pickWeightedEnemyId,
  resetEnemySpawnerIds,
  resolveLineRushDirection,
  spawnCircleSiege,
  spawnLineRush,
} from "./enemy-spawner";
import { compactInPlace } from "./math";
import type { SpatialGrid } from "./spatial-grid";

const INITIAL_SPAWN_DELAY_SECONDS = 0.25;

type ScheduledSpecialEvent = {
  id: number;
  event: SpecialWaveEvent;
  hasWarned: boolean;
  hasTriggered: boolean;
  resolvedDirection: ResolvedLineRushDirection;
};

export type WaveUpdateContext = {
  dt: number;
  elapsedSeconds: number;
  player: PlayerState;
  camera: CameraState;
  enemies: EnemyEntity[];
  enemyGrid: SpatialGrid<EnemyEntity>;
  onSpecialWarning?: (payload: SpecialWarningPayload) => void;
};

export class WaveManager {
  private readonly stage: StageConfig;
  private scheduledEvents: ScheduledSpecialEvent[] = [];
  private activeWarnings: ActiveSpecialWarning[] = [];
  private readonly neighborQueryBuffer: EnemyEntity[] = [];
  private spawnTimer = INITIAL_SPAWN_DELAY_SECONDS;

  constructor(stage: StageConfig) {
    this.stage = stage;
    this.reset();
  }

  public reset(): void {
    resetEnemySpawnerIds();
    this.spawnTimer = INITIAL_SPAWN_DELAY_SECONDS;
    this.activeWarnings = [];
    this.scheduledEvents = this.stage.specialEvents.map((event, index) => ({
      id: index + 1,
      event,
      hasWarned: false,
      hasTriggered: false,
      resolvedDirection:
        event.pattern === "line_rush"
          ? resolveLineRushDirection(event.patternParams?.direction)
          : "left_to_right",
    }));
  }

  public getActiveWarnings(): readonly ActiveSpecialWarning[] {
    return this.activeWarnings;
  }

  public update(context: WaveUpdateContext): void {
    const { dt, player, camera, enemies, enemyGrid } = context;

    this.updateNormalWaves(context);
    this.updateSpecialEvents(context);
    updateEnemies(dt, player, camera, enemies);
    updateEnemyTimers(dt, enemies);
    enemyGrid.rebuild(enemies);
    applySoftSeparation(enemies, enemyGrid, this.neighborQueryBuffer);
  }

  private findActiveNormalPhase(elapsedSeconds: number): NormalWavePhase | null {
    for (const phase of this.stage.normalWaves) {
      if (elapsedSeconds >= phase.startTime && elapsedSeconds < phase.endTime) {
        return phase;
      }
    }
    return null;
  }

  private countAliveEnemies(enemies: readonly EnemyEntity[]): number {
    let count = 0;
    for (const enemy of enemies) {
      if (enemy.isAlive) {
        count += 1;
      }
    }
    return count;
  }

  private updateNormalWaves(context: WaveUpdateContext): void {
    const { dt, elapsedSeconds, camera, enemies } = context;
    const phase = this.findActiveNormalPhase(elapsedSeconds);
    if (phase === null) {
      return;
    }

    if (this.spawnTimer > phase.spawnInterval) {
      this.spawnTimer = phase.spawnInterval;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) {
      return;
    }

    this.spawnTimer = Math.max(0, this.spawnTimer + phase.spawnInterval);

    if (this.countAliveEnemies(enemies) >= phase.maxEnemies) {
      return;
    }

    const enemyId = pickWeightedEnemyId(phase.spawnTable);
    if (enemyId === null) {
      return;
    }

    const config = getEnemyById(enemyId);
    if (config === undefined) {
      return;
    }

    const spawnPos = computeViewportEdgeSpawn(camera, config.radius);
    enemies.push(createEnemyEntity(config, spawnPos.x, spawnPos.y));
  }

  private updateSpecialEvents(context: WaveUpdateContext): void {
    const { dt, elapsedSeconds, player, camera, enemies, onSpecialWarning } =
      context;

    for (const scheduled of this.scheduledEvents) {
      const { event } = scheduled;
      const warningStartTime = Math.max(
        0,
        event.triggerTime - event.warningLeadTime,
      );

      if (!scheduled.hasWarned && elapsedSeconds >= warningStartTime) {
        scheduled.hasWarned = true;
        const remainingSeconds = Math.max(0, event.triggerTime - elapsedSeconds);
        const totalDurationSeconds = Math.max(0.1, event.warningLeadTime);

        if (event.pattern === "line_rush") {
          scheduled.resolvedDirection = resolveLineRushDirection(
            event.patternParams?.direction,
          );
          if (remainingSeconds > 0) {
            this.activeWarnings.push({
              id: scheduled.id,
              pattern: "line_rush",
              remainingSeconds,
              totalDurationSeconds,
              direction: scheduled.resolvedDirection,
              rows: event.patternParams?.rows,
            });
          }
        } else if (remainingSeconds > 0) {
          this.activeWarnings.push({
            id: scheduled.id,
            pattern: "circle_siege",
            remainingSeconds,
            totalDurationSeconds,
            radius: Math.max(
              120,
              event.patternParams?.radius ?? DEFAULT_CIRCLE_SIEGE_RADIUS,
            ),
          });
        }

        onSpecialWarning?.({
          text: event.warningText,
          durationSeconds: event.warningLeadTime,
          pattern: event.pattern,
        });
      }

      if (!scheduled.hasTriggered && elapsedSeconds >= event.triggerTime) {
        scheduled.hasTriggered = true;
        this.spawnSpecialWave(scheduled, player, camera, enemies);
      }
    }

    if (this.activeWarnings.length > 0) {
      for (const warning of this.activeWarnings) {
        warning.remainingSeconds -= dt;
      }
      compactInPlace(
        this.activeWarnings,
        (warning) => warning.remainingSeconds > 0,
      );
    }
  }

  private spawnSpecialWave(
    scheduled: ScheduledSpecialEvent,
    player: PlayerState,
    camera: CameraState,
    enemies: EnemyEntity[],
  ): void {
    const { event } = scheduled;
    const config = getEnemyById(event.enemyId);
    if (config === undefined || event.count <= 0) {
      return;
    }

    if (event.pattern === "line_rush") {
      spawnLineRush(
        config,
        event,
        scheduled.resolvedDirection,
        camera,
        enemies,
      );
      return;
    }

    spawnCircleSiege(config, event, player, enemies);
  }
}

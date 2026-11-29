import { getEnemyById } from "@/features/stages/registry";
import type {
  EnemyConfig,
  LineRushDirection,
  NormalWavePhase,
  NormalWaveSpawnEntry,
  SpecialWaveEvent,
  SpecialWaveStatMultiplier,
  StageConfig,
} from "@/features/stages/types";

import type {
  ActiveSpecialWarning,
  CameraState,
  EnemyAiKind,
  EnemyEntity,
  PlayerState,
  ResolvedLineRushDirection,
  SpecialWarningPayload,
} from "../types";
import type { SpatialGrid } from "./spatial-grid";

const INITIAL_SPAWN_DELAY_SECONDS = 0.25;
const VIEWPORT_SPAWN_MARGIN = 48;
const VIEWPORT_SPAWN_JITTER = 32;
const LINE_RUSH_ENTRY_MARGIN = 64;
const LINE_RUSH_DESPAWN_MARGIN = 300;
const LINE_RUSH_FALLBACK_DESPAWN_MARGIN = 640;
const DEFAULT_CIRCLE_SIEGE_RADIUS = 380;
const SOFT_SEPARATION_STRENGTH = 0.32;
const CHASE_RELOCATE_EXTRA_MARGIN = 320;

const RANDOM_RUSH_DIRECTIONS: readonly ResolvedLineRushDirection[] = [
  "left_to_right",
  "right_to_left",
  "top_to_bottom",
];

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

const resolveLineRushDirection = (
  direction?: LineRushDirection,
): ResolvedLineRushDirection => {
  if (direction === undefined || direction === "random") {
    const index = Math.floor(Math.random() * RANDOM_RUSH_DIRECTIONS.length);
    return RANDOM_RUSH_DIRECTIONS[index] ?? "left_to_right";
  }
  return direction;
};

const pickWeightedEnemyId = (
  table: readonly NormalWaveSpawnEntry[],
): string | null => {
  let totalWeight = 0;
  for (const entry of table) {
    if (entry.weight > 0) {
      totalWeight += entry.weight;
    }
  }

  if (totalWeight <= 0) {
    return table[0]?.enemyId ?? null;
  }

  let roll = Math.random() * totalWeight;
  for (const entry of table) {
    if (entry.weight <= 0) {
      continue;
    }
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.enemyId;
    }
  }

  return table[table.length - 1]?.enemyId ?? null;
};

const computeViewportEdgeSpawn = (
  camera: CameraState,
  enemyRadius: number,
): { x: number; y: number } => {
  const halfWidth = camera.viewportWidth * 0.5;
  const halfHeight = camera.viewportHeight * 0.5;
  const margin =
    VIEWPORT_SPAWN_MARGIN + enemyRadius + Math.random() * VIEWPORT_SPAWN_JITTER;
  const side = Math.floor(Math.random() * 4);

  switch (side) {
    case 0: // Top
      return {
        x: camera.x + (Math.random() * 2 - 1) * (halfWidth + margin),
        y: camera.y - halfHeight - margin,
      };
    case 1: // Right
      return {
        x: camera.x + halfWidth + margin,
        y: camera.y + (Math.random() * 2 - 1) * (halfHeight + margin),
      };
    case 2: // Bottom
      return {
        x: camera.x + (Math.random() * 2 - 1) * (halfWidth + margin),
        y: camera.y + halfHeight + margin,
      };
    default: // Left
      return {
        x: camera.x - halfWidth - margin,
        y: camera.y + (Math.random() * 2 - 1) * (halfHeight + margin),
      };
  }
};

export class WaveManager {
  private readonly stage: StageConfig;
  private scheduledEvents: ScheduledSpecialEvent[] = [];
  private activeWarnings: ActiveSpecialWarning[] = [];
  private readonly neighborQueryBuffer: EnemyEntity[] = [];
  private spawnTimer = INITIAL_SPAWN_DELAY_SECONDS;
  private nextEnemyId = 1;

  constructor(stage: StageConfig) {
    this.stage = stage;
    this.reset();
  }

  public reset(): void {
    this.spawnTimer = INITIAL_SPAWN_DELAY_SECONDS;
    this.activeWarnings = [];
    this.scheduledEvents = this.stage.specialEvents.map((event, index) => ({
      id: index + 1,
      event,
      hasWarned: false,
      hasTriggered: false,
      resolvedDirection: resolveLineRushDirection(
        event.patternParams?.direction,
      ),
    }));
  }

  public getActiveWarnings(): readonly ActiveSpecialWarning[] {
    return this.activeWarnings;
  }

  public update(context: WaveUpdateContext): void {
    const {
      dt,
      elapsedSeconds,
      player,
      camera,
      enemies,
      enemyGrid,
      onSpecialWarning,
    } = context;

    this.updateNormalWaves(dt, elapsedSeconds, camera, enemies);
    this.updateSpecialEvents(
      dt,
      elapsedSeconds,
      player,
      camera,
      enemies,
      onSpecialWarning,
    );
    this.updateEnemies(dt, player, camera, enemies);
    enemyGrid.rebuild(enemies);
    this.applySoftSeparation(enemies, enemyGrid);
  }

  private allocateEnemyId(): number {
    const id = this.nextEnemyId;
    this.nextEnemyId += 1;
    return id;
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
      if (enemy.alive) {
        count += 1;
      }
    }
    return count;
  }

  private updateNormalWaves(
    dt: number,
    elapsedSeconds: number,
    camera: CameraState,
    enemies: EnemyEntity[],
  ): void {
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
    enemies.push(this.createEnemyEntity(config, spawnPos.x, spawnPos.y, "chase"));
  }

  private updateSpecialEvents(
    dt: number,
    elapsedSeconds: number,
    player: PlayerState,
    camera: CameraState,
    enemies: EnemyEntity[],
    onSpecialWarning?: (payload: SpecialWarningPayload) => void,
  ): void {
    for (const scheduled of this.scheduledEvents) {
      const { event } = scheduled;
      const warningStartTime = Math.max(
        0,
        event.triggerTime - event.warningLeadTime,
      );

      if (!scheduled.hasWarned && elapsedSeconds >= warningStartTime) {
        scheduled.hasWarned = true;
        if (event.pattern === "line_rush") {
          scheduled.resolvedDirection = resolveLineRushDirection(
            event.patternParams?.direction,
          );
        }

        const remainingSeconds = Math.max(0, event.triggerTime - elapsedSeconds);
        if (remainingSeconds > 0) {
          this.activeWarnings.push({
            id: scheduled.id,
            pattern: event.pattern,
            remainingSeconds,
            totalDurationSeconds: Math.max(0.1, event.warningLeadTime),
            direction:
              event.pattern === "line_rush"
                ? scheduled.resolvedDirection
                : undefined,
            rows: event.patternParams?.rows,
            radius: event.patternParams?.radius,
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
      let writeIndex = 0;
      for (let i = 0; i < this.activeWarnings.length; i += 1) {
        const warning = this.activeWarnings[i];
        if (warning === undefined) {
          continue;
        }
        warning.remainingSeconds -= dt;
        if (warning.remainingSeconds > 0) {
          if (writeIndex !== i) {
            this.activeWarnings[writeIndex] = warning;
          }
          writeIndex += 1;
        }
      }
      this.activeWarnings.length = writeIndex;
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
      this.spawnLineRush(
        config,
        event,
        scheduled.resolvedDirection,
        camera,
        enemies,
      );
      return;
    }

    this.spawnCircleSiege(config, event, player, enemies);
  }

  private spawnLineRush(
    config: EnemyConfig,
    event: SpecialWaveEvent,
    direction: ResolvedLineRushDirection,
    camera: CameraState,
    enemies: EnemyEntity[],
  ): void {
    const rows = Math.max(1, event.patternParams?.rows ?? 2);
    const totalCount = Math.max(1, event.count);
    const basePerRow = Math.floor(totalCount / rows);
    const remainder = totalCount % rows;
    const rowSpacing = Math.max(36, config.radius * 3);
    const halfWidth = camera.viewportWidth * 0.5;
    const halfHeight = camera.viewportHeight * 0.5;

    let fixedDirX = 1;
    let fixedDirY = 0;
    if (direction === "right_to_left") {
      fixedDirX = -1;
      fixedDirY = 0;
    } else if (direction === "top_to_bottom") {
      fixedDirX = 0;
      fixedDirY = 1;
    }

    for (let row = 0; row < rows; row += 1) {
      const countInRow = basePerRow + (row < remainder ? 1 : 0);
      if (countInRow <= 0) {
        continue;
      }

      const isHorizontal = fixedDirX !== 0;
      const availableSpan = isHorizontal
        ? camera.viewportHeight * 0.8
        : camera.viewportWidth * 0.8;
      const idealSpan = (countInRow - 1) * Math.max(38, config.radius * 3.1);
      const span = Math.min(availableSpan, Math.max(180, idealSpan));

      for (let col = 0; col < countInRow; col += 1) {
        const offsetAlongSpread =
          countInRow === 1
            ? 0
            : -span * 0.5 + (span * col) / (countInRow - 1);

        let spawnX: number;
        let spawnY: number;

        if (direction === "left_to_right") {
          spawnX =
            camera.x -
            halfWidth -
            LINE_RUSH_ENTRY_MARGIN -
            row * rowSpacing;
          spawnY = camera.y + offsetAlongSpread;
        } else if (direction === "right_to_left") {
          spawnX =
            camera.x +
            halfWidth +
            LINE_RUSH_ENTRY_MARGIN +
            row * rowSpacing;
          spawnY = camera.y + offsetAlongSpread;
        } else {
          spawnX = camera.x + offsetAlongSpread;
          spawnY =
            camera.y -
            halfHeight -
            LINE_RUSH_ENTRY_MARGIN -
            row * rowSpacing;
        }

        const entity = this.createEnemyEntity(
          config,
          spawnX,
          spawnY,
          "line_rush",
          event.statMultiplier,
        );
        entity.fixedDirX = fixedDirX;
        entity.fixedDirY = fixedDirY;
        entity.facing = fixedDirX < 0 ? "left" : "right";
        enemies.push(entity);
      }
    }
  }

  private spawnCircleSiege(
    config: EnemyConfig,
    event: SpecialWaveEvent,
    player: PlayerState,
    enemies: EnemyEntity[],
  ): void {
    const count = Math.max(1, event.count);
    const radius = Math.max(
      120,
      event.patternParams?.radius ?? DEFAULT_CIRCLE_SIEGE_RADIUS,
    );

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count;
      const spawnX = player.x + Math.cos(angle) * radius;
      const spawnY = player.y + Math.sin(angle) * radius;
      const entity = this.createEnemyEntity(
        config,
        spawnX,
        spawnY,
        "circle_siege",
        event.statMultiplier,
      );
      entity.facing = spawnX > player.x ? "left" : "right";
      enemies.push(entity);
    }
  }

  private createEnemyEntity(
    config: EnemyConfig,
    x: number,
    y: number,
    aiKind: EnemyAiKind,
    multiplier?: SpecialWaveStatMultiplier,
  ): EnemyEntity {
    const hpScale = multiplier?.hp ?? 1;
    const speedScale = multiplier?.speed ?? 1;
    const damageScale = multiplier?.damage ?? 1;
    const maxHp = Math.max(1, Math.round(config.maxHp * hpScale));

    return {
      id: this.allocateEnemyId(),
      configId: config.id,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: config.radius,
      hp: maxHp,
      maxHp,
      moveSpeed: Math.max(10, config.moveSpeed * speedScale),
      contactDamage: Math.max(1, Math.round(config.contactDamage * damageScale)),
      xpValue: config.xpValue,
      knockbackResistance: config.knockbackResistance,
      hitFlashTimer: 0,
      facing: "left",
      animState: "walk",
      animTimer: Math.random() * 2,
      aiKind,
      visual: {
        placeholderColor: config.visual.placeholderColor,
        placeholderShape: config.visual.placeholderShape,
        strokeColor: config.visual.strokeColor,
        spriteConfig: config.visual.spriteConfig,
      },
      alive: true,
    };
  }

  private updateEnemies(
    dt: number,
    player: PlayerState,
    camera: CameraState,
    enemies: EnemyEntity[],
  ): void {
    const halfWidth = camera.viewportWidth * 0.5;
    const halfHeight = camera.viewportHeight * 0.5;
    const cameraLeft = camera.x - halfWidth;
    const cameraRight = camera.x + halfWidth;
    const cameraTop = camera.y - halfHeight;
    const cameraBottom = camera.y + halfHeight;
    const chaseRelocateDist =
      Math.max(camera.viewportWidth, camera.viewportHeight) +
      CHASE_RELOCATE_EXTRA_MARGIN;

    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }

      if (enemy.aiKind === "line_rush") {
        const dirX = enemy.fixedDirX ?? 1;
        const dirY = enemy.fixedDirY ?? 0;
        enemy.vx = dirX * enemy.moveSpeed;
        enemy.vy = dirY * enemy.moveSpeed;
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        enemy.animState = "walk";

        if (dirX !== 0) {
          enemy.facing = dirX < 0 ? "left" : "right";
        }

        const passedExitEdge =
          (dirX > 0 && enemy.x > cameraRight + LINE_RUSH_DESPAWN_MARGIN) ||
          (dirX < 0 && enemy.x < cameraLeft - LINE_RUSH_DESPAWN_MARGIN) ||
          (dirY > 0 && enemy.y > cameraBottom + LINE_RUSH_DESPAWN_MARGIN) ||
          (dirY < 0 && enemy.y < cameraTop - LINE_RUSH_DESPAWN_MARGIN);

        const farOutOfBounds =
          Math.abs(enemy.x - camera.x) >
            halfWidth + LINE_RUSH_FALLBACK_DESPAWN_MARGIN ||
          Math.abs(enemy.y - camera.y) >
            halfHeight + LINE_RUSH_FALLBACK_DESPAWN_MARGIN;

        if (passedExitEdge || farOutOfBounds) {
          enemy.alive = false;
        }
        continue;
      }

      // Chase & circle_siege both advance toward the player's current position
      const dx = player.x - enemy.x;
      const dy = player.y - enemy.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.001) {
        enemy.vx = (dx / dist) * enemy.moveSpeed;
        enemy.vy = (dy / dist) * enemy.moveSpeed;
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        if (Math.abs(dx) > 1) {
          enemy.facing = dx < 0 ? "left" : "right";
        }
      } else {
        enemy.vx = 0;
        enemy.vy = 0;
      }

      enemy.animState = "walk";

      // Relocate far-off normal chase mobs to the viewport perimeter so kiting doesn't stall spawns
      if (enemy.aiKind === "chase" && dist > chaseRelocateDist) {
        const relocated = computeViewportEdgeSpawn(camera, enemy.radius);
        enemy.x = relocated.x;
        enemy.y = relocated.y;
      }
    }
  }

  private applySoftSeparation(
    enemies: EnemyEntity[],
    enemyGrid: SpatialGrid<EnemyEntity>,
  ): void {
    const count = enemies.length;
    for (let i = 0; i < count; i += 1) {
      const a = enemies[i];
      if (a === undefined || !a.alive || a.aiKind === "line_rush") {
        continue;
      }

      const neighbors = enemyGrid.queryRadius(
        a.x,
        a.y,
        a.radius,
        this.neighborQueryBuffer,
      );

      for (let j = 0; j < neighbors.length; j += 1) {
        const b = neighbors[j];
        if (
          b === undefined ||
          !b.alive ||
          b.aiKind === "line_rush" ||
          b.id <= a.id
        ) {
          continue;
        }

        const minDist = a.radius + b.radius;
        const dx = b.x - a.x;
        if (Math.abs(dx) >= minDist) {
          continue;
        }
        const dy = b.y - a.y;
        if (Math.abs(dy) >= minDist) {
          continue;
        }

        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) {
          continue;
        }

        let nx: number;
        let ny: number;
        let overlap: number;

        if (distSq < 0.0001) {
          const angle = (i * 2.399963229728653) % (Math.PI * 2);
          nx = Math.cos(angle);
          ny = Math.sin(angle);
          overlap = minDist * 0.5;
        } else {
          const dist = Math.sqrt(distSq);
          nx = dx / dist;
          ny = dy / dist;
          overlap = minDist - dist;
        }

        const push = overlap * SOFT_SEPARATION_STRENGTH * 0.5;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

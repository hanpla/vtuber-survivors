import type {
  CircleSiegeWaveEvent,
  EnemyAiKind,
  EnemyConfig,
  LineRushDirection,
  LineRushWaveEvent,
  NormalWaveSpawnEntry,
  SpecialWaveStatMultiplier,
} from "@/features/stages/types";

import type {
  CameraState,
  EnemyEntity,
  PlayerState,
  ResolvedLineRushDirection,
} from "../types";
import { randomSigned } from "./math";

const VIEWPORT_SPAWN_MARGIN = 48;
const VIEWPORT_SPAWN_JITTER = 32;
const LINE_RUSH_ENTRY_MARGIN = 64;
export const DEFAULT_CIRCLE_SIEGE_RADIUS = 380;

const RANDOM_RUSH_DIRECTIONS: readonly ResolvedLineRushDirection[] = [
  "left_to_right",
  "right_to_left",
  "top_to_bottom",
];

let nextEnemyId = 1;

const allocateEnemyId = (): number => {
  const id = nextEnemyId;
  nextEnemyId += 1;
  return id;
};

export const resetEnemySpawnerIds = (): void => {
  nextEnemyId = 1;
};

export const resolveLineRushDirection = (
  direction?: LineRushDirection,
): ResolvedLineRushDirection => {
  if (direction === undefined || direction === "random") {
    const index = Math.floor(Math.random() * RANDOM_RUSH_DIRECTIONS.length);
    return RANDOM_RUSH_DIRECTIONS[index] ?? "left_to_right";
  }
  return direction;
};

export const pickWeightedEnemyId = (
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

export const computeViewportEdgeSpawn = (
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
        x: camera.x + randomSigned() * (halfWidth + margin),
        y: camera.y - halfHeight - margin,
      };
    case 1: // Right
      return {
        x: camera.x + halfWidth + margin,
        y: camera.y + randomSigned() * (halfHeight + margin),
      };
    case 2: // Bottom
      return {
        x: camera.x + randomSigned() * (halfWidth + margin),
        y: camera.y + halfHeight + margin,
      };
    default: // Left
      return {
        x: camera.x - halfWidth - margin,
        y: camera.y + randomSigned() * (halfHeight + margin),
      };
  }
};

export const createEnemyEntity = (
  config: EnemyConfig,
  x: number,
  y: number,
  aiKind: EnemyAiKind = config.aiKind,
  multiplier?: SpecialWaveStatMultiplier,
): EnemyEntity => {
  const hpScale = multiplier?.hp ?? 1;
  const speedScale = multiplier?.speed ?? 1;
  const damageScale = multiplier?.damage ?? 1;
  const maxHp = Math.max(1, Math.round(config.maxHp * hpScale));

  return {
    id: allocateEnemyId(),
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
    isAlive: true,
  };
};

export const spawnLineRush = (
  config: EnemyConfig,
  event: LineRushWaveEvent,
  direction: ResolvedLineRushDirection,
  camera: CameraState,
  enemies: EnemyEntity[],
): void => {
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

      const entity = createEnemyEntity(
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
};

export const spawnCircleSiege = (
  config: EnemyConfig,
  event: CircleSiegeWaveEvent,
  player: PlayerState,
  enemies: EnemyEntity[],
): void => {
  const count = Math.max(1, event.count);
  const radius = Math.max(
    120,
    event.patternParams?.radius ?? DEFAULT_CIRCLE_SIEGE_RADIUS,
  );

  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count;
    const spawnX = player.x + Math.cos(angle) * radius;
    const spawnY = player.y + Math.sin(angle) * radius;
    const entity = createEnemyEntity(
      config,
      spawnX,
      spawnY,
      "circle_siege",
      event.statMultiplier,
    );
    entity.facing = spawnX > player.x ? "left" : "right";
    enemies.push(entity);
  }
};

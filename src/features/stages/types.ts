import type { BgmKey } from "@/lib/asset-manifest";
import type { SpriteAnimationConfig } from "@/lib/sprite-types";

export type EnemyPlaceholderShape =
  | "circle"
  | "triangle"
  | "square"
  | "diamond"
  | "octagon";

export type EnemyVisualConfig = {
  placeholderColor: string;
  placeholderShape: EnemyPlaceholderShape;
  strokeColor?: string;
  spriteConfig?: SpriteAnimationConfig;
};

export type EnemyAiKind = "chase" | "line_rush" | "circle_siege";

export type EnemyConfig = {
  id: string;
  name: string;
  description: string;
  aiKind: EnemyAiKind;
  radius: number;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  xpValue: number;
  knockbackResistance: number;
  visual: EnemyVisualConfig;
};

export type NormalWaveSpawnEntry = {
  enemyId: string;
  weight: number;
};

export type NormalWavePhase = {
  startTime: number;
  endTime: number;
  spawnInterval: number;
  maxEnemies: number;
  spawnTable: readonly NormalWaveSpawnEntry[];
};

export type SpecialPatternType = "line_rush" | "circle_siege";

export type LineRushDirection =
  | "left_to_right"
  | "right_to_left"
  | "top_to_bottom"
  | "random";

export type SpecialWaveStatMultiplier = {
  hp?: number;
  speed?: number;
  damage?: number;
};

export type LineRushPatternParams = {
  direction?: LineRushDirection;
  rows?: number;
};

export type CircleSiegePatternParams = {
  radius?: number;
};

type SpecialWaveEventBase = {
  triggerTime: number;
  warningLeadTime: number;
  warningText: string;
  enemyId: string;
  count: number;
  statMultiplier?: SpecialWaveStatMultiplier;
};

export type LineRushWaveEvent = SpecialWaveEventBase & {
  pattern: "line_rush";
  patternParams?: LineRushPatternParams;
};

export type CircleSiegeWaveEvent = SpecialWaveEventBase & {
  pattern: "circle_siege";
  patternParams?: CircleSiegePatternParams;
};

export type SpecialWaveEvent = LineRushWaveEvent | CircleSiegeWaveEvent;

export type StageBackgroundVisualConfig = {
  tileUrls?: readonly string[];
  propUrls?: readonly string[];
  thumbnailUrl?: string;
  tileSize?: number;
};

export type StageConfig = {
  id: string;
  name: string;
  subtitle: string;
  durationSeconds: number;
  tileColors: readonly [string, string];
  backgroundVisual?: StageBackgroundVisualConfig;
  bgmKey?: BgmKey;
  normalWaves: readonly NormalWavePhase[];
  specialEvents: readonly SpecialWaveEvent[];
};

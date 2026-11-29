export type EnemySpriteAnimationKey = "idle" | "walk" | "special";

export type EnemySpriteAnimationTrack = {
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
};

export type EnemySpriteAnimationConfig = {
  sheetUrl: string;
  frameWidth: number;
  frameHeight: number;
  scale: number;
  animations: Record<EnemySpriteAnimationKey, EnemySpriteAnimationTrack>;
};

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
  spriteConfig?: EnemySpriteAnimationConfig;
};

export type EnemyConfig = {
  id: string;
  name: string;
  description: string;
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

export type SpecialWavePatternParams = {
  direction?: LineRushDirection;
  rows?: number;
  radius?: number;
};

export type SpecialWaveEvent = {
  triggerTime: number;
  warningLeadTime: number;
  warningText: string;
  pattern: SpecialPatternType;
  enemyId: string;
  count: number;
  statMultiplier?: SpecialWaveStatMultiplier;
  patternParams?: SpecialWavePatternParams;
};

export type StageConfig = {
  id: string;
  name: string;
  subtitle: string;
  durationSeconds: number;
  tileColors: readonly [string, string];
  normalWaves: readonly NormalWavePhase[];
  specialEvents: readonly SpecialWaveEvent[];
};

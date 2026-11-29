import type {
  CharacterConfig,
  CharacterPlaceholderShape,
  SpriteAnimationConfig,
} from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import type { SkillCategory } from "@/features/skills/types";
import type {
  EnemyPlaceholderShape,
  LineRushDirection,
  SpecialPatternType,
  StageConfig,
} from "@/features/stages/types";

export type Vec2 = {
  x: number;
  y: number;
};

export type EntityAnimState = "idle" | "walk" | "hit" | "special";

export type FacingDirection = "left" | "right";

export type RenderableShape = CharacterPlaceholderShape | EnemyPlaceholderShape;

export type RenderableEntityVisual = {
  placeholderColor: string;
  placeholderShape: RenderableShape;
  accentColor?: string;
  strokeColor?: string;
  spriteConfig?: SpriteAnimationConfig;
};

export type PlayerState = {
  characterId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  requiredXp: number;
  moveSpeed: number;
  attackPower: number;
  attackSpeed: number;
  critRate: number;
  critMultiplier: number;
  pickupRadius: number;
  invincibleTimer: number;
  hitFlashTimer: number;
  aimAngle: number;
  aimWorldX: number;
  aimWorldY: number;
  facing: FacingDirection;
  animState: EntityAnimState;
  animTimer: number;
  specialGauge: number;
  maxSpecialGauge: number;
  specialUses: number;
  tensionStacks: number;
  maxTensionStacks: number;
  tensionDecayTimer: number;
  tensionSinceLastKill: number;
  visual: RenderableEntityVisual;
};

export type EnemyAiKind = "chase" | "line_rush" | "circle_siege";

export type EnemyEntity = {
  id: number;
  configId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  contactDamage: number;
  xpValue: number;
  knockbackResistance: number;
  hitFlashTimer: number;
  facing: FacingDirection;
  animState: EntityAnimState;
  animTimer: number;
  aiKind: EnemyAiKind;
  fixedDirX?: number;
  fixedDirY?: number;
  visual: RenderableEntityVisual;
  alive: boolean;
};

export type ProjectileKind = "boomerang" | "orbit" | "homing" | "special_barrage";

export type ProjectileEntity = {
  id: number;
  weaponId: string;
  kind: ProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  damage: number;
  isCrit: boolean;
  age: number;
  maxLifetime: number;
  phase?: "outbound" | "returning";
  traveledDistance?: number;
  maxRange?: number;
  hitCooldownSeconds?: number;
  returnCatchRadius?: number;
  orbitIndex?: number;
  orbitCount?: number;
  orbitRadius?: number;
  orbitSpeedRadPerSec?: number;
  speed?: number;
  turnRateRadPerSec?: number;
  searchRadius?: number;
  hitCooldowns: Map<number, number>;
  color: string;
  accentColor: string;
  alive: boolean;
};

export type XpGemEntity = {
  id: number;
  x: number;
  y: number;
  value: number;
  radius: number;
  color: string;
  isMagnetized: boolean;
  alive: boolean;
};

export type DamageNumberEntity = {
  id: number;
  x: number;
  y: number;
  vy: number;
  value: number;
  isCrit: boolean;
  age: number;
  maxAge: number;
  alive: boolean;
};

export type ParticleEntity = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
  alive: boolean;
};

export type SpecialBarrageVariant = "tambourine" | "note";

export type SpecialBarrageStrikeEntity = {
  id: number;
  targetX: number;
  targetY: number;
  startY: number;
  impactRadius: number;
  damageMultiplier: number;
  knockbackForce: number;
  elapsedSeconds: number;
  telegraphSeconds: number;
  impactVisualSeconds: number;
  hasImpacted: boolean;
  variant: SpecialBarrageVariant;
  rotation: number;
  color: string;
  accentColor: string;
  alive: boolean;
};

export type CameraState = {
  x: number;
  y: number;
  viewportWidth: number;
  viewportHeight: number;
  shakeTimer: number;
  shakeDuration: number;
  shakeIntensity: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
};

export type InventorySlotSnapshot = {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  category: SkillCategory;
};

export type HudSnapshot = {
  hp: number;
  maxHp: number;
  xp: number;
  requiredXp: number;
  level: number;
  elapsedSeconds: number;
  durationSeconds: number;
  kills: number;
  weapons: readonly InventorySlotSnapshot[];
  passives: readonly InventorySlotSnapshot[];
  specialGauge: number;
  maxSpecialGauge: number;
  isSpecialReady: boolean;
  isSpecialActive: boolean;
  tensionStacks: number;
  maxTensionStacks: number;
  isPaused: boolean;
};

export type LevelUpChoiceItem = {
  id: string;
  kind: "weapon" | "passive" | "fallback";
  name: string;
  description: string;
  currentLevel: number;
  nextLevel: number;
  isNew: boolean;
};

export type LevelUpChoicePayload = {
  level: number;
  choices: readonly LevelUpChoiceItem[];
};

export type SpecialWarningPayload = {
  text: string;
  durationSeconds: number;
  pattern: SpecialPatternType;
};

export type ResolvedLineRushDirection = Exclude<LineRushDirection, "random">;

export type ActiveSpecialWarning = {
  id: number;
  pattern: SpecialPatternType;
  remainingSeconds: number;
  totalDurationSeconds: number;
  direction?: ResolvedLineRushDirection;
  rows?: number;
  radius?: number;
};

export type SpecialCutInPayload = {
  characterId: string;
  characterName: string;
  specialName: string;
  cutInText: string;
  durationSeconds: number;
};

export type RunResult = {
  stageId: string;
  characterId: string;
  cleared: boolean;
  survivalSeconds: number;
  kills: number;
  level: number;
  specialUses: number;
  weapons: readonly InventorySlotSnapshot[];
  passives: readonly InventorySlotSnapshot[];
};

export type GameEngineCallbacks = {
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onLevelUp?: (payload: LevelUpChoicePayload) => void;
  onSpecialWarning?: (payload: SpecialWarningPayload) => void;
  onSpecialCutIn?: (payload: SpecialCutInPayload) => void;
  onGameEnd?: (result: RunResult) => void;
  onPauseToggle?: () => void;
};

export type GameEngineConfig = {
  canvas: HTMLCanvasElement;
  character: CharacterConfig;
  stage: StageConfig;
  options: SaveOptions;
  callbacks?: GameEngineCallbacks;
};

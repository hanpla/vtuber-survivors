import type {
  CharacterConfig,
  CharacterPlaceholderShape,
} from "@/features/characters/types";
import type { SaveOptions } from "@/features/save/types";
import type {
  ProjectileVisualKey,
  SkillSlotSnapshot,
  WeaponBehaviorKind,
} from "@/features/skills/types";
import type {
  EnemyAiKind,
  EnemyPlaceholderShape,
  LineRushDirection,
  SpecialPatternType,
  StageConfig,
} from "@/features/stages/types";
import type { XpGemTier } from "@/lib/asset-manifest";
import type { SpriteAnimationConfig } from "@/lib/sprite-types";

export type { EnemyAiKind };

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
  isAlive: boolean;
};

export type ProjectileKind = WeaponBehaviorKind;

export type ProjectileTrailSample = {
  x: number;
  y: number;
  rotation: number;
};

export type ProjectileEntity = {
  id: number;
  weaponId: string;
  kind: ProjectileKind;
  visualKey: ProjectileVisualKey;
  spriteUrl?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  damage: number;
  isCrit: boolean;
  knockbackImpulse: number;
  rollDamageOnHit?: boolean;
  destroyOnHit?: boolean;
  age: number;
  maxLifetime: number;
  phase?: "outbound" | "returning";
  traveledDistance?: number;
  maxRange?: number;
  hitCooldownSeconds?: number;
  returnCatchRadius?: number;
  launchSpeed?: number;
  minOutboundSpeed?: number;
  returnAccel?: number;
  maxReturnSpeed?: number;
  spinRadPerSec?: number;
  trail?: ProjectileTrailSample[];
  trailHead?: number;
  trailCount?: number;
  trailTimer?: number;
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
  isAlive: boolean;
};

export type XpGemEntity = {
  id: number;
  x: number;
  y: number;
  value: number;
  tier: XpGemTier;
  radius: number;
  color: string;
  isMagnetized: boolean;
  isAlive: boolean;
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
  isAlive: boolean;
};

export type ParticleShape = "square" | "spark" | "ring" | "note";

export type ParticleEntity = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  shape?: ParticleShape;
  drag?: number;
  age: number;
  maxAge: number;
  isAlive: boolean;
};

export type SpecialBarrageVariant = "tambourine" | "note";

export type SpecialBarrageStrikeEntity = {
  id: number;
  targetX: number;
  targetY: number;
  startY: number;
  impactRadius: number;
  baseDamage: number;
  knockbackForce: number;
  elapsedSeconds: number;
  telegraphSeconds: number;
  impactVisualSeconds: number;
  hasImpacted: boolean;
  variant: SpecialBarrageVariant;
  spriteUrl?: string;
  rotation: number;
  color: string;
  accentColor: string;
  isAlive: boolean;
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

export type HudSnapshot = {
  hp: number;
  maxHp: number;
  xp: number;
  requiredXp: number;
  level: number;
  elapsedSeconds: number;
  durationSeconds: number;
  kills: number;
  weapons: readonly SkillSlotSnapshot[];
  passives: readonly SkillSlotSnapshot[];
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

type ActiveSpecialWarningBase = {
  id: number;
  remainingSeconds: number;
  totalDurationSeconds: number;
};

export type ActiveSpecialWarning =
  | (ActiveSpecialWarningBase & {
      pattern: "line_rush";
      direction: ResolvedLineRushDirection;
      rows?: number;
    })
  | (ActiveSpecialWarningBase & {
      pattern: "circle_siege";
      radius: number;
    });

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
  isCleared: boolean;
  survivalSeconds: number;
  kills: number;
  level: number;
  specialUses: number;
  weapons: readonly SkillSlotSnapshot[];
  passives: readonly SkillSlotSnapshot[];
};

export type GameAudioEvent =
  | "throw"
  | "hit"
  | "crit"
  | "kill"
  | "xp"
  | "level_up"
  | "warning"
  | "special_cutin"
  | "barrage_impact"
  | "player_hit";

export type GameEngineCallbacks = {
  onHudUpdate?: (snapshot: HudSnapshot) => void;
  onLevelUp?: (payload: LevelUpChoicePayload) => void;
  onSpecialWarning?: (payload: SpecialWarningPayload | null) => void;
  onSpecialCutIn?: (payload: SpecialCutInPayload | null) => void;
  onAudioEvent?: (event: GameAudioEvent) => void;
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

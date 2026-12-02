export type SkillCategory = "signature" | "common";

export type SkillSlotSnapshot = {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  category: SkillCategory;
};

export type WeaponBehaviorKind = "boomerang" | "orbit" | "homing";

export type ProjectileVisualKey =
  | "boomerang_tambourine"
  | "orbit_orb"
  | "homing_note";

export type SkillIconVisual = {
  color: string;
  accentColor: string;
  label: string;
  imageUrl?: string;
};

export type BoomerangWeaponLevelSpec = {
  level: number;
  damage: number;
  projectileCount: number;
  cooldownSeconds: number;
  range: number;
  sizeMultiplier: number;
  spreadDegrees: number;
  description: string;
};

export type OrbitWeaponLevelSpec = {
  level: number;
  damage: number;
  orbCount: number;
  orbitSpeedRadPerSec: number;
  orbitRadius: number;
  sizeMultiplier: number;
  description: string;
};

export type HomingWeaponLevelSpec = {
  level: number;
  damage: number;
  projectileCount: number;
  cooldownSeconds: number;
  projectileSpeed: number;
  sizeMultiplier: number;
  description: string;
};

type WeaponConfigBase = {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  icon: SkillIconVisual;
  projectileVisual: ProjectileVisualKey;
  projectileSpriteUrl?: string;
  knockbackImpulse: number;
};

export type BoomerangWeaponConfig = WeaponConfigBase & {
  kind: "boomerang";
  hasInfinitePierce: true;
  hitCooldownSeconds: number;
  returnCatchRadius: number;
  maxLifetimeSeconds: number;
  projectileRadius: number;
  launchSpeed: number;
  minOutboundSpeed: number;
  returnAccel: number;
  maxReturnSpeed: number;
  spinRadPerSec: number;
  levels: readonly BoomerangWeaponLevelSpec[];
};

export type OrbitWeaponConfig = WeaponConfigBase & {
  kind: "orbit";
  hitCooldownSeconds: number;
  orbRadius: number;
  levels: readonly OrbitWeaponLevelSpec[];
};

export type HomingWeaponConfig = WeaponConfigBase & {
  kind: "homing";
  maxLifetimeSeconds: number;
  turnRateRadPerSec: number;
  searchRadius: number;
  projectileRadius: number;
  levels: readonly HomingWeaponLevelSpec[];
};

export type WeaponConfig =
  | BoomerangWeaponConfig
  | OrbitWeaponConfig
  | HomingWeaponConfig;

export type TensionStackRules = {
  maxStacks: number;
  maxStacksPerLevel?: number;
  attackSpeedBonusPerStack: number;
  attackSpeedBonusPerStackPerLevel?: number;
  moveSpeedBonusPerStack: number;
  moveSpeedBonusPerStackPerLevel?: number;
  decayDelaySeconds: number;
  decayIntervalSeconds: number;
  auraColor: string;
};

export type PassiveSpecialEffect = {
  kind: "tension_stack";
  rules: TensionStackRules;
};

export type PassiveStatModifierPerLevel = {
  attackPowerPerLevel?: number;
  moveSpeedPerLevel?: number;
  maxHpPerLevel?: number;
  healOnUpgrade?: number;
  attackSpeedPerLevel?: number;
  critRatePerLevel?: number;
  critMultiplierPerLevel?: number;
  pickupRadiusPerLevel?: number;
};

export type PassiveConfig = {
  id: string;
  name: string;
  description: string;
  category: SkillCategory;
  maxLevel: number;
  icon: SkillIconVisual;
  levelUpSummary: string;
  specialEffect?: PassiveSpecialEffect;
  modifiers?: PassiveStatModifierPerLevel;
};

export type SpecialBarrageConfig = {
  durationSeconds: number;
  intervalSeconds: number;
  targetScatterRadius: number;
  telegraphSeconds: number;
  impactRadius: number;
  baseDamage: number;
  knockbackForce: number;
  projectileSpriteUrl?: string;
  noteSpriteUrl?: string;
};

type SpecialConfigBase = {
  id: string;
  name: string;
  description: string;
  icon: SkillIconVisual;
  maxGauge: number;
  chargePerSecond: number;
  chargePerKill: number;
  invincibleSeconds: number;
  cutInDurationSeconds: number;
  cutInTimeScale: number;
  cutInText: string;
};

export type BarrageSpecialConfig = SpecialConfigBase & {
  kind: "barrage";
  barrage: SpecialBarrageConfig;
};

export type SpecialConfig = BarrageSpecialConfig;

export type FallbackBonusEffect =
  | { kind: "heal"; amount: number }
  | { kind: "attack_power"; bonus: number };

export type FallbackBonusCardConfig = {
  id: string;
  name: string;
  description: string;
  icon: SkillIconVisual;
  effect: FallbackBonusEffect;
};

export type SpriteAnimationKey = "idle" | "walk" | "special";

export type SpriteAnimationTrack = {
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
};

export type SpriteAnimationConfig = {
  sheetUrl: string;
  frameWidth: number;
  frameHeight: number;
  scale: number;
  animations: Record<SpriteAnimationKey, SpriteAnimationTrack>;
};

export type CharacterPlaceholderShape = "circle" | "square" | "diamond";

export type CharacterVisualConfig = {
  placeholderColor: string;
  placeholderShape: CharacterPlaceholderShape;
  accentColor: string;
  spriteConfig?: SpriteAnimationConfig;
};

export type CharacterBaseStats = {
  maxHp: number;
  moveSpeed: number;
  attackPower: number;
  attackSpeed: number;
  critRate: number;
  critMultiplier: number;
  pickupRadius: number;
};

export type CharacterConfig = {
  id: string;
  name: string;
  title: string;
  description: string;
  unlocked: boolean;
  visual: CharacterVisualConfig;
  baseStats: CharacterBaseStats;
  signatureWeaponId: string;
  signaturePassiveId: string;
  specialId: string;
};

export type UnlockedCharacterSlot = {
  kind: "unlocked";
  slotIndex: number;
  character: CharacterConfig;
};

export type LockedCharacterSlot = {
  kind: "locked";
  slotIndex: number;
  label: string;
  hint: string;
};

export type CharacterSlot = UnlockedCharacterSlot | LockedCharacterSlot;

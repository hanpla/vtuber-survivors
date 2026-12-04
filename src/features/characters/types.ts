import type { SpriteAnimationConfig } from "@/lib/sprite-types";

export type CharacterPlaceholderShape = "circle" | "square" | "diamond";

export type CharacterVisualConfig = {
  placeholderColor: string;
  placeholderShape: CharacterPlaceholderShape;
  accentColor: string;
  spriteConfig?: SpriteAnimationConfig;
  portraitUrl?: string;
  cutInUrl?: string;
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
  description?: string;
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

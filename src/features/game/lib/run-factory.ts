import type { CharacterConfig } from "@/features/characters/types";
import {
  getPassiveById,
  getSpecialById,
  getWeaponById,
  getWeaponMaxLevel,
} from "@/features/skills/registry";
import type { SkillSlotSnapshot } from "@/features/skills/types";

import type { PlayerState } from "../types";
import { computeRequiredXp } from "./xp-system";

const PLAYER_DEFAULT_RADIUS = 16;
const DEFAULT_MAX_SPECIAL_GAUGE = 100;
const DEFAULT_MAX_TENSION_STACKS = 20;

export const createInitialPlayer = (character: CharacterConfig): PlayerState => {
  const special = getSpecialById(character.specialId);
  const signaturePassive = getPassiveById(character.signaturePassiveId);

  return {
    characterId: character.id,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: PLAYER_DEFAULT_RADIUS,
    hp: character.baseStats.maxHp,
    maxHp: character.baseStats.maxHp,
    level: 1,
    xp: 0,
    requiredXp: computeRequiredXp(1),
    moveSpeed: character.baseStats.moveSpeed,
    attackPower: character.baseStats.attackPower,
    attackSpeed: character.baseStats.attackSpeed,
    critRate: character.baseStats.critRate,
    critMultiplier: character.baseStats.critMultiplier,
    pickupRadius: character.baseStats.pickupRadius,
    invincibleTimer: 0,
    hitFlashTimer: 0,
    aimAngle: 0,
    aimWorldX: 80,
    aimWorldY: 0,
    facing: "right",
    animState: "idle",
    animTimer: 0,
    specialGauge: 0,
    maxSpecialGauge: special?.maxGauge ?? DEFAULT_MAX_SPECIAL_GAUGE,
    specialUses: 0,
    tensionStacks: 0,
    maxTensionStacks:
      signaturePassive?.specialEffect?.kind === "tension_stack"
        ? signaturePassive.specialEffect.rules.maxStacks
        : DEFAULT_MAX_TENSION_STACKS,
    tensionDecayTimer: 0,
    tensionSinceLastKill: 0,
    visual: {
      placeholderColor: character.visual.placeholderColor,
      placeholderShape: character.visual.placeholderShape,
      accentColor: character.visual.accentColor,
      spriteConfig: character.visual.spriteConfig,
    },
  };
};

export const createInitialWeapons = (
  character: CharacterConfig,
): SkillSlotSnapshot[] => {
  const signatureWeapon = getWeaponById(character.signatureWeaponId);
  if (signatureWeapon === undefined) {
    return [];
  }

  return [
    {
      id: signatureWeapon.id,
      name: signatureWeapon.name,
      level: 1,
      maxLevel: getWeaponMaxLevel(signatureWeapon),
      category: signatureWeapon.category,
    },
  ];
};

export const createInitialPassives = (
  character: CharacterConfig,
): SkillSlotSnapshot[] => {
  const signaturePassive = getPassiveById(character.signaturePassiveId);
  if (signaturePassive === undefined) {
    return [];
  }

  return [
    {
      id: signaturePassive.id,
      name: signaturePassive.name,
      level: 1,
      maxLevel: signaturePassive.maxLevel,
      category: signaturePassive.category,
    },
  ];
};

export const cloneSkillSlots = (
  slots: readonly SkillSlotSnapshot[],
): SkillSlotSnapshot[] => slots.map((slot) => ({ ...slot }));

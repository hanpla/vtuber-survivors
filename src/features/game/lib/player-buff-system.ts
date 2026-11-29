import { getPassiveById } from "@/features/skills/registry";
import type {
  SkillSlotSnapshot,
  TensionStackRules,
} from "@/features/skills/types";

import type { PlayerState } from "../types";

export const resolveTensionRulesForLevel = (
  rules: TensionStackRules,
  level: number,
): TensionStackRules => {
  const extraLevels = Math.max(0, level - 1);
  if (extraLevels === 0) {
    return rules;
  }

  return {
    ...rules,
    maxStacks: Math.max(
      1,
      Math.round(rules.maxStacks + (rules.maxStacksPerLevel ?? 0) * extraLevels),
    ),
    attackSpeedBonusPerStack:
      rules.attackSpeedBonusPerStack +
      (rules.attackSpeedBonusPerStackPerLevel ?? 0) * extraLevels,
    moveSpeedBonusPerStack:
      rules.moveSpeedBonusPerStack +
      (rules.moveSpeedBonusPerStackPerLevel ?? 0) * extraLevels,
  };
};

export const findTensionRules = (
  passives: readonly SkillSlotSnapshot[],
): TensionStackRules | null => {
  for (const slot of passives) {
    const config = getPassiveById(slot.id);
    if (config?.specialEffect?.kind === "tension_stack") {
      return resolveTensionRulesForLevel(config.specialEffect.rules, slot.level);
    }
  }
  return null;
};

export const computeEffectiveMoveSpeed = (
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): number => {
  const tensionBonus =
    tensionRules !== null
      ? player.tensionStacks * tensionRules.moveSpeedBonusPerStack
      : 0;
  return player.moveSpeed * (1 + tensionBonus);
};

export const computeEffectiveAttackSpeed = (
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): number => {
  const tensionBonus =
    tensionRules !== null
      ? player.tensionStacks * tensionRules.attackSpeedBonusPerStack
      : 0;
  return player.attackSpeed * (1 + tensionBonus);
};

export const applyKillToTension = (
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): void => {
  if (tensionRules === null) {
    return;
  }

  player.tensionStacks = Math.min(
    tensionRules.maxStacks,
    player.tensionStacks + 1,
  );
  player.tensionSinceLastKill = 0;
  player.tensionDecayTimer = 0;
};

export const updateTensionDecay = (
  dt: number,
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): void => {
  if (tensionRules === null || player.tensionStacks <= 0) {
    player.tensionSinceLastKill = 0;
    player.tensionDecayTimer = 0;
    return;
  }

  player.tensionSinceLastKill += dt;
  if (player.tensionSinceLastKill < tensionRules.decayDelaySeconds) {
    return;
  }

  player.tensionDecayTimer += dt;
  while (
    player.tensionDecayTimer >= tensionRules.decayIntervalSeconds &&
    player.tensionStacks > 0
  ) {
    player.tensionDecayTimer -= tensionRules.decayIntervalSeconds;
    player.tensionStacks -= 1;
  }
};

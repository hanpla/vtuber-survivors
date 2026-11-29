import type { CharacterBaseStats } from "@/features/characters/types";
import { getPassiveById } from "@/features/skills/registry";
import type { SkillSlotSnapshot } from "@/features/skills/types";

import type { PlayerState } from "../types";
import { clamp01 } from "./math";

export const recomputePlayerStats = (
  player: PlayerState,
  baseStats: CharacterBaseStats,
  passives: readonly SkillSlotSnapshot[],
  bonusAttackPower = 0,
): void => {
  let attackPowerBonus = bonusAttackPower;
  let moveSpeedBonus = 0;
  let attackSpeedBonus = 0;
  let maxHpBonus = 0;
  let critRateBonus = 0;
  let critMultiplierBonus = 0;
  let pickupRadiusBonus = 0;

  for (const slot of passives) {
    const config = getPassiveById(slot.id);
    const modifiers = config?.modifiers;
    if (modifiers === undefined) {
      continue;
    }

    if (modifiers.attackPowerPerLevel !== undefined) {
      attackPowerBonus += modifiers.attackPowerPerLevel * slot.level;
    }
    if (modifiers.moveSpeedPerLevel !== undefined) {
      moveSpeedBonus += modifiers.moveSpeedPerLevel * slot.level;
    }
    if (modifiers.attackSpeedPerLevel !== undefined) {
      attackSpeedBonus += modifiers.attackSpeedPerLevel * slot.level;
    }
    if (modifiers.maxHpPerLevel !== undefined) {
      maxHpBonus += modifiers.maxHpPerLevel * slot.level;
    }
    if (modifiers.critRatePerLevel !== undefined) {
      critRateBonus += modifiers.critRatePerLevel * slot.level;
    }
    if (modifiers.critMultiplierPerLevel !== undefined) {
      critMultiplierBonus += modifiers.critMultiplierPerLevel * slot.level;
    }
    if (modifiers.pickupRadiusPerLevel !== undefined) {
      pickupRadiusBonus += modifiers.pickupRadiusPerLevel * slot.level;
    }
  }

  player.attackPower = baseStats.attackPower * (1 + attackPowerBonus);
  player.moveSpeed = baseStats.moveSpeed * (1 + moveSpeedBonus);
  player.attackSpeed = baseStats.attackSpeed * (1 + attackSpeedBonus);
  player.maxHp = Math.max(1, Math.round(baseStats.maxHp + maxHpBonus));
  player.hp = Math.min(player.maxHp, player.hp);
  player.critRate = clamp01(baseStats.critRate + critRateBonus);
  player.critMultiplier = Math.max(
    1,
    baseStats.critMultiplier + critMultiplierBonus,
  );
  player.pickupRadius = Math.max(
    10,
    Math.round(baseStats.pickupRadius + pickupRadiusBonus),
  );
};

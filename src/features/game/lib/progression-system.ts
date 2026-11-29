import type { CharacterBaseStats } from "@/features/characters/types";
import {
  BONUS_CARD_POOL,
  COMMON_PASSIVE_POOL,
  COMMON_WEAPON_POOL,
  getPassiveById,
  getWeaponById,
  getWeaponMaxLevel,
} from "@/features/skills/registry";
import type { SkillSlotSnapshot } from "@/features/skills/types";

import { MAX_PASSIVE_SLOTS, MAX_WEAPON_SLOTS } from "../constants";
import type { LevelUpChoiceItem, PlayerState } from "../types";
import { recomputePlayerStats } from "./stat-calculator";

const LEVEL_UP_CHOICE_COUNT = 3;

const shuffleInPlace = <T>(items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const current = items[i];
    const swap = items[j];
    if (current !== undefined && swap !== undefined) {
      items[i] = swap;
      items[j] = current;
    }
  }
  return items;
};

export class ProgressionSystem {
  private bonusAttackPower = 0;

  public reset(): void {
    this.bonusAttackPower = 0;
  }

  public recomputeStats(
    player: PlayerState,
    baseStats: CharacterBaseStats,
    passives: readonly SkillSlotSnapshot[],
  ): void {
    recomputePlayerStats(player, baseStats, passives, this.bonusAttackPower);
  }

  public generateChoices(
    weapons: readonly SkillSlotSnapshot[],
    passives: readonly SkillSlotSnapshot[],
  ): LevelUpChoiceItem[] {
    const candidates: LevelUpChoiceItem[] = [];
    const ownedWeaponIds = new Set(weapons.map((slot) => slot.id));
    const ownedPassiveIds = new Set(passives.map((slot) => slot.id));

    // 1. Owned weapons that can still level up
    for (const slot of weapons) {
      if (slot.level >= slot.maxLevel) {
        continue;
      }
      const config = getWeaponById(slot.id);
      if (config === undefined) {
        continue;
      }
      const nextLevel = slot.level + 1;
      const levelSpec = config.levels[nextLevel - 1];
      candidates.push({
        id: config.id,
        kind: "weapon",
        name: config.name,
        description: levelSpec?.description ?? config.description,
        currentLevel: slot.level,
        nextLevel,
        isNew: false,
      });
    }

    // 2. Unowned common weapons if weapon slot capacity allows
    if (weapons.length < MAX_WEAPON_SLOTS) {
      for (const config of COMMON_WEAPON_POOL) {
        if (ownedWeaponIds.has(config.id)) {
          continue;
        }
        const firstSpec = config.levels[0];
        candidates.push({
          id: config.id,
          kind: "weapon",
          name: config.name,
          description: firstSpec?.description ?? config.description,
          currentLevel: 0,
          nextLevel: 1,
          isNew: true,
        });
      }
    }

    // 3. Owned passives that can still level up
    for (const slot of passives) {
      if (slot.level >= slot.maxLevel) {
        continue;
      }
      const config = getPassiveById(slot.id);
      if (config === undefined) {
        continue;
      }
      candidates.push({
        id: config.id,
        kind: "passive",
        name: config.name,
        description: config.levelUpSummary,
        currentLevel: slot.level,
        nextLevel: slot.level + 1,
        isNew: false,
      });
    }

    // 4. Unowned common passives if passive slot capacity allows
    if (passives.length < MAX_PASSIVE_SLOTS) {
      for (const config of COMMON_PASSIVE_POOL) {
        if (ownedPassiveIds.has(config.id)) {
          continue;
        }
        candidates.push({
          id: config.id,
          kind: "passive",
          name: config.name,
          description: config.levelUpSummary,
          currentLevel: 0,
          nextLevel: 1,
          isNew: true,
        });
      }
    }

    shuffleInPlace(candidates);
    const selected = candidates.slice(0, LEVEL_UP_CHOICE_COUNT);

    // 5. Fill remaining slots with fallback bonus cards when fewer than 3 candidates exist
    if (selected.length < LEVEL_UP_CHOICE_COUNT) {
      const usedIds = new Set(selected.map((item) => item.id));
      for (const bonus of BONUS_CARD_POOL) {
        if (selected.length >= LEVEL_UP_CHOICE_COUNT) {
          break;
        }
        if (usedIds.has(bonus.id)) {
          continue;
        }
        selected.push({
          id: bonus.id,
          kind: "fallback",
          name: bonus.name,
          description: bonus.description,
          currentLevel: 0,
          nextLevel: 1,
          isNew: false,
        });
        usedIds.add(bonus.id);
      }
    }

    return selected;
  }

  public applyChoice(
    choice: LevelUpChoiceItem,
    player: PlayerState,
    baseStats: CharacterBaseStats,
    weapons: SkillSlotSnapshot[],
    passives: SkillSlotSnapshot[],
  ): void {
    if (choice.kind === "weapon") {
      const existing = weapons.find((slot) => slot.id === choice.id);
      if (existing !== undefined) {
        existing.level = Math.min(existing.maxLevel, existing.level + 1);
        return;
      }

      const config = getWeaponById(choice.id);
      if (config !== undefined && weapons.length < MAX_WEAPON_SLOTS) {
        weapons.push({
          id: config.id,
          name: config.name,
          level: 1,
          maxLevel: getWeaponMaxLevel(config),
          category: config.category,
        });
      }
      return;
    }

    if (choice.kind === "passive") {
      const existing = passives.find((slot) => slot.id === choice.id);
      const config = getPassiveById(choice.id);

      if (existing !== undefined) {
        existing.level = Math.min(existing.maxLevel, existing.level + 1);
      } else if (config !== undefined && passives.length < MAX_PASSIVE_SLOTS) {
        passives.push({
          id: config.id,
          name: config.name,
          level: 1,
          maxLevel: config.maxLevel,
          category: config.category,
        });
      }

      this.recomputeStats(player, baseStats, passives);

      const healOnUpgrade = config?.modifiers?.healOnUpgrade ?? 0;
      if (healOnUpgrade > 0) {
        player.hp = Math.min(player.maxHp, player.hp + healOnUpgrade);
      }
      return;
    }

    // Fallback bonus card
    const bonusCard = BONUS_CARD_POOL.find((card) => card.id === choice.id);
    if (bonusCard === undefined) {
      return;
    }

    if (bonusCard.effect.kind === "heal") {
      player.hp = Math.min(player.maxHp, player.hp + bonusCard.effect.amount);
    } else if (bonusCard.effect.kind === "attack_power") {
      this.bonusAttackPower += bonusCard.effect.bonus;
      this.recomputeStats(player, baseStats, passives);
    }
  }
}

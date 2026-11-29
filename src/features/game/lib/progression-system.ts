import type { CharacterBaseStats } from "@/features/characters/types";
import {
  BONUS_CARD_POOL,
  COMMON_PASSIVE_POOL,
  COMMON_WEAPON_POOL,
  getPassiveById,
  getWeaponById,
} from "@/features/skills/registry";
import type { SkillSlotSnapshot } from "@/features/skills/types";

import { MAX_PASSIVE_SLOTS, MAX_WEAPON_SLOTS } from "../constants";
import type {
  LevelUpChoiceItem,
  PlayerState,
  XpGemEntity,
} from "../types";
import { distanceSq, randomSigned } from "./math";

const LEVEL_UP_CHOICE_COUNT = 3;
const XP_MAGNET_SPEED = 480;
const XP_GEM_SCATTER_RADIUS = 8;
const XP_GEM_PICKUP_PADDING = 4;
const MAX_XP_GEMS = 250;

export const computeRequiredXp = (level: number): number => {
  const step = Math.max(0, level - 1);
  return 30 + step * 25 + step * step * 4;
};

const resolveXpGemAppearance = (
  value: number,
): { radius: number; color: string } => {
  if (value >= 25) {
    return { radius: 7, color: "#C77DFF" };
  }
  if (value >= 14) {
    return { radius: 6, color: "#80ED99" };
  }
  return { radius: 5, color: "#4CC9F0" };
};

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
  private nextGemId = 1;
  private bonusAttackPower = 0;

  public reset(): void {
    this.nextGemId = 1;
    this.bonusAttackPower = 0;
  }

  public spawnXpGem(
    xpGems: XpGemEntity[],
    x: number,
    y: number,
    value: number,
  ): void {
    if (value <= 0) {
      return;
    }

    // Merge into nearest unmagnetized gem when at cap so gem count stays bounded with zero XP loss
    if (xpGems.length >= MAX_XP_GEMS) {
      let nearest: XpGemEntity | null = null;
      let nearestDistSq = Number.POSITIVE_INFINITY;
      for (let i = 0; i < xpGems.length; i += 1) {
        const candidate = xpGems[i];
        if (candidate === undefined || !candidate.alive || candidate.isMagnetized) {
          continue;
        }
        const distSq = distanceSq(candidate.x, candidate.y, x, y);
        if (distSq < nearestDistSq) {
          nearestDistSq = distSq;
          nearest = candidate;
        }
      }
      if (nearest !== null) {
        nearest.value += value;
        const updatedAppearance = resolveXpGemAppearance(nearest.value);
        nearest.radius = updatedAppearance.radius;
        nearest.color = updatedAppearance.color;
        return;
      }
    }

    const appearance = resolveXpGemAppearance(value);
    const scatterX = randomSigned() * XP_GEM_SCATTER_RADIUS;
    const scatterY = randomSigned() * XP_GEM_SCATTER_RADIUS;

    xpGems.push({
      id: this.allocateGemId(),
      x: x + scatterX,
      y: y + scatterY,
      value,
      radius: appearance.radius,
      color: appearance.color,
      isMagnetized: false,
      alive: true,
    });
  }

  public updateXpGems(
    dt: number,
    player: PlayerState,
    xpGems: XpGemEntity[],
  ): number {
    let gainedLevels = 0;
    const pickupRadiusSq = player.pickupRadius * player.pickupRadius;

    for (const gem of xpGems) {
      if (!gem.alive) {
        continue;
      }

      const dx = player.x - gem.x;
      const dy = player.y - gem.y;
      const distSq = dx * dx + dy * dy;

      if (!gem.isMagnetized && distSq <= pickupRadiusSq) {
        gem.isMagnetized = true;
      }

      if (!gem.isMagnetized) {
        continue;
      }

      const dist = Math.sqrt(distSq);
      const collectDist = Math.max(
        18,
        player.radius + gem.radius + XP_GEM_PICKUP_PADDING,
      );
      const step = XP_MAGNET_SPEED * dt;

      if (dist <= collectDist || dist <= step) {
        gem.alive = false;
        player.xp += gem.value;

        while (player.xp >= player.requiredXp) {
          player.xp -= player.requiredXp;
          player.level += 1;
          player.requiredXp = computeRequiredXp(player.level);
          gainedLevels += 1;
        }
        continue;
      }

      gem.x += (dx / dist) * step;
      gem.y += (dy / dist) * step;
    }

    return gainedLevels;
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
          maxLevel: config.maxLevel,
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

      this.recomputePlayerStats(player, baseStats, passives);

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
      this.recomputePlayerStats(player, baseStats, passives);
    }
  }

  public recomputePlayerStats(
    player: PlayerState,
    baseStats: CharacterBaseStats,
    passives: readonly SkillSlotSnapshot[],
  ): void {
    let attackPowerBonus = this.bonusAttackPower;
    let moveSpeedBonus = 0;
    let attackSpeedBonus = 0;
    let maxHpBonus = 0;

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
    }

    player.attackPower = baseStats.attackPower * (1 + attackPowerBonus);
    player.moveSpeed = baseStats.moveSpeed * (1 + moveSpeedBonus);
    player.attackSpeed = baseStats.attackSpeed * (1 + attackSpeedBonus);
    player.maxHp = Math.max(1, Math.round(baseStats.maxHp + maxHpBonus));
    player.hp = Math.min(player.maxHp, player.hp);
  }

  private allocateGemId(): number {
    const id = this.nextGemId;
    this.nextGemId += 1;
    return id;
  }
}

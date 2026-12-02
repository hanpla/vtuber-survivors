import type { XpGemTier } from "@/lib/asset-manifest";

import type { PlayerState, XpGemEntity } from "../types";
import { distanceSq, randomSigned } from "./math";

const XP_MAGNET_SPEED = 480;
const XP_GEM_SCATTER_RADIUS = 8;
const XP_GEM_PICKUP_PADDING = 4;
const MAX_XP_GEMS = 250;

let nextGemId = 1;

const allocateGemId = (): number => {
  const id = nextGemId;
  nextGemId += 1;
  return id;
};

export const resetXpGemIds = (): void => {
  nextGemId = 1;
};

export const computeRequiredXp = (level: number): number => {
  const step = Math.max(0, level - 1);
  return 30 + step * 25 + step * step * 4;
};

const resolveXpGemAppearance = (
  value: number,
): { tier: XpGemTier; radius: number; color: string } => {
  if (value >= 25) {
    return { tier: "large", radius: 7, color: "#FFD166" };
  }
  if (value >= 14) {
    return { tier: "medium", radius: 6, color: "#45E695" };
  }
  return { tier: "small", radius: 5, color: "#4CC9F0" };
};

export const spawnXpGem = (
  xpGems: XpGemEntity[],
  x: number,
  y: number,
  value: number,
): void => {
  if (value <= 0) {
    return;
  }

  // Merge into nearest unmagnetized gem when at cap so gem count stays bounded with zero XP loss
  if (xpGems.length >= MAX_XP_GEMS) {
    let nearest: XpGemEntity | null = null;
    let nearestDistSq = Number.POSITIVE_INFINITY;
    for (let i = 0; i < xpGems.length; i += 1) {
      const candidate = xpGems[i];
      if (candidate === undefined || !candidate.isAlive || candidate.isMagnetized) {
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
      nearest.tier = updatedAppearance.tier;
      nearest.radius = updatedAppearance.radius;
      nearest.color = updatedAppearance.color;
      return;
    }
  }

  const appearance = resolveXpGemAppearance(value);
  xpGems.push({
    id: allocateGemId(),
    x: x + randomSigned() * XP_GEM_SCATTER_RADIUS,
    y: y + randomSigned() * XP_GEM_SCATTER_RADIUS,
    value,
    tier: appearance.tier,
    radius: appearance.radius,
    color: appearance.color,
    isMagnetized: false,
    isAlive: true,
  });
};

export const updateXpGems = (
  dt: number,
  player: PlayerState,
  xpGems: XpGemEntity[],
  onGemCollected?: () => void,
): number => {
  let gainedLevels = 0;
  const pickupRadiusSq = player.pickupRadius * player.pickupRadius;

  for (const gem of xpGems) {
    if (!gem.isAlive) {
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
      gem.isAlive = false;
      player.xp += gem.value;
      onGemCollected?.();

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
};

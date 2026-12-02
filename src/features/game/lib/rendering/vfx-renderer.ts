import { XP_GEM_SPRITE_PATHS } from "@/lib/asset-manifest";

import type {
  DamageNumberEntity,
  ParticleEntity,
  XpGemEntity,
} from "../../types";
import type { ViewportBounds } from "./canvas-helpers";
import {
  drawDiamond,
  isInViewport,
  PIXEL_OUTLINE_COLOR,
  projectToScreenX,
  projectToScreenY,
} from "./canvas-helpers";
import type { SpriteCache } from "./sprite-cache";

export const ENTITY_SHADOW_COLOR = "rgba(13, 15, 20, 0.45)";

const XP_GEM_DRAW_SIZE = 16;
const DAMAGE_VIGNETTE_MAX_ALPHA = 0.34;
const DAMAGE_VIGNETTE_EDGE_RATIO = 0.16;

export const drawEntityShadowPath = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radius: number,
): void => {
  const shadowWidth = Math.round(radius * 1.6);
  const shadowHeight = Math.max(6, Math.round(radius * 0.55));
  const shadowY = Math.round(screenY + radius - 2);

  ctx.beginPath();
  ctx.ellipse(
    screenX,
    shadowY,
    Math.round(shadowWidth * 0.5),
    Math.round(shadowHeight * 0.5),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
};

export const renderEntityShadow = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radius: number,
): void => {
  ctx.save();
  ctx.fillStyle = ENTITY_SHADOW_COLOR;
  drawEntityShadowPath(ctx, screenX, screenY, radius);
  ctx.restore();
};

export const renderTensionAura = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  playerRadius: number,
  elapsedSeconds: number,
  auraColor: string,
): void => {
  const pulse = Math.sin(elapsedSeconds * 7) * 3;
  const outerRadius = Math.round(playerRadius + 15 + pulse);
  const innerRadius = Math.round(playerRadius + 9 + pulse * 0.5);

  ctx.save();
  ctx.strokeStyle = auraColor;

  ctx.globalAlpha = 0.22;
  ctx.fillStyle = auraColor;
  ctx.beginPath();
  ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Four orbiting pixel sparkles around the tension MAX ring
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#FFF3B0";
  for (let i = 0; i < 4; i += 1) {
    const angle = elapsedSeconds * 2.8 + (Math.PI * 0.5 * i);
    const sx = Math.round(screenX + Math.cos(angle) * (outerRadius + 2));
    const sy = Math.round(screenY + Math.sin(angle) * (outerRadius + 2));
    ctx.fillRect(sx - 2, sy - 1, 4, 2);
    ctx.fillRect(sx - 1, sy - 2, 2, 4);
  }

  ctx.restore();
};

export const renderXpGems = (
  ctx: CanvasRenderingContext2D,
  xpGems: readonly XpGemEntity[],
  viewport: ViewportBounds,
  spriteCache: SpriteCache,
  elapsedSeconds: number,
): void => {
  if (xpGems.length === 0) {
    return;
  }

  const smallImg = spriteCache.getReadyImage(XP_GEM_SPRITE_PATHS.small);
  const mediumImg = spriteCache.getReadyImage(XP_GEM_SPRITE_PATHS.medium);
  const largeImg = spriteCache.getReadyImage(XP_GEM_SPRITE_PATHS.large);

  ctx.save();
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;

  const halfDraw = Math.round(XP_GEM_DRAW_SIZE * 0.5);

  for (const gem of xpGems) {
    if (!gem.isAlive) {
      continue;
    }

    const screenX = projectToScreenX(gem.x, viewport.cameraLeft);
    const screenY = projectToScreenY(gem.y, viewport.cameraTop);
    if (!isInViewport(screenX, screenY, viewport)) {
      continue;
    }

    const bobY = Math.round(Math.sin(elapsedSeconds * 4.8 + gem.id * 1.3) * 1.6);
    const drawY = screenY + bobY;

    const gemSprite =
      gem.tier === "large"
        ? largeImg
        : gem.tier === "medium"
          ? mediumImg
          : smallImg;

    if (gemSprite !== null) {
      ctx.drawImage(
        gemSprite,
        screenX - halfDraw,
        drawY - halfDraw,
        XP_GEM_DRAW_SIZE,
        XP_GEM_DRAW_SIZE,
      );

      // Periodic pixel twinkle on the gem corner
      if (Math.sin(elapsedSeconds * 7 + gem.id * 2.1) > 0.88) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(screenX - 4, drawY - 6, 2, 2);
      }
      continue;
    }

    const r = Math.max(4, Math.round(gem.radius));
    ctx.fillStyle = gem.color;
    drawDiamond(ctx, screenX, drawY, r);

    // Tiny pixel specular glint
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(
      screenX - 2,
      drawY - Math.max(2, Math.round(r * 0.45)),
      2,
      2,
    );
  }
  ctx.restore();
};

export const renderParticles = (
  ctx: CanvasRenderingContext2D,
  particles: readonly ParticleEntity[],
  viewport: ViewportBounds,
): void => {
  if (particles.length === 0) {
    return;
  }

  ctx.save();
  for (const particle of particles) {
    if (!particle.isAlive) {
      continue;
    }

    const screenX = projectToScreenX(particle.x, viewport.cameraLeft);
    const screenY = projectToScreenY(particle.y, viewport.cameraTop);
    if (!isInViewport(screenX, screenY, viewport)) {
      continue;
    }

    const progress = Math.min(
      1,
      particle.age / Math.max(0.01, particle.maxAge),
    );
    const lifeRatio = Math.max(0, 1 - progress);
    const shape = particle.shape ?? "square";

    if (shape === "ring") {
      const ringRadius = Math.max(
        4,
        Math.round(particle.size * (0.6 + progress * 0.95)),
      );
      ctx.globalAlpha = lifeRatio * 0.85;
      ctx.strokeStyle = particle.color;
      ctx.lineWidth = Math.max(1, Math.round(3 * lifeRatio));
      ctx.beginPath();
      ctx.arc(screenX, screenY, ringRadius, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }

    if (shape === "spark") {
      const arm = Math.max(2, Math.round(particle.size * (0.55 + lifeRatio * 0.45)));
      ctx.globalAlpha = lifeRatio;
      ctx.fillStyle = particle.color;
      ctx.fillRect(screenX - arm, screenY - 1, arm * 2, 2);
      ctx.fillRect(screenX - 1, screenY - arm, 2, arm * 2);
      continue;
    }

    if (shape === "note") {
      ctx.globalAlpha = lifeRatio * 0.95;
      ctx.fillStyle = PIXEL_OUTLINE_COLOR;
      ctx.fillRect(screenX - 3, screenY, 5, 4);
      ctx.fillRect(screenX + 1, screenY - 5, 3, 6);
      ctx.fillRect(screenX + 3, screenY - 5, 3, 3);
      ctx.fillStyle = particle.color;
      ctx.fillRect(screenX - 2, screenY + 1, 3, 2);
      ctx.fillRect(screenX + 2, screenY - 4, 1, 5);
      ctx.fillRect(screenX + 3, screenY - 4, 2, 1);
      continue;
    }

    const size = Math.max(2, Math.round(particle.size));
    ctx.globalAlpha = lifeRatio;
    ctx.fillStyle = particle.color;
    ctx.fillRect(
      Math.round(screenX - size * 0.5),
      Math.round(screenY - size * 0.5),
      size,
      size,
    );
  }
  ctx.restore();
};

export const renderDamageVignette = (
  ctx: CanvasRenderingContext2D,
  viewportWidth: number,
  viewportHeight: number,
  intensity: number,
): void => {
  if (intensity <= 0.005) {
    return;
  }

  const eased = intensity * intensity;
  const edgeAlpha = Math.min(DAMAGE_VIGNETTE_MAX_ALPHA, eased * DAMAGE_VIGNETTE_MAX_ALPHA);
  const edgeX = Math.max(24, Math.round(viewportWidth * DAMAGE_VIGNETTE_EDGE_RATIO));
  const edgeY = Math.max(24, Math.round(viewportHeight * DAMAGE_VIGNETTE_EDGE_RATIO));
  const redEdge = `rgba(220, 38, 60, ${edgeAlpha.toFixed(3)})`;
  const transparent = "rgba(220, 38, 60, 0)";

  ctx.save();

  const topGrad = ctx.createLinearGradient(0, 0, 0, edgeY);
  topGrad.addColorStop(0, redEdge);
  topGrad.addColorStop(1, transparent);
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, viewportWidth, edgeY);

  const bottomGrad = ctx.createLinearGradient(
    0,
    viewportHeight,
    0,
    viewportHeight - edgeY,
  );
  bottomGrad.addColorStop(0, redEdge);
  bottomGrad.addColorStop(1, transparent);
  ctx.fillStyle = bottomGrad;
  ctx.fillRect(0, viewportHeight - edgeY, viewportWidth, edgeY);

  const leftGrad = ctx.createLinearGradient(0, 0, edgeX, 0);
  leftGrad.addColorStop(0, redEdge);
  leftGrad.addColorStop(1, transparent);
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, edgeX, viewportHeight);

  const rightGrad = ctx.createLinearGradient(
    viewportWidth,
    0,
    viewportWidth - edgeX,
    0,
  );
  rightGrad.addColorStop(0, redEdge);
  rightGrad.addColorStop(1, transparent);
  ctx.fillStyle = rightGrad;
  ctx.fillRect(viewportWidth - edgeX, 0, edgeX, viewportHeight);

  ctx.restore();
};

export const renderDamageNumbers = (
  ctx: CanvasRenderingContext2D,
  damageNumbers: readonly DamageNumberEntity[],
  viewport: ViewportBounds,
): void => {
  if (damageNumbers.length === 0) {
    return;
  }

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;

  for (const item of damageNumbers) {
    if (!item.isAlive) {
      continue;
    }

    const x = projectToScreenX(item.x, viewport.cameraLeft);
    const y = projectToScreenY(item.y, viewport.cameraTop);
    if (!isInViewport(x, y, viewport)) {
      continue;
    }

    const progress = item.age / Math.max(0.01, item.maxAge);
    const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
    const label = item.isCrit ? `${item.value}!` : `${item.value}`;

    ctx.globalAlpha = alpha;
    ctx.font = item.isCrit
      ? 'bold 18px "DungGeunMo", "Pretendard", monospace'
      : 'bold 13px "DungGeunMo", "Pretendard", monospace';
    ctx.strokeText(label, x, y);

    ctx.fillStyle = item.isCrit ? "#FFD166" : "#F3F1EA";
    ctx.fillText(label, x, y);
  }

  ctx.restore();
};

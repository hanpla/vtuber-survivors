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

export const ENTITY_SHADOW_COLOR = "rgba(13, 15, 20, 0.45)";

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

  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
};

export const renderXpGems = (
  ctx: CanvasRenderingContext2D,
  xpGems: readonly XpGemEntity[],
  viewport: ViewportBounds,
): void => {
  if (xpGems.length === 0) {
    return;
  }

  ctx.save();
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;

  for (const gem of xpGems) {
    if (!gem.isAlive) {
      continue;
    }

    const screenX = projectToScreenX(gem.x, viewport.cameraLeft);
    const screenY = projectToScreenY(gem.y, viewport.cameraTop);
    if (!isInViewport(screenX, screenY, viewport)) {
      continue;
    }

    const r = Math.max(4, Math.round(gem.radius));
    ctx.fillStyle = gem.color;
    drawDiamond(ctx, screenX, screenY, r);

    // Tiny pixel specular glint
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(
      screenX - 2,
      screenY - Math.max(2, Math.round(r * 0.45)),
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

    const size = Math.max(2, Math.round(particle.size));
    const x = Math.round(particle.x - viewport.cameraLeft - size * 0.5);
    const y = Math.round(particle.y - viewport.cameraTop - size * 0.5);
    if (!isInViewport(x, y, viewport)) {
      continue;
    }

    const lifeRatio = Math.max(
      0,
      1 - particle.age / Math.max(0.01, particle.maxAge),
    );
    ctx.globalAlpha = lifeRatio;
    ctx.fillStyle = particle.color;
    ctx.fillRect(x, y, size, size);
  }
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

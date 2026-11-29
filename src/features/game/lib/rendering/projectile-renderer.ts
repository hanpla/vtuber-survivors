import type { ProjectileVisualKey } from "@/features/skills/types";

import type { ProjectileEntity } from "../../types";
import type { ViewportBounds } from "./canvas-helpers";
import {
  isInViewport,
  PIXEL_OUTLINE_COLOR,
  projectToScreenX,
  projectToScreenY,
} from "./canvas-helpers";

export const renderBoomerangTambourine = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radius: number,
  rotation: number,
  color: string,
  accentColor: string,
): void => {
  const r = Math.max(8, Math.round(radius));
  const innerR = Math.max(4, Math.round(r * 0.56));

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(rotation);

  // Outer tambourine wooden/gold frame
  ctx.fillStyle = color;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner drumhead
  ctx.fillStyle = "#FFF3CC";
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Four metallic jingles around the rim to accentuate spin
  const jingleDist = Math.round((r + innerR) * 0.5);
  ctx.fillStyle = "#F3F1EA";
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const angle = Math.PI * 0.5 * i;
    const jx = Math.round(Math.cos(angle) * jingleDist);
    const jy = Math.round(Math.sin(angle) * jingleDist);
    ctx.fillRect(jx - 2, jy - 2, 4, 4);
    ctx.strokeRect(jx - 2, jy - 2, 4, 4);
  }

  ctx.restore();
};

const renderOrbitOrb = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radius: number,
  color: string,
  accentColor: string,
): void => {
  const r = Math.max(6, Math.round(radius));

  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(screenX, screenY, r + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(screenX, screenY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(screenX - 3, screenY - 3, 4, 4);
  ctx.restore();
};

const renderHomingNote = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  radius: number,
  rotation: number,
  color: string,
  accentColor: string,
): void => {
  const r = Math.max(6, Math.round(radius));

  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(rotation);

  // Trailing energy tail
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(-r - 6, -2, 6, 4);

  // Note head diamond-arrow
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r + 2, 0);
  ctx.lineTo(-r + 2, -r);
  ctx.lineTo(-r - 2, 0);
  ctx.lineTo(-r + 2, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(-2, -2, 3, 3);
  ctx.restore();
};

type ProjectileRenderFn = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  projectile: ProjectileEntity,
) => void;

const PROJECTILE_RENDERERS: Record<ProjectileVisualKey, ProjectileRenderFn> = {
  boomerang_tambourine: (ctx, screenX, screenY, projectile) => {
    renderBoomerangTambourine(
      ctx,
      screenX,
      screenY,
      projectile.radius,
      projectile.rotation,
      projectile.color,
      projectile.accentColor,
    );
  },
  orbit_orb: (ctx, screenX, screenY, projectile) => {
    renderOrbitOrb(
      ctx,
      screenX,
      screenY,
      projectile.radius,
      projectile.color,
      projectile.accentColor,
    );
  },
  homing_note: (ctx, screenX, screenY, projectile) => {
    renderHomingNote(
      ctx,
      screenX,
      screenY,
      projectile.radius,
      projectile.rotation,
      projectile.color,
      projectile.accentColor,
    );
  },
};

export const renderProjectiles = (
  ctx: CanvasRenderingContext2D,
  projectiles: readonly ProjectileEntity[],
  viewport: ViewportBounds,
): void => {
  for (const projectile of projectiles) {
    if (!projectile.isAlive) {
      continue;
    }

    const screenX = projectToScreenX(projectile.x, viewport.cameraLeft);
    const screenY = projectToScreenY(projectile.y, viewport.cameraTop);
    if (!isInViewport(screenX, screenY, viewport)) {
      continue;
    }

    PROJECTILE_RENDERERS[projectile.visualKey](
      ctx,
      screenX,
      screenY,
      projectile,
    );
  }
};

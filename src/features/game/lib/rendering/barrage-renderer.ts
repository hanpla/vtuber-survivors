import type { SpecialBarrageStrikeEntity } from "../../types";
import type { ViewportBounds } from "./canvas-helpers";
import {
  isInViewport,
  PIXEL_OUTLINE_COLOR,
  projectToScreenX,
  projectToScreenY,
  VIEWPORT_CULL_MARGIN,
} from "./canvas-helpers";
import { renderBoomerangTambourine } from "./projectile-renderer";
import type { SpriteCache } from "./sprite-cache";

const BARRAGE_TOP_CULL_MARGIN = 120;
const BARRAGE_TAMBOURINE_DRAW_SIZE = 54;
const BARRAGE_NOTE_DRAW_SIZE = 34;

const renderBarrageNoteBomb = (
  ctx: CanvasRenderingContext2D,
  screenX: number,
  screenY: number,
  tilt: number,
  color: string,
  accentColor: string,
): void => {
  ctx.save();
  ctx.translate(screenX, screenY);
  ctx.rotate(Math.sin(tilt) * 0.28);

  // Outer glow
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, 4, 24, 0, Math.PI * 2);
  ctx.fill();

  // Eighth note stem & flag
  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
  ctx.lineWidth = 2;
  ctx.fillRect(4, -22, 6, 26);
  ctx.strokeRect(4, -22, 6, 26);

  ctx.beginPath();
  ctx.moveTo(10, -22);
  ctx.lineTo(22, -14);
  ctx.lineTo(22, -6);
  ctx.lineTo(10, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Note head
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-2, 8, 13, 10, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Specular pixel glint
  ctx.fillStyle = "#FFF3CC";
  ctx.fillRect(-8, 4, 5, 4);

  ctx.restore();
};

export const renderBarrageTelegraphs = (
  ctx: CanvasRenderingContext2D,
  strikes: readonly SpecialBarrageStrikeEntity[],
  viewport: ViewportBounds,
): void => {
  ctx.save();

  for (const strike of strikes) {
    if (!strike.isAlive) {
      continue;
    }

    const screenX = projectToScreenX(strike.targetX, viewport.cameraLeft);
    const screenY = projectToScreenY(strike.targetY, viewport.cameraTop);
    const cullMargin = strike.impactRadius + VIEWPORT_CULL_MARGIN;
    if (!isInViewport(screenX, screenY, viewport, cullMargin)) {
      continue;
    }

    const radius = Math.round(strike.impactRadius);

    if (!strike.hasImpacted) {
      const progress = Math.max(
        0,
        Math.min(
          1,
          strike.elapsedSeconds / Math.max(0.01, strike.telegraphSeconds),
        ),
      );

      // Translucent target zone fill
      ctx.globalAlpha = 0.12 + progress * 0.16;
      ctx.fillStyle = strike.color;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      ctx.fill();

      // Outer red/gold warning ring
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = "#FF595E";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner gold expanding timing ring
      const innerRadius = Math.max(4, Math.round(radius * progress));
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = strike.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Center target marker
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = strike.accentColor;
      ctx.fillRect(screenX - 4, screenY - 1, 8, 2);
      ctx.fillRect(screenX - 1, screenY - 4, 2, 8);
    } else {
      const impactProgress = Math.max(
        0,
        Math.min(
          1,
          (strike.elapsedSeconds - strike.telegraphSeconds) /
            Math.max(0.01, strike.impactVisualSeconds),
        ),
      );
      const fade = 1 - impactProgress;

      // Ground scorch & warm stage glow residual mark that fades smoothly
      ctx.globalAlpha = fade * 0.26;
      ctx.fillStyle = "#1E222B";
      ctx.beginPath();
      ctx.ellipse(
        screenX,
        screenY,
        Math.round(radius * 0.72),
        Math.round(radius * 0.56),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.globalAlpha = fade * 0.22;
      ctx.fillStyle = strike.accentColor;
      ctx.beginPath();
      ctx.ellipse(
        screenX,
        screenY,
        Math.round(radius * 0.45),
        Math.round(radius * 0.34),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Brief bright impact flash fill
      if (impactProgress < 0.35) {
        ctx.globalAlpha = (1 - impactProgress / 0.35) * 0.48;
        ctx.fillStyle = "#FFF3CC";
        ctx.beginPath();
        ctx.arc(screenX, screenY, Math.round(radius * 0.9), 0, Math.PI * 2);
        ctx.fill();
      }

      // Primary outer expanding shockwave ring
      const outerShockProgress = Math.min(1, impactProgress * 1.45);
      const outerFade = 1 - outerShockProgress;
      if (outerFade > 0) {
        const outerRadius = Math.round(
          radius * (0.72 + outerShockProgress * 0.52),
        );
        ctx.globalAlpha = outerFade * 0.92;
        ctx.strokeStyle = strike.accentColor;
        ctx.lineWidth = Math.max(1, Math.round(5 * outerFade));
        ctx.beginPath();
        ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Secondary inner cream/orange echo shockwave ring
      const innerShockProgress = Math.max(0, (impactProgress - 0.1) / 0.9);
      const innerFade = 1 - innerShockProgress;
      if (impactProgress >= 0.1 && innerFade > 0) {
        const innerRadius = Math.round(
          radius * (0.42 + innerShockProgress * 0.62),
        );
        ctx.globalAlpha = innerFade * 0.78;
        ctx.strokeStyle = "#FFF3CC";
        ctx.lineWidth = Math.max(1, Math.round(3 * innerFade));
        ctx.beginPath();
        ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
};

export const renderBarrageProjectiles = (
  ctx: CanvasRenderingContext2D,
  strikes: readonly SpecialBarrageStrikeEntity[],
  viewport: ViewportBounds,
  spriteCache: SpriteCache,
): void => {
  for (const strike of strikes) {
    if (!strike.isAlive || strike.hasImpacted) {
      continue;
    }

    const progress = Math.max(
      0,
      Math.min(
        1,
        strike.elapsedSeconds / Math.max(0.01, strike.telegraphSeconds),
      ),
    );
    const fallProgress = progress * progress;
    const worldY =
      strike.startY + (strike.targetY - strike.startY) * fallProgress;

    const screenX = projectToScreenX(strike.targetX, viewport.cameraLeft);
    const screenY = projectToScreenY(worldY, viewport.cameraTop);

    if (
      !isInViewport(
        screenX,
        screenY,
        viewport,
        VIEWPORT_CULL_MARGIN,
        BARRAGE_TOP_CULL_MARGIN,
      )
    ) {
      continue;
    }

    // Falling speed trail above the bomb
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = strike.accentColor;
    ctx.fillRect(screenX - 4, screenY - 56, 8, 44);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = strike.color;
    ctx.fillRect(screenX - 10, screenY - 40, 20, 28);
    ctx.restore();

    const spriteImage =
      strike.spriteUrl !== undefined && strike.spriteUrl.length > 0
        ? spriteCache.getReadyImage(strike.spriteUrl)
        : null;

    if (strike.variant === "tambourine") {
      // Giant glowing tambourine bomb
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = strike.accentColor;
      ctx.beginPath();
      ctx.arc(screenX, screenY, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (spriteImage !== null) {
        const half = Math.round(BARRAGE_TAMBOURINE_DRAW_SIZE * 0.5);
        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(strike.rotation);
        ctx.drawImage(
          spriteImage,
          -half,
          -half,
          BARRAGE_TAMBOURINE_DRAW_SIZE,
          BARRAGE_TAMBOURINE_DRAW_SIZE,
        );
        ctx.restore();
      } else {
        renderBoomerangTambourine(
          ctx,
          screenX,
          screenY,
          23,
          strike.rotation,
          strike.color,
          strike.accentColor,
        );
      }
    } else if (spriteImage !== null) {
      const half = Math.round(BARRAGE_NOTE_DRAW_SIZE * 0.5);
      ctx.save();
      ctx.translate(screenX, screenY);
      ctx.rotate(Math.sin(strike.rotation * 0.25) * 0.28);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = strike.accentColor;
      ctx.beginPath();
      ctx.arc(0, 2, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.drawImage(
        spriteImage,
        -half,
        -half,
        BARRAGE_NOTE_DRAW_SIZE,
        BARRAGE_NOTE_DRAW_SIZE,
      );
      ctx.restore();
    } else {
      renderBarrageNoteBomb(
        ctx,
        screenX,
        screenY,
        strike.rotation * 0.25,
        strike.color,
        strike.accentColor,
      );
    }
  }
};

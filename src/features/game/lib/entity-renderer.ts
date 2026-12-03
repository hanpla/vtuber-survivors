import type { SpriteAnimationKey } from "@/lib/sprite-types";

import type {
  EntityAnimState,
  FacingDirection,
  RenderableEntityVisual,
} from "../types";
import { drawDiamond, PIXEL_OUTLINE_COLOR } from "./rendering/canvas-helpers";
import { SpriteCache } from "./rendering/sprite-cache";

export type RenderEntityParams = {
  screenX: number;
  screenY: number;
  radius: number;
  visual: RenderableEntityVisual;
  animState: EntityAnimState;
  facing: FacingDirection;
  animTimer: number;
  isHitFlashing?: boolean;
  alpha?: number;
};

const HIT_FLASH_COLOR = "#FFFFFF";

const resolveSpriteTrackKey = (
  animState: EntityAnimState,
): SpriteAnimationKey => {
  if (animState === "hit") {
    return "idle";
  }
  return animState;
};

export class EntityRenderer {
  private readonly spriteCache: SpriteCache;
  private hitFlashCanvas: HTMLCanvasElement | null = null;
  private hitFlashCtx: CanvasRenderingContext2D | null = null;

  constructor(spriteCache: SpriteCache = new SpriteCache()) {
    this.spriteCache = spriteCache;
  }

  public renderEntity(
    ctx: CanvasRenderingContext2D,
    params: RenderEntityParams,
  ): void {
    const drawX = Math.round(params.screenX);
    const drawY = Math.round(params.screenY);
    const radius = Math.max(4, Math.round(params.radius));
    const alpha = params.alpha ?? 1;

    ctx.save();
    if (alpha < 1) {
      ctx.globalAlpha = Math.max(0, alpha);
    }

    const hasRenderedSprite = this.tryRenderSprite(ctx, drawX, drawY, params);
    if (!hasRenderedSprite) {
      this.renderPlaceholder(ctx, drawX, drawY, radius, params);
    }

    ctx.restore();
  }

  public clearCache(): void {
    this.spriteCache.clear();
    this.hitFlashCanvas = null;
    this.hitFlashCtx = null;
  }

  private getHitFlashContext(
    width: number,
    height: number,
  ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
    if (typeof document === "undefined") {
      return null;
    }

    if (this.hitFlashCanvas === null || this.hitFlashCtx === null) {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (ctx === null) {
        return null;
      }
      this.hitFlashCanvas = canvas;
      this.hitFlashCtx = ctx;
    }

    // Grow only when needed so mixed 32x32 and 48x48 hit flashes never reallocate backing stores mid-frame
    if (
      this.hitFlashCanvas.width < width ||
      this.hitFlashCanvas.height < height
    ) {
      this.hitFlashCanvas.width = Math.max(this.hitFlashCanvas.width, width);
      this.hitFlashCanvas.height = Math.max(this.hitFlashCanvas.height, height);
    }

    this.hitFlashCtx.imageSmoothingEnabled = false;
    return { canvas: this.hitFlashCanvas, ctx: this.hitFlashCtx };
  }

  private tryRenderSprite(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    params: RenderEntityParams,
  ): boolean {
    const spriteConfig = params.visual.spriteConfig;
    if (spriteConfig === undefined || spriteConfig.sheetUrl.length === 0) {
      return false;
    }

    const image = this.spriteCache.getReadyImage(spriteConfig.sheetUrl);
    if (image === null) {
      return false;
    }

    const trackKey = resolveSpriteTrackKey(params.animState);
    const track = spriteConfig.animations[trackKey];
    const totalFrames = Math.max(1, track.frames);
    const rawFrame = Math.floor(Math.max(0, params.animTimer) * track.fps);
    const frameIndex = track.loop
      ? rawFrame % totalFrames
      : Math.min(rawFrame, totalFrames - 1);

    const sx = frameIndex * spriteConfig.frameWidth;
    const sy = track.row * spriteConfig.frameHeight;
    const destWidth = Math.round(spriteConfig.frameWidth * spriteConfig.scale);
    const destHeight = Math.round(
      spriteConfig.frameHeight * spriteConfig.scale,
    );
    const anchorX = spriteConfig.anchorX ?? 0.5;
    const anchorY = spriteConfig.anchorY ?? 0.5;
    const offsetX = Math.round(spriteConfig.offsetX ?? 0);
    const offsetY = Math.round(spriteConfig.offsetY ?? 0);
    const destX = -Math.round(destWidth * anchorX) + offsetX;
    const destY = -Math.round(destHeight * anchorY) + offsetY;

    ctx.save();
    ctx.translate(drawX, drawY);
    if (params.facing === "left") {
      ctx.scale(-1, 1);
    }

    const hitFlashTarget = params.isHitFlashing
      ? this.getHitFlashContext(
          spriteConfig.frameWidth,
          spriteConfig.frameHeight,
        )
      : null;

    if (hitFlashTarget !== null) {
      const { canvas: flashCanvas, ctx: flashCtx } = hitFlashTarget;
      flashCtx.globalCompositeOperation = "source-over";
      flashCtx.clearRect(0, 0, spriteConfig.frameWidth, spriteConfig.frameHeight);
      flashCtx.drawImage(
        image,
        sx,
        sy,
        spriteConfig.frameWidth,
        spriteConfig.frameHeight,
        0,
        0,
        spriteConfig.frameWidth,
        spriteConfig.frameHeight,
      );
      flashCtx.globalCompositeOperation = "source-atop";
      flashCtx.fillStyle = HIT_FLASH_COLOR;
      flashCtx.fillRect(0, 0, spriteConfig.frameWidth, spriteConfig.frameHeight);

      ctx.drawImage(
        flashCanvas,
        0,
        0,
        spriteConfig.frameWidth,
        spriteConfig.frameHeight,
        destX,
        destY,
        destWidth,
        destHeight,
      );
    } else {
      ctx.drawImage(
        image,
        sx,
        sy,
        spriteConfig.frameWidth,
        spriteConfig.frameHeight,
        destX,
        destY,
        destWidth,
        destHeight,
      );
    }

    ctx.restore();

    return true;
  }

  private renderPlaceholder(
    ctx: CanvasRenderingContext2D,
    drawX: number,
    drawY: number,
    radius: number,
    params: RenderEntityParams,
  ): void {
    const fillColor = params.isHitFlashing
      ? HIT_FLASH_COLOR
      : params.visual.placeholderColor;
    const strokeColor = params.visual.strokeColor ?? PIXEL_OUTLINE_COLOR;

    // Subtle walk bobbing for placeholder shapes so movement feels alive
    const bobOffset =
      params.animState === "walk"
        ? Math.round(Math.sin(params.animTimer * 14) * 2)
        : 0;
    const centerY = drawY + bobOffset;

    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;

    switch (params.visual.placeholderShape) {
      case "circle": {
        ctx.beginPath();
        ctx.arc(drawX, centerY, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "square": {
        const size = radius * 2;
        ctx.fillRect(drawX - radius, centerY - radius, size, size);
        ctx.strokeRect(drawX - radius, centerY - radius, size, size);
        break;
      }
      case "diamond": {
        drawDiamond(ctx, drawX, centerY, radius);
        break;
      }
      case "triangle": {
        ctx.beginPath();
        ctx.moveTo(drawX, centerY - radius);
        ctx.lineTo(drawX + radius, centerY + radius);
        ctx.lineTo(drawX - radius, centerY + radius);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
      case "octagon": {
        const cut = Math.round(radius * 0.42);
        ctx.beginPath();
        ctx.moveTo(drawX - cut, centerY - radius);
        ctx.lineTo(drawX + cut, centerY - radius);
        ctx.lineTo(drawX + radius, centerY - cut);
        ctx.lineTo(drawX + radius, centerY + cut);
        ctx.lineTo(drawX + cut, centerY + radius);
        ctx.lineTo(drawX - cut, centerY + radius);
        ctx.lineTo(drawX - radius, centerY + cut);
        ctx.lineTo(drawX - radius, centerY - cut);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }
    }

    // Accent & facing indicator for characters with an accentColor
    if (!params.isHitFlashing && params.visual.accentColor !== undefined) {
      const eyeOffsetX =
        params.facing === "right"
          ? Math.round(radius * 0.3)
          : -Math.round(radius * 0.3);
      const eyeOffsetY = -Math.round(radius * 0.15);

      ctx.fillStyle = params.visual.accentColor;
      ctx.fillRect(
        drawX - Math.round(radius * 0.45),
        centerY + Math.round(radius * 0.15),
        Math.round(radius * 0.9),
        Math.max(3, Math.round(radius * 0.28)),
      );

      ctx.fillStyle = PIXEL_OUTLINE_COLOR;
      ctx.fillRect(drawX + eyeOffsetX - 2, centerY + eyeOffsetY - 2, 4, 4);
    }
  }
}

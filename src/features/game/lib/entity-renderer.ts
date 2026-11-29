import type { SpriteAnimationKey } from "@/features/characters/types";

import type {
  EntityAnimState,
  FacingDirection,
  RenderableEntityVisual,
} from "../types";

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

const PIXEL_OUTLINE_COLOR = "#0D0F14";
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
  private readonly spriteCache = new Map<string, HTMLImageElement>();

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

    const renderedSprite = this.tryRenderSprite(ctx, drawX, drawY, params);
    if (!renderedSprite) {
      this.renderPlaceholder(ctx, drawX, drawY, radius, params);
    }

    ctx.restore();
  }

  public clearCache(): void {
    this.spriteCache.clear();
  }

  private getOrLoadImage(url: string): HTMLImageElement {
    const cached = this.spriteCache.get(url);
    if (cached !== undefined) {
      return cached;
    }

    const image = new Image();
    image.src = url;
    this.spriteCache.set(url, image);
    return image;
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

    const image = this.getOrLoadImage(spriteConfig.sheetUrl);
    if (!image.complete || image.naturalWidth === 0) {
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
    const halfWidth = Math.round(destWidth * 0.5);
    const halfHeight = Math.round(destHeight * 0.5);

    ctx.save();
    ctx.translate(drawX, drawY);
    if (params.facing === "left") {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      image,
      sx,
      sy,
      spriteConfig.frameWidth,
      spriteConfig.frameHeight,
      -halfWidth,
      -halfHeight,
      destWidth,
      destHeight,
    );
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
        ctx.beginPath();
        ctx.moveTo(drawX, centerY - radius);
        ctx.lineTo(drawX + radius, centerY);
        ctx.lineTo(drawX, centerY + radius);
        ctx.lineTo(drawX - radius, centerY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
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
      const eyeOffsetX = params.facing === "right" ? Math.round(radius * 0.3) : -Math.round(radius * 0.3);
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

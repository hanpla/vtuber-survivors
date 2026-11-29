import type { StageConfig } from "@/features/stages/types";

import type {
  CameraState,
  PlayerState,
  Vec2,
} from "../types";
import { EntityRenderer } from "./entity-renderer";

export type RenderSceneState = {
  stage: StageConfig;
  camera: CameraState;
  player: PlayerState;
  mouseScreen: Vec2;
};

const TILE_SIZE = 64;
const TILE_ACCENT_ALPHA = 0.08;
const AIM_INDICATOR_OFFSET = 32;
const CROSSHAIR_GAP = 5;
const CROSSHAIR_ARM = 7;

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly entityRenderer = new EntityRenderer();
  private viewportWidth = 1;
  private viewportHeight = 1;

  constructor(canvas: HTMLCanvasElement) {
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("Failed to acquire 2D rendering context.");
    }

    this.canvas = canvas;
    this.ctx = context;
    this.applyPixelPerfectContext();
  }

  public resize(width: number, height: number, dpr = window.devicePixelRatio || 1): void {
    const safeWidth = Math.max(1, Math.round(width));
    const safeHeight = Math.max(1, Math.round(height));
    const safeDpr = Math.max(1, Math.min(2, dpr));

    this.viewportWidth = safeWidth;
    this.viewportHeight = safeHeight;

    this.canvas.width = Math.round(safeWidth * safeDpr);
    this.canvas.height = Math.round(safeHeight * safeDpr);
    this.canvas.style.width = `${safeWidth}px`;
    this.canvas.style.height = `${safeHeight}px`;

    this.ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
    this.applyPixelPerfectContext();
  }

  public getViewportSize(): { width: number; height: number } {
    return {
      width: this.viewportWidth,
      height: this.viewportHeight,
    };
  }

  public render(scene: RenderSceneState): void {
    this.applyPixelPerfectContext();

    const { camera, stage, player, mouseScreen } = scene;
    const cameraLeft = Math.round(
      camera.x - camera.viewportWidth * 0.5 + camera.shakeOffsetX,
    );
    const cameraTop = Math.round(
      camera.y - camera.viewportHeight * 0.5 + camera.shakeOffsetY,
    );

    this.renderInfiniteTileBackground(
      stage.tileColors,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
    );

    const playerScreenX = Math.round(player.x - cameraLeft);
    const playerScreenY = Math.round(player.y - cameraTop);

    this.renderEntityShadow(playerScreenX, playerScreenY, player.radius);

    const isInvincibleBlink =
      player.invincibleTimer > 0 &&
      Math.floor(player.invincibleTimer * 18) % 2 === 0;

    this.entityRenderer.renderEntity(this.ctx, {
      screenX: playerScreenX,
      screenY: playerScreenY,
      radius: player.radius,
      visual: player.visual,
      animState: player.animState,
      facing: player.facing,
      animTimer: player.animTimer,
      isHitFlashing: player.hitFlashTimer > 0,
      alpha: isInvincibleBlink ? 0.45 : 1,
    });

    this.renderAimIndicator(
      playerScreenX,
      playerScreenY,
      player.radius,
      player.aimAngle,
      player.visual.accentColor ?? "#F2B632",
    );

    this.renderCrosshair(mouseScreen.x, mouseScreen.y);
  }

  public destroy(): void {
    this.entityRenderer.clearCache();
  }

  private applyPixelPerfectContext(): void {
    this.ctx.imageSmoothingEnabled = false;
  }

  private renderInfiniteTileBackground(
    tileColors: readonly [string, string],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    const startCol = Math.floor(cameraLeft / TILE_SIZE);
    const endCol = Math.floor((cameraLeft + viewportWidth) / TILE_SIZE);
    const startRow = Math.floor(cameraTop / TILE_SIZE);
    const endRow = Math.floor((cameraTop + viewportHeight) / TILE_SIZE);

    for (let row = startRow; row <= endRow; row += 1) {
      const screenY = Math.round(row * TILE_SIZE - cameraTop);

      for (let col = startCol; col <= endCol; col += 1) {
        const screenX = Math.round(col * TILE_SIZE - cameraLeft);
        const colorIndex = (col + row) & 1;

        this.ctx.fillStyle = colorIndex === 0 ? tileColors[0] : tileColors[1];
        this.ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);

        // Subtle pixel corner marker so player movement speed is immediately readable
        this.ctx.fillStyle = `rgba(255, 255, 255, ${TILE_ACCENT_ALPHA})`;
        this.ctx.fillRect(screenX + 4, screenY + 4, 4, 4);
      }
    }
  }

  private renderEntityShadow(
    screenX: number,
    screenY: number,
    radius: number,
  ): void {
    const shadowWidth = Math.round(radius * 1.6);
    const shadowHeight = Math.max(6, Math.round(radius * 0.55));
    const shadowY = Math.round(screenY + radius - 2);

    this.ctx.save();
    this.ctx.fillStyle = "rgba(13, 15, 20, 0.45)";
    this.ctx.beginPath();
    this.ctx.ellipse(
      screenX,
      shadowY,
      Math.round(shadowWidth * 0.5),
      Math.round(shadowHeight * 0.5),
      0,
      0,
      Math.PI * 2,
    );
    this.ctx.fill();
    this.ctx.restore();
  }

  private renderAimIndicator(
    playerScreenX: number,
    playerScreenY: number,
    playerRadius: number,
    aimAngle: number,
    accentColor: string,
  ): void {
    const distance = playerRadius + AIM_INDICATOR_OFFSET * 0.55;
    const tipX = Math.round(playerScreenX + Math.cos(aimAngle) * (distance + 8));
    const tipY = Math.round(playerScreenY + Math.sin(aimAngle) * (distance + 8));
    const leftAngle = aimAngle + 2.45;
    const rightAngle = aimAngle - 2.45;
    const baseRadius = 7;

    const leftX = Math.round(
      playerScreenX +
        Math.cos(aimAngle) * distance +
        Math.cos(leftAngle) * baseRadius,
    );
    const leftY = Math.round(
      playerScreenY +
        Math.sin(aimAngle) * distance +
        Math.sin(leftAngle) * baseRadius,
    );
    const rightX = Math.round(
      playerScreenX +
        Math.cos(aimAngle) * distance +
        Math.cos(rightAngle) * baseRadius,
    );
    const rightY = Math.round(
      playerScreenY +
        Math.sin(aimAngle) * distance +
        Math.sin(rightAngle) * baseRadius,
    );

    this.ctx.save();
    this.ctx.fillStyle = accentColor;
    this.ctx.strokeStyle = "#0D0F14";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(tipX, tipY);
    this.ctx.lineTo(leftX, leftY);
    this.ctx.lineTo(rightX, rightY);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();
  }

  private renderCrosshair(mouseScreenX: number, mouseScreenY: number): void {
    const x = Math.round(mouseScreenX);
    const y = Math.round(mouseScreenY);

    this.ctx.save();

    // Dark pixel outline for readability over any tile color
    this.ctx.fillStyle = "#0D0F14";
    // Horizontal arms outline
    this.ctx.fillRect(x - CROSSHAIR_GAP - CROSSHAIR_ARM - 1, y - 2, CROSSHAIR_ARM + 2, 4);
    this.ctx.fillRect(x + CROSSHAIR_GAP - 1, y - 2, CROSSHAIR_ARM + 2, 4);
    // Vertical arms outline
    this.ctx.fillRect(x - 2, y - CROSSHAIR_GAP - CROSSHAIR_ARM - 1, 4, CROSSHAIR_ARM + 2);
    this.ctx.fillRect(x - 2, y + CROSSHAIR_GAP - 1, 4, CROSSHAIR_ARM + 2);
    // Center dot outline
    this.ctx.fillRect(x - 2, y - 2, 4, 4);

    // Bright pixel crosshair fill
    this.ctx.fillStyle = "#F2B632";
    this.ctx.fillRect(x - CROSSHAIR_GAP - CROSSHAIR_ARM, y - 1, CROSSHAIR_ARM, 2);
    this.ctx.fillRect(x + CROSSHAIR_GAP, y - 1, CROSSHAIR_ARM, 2);
    this.ctx.fillRect(x - 1, y - CROSSHAIR_GAP - CROSSHAIR_ARM, 2, CROSSHAIR_ARM);
    this.ctx.fillRect(x - 1, y + CROSSHAIR_GAP, 2, CROSSHAIR_ARM);

    this.ctx.fillStyle = "#F3F1EA";
    this.ctx.fillRect(x - 1, y - 1, 2, 2);

    this.ctx.restore();
  }
}

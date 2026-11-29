import type { StageConfig } from "@/features/stages/types";

import type {
  CameraState,
  DamageNumberEntity,
  EnemyEntity,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  Vec2,
} from "../types";
import { EntityRenderer } from "./entity-renderer";

export type RenderSceneState = {
  stage: StageConfig;
  camera: CameraState;
  player: PlayerState;
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  damageNumbers: readonly DamageNumberEntity[];
  particles: readonly ParticleEntity[];
  elapsedSeconds: number;
  tensionAuraColor: string;
  mouseScreen: Vec2;
};

const TILE_SIZE = 64;
const TILE_ACCENT_ALPHA = 0.08;
const AIM_INDICATOR_OFFSET = 32;
const CROSSHAIR_GAP = 5;
const CROSSHAIR_ARM = 7;
const VIEWPORT_CULL_MARGIN = 64;
const PIXEL_OUTLINE_COLOR = "#0D0F14";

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

  public resize(
    width: number,
    height: number,
    dpr = window.devicePixelRatio || 1,
  ): void {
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

    const {
      camera,
      stage,
      player,
      enemies,
      projectiles,
      damageNumbers,
      particles,
      elapsedSeconds,
      tensionAuraColor,
      mouseScreen,
    } = scene;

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

    if (
      player.maxTensionStacks > 0 &&
      player.tensionStacks >= player.maxTensionStacks
    ) {
      this.renderTensionAura(
        playerScreenX,
        playerScreenY,
        player.radius,
        elapsedSeconds,
        tensionAuraColor,
      );
    }

    this.renderEnemies(
      enemies,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
    );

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

    this.renderProjectiles(
      projectiles,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
    );

    this.renderParticles(particles, cameraLeft, cameraTop);
    this.renderDamageNumbers(damageNumbers, cameraLeft, cameraTop);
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

  private renderTensionAura(
    screenX: number,
    screenY: number,
    playerRadius: number,
    elapsedSeconds: number,
    auraColor: string,
  ): void {
    const pulse = Math.sin(elapsedSeconds * 7) * 3;
    const outerRadius = Math.round(playerRadius + 15 + pulse);
    const innerRadius = Math.round(playerRadius + 9 + pulse * 0.5);

    this.ctx.save();
    this.ctx.strokeStyle = auraColor;

    this.ctx.globalAlpha = 0.22;
    this.ctx.fillStyle = auraColor;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.globalAlpha = 0.72;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, outerRadius, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.globalAlpha = 0.45;
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.restore();
  }

  private renderEnemies(
    enemies: readonly EnemyEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }

      const screenX = Math.round(enemy.x - cameraLeft);
      const screenY = Math.round(enemy.y - cameraTop);
      if (
        screenX < -VIEWPORT_CULL_MARGIN ||
        screenX > viewportWidth + VIEWPORT_CULL_MARGIN ||
        screenY < -VIEWPORT_CULL_MARGIN ||
        screenY > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      this.renderEntityShadow(screenX, screenY, enemy.radius);
      this.entityRenderer.renderEntity(this.ctx, {
        screenX,
        screenY,
        radius: enemy.radius,
        visual: enemy.visual,
        animState: enemy.animState,
        facing: enemy.facing,
        animTimer: enemy.animTimer,
        isHitFlashing: enemy.hitFlashTimer > 0,
      });
    }
  }

  private renderProjectiles(
    projectiles: readonly ProjectileEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    for (const projectile of projectiles) {
      if (!projectile.alive) {
        continue;
      }

      const screenX = Math.round(projectile.x - cameraLeft);
      const screenY = Math.round(projectile.y - cameraTop);
      if (
        screenX < -VIEWPORT_CULL_MARGIN ||
        screenX > viewportWidth + VIEWPORT_CULL_MARGIN ||
        screenY < -VIEWPORT_CULL_MARGIN ||
        screenY > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      if (projectile.kind === "boomerang") {
        this.renderBoomerangTambourine(
          screenX,
          screenY,
          projectile.radius,
          projectile.rotation,
          projectile.color,
          projectile.accentColor,
        );
      } else {
        this.ctx.save();
        this.ctx.fillStyle = projectile.color;
        this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, Math.round(projectile.radius), 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.stroke();
        this.ctx.restore();
      }
    }
  }

  private renderBoomerangTambourine(
    screenX: number,
    screenY: number,
    radius: number,
    rotation: number,
    color: string,
    accentColor: string,
  ): void {
    const r = Math.max(8, Math.round(radius));
    const innerR = Math.max(4, Math.round(r * 0.56));

    this.ctx.save();
    this.ctx.translate(screenX, screenY);
    this.ctx.rotate(rotation);

    // Outer tambourine wooden/gold frame
    this.ctx.fillStyle = color;
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, r, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Inner drumhead
    this.ctx.fillStyle = "#FFF3CC";
    this.ctx.strokeStyle = accentColor;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Four metallic jingles around the rim to accentuate spin
    const jingleDist = Math.round((r + innerR) * 0.5);
    this.ctx.fillStyle = "#F3F1EA";
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 1;
    for (let i = 0; i < 4; i += 1) {
      const angle = (Math.PI * 0.5) * i;
      const jx = Math.round(Math.cos(angle) * jingleDist);
      const jy = Math.round(Math.sin(angle) * jingleDist);
      this.ctx.fillRect(jx - 2, jy - 2, 4, 4);
      this.ctx.strokeRect(jx - 2, jy - 2, 4, 4);
    }

    this.ctx.restore();
  }

  private renderParticles(
    particles: readonly ParticleEntity[],
    cameraLeft: number,
    cameraTop: number,
  ): void {
    if (particles.length === 0) {
      return;
    }

    this.ctx.save();
    for (const particle of particles) {
      if (!particle.alive) {
        continue;
      }

      const lifeRatio = Math.max(0, 1 - particle.age / Math.max(0.01, particle.maxAge));
      const size = Math.max(2, Math.round(particle.size));
      const x = Math.round(particle.x - cameraLeft - size * 0.5);
      const y = Math.round(particle.y - cameraTop - size * 0.5);

      this.ctx.globalAlpha = lifeRatio;
      this.ctx.fillStyle = particle.color;
      this.ctx.fillRect(x, y, size, size);
    }
    this.ctx.restore();
  }

  private renderDamageNumbers(
    damageNumbers: readonly DamageNumberEntity[],
    cameraLeft: number,
    cameraTop: number,
  ): void {
    if (damageNumbers.length === 0) {
      return;
    }

    this.ctx.save();
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";

    for (const item of damageNumbers) {
      if (!item.alive) {
        continue;
      }

      const progress = item.age / Math.max(0.01, item.maxAge);
      const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
      const x = Math.round(item.x - cameraLeft);
      const y = Math.round(item.y - cameraTop);
      const label = item.isCrit ? `${item.value}!` : `${item.value}`;

      this.ctx.globalAlpha = alpha;
      this.ctx.font = item.isCrit
        ? 'bold 18px "DungGeunMo", "Pretendard", monospace'
        : 'bold 13px "DungGeunMo", "Pretendard", monospace';
      this.ctx.lineWidth = 3;
      this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
      this.ctx.strokeText(label, x, y);

      this.ctx.fillStyle = item.isCrit ? "#FFD166" : "#F3F1EA";
      this.ctx.fillText(label, x, y);
    }

    this.ctx.restore();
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
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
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
    this.ctx.fillStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.fillRect(
      x - CROSSHAIR_GAP - CROSSHAIR_ARM - 1,
      y - 2,
      CROSSHAIR_ARM + 2,
      4,
    );
    this.ctx.fillRect(x + CROSSHAIR_GAP - 1, y - 2, CROSSHAIR_ARM + 2, 4);
    this.ctx.fillRect(
      x - 2,
      y - CROSSHAIR_GAP - CROSSHAIR_ARM - 1,
      4,
      CROSSHAIR_ARM + 2,
    );
    this.ctx.fillRect(x - 2, y + CROSSHAIR_GAP - 1, 4, CROSSHAIR_ARM + 2);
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

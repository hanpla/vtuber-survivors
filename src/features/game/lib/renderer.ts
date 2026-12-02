import type { StageConfig } from "@/features/stages/types";

import type {
  ActiveSpecialWarning,
  CameraState,
  DamageNumberEntity,
  EnemyEntity,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  SpecialBarrageStrikeEntity,
  Vec2,
  XpGemEntity,
} from "../types";
import { EntityRenderer } from "./entity-renderer";
import { BackgroundRenderer } from "./rendering/background-renderer";
import {
  renderBarrageProjectiles,
  renderBarrageTelegraphs,
} from "./rendering/barrage-renderer";
import type { ViewportBounds } from "./rendering/canvas-helpers";
import {
  isInViewport,
  projectToScreenX,
  projectToScreenY,
} from "./rendering/canvas-helpers";
import { renderProjectiles } from "./rendering/projectile-renderer";
import {
  renderAimIndicator,
  renderCrosshair,
} from "./rendering/reticle-renderer";
import { SpriteCache } from "./rendering/sprite-cache";
import {
  drawEntityShadowPath,
  ENTITY_SHADOW_COLOR,
  renderDamageNumbers,
  renderDamageVignette,
  renderEntityShadow,
  renderParticles,
  renderTensionAura,
  renderXpGems,
} from "./rendering/vfx-renderer";
import { renderSpecialWarnings } from "./rendering/warning-renderer";

export type RenderSceneState = {
  stage: StageConfig;
  camera: CameraState;
  player: PlayerState;
  enemies: readonly EnemyEntity[];
  projectiles: readonly ProjectileEntity[];
  barrageStrikes: readonly SpecialBarrageStrikeEntity[];
  xpGems: readonly XpGemEntity[];
  damageNumbers: readonly DamageNumberEntity[];
  particles: readonly ParticleEntity[];
  specialWarnings: readonly ActiveSpecialWarning[];
  elapsedSeconds: number;
  tensionAuraColor: string;
  damageVignetteAlpha: number;
  mouseScreen: Vec2;
};

const compareEnemyDepth = (a: EnemyEntity, b: EnemyEntity): number =>
  a.y + a.radius - (b.y + b.radius) || a.id - b.id;

export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly spriteCache = new SpriteCache();
  private readonly backgroundRenderer = new BackgroundRenderer();
  private readonly entityRenderer = new EntityRenderer(this.spriteCache);
  private readonly viewport: ViewportBounds = {
    cameraLeft: 0,
    cameraTop: 0,
    viewportWidth: 1,
    viewportHeight: 1,
  };
  private readonly visibleEnemies: EnemyEntity[] = [];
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
      barrageStrikes,
      xpGems,
      damageNumbers,
      particles,
      specialWarnings,
      elapsedSeconds,
      tensionAuraColor,
      damageVignetteAlpha,
      mouseScreen,
    } = scene;

    this.viewport.cameraLeft = Math.round(
      camera.x - camera.viewportWidth * 0.5 + camera.shakeOffsetX,
    );
    this.viewport.cameraTop = Math.round(
      camera.y - camera.viewportHeight * 0.5 + camera.shakeOffsetY,
    );
    this.viewport.viewportWidth = camera.viewportWidth;
    this.viewport.viewportHeight = camera.viewportHeight;

    this.backgroundRenderer.render(
      this.ctx,
      stage,
      this.viewport,
      this.spriteCache,
    );

    const playerScreenX = projectToScreenX(player.x, this.viewport.cameraLeft);
    const playerScreenY = projectToScreenY(player.y, this.viewport.cameraTop);

    if (specialWarnings.length > 0) {
      renderSpecialWarnings(
        this.ctx,
        specialWarnings,
        camera.viewportWidth,
        camera.viewportHeight,
        playerScreenX,
        playerScreenY,
        elapsedSeconds,
      );
    }

    if (barrageStrikes.length > 0) {
      renderBarrageTelegraphs(this.ctx, barrageStrikes, this.viewport);
    }

    if (
      player.maxTensionStacks > 0 &&
      player.tensionStacks >= player.maxTensionStacks
    ) {
      renderTensionAura(
        this.ctx,
        playerScreenX,
        playerScreenY,
        player.radius,
        elapsedSeconds,
        tensionAuraColor,
      );
    }

    renderXpGems(
      this.ctx,
      xpGems,
      this.viewport,
      this.spriteCache,
      elapsedSeconds,
    );
    this.renderEnemies(enemies);

    renderEntityShadow(this.ctx, playerScreenX, playerScreenY, player.radius);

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

    renderAimIndicator(
      this.ctx,
      playerScreenX,
      playerScreenY,
      player.radius,
      player.aimAngle,
      player.visual.accentColor ?? "#F2B632",
    );

    renderProjectiles(this.ctx, projectiles, this.viewport, this.spriteCache);

    if (barrageStrikes.length > 0) {
      renderBarrageProjectiles(
        this.ctx,
        barrageStrikes,
        this.viewport,
        this.spriteCache,
      );
    }

    renderParticles(this.ctx, particles, this.viewport);
    renderDamageNumbers(this.ctx, damageNumbers, this.viewport);

    if (damageVignetteAlpha > 0) {
      renderDamageVignette(
        this.ctx,
        camera.viewportWidth,
        camera.viewportHeight,
        damageVignetteAlpha,
      );
    }

    renderCrosshair(this.ctx, mouseScreen.x, mouseScreen.y);
  }

  public destroy(): void {
    this.visibleEnemies.length = 0;
    this.backgroundRenderer.clear();
    this.entityRenderer.clearCache();
    this.spriteCache.clear();
  }

  private applyPixelPerfectContext(): void {
    this.ctx.imageSmoothingEnabled = false;
  }

  private renderEnemies(enemies: readonly EnemyEntity[]): void {
    const visible = this.visibleEnemies;
    visible.length = 0;

    for (const enemy of enemies) {
      if (!enemy.isAlive) {
        continue;
      }

      const screenX = projectToScreenX(enemy.x, this.viewport.cameraLeft);
      const screenY = projectToScreenY(enemy.y, this.viewport.cameraTop);
      if (!isInViewport(screenX, screenY, this.viewport)) {
        continue;
      }

      visible.push(enemy);
    }

    if (visible.length === 0) {
      return;
    }

    visible.sort(compareEnemyDepth);

    // Batch enemy shadows in a single save/restore pass
    this.ctx.save();
    this.ctx.fillStyle = ENTITY_SHADOW_COLOR;
    for (const enemy of visible) {
      const screenX = projectToScreenX(enemy.x, this.viewport.cameraLeft);
      const screenY = projectToScreenY(enemy.y, this.viewport.cameraTop);
      drawEntityShadowPath(this.ctx, screenX, screenY, enemy.radius);
    }
    this.ctx.restore();

    for (const enemy of visible) {
      const screenX = projectToScreenX(enemy.x, this.viewport.cameraLeft);
      const screenY = projectToScreenY(enemy.y, this.viewport.cameraTop);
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
}

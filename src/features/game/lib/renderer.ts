import type { StageConfig } from "@/features/stages/types";

import type {
  ActiveSpecialWarning,
  CameraState,
  DamageNumberEntity,
  EnemyEntity,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  ResolvedLineRushDirection,
  SpecialBarrageStrikeEntity,
  Vec2,
  XpGemEntity,
} from "../types";
import { EntityRenderer } from "./entity-renderer";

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
      barrageStrikes,
      xpGems,
      damageNumbers,
      particles,
      specialWarnings,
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

    if (specialWarnings.length > 0) {
      this.renderSpecialWarnings(
        specialWarnings,
        camera.viewportWidth,
        camera.viewportHeight,
        playerScreenX,
        playerScreenY,
        elapsedSeconds,
      );
    }

    if (barrageStrikes.length > 0) {
      this.renderBarrageTelegraphs(
        barrageStrikes,
        cameraLeft,
        cameraTop,
        camera.viewportWidth,
        camera.viewportHeight,
      );
    }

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

    this.renderXpGems(
      xpGems,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
    );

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

    if (barrageStrikes.length > 0) {
      this.renderBarrageProjectiles(
        barrageStrikes,
        cameraLeft,
        cameraTop,
        camera.viewportWidth,
        camera.viewportHeight,
      );
    }

    this.renderParticles(
      particles,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
    );
    this.renderDamageNumbers(
      damageNumbers,
      cameraLeft,
      cameraTop,
      camera.viewportWidth,
      camera.viewportHeight,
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

  private renderSpecialWarnings(
    warnings: readonly ActiveSpecialWarning[],
    viewportWidth: number,
    viewportHeight: number,
    playerScreenX: number,
    playerScreenY: number,
    elapsedSeconds: number,
  ): void {
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(elapsedSeconds * 10));

    for (const warning of warnings) {
      if (warning.pattern === "line_rush") {
        this.renderLineRushWarning(
          warning.direction ?? "left_to_right",
          viewportWidth,
          viewportHeight,
          pulse,
        );
      } else {
        this.renderCircleSiegeWarning(
          playerScreenX,
          playerScreenY,
          warning.radius ?? 380,
          pulse,
        );
      }
    }
  }

  private renderLineRushWarning(
    direction: ResolvedLineRushDirection,
    viewportWidth: number,
    viewportHeight: number,
    pulse: number,
  ): void {
    const lineCount = 5;
    const edgeBandThickness = 36;
    const arrowSize = 12;

    this.ctx.save();

    if (direction === "left_to_right" || direction === "right_to_left") {
      const isLeft = direction === "left_to_right";
      const bandTop = Math.round(viewportHeight * 0.1);
      const bandHeight = Math.round(viewportHeight * 0.8);
      const edgeX = isLeft ? 0 : viewportWidth - edgeBandThickness;

      // Danger edge highlight strip
      this.ctx.fillStyle = "#FF595E";
      this.ctx.globalAlpha = 0.22 * pulse;
      this.ctx.fillRect(edgeX, bandTop, edgeBandThickness, bandHeight);

      // Dashed horizontal rush guide lines across the screen
      this.ctx.strokeStyle = "#FF595E";
      this.ctx.lineWidth = 2;
      this.ctx.globalAlpha = 0.42 * pulse;
      this.ctx.setLineDash([12, 10]);

      for (let i = 0; i < lineCount; i += 1) {
        const y = Math.round(
          bandTop + (bandHeight * (i + 0.5)) / lineCount,
        );
        this.ctx.beginPath();
        this.ctx.moveTo(0, y);
        this.ctx.lineTo(viewportWidth, y);
        this.ctx.stroke();
      }

      this.ctx.setLineDash([]);

      // Blinking directional arrows along the entry edge
      const arrowCenterX = isLeft ? 20 : viewportWidth - 20;
      const dirSign = isLeft ? 1 : -1;
      for (let i = 0; i < lineCount; i += 1) {
        const y = Math.round(
          bandTop + (bandHeight * (i + 0.5)) / lineCount,
        );
        this.drawWarningArrow(
          arrowCenterX,
          y,
          dirSign,
          0,
          arrowSize,
          pulse,
        );
      }
    } else {
      // top_to_bottom
      const bandLeft = Math.round(viewportWidth * 0.1);
      const bandWidth = Math.round(viewportWidth * 0.8);

      this.ctx.fillStyle = "#FF595E";
      this.ctx.globalAlpha = 0.22 * pulse;
      this.ctx.fillRect(bandLeft, 0, bandWidth, edgeBandThickness);

      this.ctx.strokeStyle = "#FF595E";
      this.ctx.lineWidth = 2;
      this.ctx.globalAlpha = 0.42 * pulse;
      this.ctx.setLineDash([12, 10]);

      for (let i = 0; i < lineCount; i += 1) {
        const x = Math.round(
          bandLeft + (bandWidth * (i + 0.5)) / lineCount,
        );
        this.ctx.beginPath();
        this.ctx.moveTo(x, 0);
        this.ctx.lineTo(x, viewportHeight);
        this.ctx.stroke();
      }

      this.ctx.setLineDash([]);

      const arrowCenterY = 20;
      for (let i = 0; i < lineCount; i += 1) {
        const x = Math.round(
          bandLeft + (bandWidth * (i + 0.5)) / lineCount,
        );
        this.drawWarningArrow(x, arrowCenterY, 0, 1, arrowSize, pulse);
      }
    }

    this.ctx.restore();
  }

  private drawWarningArrow(
    centerX: number,
    centerY: number,
    dirX: number,
    dirY: number,
    size: number,
    pulse: number,
  ): void {
    const perpX = -dirY;
    const perpY = dirX;
    const tipX = Math.round(centerX + dirX * size);
    const tipY = Math.round(centerY + dirY * size);
    const backX = centerX - dirX * Math.round(size * 0.65);
    const backY = centerY - dirY * Math.round(size * 0.65);
    const wing = Math.round(size * 0.85);

    this.ctx.globalAlpha = 0.9 * pulse;
    this.ctx.fillStyle = "#FF595E";
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 2;

    this.ctx.beginPath();
    this.ctx.moveTo(tipX, tipY);
    this.ctx.lineTo(
      Math.round(backX + perpX * wing),
      Math.round(backY + perpY * wing),
    );
    this.ctx.lineTo(
      Math.round(backX - perpX * wing),
      Math.round(backY - perpY * wing),
    );
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();
  }

  private renderCircleSiegeWarning(
    playerScreenX: number,
    playerScreenY: number,
    radius: number,
    pulse: number,
  ): void {
    this.ctx.save();
    this.ctx.strokeStyle = "#FF595E";
    this.ctx.lineWidth = 3;
    this.ctx.globalAlpha = 0.55 * pulse;
    this.ctx.setLineDash([14, 10]);

    this.ctx.beginPath();
    this.ctx.arc(playerScreenX, playerScreenY, Math.round(radius), 0, Math.PI * 2);
    this.ctx.stroke();

    this.ctx.setLineDash([]);
    this.ctx.restore();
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

  private renderXpGems(
    xpGems: readonly XpGemEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    if (xpGems.length === 0) {
      return;
    }

    this.ctx.save();
    for (const gem of xpGems) {
      if (!gem.alive) {
        continue;
      }

      const screenX = Math.round(gem.x - cameraLeft);
      const screenY = Math.round(gem.y - cameraTop);
      if (
        screenX < -VIEWPORT_CULL_MARGIN ||
        screenX > viewportWidth + VIEWPORT_CULL_MARGIN ||
        screenY < -VIEWPORT_CULL_MARGIN ||
        screenY > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      const r = Math.max(4, Math.round(gem.radius));
      this.ctx.fillStyle = gem.color;
      this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
      this.ctx.lineWidth = 2;

      this.ctx.beginPath();
      this.ctx.moveTo(screenX, screenY - r);
      this.ctx.lineTo(screenX + r, screenY);
      this.ctx.lineTo(screenX, screenY + r);
      this.ctx.lineTo(screenX - r, screenY);
      this.ctx.closePath();
      this.ctx.fill();
      this.ctx.stroke();

      // Tiny pixel specular glint
      this.ctx.fillStyle = "#FFFFFF";
      this.ctx.fillRect(screenX - 2, screenY - Math.max(2, Math.round(r * 0.45)), 2, 2);
    }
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
      } else if (projectile.kind === "orbit") {
        this.renderOrbitOrb(
          screenX,
          screenY,
          projectile.radius,
          projectile.color,
          projectile.accentColor,
        );
      } else if (projectile.kind === "homing") {
        this.renderHomingNote(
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

  private renderOrbitOrb(
    screenX: number,
    screenY: number,
    radius: number,
    color: string,
    accentColor: string,
  ): void {
    const r = Math.max(6, Math.round(radius));

    this.ctx.save();
    this.ctx.globalAlpha = 0.3;
    this.ctx.fillStyle = accentColor;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, r + 4, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = color;
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(screenX, screenY, r, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = "#FFFFFF";
    this.ctx.fillRect(screenX - 3, screenY - 3, 4, 4);
    this.ctx.restore();
  }

  private renderHomingNote(
    screenX: number,
    screenY: number,
    radius: number,
    rotation: number,
    color: string,
    accentColor: string,
  ): void {
    const r = Math.max(6, Math.round(radius));

    this.ctx.save();
    this.ctx.translate(screenX, screenY);
    this.ctx.rotate(rotation);

    // Trailing energy tail
    this.ctx.fillStyle = accentColor;
    this.ctx.globalAlpha = 0.75;
    this.ctx.fillRect(-r - 6, -2, 6, 4);

    // Note head diamond-arrow
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = color;
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(r + 2, 0);
    this.ctx.lineTo(-r + 2, -r);
    this.ctx.lineTo(-r - 2, 0);
    this.ctx.lineTo(-r + 2, r);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = "#FFFFFF";
    this.ctx.fillRect(-2, -2, 3, 3);
    this.ctx.restore();
  }

  private renderBarrageTelegraphs(
    strikes: readonly SpecialBarrageStrikeEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    this.ctx.save();

    for (const strike of strikes) {
      if (!strike.alive) {
        continue;
      }

      const screenX = Math.round(strike.targetX - cameraLeft);
      const screenY = Math.round(strike.targetY - cameraTop);
      const cullMargin = strike.impactRadius + VIEWPORT_CULL_MARGIN;
      if (
        screenX < -cullMargin ||
        screenX > viewportWidth + cullMargin ||
        screenY < -cullMargin ||
        screenY > viewportHeight + cullMargin
      ) {
        continue;
      }

      const radius = Math.round(strike.impactRadius);

      if (!strike.hasImpacted) {
        const progress = Math.max(
          0,
          Math.min(1, strike.elapsedSeconds / Math.max(0.01, strike.telegraphSeconds)),
        );

        // Translucent target zone fill
        this.ctx.globalAlpha = 0.12 + progress * 0.16;
        this.ctx.fillStyle = strike.color;
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
        this.ctx.fill();

        // Outer red/gold warning ring
        this.ctx.globalAlpha = 0.85;
        this.ctx.strokeStyle = "#FF595E";
        this.ctx.lineWidth = 3;
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
        this.ctx.stroke();

        // Inner gold expanding timing ring
        const innerRadius = Math.max(4, Math.round(radius * progress));
        this.ctx.globalAlpha = 0.9;
        this.ctx.strokeStyle = strike.accentColor;
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, innerRadius, 0, Math.PI * 2);
        this.ctx.stroke();

        // Center target marker
        this.ctx.globalAlpha = 0.95;
        this.ctx.fillStyle = strike.accentColor;
        this.ctx.fillRect(screenX - 4, screenY - 1, 8, 2);
        this.ctx.fillRect(screenX - 1, screenY - 4, 2, 8);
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

        // Brief bright impact flash fill
        if (impactProgress < 0.45) {
          this.ctx.globalAlpha = (1 - impactProgress / 0.45) * 0.45;
          this.ctx.fillStyle = "#FFF3CC";
          this.ctx.beginPath();
          this.ctx.arc(screenX, screenY, Math.round(radius * 0.92), 0, Math.PI * 2);
          this.ctx.fill();
        }

        // Expanding shockwave ring
        const shockRadius = Math.round(radius * (0.85 + impactProgress * 0.35));
        this.ctx.globalAlpha = fade * 0.9;
        this.ctx.strokeStyle = strike.accentColor;
        this.ctx.lineWidth = Math.max(1, Math.round(5 * fade));
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, shockRadius, 0, Math.PI * 2);
        this.ctx.stroke();
      }
    }

    this.ctx.restore();
  }

  private renderBarrageProjectiles(
    strikes: readonly SpecialBarrageStrikeEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    for (const strike of strikes) {
      if (!strike.alive || strike.hasImpacted) {
        continue;
      }

      const progress = Math.max(
        0,
        Math.min(1, strike.elapsedSeconds / Math.max(0.01, strike.telegraphSeconds)),
      );
      const fallProgress = progress * progress;
      const worldY = strike.startY + (strike.targetY - strike.startY) * fallProgress;

      const screenX = Math.round(strike.targetX - cameraLeft);
      const screenY = Math.round(worldY - cameraTop);

      if (
        screenX < -VIEWPORT_CULL_MARGIN ||
        screenX > viewportWidth + VIEWPORT_CULL_MARGIN ||
        screenY < -120 ||
        screenY > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      // Falling speed trail above the bomb
      this.ctx.save();
      this.ctx.globalAlpha = 0.45;
      this.ctx.fillStyle = strike.accentColor;
      this.ctx.fillRect(screenX - 4, screenY - 56, 8, 44);
      this.ctx.globalAlpha = 0.25;
      this.ctx.fillStyle = strike.color;
      this.ctx.fillRect(screenX - 10, screenY - 40, 20, 28);
      this.ctx.restore();

      if (strike.variant === "tambourine") {
        // Giant glowing tambourine bomb
        this.ctx.save();
        this.ctx.globalAlpha = 0.3;
        this.ctx.fillStyle = strike.accentColor;
        this.ctx.beginPath();
        this.ctx.arc(screenX, screenY, 28, 0, Math.PI * 2);
        this.ctx.fill();
        this.ctx.restore();

        this.renderBoomerangTambourine(
          screenX,
          screenY,
          23,
          strike.rotation,
          strike.color,
          strike.accentColor,
        );
      } else {
        this.renderBarrageNoteBomb(
          screenX,
          screenY,
          strike.rotation * 0.25,
          strike.color,
          strike.accentColor,
        );
      }
    }
  }

  private renderBarrageNoteBomb(
    screenX: number,
    screenY: number,
    tilt: number,
    color: string,
    accentColor: string,
  ): void {
    this.ctx.save();
    this.ctx.translate(screenX, screenY);
    this.ctx.rotate(Math.sin(tilt) * 0.28);

    // Outer glow
    this.ctx.globalAlpha = 0.32;
    this.ctx.fillStyle = accentColor;
    this.ctx.beginPath();
    this.ctx.arc(0, 4, 24, 0, Math.PI * 2);
    this.ctx.fill();

    // Eighth note stem & flag
    this.ctx.globalAlpha = 1;
    this.ctx.fillStyle = accentColor;
    this.ctx.strokeStyle = PIXEL_OUTLINE_COLOR;
    this.ctx.lineWidth = 2;
    this.ctx.fillRect(4, -22, 6, 26);
    this.ctx.strokeRect(4, -22, 6, 26);

    this.ctx.beginPath();
    this.ctx.moveTo(10, -22);
    this.ctx.lineTo(22, -14);
    this.ctx.lineTo(22, -6);
    this.ctx.lineTo(10, -13);
    this.ctx.closePath();
    this.ctx.fill();
    this.ctx.stroke();

    // Note head
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.ellipse(-2, 8, 13, 10, -0.3, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.stroke();

    // Specular pixel glint
    this.ctx.fillStyle = "#FFF3CC";
    this.ctx.fillRect(-8, 4, 5, 4);

    this.ctx.restore();
  }

  private renderParticles(
    particles: readonly ParticleEntity[],
    cameraLeft: number,
    cameraTop: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    if (particles.length === 0) {
      return;
    }

    this.ctx.save();
    for (const particle of particles) {
      if (!particle.alive) {
        continue;
      }

      const size = Math.max(2, Math.round(particle.size));
      const x = Math.round(particle.x - cameraLeft - size * 0.5);
      const y = Math.round(particle.y - cameraTop - size * 0.5);
      if (
        x < -VIEWPORT_CULL_MARGIN ||
        x > viewportWidth + VIEWPORT_CULL_MARGIN ||
        y < -VIEWPORT_CULL_MARGIN ||
        y > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      const lifeRatio = Math.max(0, 1 - particle.age / Math.max(0.01, particle.maxAge));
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
    viewportWidth: number,
    viewportHeight: number,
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

      const x = Math.round(item.x - cameraLeft);
      const y = Math.round(item.y - cameraTop);
      if (
        x < -VIEWPORT_CULL_MARGIN ||
        x > viewportWidth + VIEWPORT_CULL_MARGIN ||
        y < -VIEWPORT_CULL_MARGIN ||
        y > viewportHeight + VIEWPORT_CULL_MARGIN
      ) {
        continue;
      }

      const progress = item.age / Math.max(0.01, item.maxAge);
      const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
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

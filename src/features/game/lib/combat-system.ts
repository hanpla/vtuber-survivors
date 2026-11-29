import type {
  SkillSlotSnapshot,
  SpecialConfig,
  TensionStackRules,
} from "@/features/skills/types";

import type {
  DamageNumberEntity,
  EnemyEntity,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
  SpecialBarrageStrikeEntity,
} from "../types";
import { clamp01, distanceSq } from "./math";
import {
  applyKillToTension,
  computeEffectiveAttackSpeed,
  updateTensionDecay,
} from "./player-buff-system";
import type { SpatialGrid } from "./spatial-grid";
import {
  resetVfxIds,
  spawnBarrageExplosionParticles,
  spawnDamageNumber,
  spawnDeathParticles,
  updateDamageNumbers,
  updateParticles,
} from "./vfx-system";
import { rollDamage, WeaponSystem } from "./weapon-system";

const ENEMY_HIT_FLASH_SECONDS = 0.08;
const PLAYER_INVINCIBLE_SECONDS = 0.4;
const PLAYER_HIT_FLASH_SECONDS = 0.12;
const PLAYER_HIT_SHAKE_INTENSITY = 5;
const PLAYER_HIT_SHAKE_DURATION = 0.16;
const PROJECTILE_KNOCKBACK_IMPULSE = 14;

const BARRAGE_FALL_HEIGHT = 520;
const BARRAGE_IMPACT_VISUAL_SECONDS = 0.22;
const BARRAGE_SPIN_RAD_PER_SEC = 10;
const BARRAGE_KNOCKBACK_DISPLACEMENT_SCALE = 0.16;
const BARRAGE_IMPACT_SHAKE_INTENSITY = 3.2;
const BARRAGE_IMPACT_SHAKE_DURATION = 0.1;

export type CombatUpdateContext = {
  dt: number;
  player: PlayerState;
  weapons: readonly SkillSlotSnapshot[];
  tensionRules: TensionStackRules | null;
  enemyGrid: SpatialGrid<EnemyEntity>;
  projectiles: ProjectileEntity[];
  barrageStrikes: SpecialBarrageStrikeEntity[];
  damageNumbers: DamageNumberEntity[];
  particles: ParticleEntity[];
  showDamageNumbers: boolean;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onPlayerDamaged: (
    damage: number,
    shakeIntensity: number,
    shakeDuration: number,
  ) => void;
  onBarrageImpact?: (shakeIntensity: number, shakeDuration: number) => void;
};

type EnemyHitParams = {
  enemy: EnemyEntity;
  damage: number;
  isCrit: boolean;
  knockbackDirX: number;
  knockbackDirY: number;
  knockbackDistance: number;
  fallbackRandomDirection?: boolean;
};

export const isCircleColliding = (
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean => {
  const combinedRadius = ar + br;
  return distanceSq(ax, ay, bx, by) <= combinedRadius * combinedRadius;
};

export class CombatSystem {
  private readonly weaponSystem = new WeaponSystem();
  private readonly enemyQueryBuffer: EnemyEntity[] = [];
  private nextBarrageId = 1;

  public update(context: CombatUpdateContext): void {
    const {
      dt,
      player,
      weapons,
      tensionRules,
      enemyGrid,
      projectiles,
      damageNumbers,
      particles,
    } = context;

    const effectiveAttackSpeed = computeEffectiveAttackSpeed(
      player,
      tensionRules,
    );

    updateTensionDecay(dt, player, tensionRules);
    this.weaponSystem.update(
      dt,
      player,
      weapons,
      effectiveAttackSpeed,
      enemyGrid,
      projectiles,
    );
    this.resolveProjectileEnemyCollisions(context);
    this.updateBarrageStrikes(context);
    this.resolveEnemyPlayerCollisions(context);
    updateDamageNumbers(dt, damageNumbers);
    updateParticles(dt, particles);
  }

  // Kept here until R-03 extracts special-system.ts
  public spawnBarrageStrike(
    barrageStrikes: SpecialBarrageStrikeEntity[],
    targetX: number,
    targetY: number,
    special: SpecialConfig,
  ): void {
    const { barrage, icon } = special;
    barrageStrikes.push({
      id: this.allocateBarrageId(),
      targetX,
      targetY,
      startY: targetY - BARRAGE_FALL_HEIGHT,
      impactRadius: barrage.impactRadius,
      damageMultiplier: barrage.damageMultiplier,
      knockbackForce: barrage.knockbackForce,
      elapsedSeconds: 0,
      telegraphSeconds: barrage.telegraphSeconds,
      impactVisualSeconds: BARRAGE_IMPACT_VISUAL_SECONDS,
      hasImpacted: false,
      variant: Math.random() < 0.6 ? "tambourine" : "note",
      rotation: Math.random() * Math.PI * 2,
      color: icon.color,
      accentColor: icon.accentColor,
      alive: true,
    });
  }

  public reset(): void {
    this.weaponSystem.reset();
    resetVfxIds();
    this.nextBarrageId = 1;
  }

  private allocateBarrageId(): number {
    const id = this.nextBarrageId;
    this.nextBarrageId += 1;
    return id;
  }

  private applyDamageToEnemy(
    context: CombatUpdateContext,
    hit: EnemyHitParams,
  ): void {
    const {
      enemy,
      damage,
      isCrit,
      knockbackDirX,
      knockbackDirY,
      knockbackDistance,
      fallbackRandomDirection = false,
    } = hit;

    enemy.hp -= damage;
    enemy.hitFlashTimer = ENEMY_HIT_FLASH_SECONDS;

    const resist = clamp01(enemy.knockbackResistance);
    const knockbackScale = 1 - resist;
    if (knockbackScale > 0 && knockbackDistance > 0) {
      const scaledDistance = knockbackDistance * knockbackScale;
      const dirLength = Math.hypot(knockbackDirX, knockbackDirY);
      if (dirLength > 0.001) {
        enemy.x += (knockbackDirX / dirLength) * scaledDistance;
        enemy.y += (knockbackDirY / dirLength) * scaledDistance;
      } else if (fallbackRandomDirection) {
        const fallbackAngle = Math.random() * Math.PI * 2;
        enemy.x += Math.cos(fallbackAngle) * scaledDistance;
        enemy.y += Math.sin(fallbackAngle) * scaledDistance;
      }
    }

    if (context.showDamageNumbers) {
      spawnDamageNumber(
        context.damageNumbers,
        enemy.x,
        enemy.y - enemy.radius * 0.5,
        damage,
        isCrit,
      );
    }

    if (enemy.hp <= 0) {
      enemy.alive = false;
      spawnDeathParticles(
        context.particles,
        enemy.x,
        enemy.y,
        enemy.visual.placeholderColor,
      );
      applyKillToTension(context.player, context.tensionRules);
      context.onEnemyKilled(enemy);
    }
  }

  private resolveProjectileEnemyCollisions(context: CombatUpdateContext): void {
    const { player, projectiles, enemyGrid } = context;

    for (const projectile of projectiles) {
      if (!projectile.alive) {
        continue;
      }

      const hitCooldown = projectile.hitCooldownSeconds ?? 0.25;
      const nearbyEnemies = enemyGrid.queryRadius(
        projectile.x,
        projectile.y,
        projectile.radius,
        this.enemyQueryBuffer,
      );

      for (let i = 0; i < nearbyEnemies.length; i += 1) {
        const enemy = nearbyEnemies[i];
        if (enemy === undefined || !enemy.alive) {
          continue;
        }
        if (projectile.hitCooldowns.has(enemy.id)) {
          continue;
        }

        if (
          !isCircleColliding(
            projectile.x,
            projectile.y,
            projectile.radius,
            enemy.x,
            enemy.y,
            enemy.radius,
          )
        ) {
          continue;
        }

        projectile.hitCooldowns.set(enemy.id, hitCooldown);
        const hitRoll =
          projectile.kind === "orbit"
            ? rollDamage(projectile.damage, player)
            : { damage: projectile.damage, isCrit: projectile.isCrit };

        this.applyDamageToEnemy(context, {
          enemy,
          damage: hitRoll.damage,
          isCrit: hitRoll.isCrit,
          knockbackDirX: projectile.vx,
          knockbackDirY: projectile.vy,
          knockbackDistance: PROJECTILE_KNOCKBACK_IMPULSE,
        });

        if (projectile.kind === "homing") {
          projectile.alive = false;
          break;
        }
      }
    }
  }

  private updateBarrageStrikes(context: CombatUpdateContext): void {
    const { dt, barrageStrikes } = context;

    for (const strike of barrageStrikes) {
      if (!strike.alive) {
        continue;
      }

      strike.elapsedSeconds += dt;
      strike.rotation += BARRAGE_SPIN_RAD_PER_SEC * dt;

      if (
        !strike.hasImpacted &&
        strike.elapsedSeconds >= strike.telegraphSeconds
      ) {
        strike.hasImpacted = true;
        this.resolveBarrageImpact(strike, context);
      }

      if (
        strike.hasImpacted &&
        strike.elapsedSeconds >=
          strike.telegraphSeconds + strike.impactVisualSeconds
      ) {
        strike.alive = false;
      }
    }
  }

  private resolveBarrageImpact(
    strike: SpecialBarrageStrikeEntity,
    context: CombatUpdateContext,
  ): void {
    const { player, enemyGrid, particles, onBarrageImpact } = context;
    const nearbyEnemies = enemyGrid.queryRadius(
      strike.targetX,
      strike.targetY,
      strike.impactRadius,
      this.enemyQueryBuffer,
    );
    const knockbackDistance =
      strike.knockbackForce * BARRAGE_KNOCKBACK_DISPLACEMENT_SCALE;

    for (let i = 0; i < nearbyEnemies.length; i += 1) {
      const enemy = nearbyEnemies[i];
      if (enemy === undefined || !enemy.alive) {
        continue;
      }

      if (
        !isCircleColliding(
          strike.targetX,
          strike.targetY,
          strike.impactRadius,
          enemy.x,
          enemy.y,
          enemy.radius,
        )
      ) {
        continue;
      }

      const { damage, isCrit } = rollDamage(strike.damageMultiplier, player);
      this.applyDamageToEnemy(context, {
        enemy,
        damage,
        isCrit,
        knockbackDirX: enemy.x - strike.targetX,
        knockbackDirY: enemy.y - strike.targetY,
        knockbackDistance,
        fallbackRandomDirection: true,
      });
    }

    spawnBarrageExplosionParticles(
      particles,
      strike.targetX,
      strike.targetY,
      strike.color,
      strike.accentColor,
    );
    onBarrageImpact?.(
      BARRAGE_IMPACT_SHAKE_INTENSITY,
      BARRAGE_IMPACT_SHAKE_DURATION,
    );
  }

  private resolveEnemyPlayerCollisions(context: CombatUpdateContext): void {
    const { player, enemyGrid, onPlayerDamaged } = context;
    if (player.invincibleTimer > 0) {
      return;
    }

    const nearbyEnemies = enemyGrid.queryRadius(
      player.x,
      player.y,
      player.radius,
      this.enemyQueryBuffer,
    );

    for (let i = 0; i < nearbyEnemies.length; i += 1) {
      const enemy = nearbyEnemies[i];
      if (enemy === undefined || !enemy.alive) {
        continue;
      }

      if (
        isCircleColliding(
          player.x,
          player.y,
          player.radius,
          enemy.x,
          enemy.y,
          enemy.radius,
        )
      ) {
        const damage = Math.max(1, Math.round(enemy.contactDamage));
        player.hp = Math.max(0, player.hp - damage);
        player.invincibleTimer = PLAYER_INVINCIBLE_SECONDS;
        player.hitFlashTimer = PLAYER_HIT_FLASH_SECONDS;
        onPlayerDamaged(
          damage,
          PLAYER_HIT_SHAKE_INTENSITY,
          PLAYER_HIT_SHAKE_DURATION,
        );
        return;
      }
    }
  }
}

import type {
  SkillSlotSnapshot,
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
  spawnCritSparkParticles,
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
  damageNumbers: DamageNumberEntity[];
  particles: ParticleEntity[];
  showDamageNumbers: boolean;
  onWeaponFired?: () => void;
  onEnemyDamaged?: (isCrit: boolean) => void;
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
      context.onWeaponFired,
    );
    this.resolveProjectileEnemyCollisions(context);
    this.resolveEnemyPlayerCollisions(context);
    updateDamageNumbers(dt, damageNumbers);
    updateParticles(dt, particles);
  }

  public resolveBarrageImpact(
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
      if (enemy === undefined || !enemy.isAlive) {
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

      const { damage, isCrit } = rollDamage(strike.baseDamage, player);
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

  public reset(): void {
    this.weaponSystem.reset();
    resetVfxIds();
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
    if (isCrit) {
      spawnCritSparkParticles(context.particles, enemy.x, enemy.y);
    }
    context.onEnemyDamaged?.(isCrit);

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
      enemy.isAlive = false;
      spawnDeathParticles(
        context.particles,
        enemy.x,
        enemy.y,
        enemy.visual.placeholderColor,
        enemy.radius,
      );
      applyKillToTension(context.player, context.tensionRules);
      context.onEnemyKilled(enemy);
    }
  }

  private resolveProjectileEnemyCollisions(context: CombatUpdateContext): void {
    const { player, projectiles, enemyGrid } = context;

    for (const projectile of projectiles) {
      if (!projectile.isAlive) {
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
        if (enemy === undefined || !enemy.isAlive) {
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
          projectile.rollDamageOnHit === true
            ? rollDamage(projectile.damage, player)
            : { damage: projectile.damage, isCrit: projectile.isCrit };

        this.applyDamageToEnemy(context, {
          enemy,
          damage: hitRoll.damage,
          isCrit: hitRoll.isCrit,
          knockbackDirX: projectile.vx,
          knockbackDirY: projectile.vy,
          knockbackDistance: projectile.knockbackImpulse,
        });

        if (projectile.destroyOnHit === true) {
          projectile.isAlive = false;
          break;
        }
      }
    }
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
      if (enemy === undefined || !enemy.isAlive) {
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

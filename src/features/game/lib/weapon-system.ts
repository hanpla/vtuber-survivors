import { getWeaponById } from "@/features/skills/registry";
import type {
  BoomerangWeaponConfig,
  HomingWeaponConfig,
  OrbitWeaponConfig,
  SkillSlotSnapshot,
} from "@/features/skills/types";

import type { EnemyEntity, PlayerState, ProjectileEntity } from "../types";
import { clamp, distanceSq } from "./math";
import type { SpatialGrid } from "./spatial-grid";

const BOOMERANG_BASE_RADIUS = 13;
const BOOMERANG_LAUNCH_SPEED = 540;
const BOOMERANG_MIN_OUTBOUND_SPEED = 110;
const BOOMERANG_RETURN_ACCEL = 1500;
const BOOMERANG_MAX_RETURN_SPEED = 640;
const BOOMERANG_SPIN_RAD_PER_SEC = 14;
const INITIAL_WEAPON_DELAY_SECONDS = 0.15;
const HOMING_RETRY_COOLDOWN_SECONDS = 0.12;

export type DamageRollResult = {
  damage: number;
  isCrit: boolean;
};

export const rollDamage = (
  baseDamage: number,
  player: PlayerState,
): DamageRollResult => {
  const isCrit = Math.random() < player.critRate;
  const scaled =
    baseDamage * player.attackPower * (isCrit ? player.critMultiplier : 1);
  return {
    damage: Math.max(1, Math.round(scaled)),
    isCrit,
  };
};

export const getWeaponLevelSpec = <T>(
  levels: readonly T[],
  level: number,
): T | undefined => {
  if (levels.length === 0) {
    return undefined;
  }
  const levelIndex = clamp(level - 1, 0, levels.length - 1);
  return levels[levelIndex];
};

const normalizeAngleDelta = (delta: number): number => {
  let result = delta;
  while (result > Math.PI) {
    result -= Math.PI * 2;
  }
  while (result < -Math.PI) {
    result += Math.PI * 2;
  }
  return result;
};

export class WeaponSystem {
  private readonly weaponCooldowns = new Map<string, number>();
  private readonly orbitAngles = new Map<string, number>();
  private readonly orbitWeaponLevels = new Map<string, number>();
  private readonly enemyQueryBuffer: EnemyEntity[] = [];
  private nextProjectileId = 1;

  public update(
    dt: number,
    player: PlayerState,
    weapons: readonly SkillSlotSnapshot[],
    effectiveAttackSpeed: number,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
  ): void {
    this.updateWeaponFiring(
      dt,
      player,
      weapons,
      effectiveAttackSpeed,
      enemyGrid,
      projectiles,
    );
    this.updateProjectiles(dt, player, enemyGrid, projectiles);
  }

  public reset(): void {
    this.weaponCooldowns.clear();
    this.orbitAngles.clear();
    this.orbitWeaponLevels.clear();
    this.nextProjectileId = 1;
  }

  private allocateId(): number {
    const id = this.nextProjectileId;
    this.nextProjectileId += 1;
    return id;
  }

  private updateWeaponFiring(
    dt: number,
    player: PlayerState,
    weapons: readonly SkillSlotSnapshot[],
    effectiveAttackSpeed: number,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
  ): void {
    for (const slot of weapons) {
      const config = getWeaponById(slot.id);
      if (config === undefined) {
        continue;
      }

      if (config.kind === "orbit") {
        this.syncOrbitWeapon(dt, player, config, slot.level, projectiles);
        continue;
      }

      const currentCooldown =
        this.weaponCooldowns.get(slot.id) ?? INITIAL_WEAPON_DELAY_SECONDS;
      const nextCooldown = currentCooldown - dt * effectiveAttackSpeed;

      if (nextCooldown > 0) {
        this.weaponCooldowns.set(slot.id, nextCooldown);
        continue;
      }

      if (config.kind === "boomerang") {
        const spec = getWeaponLevelSpec(config.levels, slot.level);
        if (spec !== undefined) {
          this.fireBoomerangWeapon(player, config, spec, projectiles);
          this.weaponCooldowns.set(slot.id, spec.cooldownSeconds);
        }
        continue;
      }

      if (config.kind === "homing") {
        const spec = getWeaponLevelSpec(config.levels, slot.level);
        if (spec !== undefined) {
          const hasFired = this.fireHomingWeapon(
            player,
            config,
            spec,
            enemyGrid,
            projectiles,
          );
          this.weaponCooldowns.set(
            slot.id,
            hasFired ? spec.cooldownSeconds : HOMING_RETRY_COOLDOWN_SECONDS,
          );
        }
      }
    }
  }

  private syncOrbitWeapon(
    dt: number,
    player: PlayerState,
    config: OrbitWeaponConfig,
    level: number,
    projectiles: ProjectileEntity[],
  ): void {
    const spec = getWeaponLevelSpec(config.levels, level);
    if (spec === undefined) {
      return;
    }

    const baseAngle =
      (this.orbitAngles.get(config.id) ?? 0) + spec.orbitSpeedRadPerSec * dt;
    this.orbitAngles.set(config.id, baseAngle % (Math.PI * 2));

    const previousLevel = this.orbitWeaponLevels.get(config.id);
    let existingCount = 0;
    for (const projectile of projectiles) {
      if (
        projectile.isAlive &&
        projectile.kind === "orbit" &&
        projectile.weaponId === config.id
      ) {
        existingCount += 1;
      }
    }

    if (previousLevel !== level || existingCount !== spec.orbCount) {
      for (const projectile of projectiles) {
        if (projectile.kind === "orbit" && projectile.weaponId === config.id) {
          projectile.isAlive = false;
        }
      }

      const radius = Math.round(config.orbRadius * spec.sizeMultiplier);
      for (let i = 0; i < spec.orbCount; i += 1) {
        const angle = baseAngle + (Math.PI * 2 * i) / spec.orbCount;
        projectiles.push({
          id: this.allocateId(),
          weaponId: config.id,
          kind: "orbit",
          x: player.x + Math.cos(angle) * spec.orbitRadius,
          y: player.y + Math.sin(angle) * spec.orbitRadius,
          vx: -Math.sin(angle) * spec.orbitSpeedRadPerSec * spec.orbitRadius,
          vy: Math.cos(angle) * spec.orbitSpeedRadPerSec * spec.orbitRadius,
          radius,
          rotation: angle,
          // Orbit projectiles store base spec damage and roll attackPower/crit per hit
          damage: spec.damage,
          isCrit: false,
          age: 0,
          maxLifetime: Number.POSITIVE_INFINITY,
          hitCooldownSeconds: config.hitCooldownSeconds,
          orbitIndex: i,
          orbitCount: spec.orbCount,
          orbitRadius: spec.orbitRadius,
          orbitSpeedRadPerSec: spec.orbitSpeedRadPerSec,
          hitCooldowns: new Map<number, number>(),
          color: config.icon.color,
          accentColor: config.icon.accentColor,
          isAlive: true,
        });
      }

      this.orbitWeaponLevels.set(config.id, level);
      return;
    }

    // Update live position for active orbs (damage/crit is rolled on each enemy hit)
    for (const projectile of projectiles) {
      if (
        !projectile.isAlive ||
        projectile.kind !== "orbit" ||
        projectile.weaponId !== config.id
      ) {
        continue;
      }

      const index = projectile.orbitIndex ?? 0;
      const count = Math.max(1, projectile.orbitCount ?? spec.orbCount);
      const angle = baseAngle + (Math.PI * 2 * index) / count;
      const orbitRadius = projectile.orbitRadius ?? spec.orbitRadius;
      const angularSpeed =
        projectile.orbitSpeedRadPerSec ?? spec.orbitSpeedRadPerSec;

      projectile.x = player.x + Math.cos(angle) * orbitRadius;
      projectile.y = player.y + Math.sin(angle) * orbitRadius;
      projectile.vx = -Math.sin(angle) * angularSpeed * orbitRadius;
      projectile.vy = Math.cos(angle) * angularSpeed * orbitRadius;
      projectile.rotation = angle;
      projectile.damage = spec.damage;
    }
  }

  private fireHomingWeapon(
    player: PlayerState,
    config: HomingWeaponConfig,
    spec: HomingWeaponConfig["levels"][number],
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
  ): boolean {
    const maxDistSq = config.searchRadius * config.searchRadius;
    const candidates = enemyGrid.queryRadius(
      player.x,
      player.y,
      config.searchRadius,
      this.enemyQueryBuffer,
    );
    const nearby: Array<{ enemy: EnemyEntity; distSq: number }> = [];

    for (let i = 0; i < candidates.length; i += 1) {
      const enemy = candidates[i];
      if (enemy === undefined || !enemy.isAlive) {
        continue;
      }
      const distSq = distanceSq(enemy.x, enemy.y, player.x, player.y);
      if (distSq <= maxDistSq) {
        nearby.push({ enemy, distSq });
      }
    }

    if (nearby.length === 0) {
      return false;
    }

    nearby.sort((a, b) => a.distSq - b.distSq);

    const count = Math.max(1, spec.projectileCount);
    const radius = Math.round(config.projectileRadius * spec.sizeMultiplier);

    for (let i = 0; i < count; i += 1) {
      const targetEntry = nearby[i % nearby.length];
      if (targetEntry === undefined) {
        continue;
      }
      const target = targetEntry.enemy;
      const baseAngle = Math.atan2(target.y - player.y, target.x - player.x);
      const spreadOffset =
        count > 1 && nearby.length === 1
          ? (i - (count - 1) * 0.5) * 0.22
          : 0;
      const launchAngle = baseAngle + spreadOffset;
      const { damage, isCrit } = rollDamage(spec.damage, player);

      projectiles.push({
        id: this.allocateId(),
        weaponId: config.id,
        kind: "homing",
        x: player.x,
        y: player.y,
        vx: Math.cos(launchAngle) * spec.projectileSpeed,
        vy: Math.sin(launchAngle) * spec.projectileSpeed,
        radius,
        rotation: launchAngle,
        damage,
        isCrit,
        age: 0,
        maxLifetime: config.maxLifetimeSeconds,
        speed: spec.projectileSpeed,
        turnRateRadPerSec: config.turnRateRadPerSec,
        searchRadius: config.searchRadius,
        hitCooldowns: new Map<number, number>(),
        color: config.icon.color,
        accentColor: config.icon.accentColor,
        isAlive: true,
      });
    }

    return true;
  }

  private fireBoomerangWeapon(
    player: PlayerState,
    config: BoomerangWeaponConfig,
    spec: BoomerangWeaponConfig["levels"][number],
    projectiles: ProjectileEntity[],
  ): void {
    const count = Math.max(1, spec.projectileCount);
    const spreadRad = (spec.spreadDegrees * Math.PI) / 180;
    const radius = Math.round(BOOMERANG_BASE_RADIUS * spec.sizeMultiplier);

    for (let i = 0; i < count; i += 1) {
      const offsetAngle =
        count === 1
          ? 0
          : -spreadRad + (2 * spreadRad * i) / (count - 1);
      const launchAngle = player.aimAngle + offsetAngle;
      const { damage, isCrit } = rollDamage(spec.damage, player);

      projectiles.push({
        id: this.allocateId(),
        weaponId: config.id,
        kind: "boomerang",
        x: player.x,
        y: player.y,
        vx: Math.cos(launchAngle) * BOOMERANG_LAUNCH_SPEED,
        vy: Math.sin(launchAngle) * BOOMERANG_LAUNCH_SPEED,
        radius,
        rotation: launchAngle,
        damage,
        isCrit,
        age: 0,
        maxLifetime: config.maxLifetimeSeconds,
        phase: "outbound",
        traveledDistance: 0,
        maxRange: spec.range,
        hitCooldownSeconds: config.hitCooldownSeconds,
        returnCatchRadius: config.returnCatchRadius,
        hitCooldowns: new Map<number, number>(),
        color: config.icon.color,
        accentColor: config.icon.accentColor,
        isAlive: true,
      });
    }
  }

  private updateProjectiles(
    dt: number,
    player: PlayerState,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
  ): void {
    for (const projectile of projectiles) {
      if (!projectile.isAlive) {
        continue;
      }

      projectile.age += dt;
      if (
        projectile.kind !== "orbit" &&
        projectile.age >= projectile.maxLifetime
      ) {
        projectile.isAlive = false;
        continue;
      }

      // Decrement per-enemy hit cooldowns
      for (const [enemyId, remaining] of projectile.hitCooldowns) {
        const next = remaining - dt;
        if (next <= 0) {
          projectile.hitCooldowns.delete(enemyId);
        } else {
          projectile.hitCooldowns.set(enemyId, next);
        }
      }

      if (projectile.kind === "boomerang") {
        this.updateBoomerangProjectile(dt, player, projectile);
      } else if (projectile.kind === "homing") {
        this.updateHomingProjectile(dt, enemyGrid, projectile);
      }
    }
  }

  private updateHomingProjectile(
    dt: number,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectile: ProjectileEntity,
  ): void {
    const speed = projectile.speed ?? Math.hypot(projectile.vx, projectile.vy);
    const turnRate = projectile.turnRateRadPerSec ?? 6.5;
    const searchRadius = projectile.searchRadius ?? 420;
    const maxDistSq = searchRadius * searchRadius;

    const candidates = enemyGrid.queryRadius(
      projectile.x,
      projectile.y,
      searchRadius,
      this.enemyQueryBuffer,
    );

    let nearestEnemy: EnemyEntity | null = null;
    let nearestDistSq = maxDistSq;

    for (let i = 0; i < candidates.length; i += 1) {
      const enemy = candidates[i];
      if (enemy === undefined || !enemy.isAlive) {
        continue;
      }
      const distSq = distanceSq(enemy.x, enemy.y, projectile.x, projectile.y);
      if (distSq < nearestDistSq) {
        nearestDistSq = distSq;
        nearestEnemy = enemy;
      }
    }

    let heading = Math.atan2(projectile.vy, projectile.vx);
    if (nearestEnemy !== null) {
      const targetAngle = Math.atan2(
        nearestEnemy.y - projectile.y,
        nearestEnemy.x - projectile.x,
      );
      const delta = normalizeAngleDelta(targetAngle - heading);
      const maxTurn = turnRate * dt;
      const clampedDelta = clamp(delta, -maxTurn, maxTurn);
      heading += clampedDelta;
    }

    projectile.vx = Math.cos(heading) * speed;
    projectile.vy = Math.sin(heading) * speed;
    projectile.rotation = heading;
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
  }

  private updateBoomerangProjectile(
    dt: number,
    player: PlayerState,
    projectile: ProjectileEntity,
  ): void {
    projectile.rotation += BOOMERANG_SPIN_RAD_PER_SEC * dt;

    if (projectile.phase !== "returning") {
      const maxRange = projectile.maxRange ?? 280;
      const traveled = projectile.traveledDistance ?? 0;
      const progress = Math.min(1, traveled / Math.max(1, maxRange));

      // Smoothly decelerate as the boomerang approaches max range
      const targetSpeed =
        BOOMERANG_LAUNCH_SPEED * (1 - progress * 0.72) +
        BOOMERANG_MIN_OUTBOUND_SPEED * progress;
      const currentSpeed = Math.hypot(projectile.vx, projectile.vy);
      if (currentSpeed > 0.001) {
        const scale = targetSpeed / currentSpeed;
        projectile.vx *= scale;
        projectile.vy *= scale;
      }

      const stepX = projectile.vx * dt;
      const stepY = projectile.vy * dt;
      projectile.x += stepX;
      projectile.y += stepY;
      projectile.traveledDistance = traveled + Math.hypot(stepX, stepY);

      if (projectile.traveledDistance >= maxRange) {
        projectile.phase = "returning";
        projectile.vx *= 0.25;
        projectile.vy *= 0.25;
      }
      return;
    }

    // Returning phase: accelerate toward player's live position
    const toPlayerX = player.x - projectile.x;
    const toPlayerY = player.y - projectile.y;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerY);
    const catchRadius = projectile.returnCatchRadius ?? 24;

    if (distToPlayer <= catchRadius) {
      projectile.isAlive = false;
      return;
    }

    const dirX = toPlayerX / distToPlayer;
    const dirY = toPlayerY / distToPlayer;
    projectile.vx += dirX * BOOMERANG_RETURN_ACCEL * dt;
    projectile.vy += dirY * BOOMERANG_RETURN_ACCEL * dt;

    const returnSpeed = Math.hypot(projectile.vx, projectile.vy);
    if (returnSpeed > BOOMERANG_MAX_RETURN_SPEED) {
      const scale = BOOMERANG_MAX_RETURN_SPEED / returnSpeed;
      projectile.vx *= scale;
      projectile.vy *= scale;
    }

    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;

    const afterDist = Math.hypot(
      player.x - projectile.x,
      player.y - projectile.y,
    );
    if (afterDist <= catchRadius) {
      projectile.isAlive = false;
    }
  }
}

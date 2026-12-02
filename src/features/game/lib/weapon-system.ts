import { getWeaponById } from "@/features/skills/registry";
import type {
  BoomerangWeaponConfig,
  HomingWeaponConfig,
  OrbitWeaponConfig,
  SkillSlotSnapshot,
  WeaponBehaviorKind,
  WeaponConfig,
} from "@/features/skills/types";

import type { EnemyEntity, PlayerState, ProjectileEntity } from "../types";
import { clamp, distanceSq } from "./math";
import type { SpatialGrid } from "./spatial-grid";

const INITIAL_WEAPON_DELAY_SECONDS = 0.15;
const HOMING_RETRY_COOLDOWN_SECONDS = 0.12;
const DEFAULT_BOOMERANG_LAUNCH_SPEED = 540;
const DEFAULT_BOOMERANG_MIN_OUTBOUND_SPEED = 110;
const DEFAULT_BOOMERANG_RETURN_ACCEL = 1500;
const DEFAULT_BOOMERANG_MAX_RETURN_SPEED = 640;
const DEFAULT_BOOMERANG_SPIN_RAD_PER_SEC = 14;
const BOOMERANG_TRAIL_CAPACITY = 4;
const BOOMERANG_TRAIL_SAMPLE_INTERVAL = 0.025;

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

type WeaponSlotUpdateContext = {
  dt: number;
  player: PlayerState;
  effectiveAttackSpeed: number;
  enemyGrid: SpatialGrid<EnemyEntity>;
  projectiles: ProjectileEntity[];
  onWeaponFired?: (kind: WeaponBehaviorKind) => void;
};

type ProjectileUpdateContext = {
  dt: number;
  player: PlayerState;
  enemyGrid: SpatialGrid<EnemyEntity>;
};

type WeaponSystemRuntime = {
  readonly enemyQueryBuffer: EnemyEntity[];
  allocateId: () => number;
  consumeCooldown: (
    weaponId: string,
    dt: number,
    effectiveAttackSpeed: number,
  ) => boolean;
  setCooldown: (weaponId: string, seconds: number) => void;
  advanceOrbitAngle: (weaponId: string, deltaRad: number) => number;
  getOrbitWeaponLevel: (weaponId: string) => number | undefined;
  setOrbitWeaponLevel: (weaponId: string, level: number) => void;
};

type WeaponBehaviorStrategy<TConfig extends WeaponConfig> = {
  updateSlot: (
    runtime: WeaponSystemRuntime,
    config: TConfig,
    slot: SkillSlotSnapshot,
    context: WeaponSlotUpdateContext,
  ) => void;
  updateProjectile?: (
    runtime: WeaponSystemRuntime,
    projectile: ProjectileEntity,
    context: ProjectileUpdateContext,
  ) => void;
};

type WeaponBehaviorStrategyMap = {
  [K in WeaponBehaviorKind]: WeaponBehaviorStrategy<
    Extract<WeaponConfig, { kind: K }>
  >;
};

const fireBoomerangWeapon = (
  runtime: WeaponSystemRuntime,
  player: PlayerState,
  config: BoomerangWeaponConfig,
  spec: BoomerangWeaponConfig["levels"][number],
  projectiles: ProjectileEntity[],
): void => {
  const count = Math.max(1, spec.projectileCount);
  const spreadRad = (spec.spreadDegrees * Math.PI) / 180;
  const radius = Math.round(config.projectileRadius * spec.sizeMultiplier);

  for (let i = 0; i < count; i += 1) {
    const offsetAngle =
      count === 1 ? 0 : -spreadRad + (2 * spreadRad * i) / (count - 1);
    const launchAngle = player.aimAngle + offsetAngle;
    const { damage, isCrit } = rollDamage(spec.damage, player);

    projectiles.push({
      id: runtime.allocateId(),
      weaponId: config.id,
      kind: "boomerang",
      visualKey: config.projectileVisual,
      spriteUrl: config.projectileSpriteUrl,
      x: player.x,
      y: player.y,
      vx: Math.cos(launchAngle) * config.launchSpeed,
      vy: Math.sin(launchAngle) * config.launchSpeed,
      radius,
      rotation: launchAngle,
      damage,
      isCrit,
      knockbackImpulse: config.knockbackImpulse,
      age: 0,
      maxLifetime: config.maxLifetimeSeconds,
      phase: "outbound",
      traveledDistance: 0,
      maxRange: spec.range,
      hitCooldownSeconds: config.hitCooldownSeconds,
      returnCatchRadius: config.returnCatchRadius,
      launchSpeed: config.launchSpeed,
      minOutboundSpeed: config.minOutboundSpeed,
      returnAccel: config.returnAccel,
      maxReturnSpeed: config.maxReturnSpeed,
      spinRadPerSec: config.spinRadPerSec,
      trail: Array.from({ length: BOOMERANG_TRAIL_CAPACITY }, () => ({
        x: player.x,
        y: player.y,
        rotation: launchAngle,
      })),
      trailHead: 0,
      trailCount: 0,
      trailTimer: 0,
      hitCooldowns: new Map<number, number>(),
      color: config.icon.color,
      accentColor: config.icon.accentColor,
      isAlive: true,
    });
  }
};

const recordBoomerangTrailSample = (
  projectile: ProjectileEntity,
  dt: number,
): void => {
  const trail = projectile.trail;
  if (trail === undefined || trail.length === 0) {
    return;
  }

  const nextTimer = (projectile.trailTimer ?? 0) + dt;
  if (nextTimer < BOOMERANG_TRAIL_SAMPLE_INTERVAL) {
    projectile.trailTimer = nextTimer;
    return;
  }

  projectile.trailTimer = nextTimer - BOOMERANG_TRAIL_SAMPLE_INTERVAL;
  const head = projectile.trailHead ?? 0;
  const slot = trail[head];
  if (slot !== undefined) {
    slot.x = projectile.x;
    slot.y = projectile.y;
    slot.rotation = projectile.rotation;
  }
  projectile.trailHead = (head + 1) % trail.length;
  projectile.trailCount = Math.min(trail.length, (projectile.trailCount ?? 0) + 1);
};

const updateBoomerangProjectile = (
  projectile: ProjectileEntity,
  context: ProjectileUpdateContext,
): void => {
  const { dt, player } = context;
  recordBoomerangTrailSample(projectile, dt);
  const launchSpeed = projectile.launchSpeed ?? DEFAULT_BOOMERANG_LAUNCH_SPEED;
  const minOutboundSpeed =
    projectile.minOutboundSpeed ?? DEFAULT_BOOMERANG_MIN_OUTBOUND_SPEED;
  const returnAccel = projectile.returnAccel ?? DEFAULT_BOOMERANG_RETURN_ACCEL;
  const maxReturnSpeed =
    projectile.maxReturnSpeed ?? DEFAULT_BOOMERANG_MAX_RETURN_SPEED;
  const spinRadPerSec =
    projectile.spinRadPerSec ?? DEFAULT_BOOMERANG_SPIN_RAD_PER_SEC;

  projectile.rotation += spinRadPerSec * dt;

  if (projectile.phase !== "returning") {
    const maxRange = projectile.maxRange ?? 280;
    const traveled = projectile.traveledDistance ?? 0;
    const progress = Math.min(1, traveled / Math.max(1, maxRange));

    // Smoothly decelerate as the boomerang approaches max range
    const targetSpeed =
      launchSpeed * (1 - progress * 0.72) + minOutboundSpeed * progress;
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
  projectile.vx += dirX * returnAccel * dt;
  projectile.vy += dirY * returnAccel * dt;

  const returnSpeed = Math.hypot(projectile.vx, projectile.vy);
  if (returnSpeed > maxReturnSpeed) {
    const scale = maxReturnSpeed / returnSpeed;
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
};

const syncOrbitWeapon = (
  runtime: WeaponSystemRuntime,
  config: OrbitWeaponConfig,
  level: number,
  context: WeaponSlotUpdateContext,
): void => {
  const { dt, player, projectiles } = context;
  const spec = getWeaponLevelSpec(config.levels, level);
  if (spec === undefined) {
    return;
  }

  const baseAngle = runtime.advanceOrbitAngle(
    config.id,
    spec.orbitSpeedRadPerSec * dt,
  );

  const previousLevel = runtime.getOrbitWeaponLevel(config.id);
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
        id: runtime.allocateId(),
        weaponId: config.id,
        kind: "orbit",
        visualKey: config.projectileVisual,
        spriteUrl: config.projectileSpriteUrl,
        x: player.x + Math.cos(angle) * spec.orbitRadius,
        y: player.y + Math.sin(angle) * spec.orbitRadius,
        vx: -Math.sin(angle) * spec.orbitSpeedRadPerSec * spec.orbitRadius,
        vy: Math.cos(angle) * spec.orbitSpeedRadPerSec * spec.orbitRadius,
        radius,
        rotation: angle,
        // Orbit projectiles store base spec damage and roll attackPower/crit per hit
        damage: spec.damage,
        isCrit: false,
        knockbackImpulse: config.knockbackImpulse,
        rollDamageOnHit: true,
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

    runtime.setOrbitWeaponLevel(config.id, level);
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
};

const fireHomingWeapon = (
  runtime: WeaponSystemRuntime,
  player: PlayerState,
  config: HomingWeaponConfig,
  spec: HomingWeaponConfig["levels"][number],
  enemyGrid: SpatialGrid<EnemyEntity>,
  projectiles: ProjectileEntity[],
): boolean => {
  const maxDistSq = config.searchRadius * config.searchRadius;
  const candidates = enemyGrid.queryRadius(
    player.x,
    player.y,
    config.searchRadius,
    runtime.enemyQueryBuffer,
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
      id: runtime.allocateId(),
      weaponId: config.id,
      kind: "homing",
      visualKey: config.projectileVisual,
      spriteUrl: config.projectileSpriteUrl,
      x: player.x,
      y: player.y,
      vx: Math.cos(launchAngle) * spec.projectileSpeed,
      vy: Math.sin(launchAngle) * spec.projectileSpeed,
      radius,
      rotation: launchAngle,
      damage,
      isCrit,
      knockbackImpulse: config.knockbackImpulse,
      destroyOnHit: true,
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
};

const updateHomingProjectile = (
  runtime: WeaponSystemRuntime,
  projectile: ProjectileEntity,
  context: ProjectileUpdateContext,
): void => {
  const { dt, enemyGrid } = context;
  const speed = projectile.speed ?? Math.hypot(projectile.vx, projectile.vy);
  const turnRate = projectile.turnRateRadPerSec ?? 6.5;
  const searchRadius = projectile.searchRadius ?? 420;
  const maxDistSq = searchRadius * searchRadius;

  const candidates = enemyGrid.queryRadius(
    projectile.x,
    projectile.y,
    searchRadius,
    runtime.enemyQueryBuffer,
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
};

const WEAPON_BEHAVIOR_STRATEGIES: WeaponBehaviorStrategyMap = {
  boomerang: {
    updateSlot: (runtime, config, slot, context) => {
      if (
        !runtime.consumeCooldown(
          slot.id,
          context.dt,
          context.effectiveAttackSpeed,
        )
      ) {
        return;
      }
      const spec = getWeaponLevelSpec(config.levels, slot.level);
      if (spec !== undefined) {
        fireBoomerangWeapon(
          runtime,
          context.player,
          config,
          spec,
          context.projectiles,
        );
        context.onWeaponFired?.("boomerang");
        runtime.setCooldown(slot.id, spec.cooldownSeconds);
      }
    },
    updateProjectile: (_runtime, projectile, context) => {
      updateBoomerangProjectile(projectile, context);
    },
  },
  orbit: {
    updateSlot: (runtime, config, slot, context) => {
      syncOrbitWeapon(runtime, config, slot.level, context);
    },
  },
  homing: {
    updateSlot: (runtime, config, slot, context) => {
      if (
        !runtime.consumeCooldown(
          slot.id,
          context.dt,
          context.effectiveAttackSpeed,
        )
      ) {
        return;
      }
      const spec = getWeaponLevelSpec(config.levels, slot.level);
      if (spec !== undefined) {
        const hasFired = fireHomingWeapon(
          runtime,
          context.player,
          config,
          spec,
          context.enemyGrid,
          context.projectiles,
        );
        if (hasFired) {
          context.onWeaponFired?.("homing");
        }
        runtime.setCooldown(
          slot.id,
          hasFired ? spec.cooldownSeconds : HOMING_RETRY_COOLDOWN_SECONDS,
        );
      }
    },
    updateProjectile: (runtime, projectile, context) => {
      updateHomingProjectile(runtime, projectile, context);
    },
  },
};

const dispatchWeaponSlot = (
  runtime: WeaponSystemRuntime,
  config: WeaponConfig,
  slot: SkillSlotSnapshot,
  context: WeaponSlotUpdateContext,
): void => {
  switch (config.kind) {
    case "boomerang":
      WEAPON_BEHAVIOR_STRATEGIES.boomerang.updateSlot(
        runtime,
        config,
        slot,
        context,
      );
      return;
    case "orbit":
      WEAPON_BEHAVIOR_STRATEGIES.orbit.updateSlot(
        runtime,
        config,
        slot,
        context,
      );
      return;
    case "homing":
      WEAPON_BEHAVIOR_STRATEGIES.homing.updateSlot(
        runtime,
        config,
        slot,
        context,
      );
      return;
  }
};

export class WeaponSystem {
  private readonly weaponCooldowns = new Map<string, number>();
  private readonly orbitAngles = new Map<string, number>();
  private readonly orbitWeaponLevels = new Map<string, number>();
  private readonly enemyQueryBuffer: EnemyEntity[] = [];
  private nextProjectileId = 1;

  private readonly runtime: WeaponSystemRuntime;

  constructor() {
    this.runtime = {
      enemyQueryBuffer: this.enemyQueryBuffer,
      allocateId: () => {
        const id = this.nextProjectileId;
        this.nextProjectileId += 1;
        return id;
      },
      consumeCooldown: (weaponId, dt, effectiveAttackSpeed) => {
        const currentCooldown =
          this.weaponCooldowns.get(weaponId) ?? INITIAL_WEAPON_DELAY_SECONDS;
        const nextCooldown = currentCooldown - dt * effectiveAttackSpeed;
        if (nextCooldown > 0) {
          this.weaponCooldowns.set(weaponId, nextCooldown);
          return false;
        }
        return true;
      },
      setCooldown: (weaponId, seconds) => {
        this.weaponCooldowns.set(weaponId, seconds);
      },
      advanceOrbitAngle: (weaponId, deltaRad) => {
        const nextAngle =
          ((this.orbitAngles.get(weaponId) ?? 0) + deltaRad) % (Math.PI * 2);
        this.orbitAngles.set(weaponId, nextAngle);
        return nextAngle;
      },
      getOrbitWeaponLevel: (weaponId) => this.orbitWeaponLevels.get(weaponId),
      setOrbitWeaponLevel: (weaponId, level) => {
        this.orbitWeaponLevels.set(weaponId, level);
      },
    };
  }

  public update(
    dt: number,
    player: PlayerState,
    weapons: readonly SkillSlotSnapshot[],
    effectiveAttackSpeed: number,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
    onWeaponFired?: (kind: WeaponBehaviorKind) => void,
  ): void {
    const slotContext: WeaponSlotUpdateContext = {
      dt,
      player,
      effectiveAttackSpeed,
      enemyGrid,
      projectiles,
      onWeaponFired,
    };

    for (const slot of weapons) {
      const config = getWeaponById(slot.id);
      if (config === undefined) {
        continue;
      }
      dispatchWeaponSlot(this.runtime, config, slot, slotContext);
    }

    this.updateProjectiles(dt, player, enemyGrid, projectiles);
  }

  public reset(): void {
    this.weaponCooldowns.clear();
    this.orbitAngles.clear();
    this.orbitWeaponLevels.clear();
    this.nextProjectileId = 1;
  }

  private updateProjectiles(
    dt: number,
    player: PlayerState,
    enemyGrid: SpatialGrid<EnemyEntity>,
    projectiles: ProjectileEntity[],
  ): void {
    const context: ProjectileUpdateContext = { dt, player, enemyGrid };

    for (const projectile of projectiles) {
      if (!projectile.isAlive) {
        continue;
      }

      projectile.age += dt;
      if (
        Number.isFinite(projectile.maxLifetime) &&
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

      WEAPON_BEHAVIOR_STRATEGIES[projectile.kind].updateProjectile?.(
        this.runtime,
        projectile,
        context,
      );
    }
  }
}

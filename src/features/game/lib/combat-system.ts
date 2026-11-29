import { getPassiveById, getWeaponById } from "@/features/skills/registry";
import type {
  BoomerangWeaponConfig,
  HomingWeaponConfig,
  OrbitWeaponConfig,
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
import { clamp, clamp01, distanceSq, randomRange } from "./math";
import type { SpatialGrid } from "./spatial-grid";

const BOOMERANG_BASE_RADIUS = 13;
const BOOMERANG_LAUNCH_SPEED = 540;
const BOOMERANG_MIN_OUTBOUND_SPEED = 110;
const BOOMERANG_RETURN_ACCEL = 1500;
const BOOMERANG_MAX_RETURN_SPEED = 640;
const BOOMERANG_SPIN_RAD_PER_SEC = 14;
const INITIAL_WEAPON_DELAY_SECONDS = 0.15;

const ENEMY_HIT_FLASH_SECONDS = 0.08;
const PLAYER_INVINCIBLE_SECONDS = 0.4;
const PLAYER_HIT_FLASH_SECONDS = 0.12;
const PLAYER_HIT_SHAKE_INTENSITY = 5;
const PLAYER_HIT_SHAKE_DURATION = 0.16;
const BOOMERANG_KNOCKBACK_IMPULSE = 14;

const DAMAGE_NUMBER_LIFETIME = 0.65;
const DAMAGE_NUMBER_RISE_SPEED = 46;
const MAX_DAMAGE_NUMBERS = 90;
const DEATH_PARTICLE_COUNT = 7;
const DEATH_PARTICLE_MIN_SPEED = 60;
const DEATH_PARTICLE_MAX_SPEED = 160;
const DEATH_PARTICLE_LIFETIME = 0.38;
const MAX_PARTICLES = 240;

const BARRAGE_FALL_HEIGHT = 520;
const BARRAGE_IMPACT_VISUAL_SECONDS = 0.22;
const BARRAGE_SPIN_RAD_PER_SEC = 10;
const BARRAGE_KNOCKBACK_DISPLACEMENT_SCALE = 0.16;
const BARRAGE_EXPLOSION_PARTICLE_COUNT = 12;
const BARRAGE_EXPLOSION_MIN_SPEED = 90;
const BARRAGE_EXPLOSION_MAX_SPEED = 240;
const BARRAGE_EXPLOSION_LIFETIME = 0.42;
const BARRAGE_IMPACT_SHAKE_INTENSITY = 3.2;
const BARRAGE_IMPACT_SHAKE_DURATION = 0.1;

export type CombatUpdateContext = {
  dt: number;
  player: PlayerState;
  weapons: readonly SkillSlotSnapshot[];
  passives: readonly SkillSlotSnapshot[];
  enemies: EnemyEntity[];
  enemyGrid: SpatialGrid<EnemyEntity>;
  projectiles: ProjectileEntity[];
  barrageStrikes: SpecialBarrageStrikeEntity[];
  damageNumbers: DamageNumberEntity[];
  particles: ParticleEntity[];
  showDamageNumbers: boolean;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onPlayerDamaged: (damage: number, shakeIntensity: number, shakeDuration: number) => void;
  onBarrageImpact?: (shakeIntensity: number, shakeDuration: number) => void;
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

export const findTensionRules = (
  passives: readonly SkillSlotSnapshot[],
): TensionStackRules | null => {
  for (const slot of passives) {
    const config = getPassiveById(slot.id);
    if (config?.tensionRules !== undefined) {
      return config.tensionRules;
    }
  }
  return null;
};

export const computeEffectiveMoveSpeed = (
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): number => {
  const tensionBonus =
    tensionRules !== null
      ? player.tensionStacks * tensionRules.moveSpeedBonusPerStack
      : 0;
  return player.moveSpeed * (1 + tensionBonus);
};

export const computeEffectiveAttackSpeed = (
  player: PlayerState,
  tensionRules: TensionStackRules | null,
): number => {
  const tensionBonus =
    tensionRules !== null
      ? player.tensionStacks * tensionRules.attackSpeedBonusPerStack
      : 0;
  return player.attackSpeed * (1 + tensionBonus);
};

const HOMING_RETRY_COOLDOWN_SECONDS = 0.12;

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

export class CombatSystem {
  private readonly weaponCooldowns = new Map<string, number>();
  private readonly orbitAngles = new Map<string, number>();
  private readonly orbitWeaponLevels = new Map<string, number>();
  private readonly enemyQueryBuffer: EnemyEntity[] = [];
  private nextEntityId = 1;

  public update(context: CombatUpdateContext): void {
    const {
      dt,
      player,
      weapons,
      passives,
      enemies,
      enemyGrid,
      projectiles,
      barrageStrikes,
      damageNumbers,
      particles,
      showDamageNumbers,
      onEnemyKilled,
      onPlayerDamaged,
      onBarrageImpact,
    } = context;

    const tensionRules = findTensionRules(passives);
    const effectiveAttackSpeed = computeEffectiveAttackSpeed(
      player,
      tensionRules,
    );

    this.updateTensionDecay(dt, player, tensionRules);
    this.updateWeaponFiring(
      dt,
      player,
      weapons,
      effectiveAttackSpeed,
      enemies,
      projectiles,
    );
    this.updateProjectiles(dt, player, enemies, projectiles);
    this.resolveProjectileEnemyCollisions(
      player,
      projectiles,
      enemyGrid,
      damageNumbers,
      particles,
      showDamageNumbers,
      tensionRules,
      onEnemyKilled,
    );
    this.updateBarrageStrikes(
      dt,
      player,
      enemyGrid,
      barrageStrikes,
      damageNumbers,
      particles,
      showDamageNumbers,
      tensionRules,
      onEnemyKilled,
      onBarrageImpact,
    );
    this.resolveEnemyPlayerCollisions(player, enemyGrid, onPlayerDamaged);
    this.updateDamageNumbers(dt, damageNumbers);
    this.updateParticles(dt, particles);
  }

  public spawnBarrageStrike(
    barrageStrikes: SpecialBarrageStrikeEntity[],
    targetX: number,
    targetY: number,
    special: SpecialConfig,
  ): void {
    const { barrage, icon } = special;
    barrageStrikes.push({
      id: this.allocateId(),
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

  public applyKillToTension(
    player: PlayerState,
    tensionRules: TensionStackRules | null,
  ): void {
    if (tensionRules === null) {
      return;
    }

    player.tensionStacks = Math.min(
      tensionRules.maxStacks,
      player.tensionStacks + 1,
    );
    player.tensionSinceLastKill = 0;
    player.tensionDecayTimer = 0;
  }

  public spawnDamageNumber(
    damageNumbers: DamageNumberEntity[],
    x: number,
    y: number,
    value: number,
    isCrit: boolean,
  ): void {
    if (damageNumbers.length >= MAX_DAMAGE_NUMBERS) {
      if (!isCrit) {
        return;
      }
      // Allow critical hits to overwrite the oldest damage number at cap
      const oldest = damageNumbers[0];
      if (oldest !== undefined) {
        oldest.x = x + (Math.random() - 0.5) * 14;
        oldest.y = y - 10;
        oldest.vy = -DAMAGE_NUMBER_RISE_SPEED;
        oldest.value = value;
        oldest.isCrit = isCrit;
        oldest.age = 0;
        oldest.maxAge = DAMAGE_NUMBER_LIFETIME;
        oldest.alive = true;
      }
      return;
    }

    const jitterX = (Math.random() - 0.5) * 14;
    damageNumbers.push({
      id: this.allocateId(),
      x: x + jitterX,
      y: y - 10,
      vy: -DAMAGE_NUMBER_RISE_SPEED,
      value,
      isCrit,
      age: 0,
      maxAge: DAMAGE_NUMBER_LIFETIME,
      alive: true,
    });
  }

  public spawnDeathParticles(
    particles: ParticleEntity[],
    x: number,
    y: number,
    color: string,
  ): void {
    const remainingBudget = MAX_PARTICLES - particles.length;
    if (remainingBudget <= 0) {
      return;
    }
    const count = Math.min(DEATH_PARTICLE_COUNT, remainingBudget);

    for (let i = 0; i < count; i += 1) {
      const angle =
        (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = randomRange(
        DEATH_PARTICLE_MIN_SPEED,
        DEATH_PARTICLE_MAX_SPEED,
      );
      particles.push({
        id: this.allocateId(),
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: Math.random() < 0.5 ? 4 : 6,
        color,
        age: 0,
        maxAge: DEATH_PARTICLE_LIFETIME * (0.75 + Math.random() * 0.4),
        alive: true,
      });
    }
  }

  public reset(): void {
    this.weaponCooldowns.clear();
    this.orbitAngles.clear();
    this.orbitWeaponLevels.clear();
    this.nextEntityId = 1;
  }

  private allocateId(): number {
    const id = this.nextEntityId;
    this.nextEntityId += 1;
    return id;
  }

  private updateTensionDecay(
    dt: number,
    player: PlayerState,
    tensionRules: TensionStackRules | null,
  ): void {
    if (tensionRules === null || player.tensionStacks <= 0) {
      player.tensionSinceLastKill = 0;
      player.tensionDecayTimer = 0;
      return;
    }

    player.tensionSinceLastKill += dt;
    if (player.tensionSinceLastKill < tensionRules.decayDelaySeconds) {
      return;
    }

    player.tensionDecayTimer += dt;
    while (
      player.tensionDecayTimer >= tensionRules.decayIntervalSeconds &&
      player.tensionStacks > 0
    ) {
      player.tensionDecayTimer -= tensionRules.decayIntervalSeconds;
      player.tensionStacks -= 1;
    }
  }

  private updateWeaponFiring(
    dt: number,
    player: PlayerState,
    weapons: readonly SkillSlotSnapshot[],
    effectiveAttackSpeed: number,
    enemies: readonly EnemyEntity[],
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
        const levelIndex = Math.max(
          0,
          Math.min(config.levels.length - 1, slot.level - 1),
        );
        const spec = config.levels[levelIndex];
        if (spec !== undefined) {
          this.fireBoomerangWeapon(player, config, spec, projectiles);
          this.weaponCooldowns.set(slot.id, spec.cooldownSeconds);
        }
        continue;
      }

      if (config.kind === "homing") {
        const levelIndex = Math.max(
          0,
          Math.min(config.levels.length - 1, slot.level - 1),
        );
        const spec = config.levels[levelIndex];
        if (spec !== undefined) {
          const didFire = this.fireHomingWeapon(
            player,
            config,
            spec,
            enemies,
            projectiles,
          );
          this.weaponCooldowns.set(
            slot.id,
            didFire ? spec.cooldownSeconds : HOMING_RETRY_COOLDOWN_SECONDS,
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
    const levelIndex = Math.max(
      0,
      Math.min(config.levels.length - 1, level - 1),
    );
    const spec = config.levels[levelIndex];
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
        projectile.alive &&
        projectile.kind === "orbit" &&
        projectile.weaponId === config.id
      ) {
        existingCount += 1;
      }
    }

    if (previousLevel !== level || existingCount !== spec.orbCount) {
      for (const projectile of projectiles) {
        if (projectile.kind === "orbit" && projectile.weaponId === config.id) {
          projectile.alive = false;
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
          alive: true,
        });
      }

      this.orbitWeaponLevels.set(config.id, level);
      return;
    }

    // Update live position for active orbs (damage/crit is rolled on each enemy hit)
    for (const projectile of projectiles) {
      if (
        !projectile.alive ||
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
    enemies: readonly EnemyEntity[],
    projectiles: ProjectileEntity[],
  ): boolean {
    const maxDistSq = config.searchRadius * config.searchRadius;
    const nearby: Array<{ enemy: EnemyEntity; distSq: number }> = [];

    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }
      const dx = enemy.x - player.x;
      const dy = enemy.y - player.y;
      const distSq = dx * dx + dy * dy;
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
      const { damage, isCrit } = this.rollDamage(spec.damage, player);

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
        alive: true,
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
      const { damage, isCrit } = this.rollDamage(spec.damage, player);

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
        alive: true,
      });
    }
  }

  private rollDamage(
    baseDamage: number,
    player: PlayerState,
  ): { damage: number; isCrit: boolean } {
    const isCrit = Math.random() < player.critRate;
    const scaled =
      baseDamage * player.attackPower * (isCrit ? player.critMultiplier : 1);
    return {
      damage: Math.max(1, Math.round(scaled)),
      isCrit,
    };
  }

  private updateProjectiles(
    dt: number,
    player: PlayerState,
    enemies: readonly EnemyEntity[],
    projectiles: ProjectileEntity[],
  ): void {
    for (const projectile of projectiles) {
      if (!projectile.alive) {
        continue;
      }

      projectile.age += dt;
      if (
        projectile.kind !== "orbit" &&
        projectile.age >= projectile.maxLifetime
      ) {
        projectile.alive = false;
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
        this.updateHomingProjectile(dt, enemies, projectile);
      }
    }
  }

  private updateHomingProjectile(
    dt: number,
    enemies: readonly EnemyEntity[],
    projectile: ProjectileEntity,
  ): void {
    const speed = projectile.speed ?? Math.hypot(projectile.vx, projectile.vy);
    const turnRate = projectile.turnRateRadPerSec ?? 6.5;
    const searchRadius = projectile.searchRadius ?? 420;
    const maxDistSq = searchRadius * searchRadius;

    let nearestEnemy: EnemyEntity | null = null;
    let nearestDistSq = maxDistSq;

    for (const enemy of enemies) {
      if (!enemy.alive) {
        continue;
      }
      const dx = enemy.x - projectile.x;
      const dy = enemy.y - projectile.y;
      const distSq = dx * dx + dy * dy;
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
      projectile.alive = false;
      return;
    }

    const dirX = toPlayerX / distToPlayer;
    const dirY = toPlayerY / distToPlayer;
    projectile.vx += dirX * BOOMERANG_RETURN_ACCEL * dt;
    projectile.vy += dirY * BOOMERANG_RETURN_ACCEL * dt;

    const returnSpeed = Math.hypot(projectile.vx, projectile.vy);
    if (returnSpeed > BOOMERANG_MAX_RETURN_SPEED) {
      const clamp = BOOMERANG_MAX_RETURN_SPEED / returnSpeed;
      projectile.vx *= clamp;
      projectile.vy *= clamp;
    }

    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;

    const afterDist = Math.hypot(
      player.x - projectile.x,
      player.y - projectile.y,
    );
    if (afterDist <= catchRadius) {
      projectile.alive = false;
    }
  }

  private resolveProjectileEnemyCollisions(
    player: PlayerState,
    projectiles: ProjectileEntity[],
    enemyGrid: SpatialGrid<EnemyEntity>,
    damageNumbers: DamageNumberEntity[],
    particles: ParticleEntity[],
    showDamageNumbers: boolean,
    tensionRules: TensionStackRules | null,
    onEnemyKilled: (enemy: EnemyEntity) => void,
  ): void {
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
            ? this.rollDamage(projectile.damage, player)
            : { damage: projectile.damage, isCrit: projectile.isCrit };
        enemy.hp -= hitRoll.damage;
        enemy.hitFlashTimer = ENEMY_HIT_FLASH_SECONDS;

        // Apply subtle knockback away from projectile velocity
        const resist = clamp01(enemy.knockbackResistance);
        const knockbackScale = 1 - resist;
        if (knockbackScale > 0) {
          const speed = Math.hypot(projectile.vx, projectile.vy);
          if (speed > 0.001) {
            enemy.x += (projectile.vx / speed) * BOOMERANG_KNOCKBACK_IMPULSE * knockbackScale;
            enemy.y += (projectile.vy / speed) * BOOMERANG_KNOCKBACK_IMPULSE * knockbackScale;
          }
        }

        if (showDamageNumbers) {
          this.spawnDamageNumber(
            damageNumbers,
            enemy.x,
            enemy.y - enemy.radius * 0.5,
            hitRoll.damage,
            hitRoll.isCrit,
          );
        }

        if (enemy.hp <= 0) {
          enemy.alive = false;
          this.spawnDeathParticles(
            particles,
            enemy.x,
            enemy.y,
            enemy.visual.placeholderColor,
          );
          this.applyKillToTension(player, tensionRules);
          onEnemyKilled(enemy);
        }

        if (projectile.kind === "homing") {
          projectile.alive = false;
          break;
        }
      }
    }
  }

  private updateBarrageStrikes(
    dt: number,
    player: PlayerState,
    enemyGrid: SpatialGrid<EnemyEntity>,
    barrageStrikes: SpecialBarrageStrikeEntity[],
    damageNumbers: DamageNumberEntity[],
    particles: ParticleEntity[],
    showDamageNumbers: boolean,
    tensionRules: TensionStackRules | null,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBarrageImpact?: (shakeIntensity: number, shakeDuration: number) => void,
  ): void {
    for (const strike of barrageStrikes) {
      if (!strike.alive) {
        continue;
      }

      strike.elapsedSeconds += dt;
      strike.rotation += BARRAGE_SPIN_RAD_PER_SEC * dt;

      if (!strike.hasImpacted && strike.elapsedSeconds >= strike.telegraphSeconds) {
        strike.hasImpacted = true;
        this.resolveBarrageImpact(
          strike,
          player,
          enemyGrid,
          damageNumbers,
          particles,
          showDamageNumbers,
          tensionRules,
          onEnemyKilled,
          onBarrageImpact,
        );
      }

      if (
        strike.hasImpacted &&
        strike.elapsedSeconds >= strike.telegraphSeconds + strike.impactVisualSeconds
      ) {
        strike.alive = false;
      }
    }
  }

  private resolveBarrageImpact(
    strike: SpecialBarrageStrikeEntity,
    player: PlayerState,
    enemyGrid: SpatialGrid<EnemyEntity>,
    damageNumbers: DamageNumberEntity[],
    particles: ParticleEntity[],
    showDamageNumbers: boolean,
    tensionRules: TensionStackRules | null,
    onEnemyKilled: (enemy: EnemyEntity) => void,
    onBarrageImpact?: (shakeIntensity: number, shakeDuration: number) => void,
  ): void {
    const nearbyEnemies = enemyGrid.queryRadius(
      strike.targetX,
      strike.targetY,
      strike.impactRadius,
      this.enemyQueryBuffer,
    );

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

      const { damage, isCrit } = this.rollDamage(strike.damageMultiplier, player);
      enemy.hp -= damage;
      enemy.hitFlashTimer = ENEMY_HIT_FLASH_SECONDS;

      // Apply light radial knockback, scaled by enemy knockbackResistance
      const resist = Math.max(0, Math.min(1, enemy.knockbackResistance));
      const knockbackScale = 1 - resist;
      if (knockbackScale > 0 && strike.knockbackForce > 0) {
        const dx = enemy.x - strike.targetX;
        const dy = enemy.y - strike.targetY;
        const dist = Math.hypot(dx, dy);
        const knockbackDist =
          strike.knockbackForce *
          BARRAGE_KNOCKBACK_DISPLACEMENT_SCALE *
          knockbackScale;
        if (dist > 0.001) {
          enemy.x += (dx / dist) * knockbackDist;
          enemy.y += (dy / dist) * knockbackDist;
        } else {
          const fallbackAngle = Math.random() * Math.PI * 2;
          enemy.x += Math.cos(fallbackAngle) * knockbackDist;
          enemy.y += Math.sin(fallbackAngle) * knockbackDist;
        }
      }

      if (showDamageNumbers) {
        this.spawnDamageNumber(
          damageNumbers,
          enemy.x,
          enemy.y - enemy.radius * 0.5,
          damage,
          isCrit,
        );
      }

      if (enemy.hp <= 0) {
        enemy.alive = false;
        this.spawnDeathParticles(
          particles,
          enemy.x,
          enemy.y,
          enemy.visual.placeholderColor,
        );
        this.applyKillToTension(player, tensionRules);
        onEnemyKilled(enemy);
      }
    }

    this.spawnBarrageExplosionParticles(
      particles,
      strike.targetX,
      strike.targetY,
      strike.color,
      strike.accentColor,
    );
    onBarrageImpact?.(BARRAGE_IMPACT_SHAKE_INTENSITY, BARRAGE_IMPACT_SHAKE_DURATION);
  }

  private spawnBarrageExplosionParticles(
    particles: ParticleEntity[],
    x: number,
    y: number,
    primaryColor: string,
    accentColor: string,
  ): void {
    const remainingBudget = MAX_PARTICLES - particles.length;
    if (remainingBudget <= 0) {
      return;
    }
    const count = Math.min(BARRAGE_EXPLOSION_PARTICLE_COUNT, remainingBudget);
    const palette = [primaryColor, accentColor, "#FFF3CC", "#FF595E"];
    for (let i = 0; i < count; i += 1) {
      const angle =
        (Math.PI * 2 * i) / count +
        (Math.random() - 0.5) * 0.35;
      const speed =
        BARRAGE_EXPLOSION_MIN_SPEED +
        Math.random() * (BARRAGE_EXPLOSION_MAX_SPEED - BARRAGE_EXPLOSION_MIN_SPEED);
      const color = palette[i % palette.length] ?? accentColor;
      particles.push({
        id: this.allocateId(),
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: i % 3 === 0 ? 7 : 5,
        color,
        age: 0,
        maxAge: BARRAGE_EXPLOSION_LIFETIME * (0.7 + Math.random() * 0.45),
        alive: true,
      });
    }
  }

  private resolveEnemyPlayerCollisions(
    player: PlayerState,
    enemyGrid: SpatialGrid<EnemyEntity>,
    onPlayerDamaged: (
      damage: number,
      shakeIntensity: number,
      shakeDuration: number,
    ) => void,
  ): void {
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

  private updateDamageNumbers(
    dt: number,
    damageNumbers: DamageNumberEntity[],
  ): void {
    for (const item of damageNumbers) {
      if (!item.alive) {
        continue;
      }
      item.age += dt;
      if (item.age >= item.maxAge) {
        item.alive = false;
        continue;
      }
      item.y += item.vy * dt;
      item.vy *= Math.max(0, 1 - dt * 2.5);
    }
  }

  private updateParticles(dt: number, particles: ParticleEntity[]): void {
    for (const particle of particles) {
      if (!particle.alive) {
        continue;
      }
      particle.age += dt;
      if (particle.age >= particle.maxAge) {
        particle.alive = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= Math.max(0, 1 - dt * 4);
      particle.vy *= Math.max(0, 1 - dt * 4);
    }
  }
}

import { getPassiveById, getWeaponById } from "@/features/skills/registry";
import type {
  BoomerangWeaponConfig,
  TensionStackRules,
} from "@/features/skills/types";

import type {
  DamageNumberEntity,
  EnemyEntity,
  InventorySlotSnapshot,
  ParticleEntity,
  PlayerState,
  ProjectileEntity,
} from "../types";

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
const DEATH_PARTICLE_COUNT = 7;
const DEATH_PARTICLE_MIN_SPEED = 60;
const DEATH_PARTICLE_MAX_SPEED = 160;
const DEATH_PARTICLE_LIFETIME = 0.38;

export type CombatUpdateContext = {
  dt: number;
  player: PlayerState;
  weapons: readonly InventorySlotSnapshot[];
  passives: readonly InventorySlotSnapshot[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  damageNumbers: DamageNumberEntity[];
  particles: ParticleEntity[];
  showDamageNumbers: boolean;
  onEnemyKilled: (enemy: EnemyEntity) => void;
  onPlayerDamaged: (damage: number, shakeIntensity: number, shakeDuration: number) => void;
};

export const isCircleColliding = (
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number,
): boolean => {
  const dx = ax - bx;
  const dy = ay - by;
  const combinedRadius = ar + br;
  return dx * dx + dy * dy <= combinedRadius * combinedRadius;
};

export const findTensionRules = (
  passives: readonly InventorySlotSnapshot[],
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

export class CombatSystem {
  private readonly weaponCooldowns = new Map<string, number>();
  private nextEntityId = 1;

  public update(context: CombatUpdateContext): void {
    const {
      dt,
      player,
      weapons,
      passives,
      enemies,
      projectiles,
      damageNumbers,
      particles,
      showDamageNumbers,
      onEnemyKilled,
      onPlayerDamaged,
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
      projectiles,
    );
    this.updateProjectiles(dt, player, projectiles);
    this.resolveProjectileEnemyCollisions(
      player,
      projectiles,
      enemies,
      damageNumbers,
      particles,
      showDamageNumbers,
      tensionRules,
      onEnemyKilled,
    );
    this.resolveEnemyPlayerCollisions(player, enemies, onPlayerDamaged);
    this.updateDamageNumbers(dt, damageNumbers);
    this.updateParticles(dt, particles);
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
    for (let i = 0; i < DEATH_PARTICLE_COUNT; i += 1) {
      const angle =
        (Math.PI * 2 * i) / DEATH_PARTICLE_COUNT + (Math.random() - 0.5) * 0.4;
      const speed =
        DEATH_PARTICLE_MIN_SPEED +
        Math.random() * (DEATH_PARTICLE_MAX_SPEED - DEATH_PARTICLE_MIN_SPEED);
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
    weapons: readonly InventorySlotSnapshot[],
    effectiveAttackSpeed: number,
    projectiles: ProjectileEntity[],
  ): void {
    for (const slot of weapons) {
      const config = getWeaponById(slot.id);
      if (config === undefined || config.kind !== "boomerang") {
        continue;
      }

      const currentCooldown =
        this.weaponCooldowns.get(slot.id) ?? INITIAL_WEAPON_DELAY_SECONDS;
      const nextCooldown = currentCooldown - dt * effectiveAttackSpeed;

      if (nextCooldown <= 0) {
        const levelIndex = Math.max(
          0,
          Math.min(config.levels.length - 1, slot.level - 1),
        );
        const spec = config.levels[levelIndex];
        if (spec !== undefined) {
          this.fireBoomerangWeapon(player, config, spec, projectiles);
          this.weaponCooldowns.set(slot.id, spec.cooldownSeconds);
        }
      } else {
        this.weaponCooldowns.set(slot.id, nextCooldown);
      }
    }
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
    projectiles: ProjectileEntity[],
  ): void {
    for (const projectile of projectiles) {
      if (!projectile.alive) {
        continue;
      }

      projectile.age += dt;
      if (projectile.age >= projectile.maxLifetime) {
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
      }
    }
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
    enemies: EnemyEntity[],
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

      for (const enemy of enemies) {
        if (!enemy.alive) {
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
        enemy.hp -= projectile.damage;
        enemy.hitFlashTimer = ENEMY_HIT_FLASH_SECONDS;

        // Apply subtle knockback away from projectile velocity
        const resist = Math.max(0, Math.min(1, enemy.knockbackResistance));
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
            projectile.damage,
            projectile.isCrit,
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
    }
  }

  private resolveEnemyPlayerCollisions(
    player: PlayerState,
    enemies: EnemyEntity[],
    onPlayerDamaged: (
      damage: number,
      shakeIntensity: number,
      shakeDuration: number,
    ) => void,
  ): void {
    if (player.invincibleTimer > 0) {
      return;
    }

    for (const enemy of enemies) {
      if (!enemy.alive) {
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

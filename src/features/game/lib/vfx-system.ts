import type { DamageNumberEntity, ParticleEntity } from "../types";
import { randomRange } from "./math";

const DAMAGE_NUMBER_LIFETIME = 0.65;
const DAMAGE_NUMBER_RISE_SPEED = 46;
const MAX_DAMAGE_NUMBERS = 90;
const MAX_PARTICLES = 240;

export type ParticleBurstOptions = {
  x: number;
  y: number;
  count: number;
  minSpeed: number;
  maxSpeed: number;
  lifetime: number;
  angleJitter: number;
  lifetimeMinScale: number;
  lifetimeJitterScale: number;
  palette: readonly string[];
  fallbackColor: string;
  getSize: (index: number) => number;
};

let nextVfxEntityId = 1;

const allocateVfxId = (): number => {
  const id = nextVfxEntityId;
  nextVfxEntityId += 1;
  return id;
};

export const resetVfxIds = (): void => {
  nextVfxEntityId = 1;
};

export const spawnDamageNumber = (
  damageNumbers: DamageNumberEntity[],
  x: number,
  y: number,
  value: number,
  isCrit: boolean,
): void => {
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
      oldest.isAlive = true;
    }
    return;
  }

  damageNumbers.push({
    id: allocateVfxId(),
    x: x + (Math.random() - 0.5) * 14,
    y: y - 10,
    vy: -DAMAGE_NUMBER_RISE_SPEED,
    value,
    isCrit,
    age: 0,
    maxAge: DAMAGE_NUMBER_LIFETIME,
    isAlive: true,
  });
};

export const spawnParticleBurst = (
  particles: ParticleEntity[],
  options: ParticleBurstOptions,
): void => {
  const remainingBudget = MAX_PARTICLES - particles.length;
  if (remainingBudget <= 0) {
    return;
  }
  const count = Math.min(options.count, remainingBudget);
  if (count <= 0) {
    return;
  }

  for (let i = 0; i < count; i += 1) {
    const angle =
      (Math.PI * 2 * i) / count +
      (Math.random() - 0.5) * options.angleJitter;
    const speed = randomRange(options.minSpeed, options.maxSpeed);
    const color =
      options.palette[i % options.palette.length] ?? options.fallbackColor;

    particles.push({
      id: allocateVfxId(),
      x: options.x,
      y: options.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: options.getSize(i),
      color,
      age: 0,
      maxAge:
        options.lifetime *
        (options.lifetimeMinScale +
          Math.random() * options.lifetimeJitterScale),
      isAlive: true,
    });
  }
};

export const spawnDeathParticles = (
  particles: ParticleEntity[],
  x: number,
  y: number,
  color: string,
): void =>
  spawnParticleBurst(particles, {
    x,
    y,
    count: 7,
    minSpeed: 60,
    maxSpeed: 160,
    lifetime: 0.38,
    angleJitter: 0.4,
    lifetimeMinScale: 0.75,
    lifetimeJitterScale: 0.4,
    palette: [color],
    fallbackColor: color,
    getSize: () => (Math.random() < 0.5 ? 4 : 6),
  });

export const spawnBarrageExplosionParticles = (
  particles: ParticleEntity[],
  x: number,
  y: number,
  primaryColor: string,
  accentColor: string,
): void =>
  spawnParticleBurst(particles, {
    x,
    y,
    count: 12,
    minSpeed: 90,
    maxSpeed: 240,
    lifetime: 0.42,
    angleJitter: 0.35,
    lifetimeMinScale: 0.7,
    lifetimeJitterScale: 0.45,
    palette: [primaryColor, accentColor, "#FFF3CC", "#FF595E"],
    fallbackColor: accentColor,
    getSize: (index) => (index % 3 === 0 ? 7 : 5),
  });

export const updateDamageNumbers = (
  dt: number,
  damageNumbers: DamageNumberEntity[],
): void => {
  for (const item of damageNumbers) {
    if (!item.isAlive) {
      continue;
    }
    item.age += dt;
    if (item.age >= item.maxAge) {
      item.isAlive = false;
      continue;
    }
    item.y += item.vy * dt;
    item.vy *= Math.max(0, 1 - dt * 2.5);
  }
};

export const updateParticles = (
  dt: number,
  particles: ParticleEntity[],
): void => {
  for (const particle of particles) {
    if (!particle.isAlive) {
      continue;
    }
    particle.age += dt;
    if (particle.age >= particle.maxAge) {
      particle.isAlive = false;
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.max(0, 1 - dt * 4);
    particle.vy *= Math.max(0, 1 - dt * 4);
  }
};

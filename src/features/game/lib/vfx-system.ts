import type {
  DamageNumberEntity,
  ParticleEntity,
  ParticleShape,
} from "../types";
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
  shape?: ParticleShape;
  drag?: number;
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
      shape: options.shape,
      drag: options.drag,
      age: 0,
      maxAge:
        options.lifetime *
        (options.lifetimeMinScale +
          Math.random() * options.lifetimeJitterScale),
      isAlive: true,
    });
  }
};

export const spawnCritSparkParticles = (
  particles: ParticleEntity[],
  x: number,
  y: number,
): void =>
  spawnParticleBurst(particles, {
    x,
    y,
    count: 6,
    minSpeed: 95,
    maxSpeed: 210,
    lifetime: 0.24,
    angleJitter: 0.45,
    lifetimeMinScale: 0.75,
    lifetimeJitterScale: 0.35,
    palette: ["#FFD166", "#FFF3B0", "#FFFFFF", "#FF9F1C"],
    fallbackColor: "#FFD166",
    shape: "spark",
    drag: 5.5,
    getSize: (index) => (index % 2 === 0 ? 6 : 4),
  });

export const spawnDeathParticles = (
  particles: ParticleEntity[],
  x: number,
  y: number,
  color: string,
  radius = 14,
): void => {
  // Brief expanding pop ring on enemy elimination
  if (particles.length < MAX_PARTICLES) {
    particles.push({
      id: allocateVfxId(),
      x,
      y,
      vx: 0,
      vy: 0,
      size: Math.max(12, Math.round(radius * 1.15)),
      color,
      shape: "ring",
      drag: 0,
      age: 0,
      maxAge: 0.22,
      isAlive: true,
    });
  }

  spawnParticleBurst(particles, {
    x,
    y,
    count: 8,
    minSpeed: 65,
    maxSpeed: 175,
    lifetime: 0.38,
    angleJitter: 0.42,
    lifetimeMinScale: 0.75,
    lifetimeJitterScale: 0.4,
    palette: [color, color, "#FFF3CC", color],
    fallbackColor: color,
    shape: "square",
    getSize: (index) => (index % 3 === 0 ? 6 : 4),
  });
};

export const spawnFootstepDustParticle = (
  particles: ParticleEntity[],
  x: number,
  y: number,
  moveDirX: number,
  moveDirY: number,
): void => {
  if (particles.length >= MAX_PARTICLES) {
    return;
  }

  const spreadX = (Math.random() - 0.5) * 8;
  const spreadY = (Math.random() - 0.5) * 4;
  const backSpeed = randomRange(14, 30);

  particles.push({
    id: allocateVfxId(),
    x: x + spreadX,
    y: y + spreadY,
    vx: -moveDirX * backSpeed + (Math.random() - 0.5) * 14,
    vy: -moveDirY * backSpeed - randomRange(6, 16),
    size: Math.random() < 0.5 ? 4 : 5,
    color: Math.random() < 0.65 ? "#DCE6C8" : "#F3F1EA",
    shape: "square",
    drag: 5,
    age: 0,
    maxAge: randomRange(0.24, 0.34),
    isAlive: true,
  });
};

export const spawnTensionMaxSparkle = (
  particles: ParticleEntity[],
  x: number,
  y: number,
  radius: number,
  auraColor: string,
): void => {
  if (particles.length >= MAX_PARTICLES) {
    return;
  }

  const offsetX = (Math.random() - 0.5) * radius * 2.1;
  const offsetY = (Math.random() - 0.5) * radius * 1.1;
  const isNote = Math.random() < 0.45;

  particles.push({
    id: allocateVfxId(),
    x: x + offsetX,
    y: y + offsetY,
    vx: (Math.random() - 0.5) * 18,
    vy: -randomRange(34, 58),
    size: isNote ? 6 : 4,
    color: isNote ? auraColor : "#FFF3B0",
    shape: isNote ? "note" : "spark",
    drag: 1.4,
    age: 0,
    maxAge: randomRange(0.45, 0.68),
    isAlive: true,
  });
};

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
    count: 14,
    minSpeed: 95,
    maxSpeed: 250,
    lifetime: 0.44,
    angleJitter: 0.35,
    lifetimeMinScale: 0.7,
    lifetimeJitterScale: 0.45,
    palette: [primaryColor, accentColor, "#FFF3CC", "#FF595E"],
    fallbackColor: accentColor,
    shape: "spark",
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
    const drag = particle.drag ?? 4;
    if (drag > 0) {
      const damping = Math.max(0, 1 - dt * drag);
      particle.vx *= damping;
      particle.vy *= damping;
    }
  }
};

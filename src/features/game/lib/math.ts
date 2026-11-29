import type { Vec2 } from "../types";

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const clamp01 = (value: number): number => clamp(value, 0, 1);

export const safeProgress = (elapsed: number, duration: number): number => {
  if (duration <= 0) {
    return 1;
  }
  return clamp01(elapsed / duration);
};

export const distanceSq = (
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number => {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
};

export const normalizeVec2 = (x: number, y: number): Vec2 => {
  const length = Math.hypot(x, y);
  if (length <= 0.000001) {
    return { x: 0, y: 0 };
  }
  return { x: x / length, y: y / length };
};

export const randomRange = (min: number, max: number): number =>
  min + Math.random() * (max - min);

export const randomSigned = (): number => Math.random() * 2 - 1;

export const compactInPlace = <T>(
  items: T[],
  predicate: (item: T) => boolean,
): void => {
  let writeIndex = 0;
  for (let readIndex = 0; readIndex < items.length; readIndex += 1) {
    const item = items[readIndex];
    if (item !== undefined && predicate(item)) {
      if (writeIndex !== readIndex) {
        items[writeIndex] = item;
      }
      writeIndex += 1;
    }
  }
  items.length = writeIndex;
};

import type { CameraState, EnemyEntity, PlayerState } from "../types";
import { computeViewportEdgeSpawn } from "./enemy-spawner";
import type { SpatialGrid } from "./spatial-grid";

const LINE_RUSH_DESPAWN_MARGIN = 300;
const LINE_RUSH_FALLBACK_DESPAWN_MARGIN = 640;
const SOFT_SEPARATION_STRENGTH = 0.32;
const CHASE_RELOCATE_EXTRA_MARGIN = 320;

export const updateEnemies = (
  dt: number,
  player: PlayerState,
  camera: CameraState,
  enemies: EnemyEntity[],
): void => {
  const halfWidth = camera.viewportWidth * 0.5;
  const halfHeight = camera.viewportHeight * 0.5;
  const cameraLeft = camera.x - halfWidth;
  const cameraRight = camera.x + halfWidth;
  const cameraTop = camera.y - halfHeight;
  const cameraBottom = camera.y + halfHeight;
  const chaseRelocateDist =
    Math.max(camera.viewportWidth, camera.viewportHeight) +
    CHASE_RELOCATE_EXTRA_MARGIN;

  for (const enemy of enemies) {
    if (!enemy.isAlive) {
      continue;
    }

    if (enemy.aiKind === "line_rush") {
      const dirX = enemy.fixedDirX ?? 1;
      const dirY = enemy.fixedDirY ?? 0;
      enemy.vx = dirX * enemy.moveSpeed;
      enemy.vy = dirY * enemy.moveSpeed;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.animState = "walk";

      if (dirX !== 0) {
        enemy.facing = dirX < 0 ? "left" : "right";
      }

      const hasPassedExitEdge =
        (dirX > 0 && enemy.x > cameraRight + LINE_RUSH_DESPAWN_MARGIN) ||
        (dirX < 0 && enemy.x < cameraLeft - LINE_RUSH_DESPAWN_MARGIN) ||
        (dirY > 0 && enemy.y > cameraBottom + LINE_RUSH_DESPAWN_MARGIN) ||
        (dirY < 0 && enemy.y < cameraTop - LINE_RUSH_DESPAWN_MARGIN);

      const isFarOutOfBounds =
        Math.abs(enemy.x - camera.x) >
          halfWidth + LINE_RUSH_FALLBACK_DESPAWN_MARGIN ||
        Math.abs(enemy.y - camera.y) >
          halfHeight + LINE_RUSH_FALLBACK_DESPAWN_MARGIN;

      if (hasPassedExitEdge || isFarOutOfBounds) {
        enemy.isAlive = false;
      }
      continue;
    }

    // Chase & circle_siege both advance toward the player's current position
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy);

    if (dist > 0.001) {
      enemy.vx = (dx / dist) * enemy.moveSpeed;
      enemy.vy = (dy / dist) * enemy.moveSpeed;
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      if (Math.abs(dx) > 1) {
        enemy.facing = dx < 0 ? "left" : "right";
      }
    } else {
      enemy.vx = 0;
      enemy.vy = 0;
    }

    enemy.animState = "walk";

    // Relocate far-off normal chase mobs to the viewport perimeter so kiting doesn't stall spawns
    if (enemy.aiKind === "chase" && dist > chaseRelocateDist) {
      const relocated = computeViewportEdgeSpawn(camera, enemy.radius);
      enemy.x = relocated.x;
      enemy.y = relocated.y;
    }
  }
};

export const updateEnemyTimers = (dt: number, enemies: EnemyEntity[]): void => {
  for (const enemy of enemies) {
    if (!enemy.isAlive) {
      continue;
    }
    if (enemy.hitFlashTimer > 0) {
      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
    }
    enemy.animTimer += dt;
  }
};

export const applySoftSeparation = (
  enemies: EnemyEntity[],
  enemyGrid: SpatialGrid<EnemyEntity>,
  neighborQueryBuffer: EnemyEntity[],
): void => {
  const count = enemies.length;
  for (let i = 0; i < count; i += 1) {
    const a = enemies[i];
    if (a === undefined || !a.isAlive || a.aiKind === "line_rush") {
      continue;
    }

    const neighbors = enemyGrid.queryRadius(
      a.x,
      a.y,
      a.radius,
      neighborQueryBuffer,
    );

    for (let j = 0; j < neighbors.length; j += 1) {
      const b = neighbors[j];
      if (
        b === undefined ||
        !b.isAlive ||
        b.aiKind === "line_rush" ||
        b.id <= a.id
      ) {
        continue;
      }

      const minDist = a.radius + b.radius;
      const dx = b.x - a.x;
      if (Math.abs(dx) >= minDist) {
        continue;
      }
      const dy = b.y - a.y;
      if (Math.abs(dy) >= minDist) {
        continue;
      }

      const distSq = dx * dx + dy * dy;
      if (distSq >= minDist * minDist) {
        continue;
      }

      let nx: number;
      let ny: number;
      let overlap: number;

      if (distSq < 0.0001) {
        const angle = (i * 2.399963229728653) % (Math.PI * 2);
        nx = Math.cos(angle);
        ny = Math.sin(angle);
        overlap = minDist * 0.5;
      } else {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        ny = dy / dist;
        overlap = minDist - dist;
      }

      const push = overlap * SOFT_SEPARATION_STRENGTH * 0.5;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
    }
  }
};

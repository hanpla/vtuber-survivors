import { ASSET_PATHS, ASSET_SPECS } from "@/lib/asset-manifest";

import type { EnemyConfig } from "../types";

export const MOB_1_ENEMY: EnemyConfig = {
  id: "mob_1",
  name: "잡몹 1 (기본형)",
  description: "초반 주력으로 등장하는 무난한 추적형 몬스터입니다.",
  aiKind: "chase",
  radius: 14,
  maxHp: 24,
  moveSpeed: 75,
  contactDamage: 8,
  xpValue: 10,
  knockbackResistance: 0,
  visual: {
    placeholderColor: "#4CC9F0",
    placeholderShape: "circle",
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_ENEMIES}/mob-1-sheet.png`,
      frameWidth: ASSET_SPECS.ENEMY_SMALL_SPRITE.width,
      frameHeight: ASSET_SPECS.ENEMY_SMALL_SPRITE.height,
      scale: 1.75,
      anchorX: 0.5,
      anchorY: 0.7,
      offsetY: 1,
      animations: {
        idle: { row: 0, frames: 4, fps: 5, loop: true },
        walk: { row: 1, frames: 4, fps: 8, loop: true },
        special: { row: 1, frames: 4, fps: 8, loop: true },
      },
    },
  },
};

export const MOB_2_ENEMY: EnemyConfig = {
  id: "mob_2",
  name: "잡몹 2 (돌진/속도형)",
  description: "중반부터 합류하는 빠르고 거슬리는 추적형 몬스터입니다.",
  aiKind: "chase",
  radius: 12,
  maxHp: 18,
  moveSpeed: 125,
  contactDamage: 10,
  xpValue: 15,
  knockbackResistance: 0,
  visual: {
    placeholderColor: "#80ED99",
    placeholderShape: "triangle",
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_ENEMIES}/mob-2-sheet.png`,
      frameWidth: ASSET_SPECS.ENEMY_SMALL_SPRITE.width,
      frameHeight: ASSET_SPECS.ENEMY_SMALL_SPRITE.height,
      scale: 1.5,
      anchorX: 0.5,
      anchorY: 0.72,
      offsetY: 1,
      animations: {
        idle: { row: 0, frames: 4, fps: 6, loop: true },
        walk: { row: 1, frames: 4, fps: 12, loop: true },
        special: { row: 1, frames: 4, fps: 12, loop: true },
      },
    },
  },
};

export const MOB_3_ENEMY: EnemyConfig = {
  id: "mob_3",
  name: "잡몹 3 (중장갑형)",
  description: "후반에 합류하는 체력이 높고 묵직한 탱커형 몬스터입니다.",
  aiKind: "chase",
  radius: 19,
  maxHp: 75,
  moveSpeed: 58,
  contactDamage: 16,
  xpValue: 30,
  knockbackResistance: 0.25,
  visual: {
    placeholderColor: "#9D4EDD",
    placeholderShape: "square",
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_ENEMIES}/mob-3-sheet.png`,
      frameWidth: ASSET_SPECS.ENEMY_LARGE_SPRITE.width,
      frameHeight: ASSET_SPECS.ENEMY_LARGE_SPRITE.height,
      scale: 1.75,
      anchorX: 0.5,
      anchorY: 0.72,
      offsetY: 0,
      animations: {
        idle: { row: 0, frames: 4, fps: 4, loop: true },
        walk: { row: 1, frames: 4, fps: 6, loop: true },
        special: { row: 1, frames: 4, fps: 6, loop: true },
      },
    },
  },
};

export const MOB_RUSH_ENEMY: EnemyConfig = {
  id: "mob_rush",
  name: "직선 돌진 무리",
  description: "고정된 직선 대형으로 고속 횡단하는 스페셜 패턴 전용 몬스터입니다.",
  aiKind: "line_rush",
  radius: 14,
  maxHp: 24,
  moveSpeed: 100,
  contactDamage: 12,
  xpValue: 12,
  knockbackResistance: 0.5,
  visual: {
    placeholderColor: "#FF595E",
    placeholderShape: "diamond",
    strokeColor: "#FFD166",
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_ENEMIES}/mob-rush-sheet.png`,
      frameWidth: ASSET_SPECS.ENEMY_SMALL_SPRITE.width,
      frameHeight: ASSET_SPECS.ENEMY_SMALL_SPRITE.height,
      scale: 1.75,
      anchorX: 0.5,
      anchorY: 0.7,
      offsetY: 1,
      animations: {
        idle: { row: 0, frames: 4, fps: 6, loop: true },
        walk: { row: 1, frames: 4, fps: 14, loop: true },
        special: { row: 1, frames: 4, fps: 14, loop: true },
      },
    },
  },
};

export const MOB_SIEGE_ENEMY: EnemyConfig = {
  id: "mob_siege",
  name: "원형 포위 무리",
  description:
    "높은 체력과 넉백 저항을 지니고 원형 대형을 유지하며 조여오는 스페셜 몬스터입니다.",
  aiKind: "circle_siege",
  radius: 18,
  maxHp: 28,
  moveSpeed: 80,
  contactDamage: 14,
  xpValue: 20,
  knockbackResistance: 0.8,
  visual: {
    placeholderColor: "#C9184A",
    placeholderShape: "octagon",
    strokeColor: "#FFCCD5",
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_ENEMIES}/mob-siege-sheet.png`,
      frameWidth: ASSET_SPECS.ENEMY_LARGE_SPRITE.width,
      frameHeight: ASSET_SPECS.ENEMY_LARGE_SPRITE.height,
      scale: 1.75,
      anchorX: 0.5,
      anchorY: 0.72,
      offsetY: -1,
      animations: {
        idle: { row: 0, frames: 4, fps: 4, loop: true },
        walk: { row: 1, frames: 4, fps: 7, loop: true },
        special: { row: 1, frames: 4, fps: 7, loop: true },
      },
    },
  },
};

export const ALL_ENEMIES: readonly EnemyConfig[] = [
  MOB_1_ENEMY,
  MOB_2_ENEMY,
  MOB_3_ENEMY,
  MOB_RUSH_ENEMY,
  MOB_SIEGE_ENEMY,
];

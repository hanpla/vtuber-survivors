import { ASSET_PATHS, ASSET_SPECS } from "@/lib/asset-manifest";

import type { CharacterConfig } from "../types";

export const TAMTAMBURIN_CHARACTER: CharacterConfig = {
  id: "tamtamburin",
  name: "탬탬버린",
  title: "리듬 폭격 1호기",
  unlocked: true,
  visual: {
    placeholderColor: "#F5B700",
    placeholderShape: "circle",
    accentColor: "#FF6B35",
    portraitUrl: `${ASSET_PATHS.ILLUSTRATIONS_CHARACTERS}/tamtamburin-portrait.png`,
    cutInUrl: `${ASSET_PATHS.ILLUSTRATIONS_CHARACTERS}/tamtamburin-cutin.png`,
    spriteConfig: {
      sheetUrl: `${ASSET_PATHS.SPRITES_CHARACTERS}/tamtamburin-sheet.png`,
      frameWidth: ASSET_SPECS.CHARACTER_SPRITE.width,
      frameHeight: ASSET_SPECS.CHARACTER_SPRITE.height,
      scale: 2,
      anchorX: 0.5,
      anchorY: 0.7,
      animations: {
        idle: { row: 0, frames: 4, fps: 5, loop: true },
        walk: { row: 1, frames: 4, fps: 10, loop: true },
        special: { row: 2, frames: 4, fps: 10, loop: true },
      },
    },
  },
  baseStats: {
    maxHp: 100,
    moveSpeed: 210,
    attackPower: 1.0,
    attackSpeed: 1.0,
    critRate: 0.1,
    critMultiplier: 1.5,
    pickupRadius: 85,
  },
  signatureWeaponId: "boomerang_tambourine",
  signaturePassiveId: "tension_up",
  specialId: "tambourine_barrage_live",
};

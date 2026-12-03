import { ASSET_PATHS } from "@/lib/asset-manifest";

import type { SpecialConfig } from "../types";

export const TAMBOURINE_BARRAGE_LIVE_SPECIAL: SpecialConfig = {
  id: "tambourine_barrage_live",
  kind: "barrage",
  name: "탬버린 폭격 라이브!",
  description:
    "5초 동안 마우스 커서 주변으로 거대 탬버린과 음표 폭탄을 연속 낙하시켜 광역 피해를 입힙니다.",
  icon: {
    color: "#FF6B35",
    accentColor: "#F5B700",
    label: "SP",
    imageUrl: `${ASSET_PATHS.ICONS_SKILLS}/tambourine-barrage-live.png`,
  },
  maxGauge: 100,
  chargePerSecond: 2.0,
  chargePerKill: 1.2,
  invincibleSeconds: 1.0,
  cutInDurationSeconds: 0.4,
  cutInTimeScale: 0.15,
  cutInText: "탬버린 폭격 라이브!",
  barrage: {
    durationSeconds: 5.0,
    intervalSeconds: 0.18,
    targetScatterRadius: 110,
    telegraphSeconds: 0.3,
    impactRadius: 75,
    baseDamage: 65,
    knockbackForce: 140,
    projectileSpriteUrl: `${ASSET_PATHS.SPRITES_PROJECTILES}/barrage-tambourine.png`,
    noteSpriteUrl: `${ASSET_PATHS.SPRITES_PROJECTILES}/barrage-note.png`,
  },
};

export const ALL_SPECIALS: readonly SpecialConfig[] = [
  TAMBOURINE_BARRAGE_LIVE_SPECIAL,
];

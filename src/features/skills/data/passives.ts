import { ASSET_PATHS } from "@/lib/asset-manifest";

import type { FallbackBonusCardConfig, PassiveConfig } from "../types";

export const TENSION_UP_PASSIVE: PassiveConfig = {
  id: "tension_up",
  name: "텐션 업",
  description:
    "적 처치 시 텐션 스택이 최대 20까지 쌓여 공격속도와 이동속도가 상승합니다.",
  category: "signature",
  maxLevel: 1,
  icon: {
    color: "#FFD166",
    accentColor: "#FF6B35",
    label: "UP",
    imageUrl: `${ASSET_PATHS.ICONS_SKILLS}/tension-up.png`,
  },
  levelUpSummary: "처치당 공속 +1.5%, 이속 +1.0% (최대 20스택)",
  specialEffect: {
    kind: "tension_stack",
    rules: {
      maxStacks: 20,
      attackSpeedBonusPerStack: 0.015,
      moveSpeedBonusPerStack: 0.01,
      decayDelaySeconds: 3.0,
      decayIntervalSeconds: 0.5,
      auraColor: "#F5B700",
    },
  },
};

export const TEST_ATK_UP_PASSIVE: PassiveConfig = {
  id: "test_atk_up",
  name: "[임시] 공격력 강화",
  description: "모든 무기와 필살기의 공격력이 레벨당 +12% 증가합니다.",
  category: "common",
  maxLevel: 5,
  icon: {
    color: "#EF476F",
    accentColor: "#FF9F1C",
    label: "ATK",
  },
  levelUpSummary: "전체 공격력 +12%",
  modifiers: {
    attackPowerPerLevel: 0.12,
  },
};

export const TEST_SPD_UP_PASSIVE: PassiveConfig = {
  id: "test_spd_up",
  name: "[임시] 이동속도 강화",
  description: "캐릭터 이동속도가 레벨당 +8% 증가합니다.",
  category: "common",
  maxLevel: 5,
  icon: {
    color: "#06D6A0",
    accentColor: "#80ED99",
    label: "SPD",
  },
  levelUpSummary: "이동속도 +8%",
  modifiers: {
    moveSpeedPerLevel: 0.08,
  },
};

export const TEST_HP_UP_PASSIVE: PassiveConfig = {
  id: "test_hp_up",
  name: "[임시] 최대 체력 강화",
  description: "레벨당 최대 HP가 +20 증가하고 즉시 HP를 +20 회복합니다.",
  category: "common",
  maxLevel: 5,
  icon: {
    color: "#FF595E",
    accentColor: "#FFCA3A",
    label: "HP",
  },
  levelUpSummary: "최대 HP +20 & 즉시 +20 회복",
  modifiers: {
    maxHpPerLevel: 20,
    healOnUpgrade: 20,
  },
};

export const TEST_HASTE_UP_PASSIVE: PassiveConfig = {
  id: "test_haste_up",
  name: "[임시] 쿨타임 가속",
  description: "무기 공격속도가 레벨당 +10% 증가합니다.",
  category: "common",
  maxLevel: 5,
  icon: {
    color: "#4CC9F0",
    accentColor: "#B5179E",
    label: "HST",
  },
  levelUpSummary: "무기 공격속도 +10%",
  modifiers: {
    attackSpeedPerLevel: 0.1,
  },
};

export const ALL_PASSIVES: readonly PassiveConfig[] = [
  TENSION_UP_PASSIVE,
  TEST_ATK_UP_PASSIVE,
  TEST_SPD_UP_PASSIVE,
  TEST_HP_UP_PASSIVE,
  TEST_HASTE_UP_PASSIVE,
];

export const FALLBACK_BONUS_CARDS: readonly FallbackBonusCardConfig[] = [
  {
    id: "bonus_heal_25",
    name: "체력 회복",
    description: "즉시 체력을 25 회복합니다.",
    icon: {
      color: "#06D6A0",
      accentColor: "#FFFFFF",
      label: "+HP",
    },
    effect: {
      kind: "heal",
      amount: 25,
    },
  },
  {
    id: "bonus_atk_5",
    name: "응원 화력 부스트",
    description: "이번 판 동안 공격력이 영구적으로 +5% 증가합니다.",
    icon: {
      color: "#FF6B35",
      accentColor: "#F5B700",
      label: "+5%",
    },
    effect: {
      kind: "attack_power",
      bonus: 0.05,
    },
  },
];

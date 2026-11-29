import { ALL_PASSIVES, FALLBACK_BONUS_CARDS } from "./data/passives";
import { ALL_SPECIALS } from "./data/specials";
import { ALL_WEAPONS } from "./data/weapons";
import type {
  FallbackBonusCardConfig,
  PassiveConfig,
  SkillIconVisual,
  SpecialConfig,
  WeaponConfig,
} from "./types";

export type SkillIconKind = "weapon" | "passive" | "special" | "fallback";

const WEAPON_MAP = new Map<string, WeaponConfig>(
  ALL_WEAPONS.map((weapon) => [weapon.id, weapon]),
);

const PASSIVE_MAP = new Map<string, PassiveConfig>(
  ALL_PASSIVES.map((passive) => [passive.id, passive]),
);

const SPECIAL_MAP = new Map<string, SpecialConfig>(
  ALL_SPECIALS.map((special) => [special.id, special]),
);

const FALLBACK_BONUS_MAP = new Map<string, FallbackBonusCardConfig>(
  FALLBACK_BONUS_CARDS.map((card) => [card.id, card]),
);

export const WEAPON_CATALOG: readonly WeaponConfig[] = ALL_WEAPONS;
export const COMMON_WEAPON_POOL: readonly WeaponConfig[] = ALL_WEAPONS.filter(
  (weapon) => weapon.category === "common",
);

export const PASSIVE_CATALOG: readonly PassiveConfig[] = ALL_PASSIVES;
export const COMMON_PASSIVE_POOL: readonly PassiveConfig[] =
  ALL_PASSIVES.filter((passive) => passive.category === "common");

export const SPECIAL_CATALOG: readonly SpecialConfig[] = ALL_SPECIALS;
export const BONUS_CARD_POOL: readonly FallbackBonusCardConfig[] =
  FALLBACK_BONUS_CARDS;

export const getWeaponById = (id: string): WeaponConfig | undefined =>
  WEAPON_MAP.get(id);

export const getWeaponMaxLevel = (weapon: WeaponConfig): number =>
  weapon.levels.length;

export const getPassiveById = (id: string): PassiveConfig | undefined =>
  PASSIVE_MAP.get(id);

export const getSpecialById = (id: string): SpecialConfig | undefined =>
  SPECIAL_MAP.get(id);

export const getSkillIcon = (
  kind: SkillIconKind,
  id: string,
): SkillIconVisual | undefined => {
  switch (kind) {
    case "weapon":
      return WEAPON_MAP.get(id)?.icon;
    case "passive":
      return PASSIVE_MAP.get(id)?.icon;
    case "special":
      return SPECIAL_MAP.get(id)?.icon;
    case "fallback":
      return FALLBACK_BONUS_MAP.get(id)?.icon;
  }
};

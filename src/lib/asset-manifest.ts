export const ASSET_ROOT = "assets" as const;

export const ASSET_PATHS = {
  AUDIO_BGM: `${ASSET_ROOT}/audio/bgm`,
  AUDIO_SFX: `${ASSET_ROOT}/audio/sfx`,
  SPRITES_CHARACTERS: `${ASSET_ROOT}/sprites/characters`,
  SPRITES_ENEMIES: `${ASSET_ROOT}/sprites/enemies`,
  SPRITES_PROJECTILES: `${ASSET_ROOT}/sprites/projectiles`,
  ILLUSTRATIONS_CHARACTERS: `${ASSET_ROOT}/illustrations/characters`,
  ICONS_SKILLS: `${ASSET_ROOT}/icons/skills`,
  TILES_PARK: `${ASSET_ROOT}/tiles/park`,
  UI: `${ASSET_ROOT}/ui`,
} as const;

export type AssetDirectoryKey = keyof typeof ASSET_PATHS;

export const BGM_KEY = {
  LOBBY: "lobby",
  STAGE_1: "stage_1",
  RESULT_CLEAR: "result_clear",
  RESULT_GAMEOVER: "result_gameover",
} as const;

export type BgmKey = (typeof BGM_KEY)[keyof typeof BGM_KEY];

export const SFX_KEY = {
  THROW: "throw",
  HIT: "hit",
  CRIT: "crit",
  KILL: "kill",
  XP: "xp",
  LEVEL_UP: "level_up",
  WARNING: "warning",
  SPECIAL_CUTIN: "special_cutin",
  BARRAGE_IMPACT: "barrage_impact",
  PLAYER_HIT: "player_hit",
  UI_CLICK: "ui_click",
  UI_CONFIRM: "ui_confirm",
} as const;

export type SfxKey = (typeof SFX_KEY)[keyof typeof SFX_KEY];

export const BGM_ASSET_PATHS: Record<BgmKey, string> = {
  [BGM_KEY.LOBBY]: `${ASSET_PATHS.AUDIO_BGM}/lobby.ogg`,
  [BGM_KEY.STAGE_1]: `${ASSET_PATHS.AUDIO_BGM}/stage_1.ogg`,
  [BGM_KEY.RESULT_CLEAR]: `${ASSET_PATHS.AUDIO_BGM}/result_clear.ogg`,
  [BGM_KEY.RESULT_GAMEOVER]: `${ASSET_PATHS.AUDIO_BGM}/result_gameover.ogg`,
};

export const SFX_ASSET_PATHS: Record<SfxKey, string> = {
  [SFX_KEY.THROW]: `${ASSET_PATHS.AUDIO_SFX}/throw.ogg`,
  [SFX_KEY.HIT]: `${ASSET_PATHS.AUDIO_SFX}/hit.ogg`,
  [SFX_KEY.CRIT]: `${ASSET_PATHS.AUDIO_SFX}/crit.ogg`,
  [SFX_KEY.KILL]: `${ASSET_PATHS.AUDIO_SFX}/kill.ogg`,
  [SFX_KEY.XP]: `${ASSET_PATHS.AUDIO_SFX}/xp.ogg`,
  [SFX_KEY.LEVEL_UP]: `${ASSET_PATHS.AUDIO_SFX}/level_up.ogg`,
  [SFX_KEY.WARNING]: `${ASSET_PATHS.AUDIO_SFX}/warning.ogg`,
  [SFX_KEY.SPECIAL_CUTIN]: `${ASSET_PATHS.AUDIO_SFX}/special_cutin.ogg`,
  [SFX_KEY.BARRAGE_IMPACT]: `${ASSET_PATHS.AUDIO_SFX}/barrage_impact.ogg`,
  [SFX_KEY.PLAYER_HIT]: `${ASSET_PATHS.AUDIO_SFX}/player_hit.ogg`,
  [SFX_KEY.UI_CLICK]: `${ASSET_PATHS.AUDIO_SFX}/ui_click.ogg`,
  [SFX_KEY.UI_CONFIRM]: `${ASSET_PATHS.AUDIO_SFX}/ui_confirm.ogg`,
};

export const XP_GEM_SPRITE_PATHS = {
  small: `${ASSET_PATHS.SPRITES_PROJECTILES}/xp-gem-small.png`,
  medium: `${ASSET_PATHS.SPRITES_PROJECTILES}/xp-gem-medium.png`,
  large: `${ASSET_PATHS.SPRITES_PROJECTILES}/xp-gem-large.png`,
} as const;

export const UI_ASSET_PATHS = {
  TITLE_LOGO: `${ASSET_PATHS.UI}/title-logo.png`,
} as const;

export type XpGemTier = keyof typeof XP_GEM_SPRITE_PATHS;

export const ASSET_SPECS = {
  CHARACTER_SPRITE: {
    width: 32,
    height: 32,
  },
  ENEMY_SMALL_SPRITE: {
    width: 32,
    height: 32,
  },
  ENEMY_LARGE_SPRITE: {
    width: 48,
    height: 48,
  },
  STAGE_TILE: {
    width: 64,
    height: 64,
  },
  SKILL_ICON: {
    width: 32,
    height: 32,
  },
  CHARACTER_PORTRAIT: {
    recommendedWidth: 256,
    recommendedHeight: 256,
    aspectRatio: "1:1",
  },
  SPECIAL_CUTIN: {
    recommendedWidth: 640,
    recommendedHeight: 360,
    aspectRatio: "16:9",
  },
} as const;

const EXTERNAL_URL_PATTERN = /^(?:https?:|data:|blob:)/i;

/**
 * Vite `BASE_URL`을 기준으로 `public/assets/...` 상대 경로를 안전한 URL로 조합한다.
 */
export const resolveAssetUrl = (relativePath: string): string => {
  const trimmed = relativePath.trim();
  if (trimmed.length === 0 || EXTERNAL_URL_PATTERN.test(trimmed)) {
    return trimmed;
  }

  const rawBase = import.meta.env.BASE_URL ?? "/";
  const normalizedBase = rawBase.endsWith("/") ? rawBase : `${rawBase}/`;
  const normalizedPath = trimmed.replace(/^\/+/, "");

  return `${normalizedBase}${normalizedPath}`;
};

export const getBgmAssetUrl = (key: BgmKey): string =>
  resolveAssetUrl(BGM_ASSET_PATHS[key]);

export const getSfxAssetUrl = (key: SfxKey): string =>
  resolveAssetUrl(SFX_ASSET_PATHS[key]);

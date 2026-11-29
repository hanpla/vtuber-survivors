import type { SaveData, SaveOptions } from "./types";

export const SAVE_STORAGE_KEY = "vtuber_survivors_save_v1";
export const SAVE_SCHEMA_VERSION = 1 as const;
export const SAVE_EXPORT_FILENAME = "fan-game-save.json";
export const DEFAULT_CHARACTER_ID = "tamtamburin";
export const MAX_RECENT_RUNS = 20;

export const DEFAULT_SAVE_OPTIONS: Readonly<SaveOptions> = {
  masterVolume: 0.8,
  bgmVolume: 0.7,
  sfxVolume: 0.8,
  showDamageNumbers: true,
  screenShake: true,
};

export const createDefaultSaveData = (): SaveData => ({
  schemaVersion: SAVE_SCHEMA_VERSION,
  selectedCharacterId: DEFAULT_CHARACTER_ID,
  options: { ...DEFAULT_SAVE_OPTIONS },
  stageRecords: {},
  recentRuns: [],
});

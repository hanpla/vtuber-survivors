import { parseJsonString } from "@/lib/storage";

import {
  DEFAULT_CHARACTER_ID,
  DEFAULT_SAVE_OPTIONS,
  MAX_RECENT_RUNS,
  SAVE_SCHEMA_VERSION,
} from "./defaults";
import type {
  RunRecord,
  SaveData,
  SaveOptions,
  SaveParseResult,
  StageRecord,
} from "./types";

type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isVolumeNumber = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0 && value <= 1;

const isNonNegativeNumber = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0;

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const parseOptionalVolume = (
  value: unknown,
  fallback: number,
  fieldName: string,
): ValidationResult<number> => {
  if (value === undefined) {
    return { ok: true, value: fallback };
  }

  if (!isVolumeNumber(value)) {
    return {
      ok: false,
      error: `options.${fieldName} 값은 0~1 범위의 숫자여야 합니다.`,
    };
  }

  return { ok: true, value };
};

const parseOptionalBoolean = (
  value: unknown,
  fallback: boolean,
  fieldName: string,
): ValidationResult<boolean> => {
  if (value === undefined) {
    return { ok: true, value: fallback };
  }

  if (typeof value !== "boolean") {
    return {
      ok: false,
      error: `${fieldName} 값은 불리언(true/false)이어야 합니다.`,
    };
  }

  return { ok: true, value };
};

const parseOptionalNonNegativeNumber = (
  value: unknown,
  fallback: number,
  fieldName: string,
): ValidationResult<number> => {
  if (value === undefined) {
    return { ok: true, value: fallback };
  }

  if (!isNonNegativeNumber(value)) {
    return {
      ok: false,
      error: `${fieldName} 값은 0 이상의 숫자여야 합니다.`,
    };
  }

  return { ok: true, value };
};

const parseOptions = (raw: unknown): ValidationResult<SaveOptions> => {
  if (raw === undefined) {
    return { ok: true, value: { ...DEFAULT_SAVE_OPTIONS } };
  }

  if (!isPlainObject(raw)) {
    return { ok: false, error: "options 필드는 객체여야 합니다." };
  }

  const masterVolume = parseOptionalVolume(
    raw.masterVolume,
    DEFAULT_SAVE_OPTIONS.masterVolume,
    "masterVolume",
  );
  if (!masterVolume.ok) return masterVolume;

  const bgmVolume = parseOptionalVolume(
    raw.bgmVolume,
    DEFAULT_SAVE_OPTIONS.bgmVolume,
    "bgmVolume",
  );
  if (!bgmVolume.ok) return bgmVolume;

  const sfxVolume = parseOptionalVolume(
    raw.sfxVolume,
    DEFAULT_SAVE_OPTIONS.sfxVolume,
    "sfxVolume",
  );
  if (!sfxVolume.ok) return sfxVolume;

  const showDamageNumbers = parseOptionalBoolean(
    raw.showDamageNumbers,
    DEFAULT_SAVE_OPTIONS.showDamageNumbers,
    "options.showDamageNumbers",
  );
  if (!showDamageNumbers.ok) return showDamageNumbers;

  const screenShake = parseOptionalBoolean(
    raw.screenShake,
    DEFAULT_SAVE_OPTIONS.screenShake,
    "options.screenShake",
  );
  if (!screenShake.ok) return screenShake;

  return {
    ok: true,
    value: {
      masterVolume: masterVolume.value,
      bgmVolume: bgmVolume.value,
      sfxVolume: sfxVolume.value,
      showDamageNumbers: showDamageNumbers.value,
      screenShake: screenShake.value,
    },
  };
};

const parseStageRecords = (
  raw: unknown,
): ValidationResult<Record<string, StageRecord>> => {
  if (raw === undefined) {
    return { ok: true, value: {} };
  }

  if (!isPlainObject(raw)) {
    return { ok: false, error: "stageRecords 필드는 객체여야 합니다." };
  }

  const records: Record<string, StageRecord> = {};

  for (const [stageId, entry] of Object.entries(raw)) {
    if (!isNonEmptyString(stageId)) {
      return {
        ok: false,
        error: "stageRecords의 스테이지 ID가 올바르지 않습니다.",
      };
    }

    if (!isPlainObject(entry)) {
      return {
        ok: false,
        error: `stageRecords.${stageId} 항목은 객체여야 합니다.`,
      };
    }

    const bestSurvivalSeconds = parseOptionalNonNegativeNumber(
      entry.bestSurvivalSeconds,
      0,
      `stageRecords.${stageId}.bestSurvivalSeconds`,
    );
    if (!bestSurvivalSeconds.ok) return bestSurvivalSeconds;

    const bestKills = parseOptionalNonNegativeNumber(
      entry.bestKills,
      0,
      `stageRecords.${stageId}.bestKills`,
    );
    if (!bestKills.ok) return bestKills;

    const cleared = parseOptionalBoolean(
      entry.cleared,
      false,
      `stageRecords.${stageId}.cleared`,
    );
    if (!cleared.ok) return cleared;

    const clearCount = parseOptionalNonNegativeNumber(
      entry.clearCount,
      0,
      `stageRecords.${stageId}.clearCount`,
    );
    if (!clearCount.ok) return clearCount;

    records[stageId] = {
      bestSurvivalSeconds: bestSurvivalSeconds.value,
      bestKills: bestKills.value,
      cleared: cleared.value,
      clearCount: clearCount.value,
    };
  }

  return { ok: true, value: records };
};

const parseRecentRuns = (raw: unknown): ValidationResult<RunRecord[]> => {
  if (raw === undefined) {
    return { ok: true, value: [] };
  }

  if (!Array.isArray(raw)) {
    return { ok: false, error: "recentRuns 필드는 배열이어야 합니다." };
  }

  const runs: RunRecord[] = [];

  for (let index = 0; index < raw.length; index += 1) {
    const entry: unknown = raw[index];

    if (!isPlainObject(entry)) {
      return {
        ok: false,
        error: `recentRuns[${index}] 항목은 객체여야 합니다.`,
      };
    }

    if (!isNonEmptyString(entry.playedAt)) {
      return {
        ok: false,
        error: `recentRuns[${index}].playedAt 값이 올바르지 않습니다.`,
      };
    }

    if (!isNonEmptyString(entry.stageId)) {
      return {
        ok: false,
        error: `recentRuns[${index}].stageId 값이 올바르지 않습니다.`,
      };
    }

    if (!isNonEmptyString(entry.characterId)) {
      return {
        ok: false,
        error: `recentRuns[${index}].characterId 값이 올바르지 않습니다.`,
      };
    }

    if (!isNonNegativeNumber(entry.survivalSeconds)) {
      return {
        ok: false,
        error: `recentRuns[${index}].survivalSeconds 값은 0 이상의 숫자여야 합니다.`,
      };
    }

    if (!isNonNegativeNumber(entry.kills)) {
      return {
        ok: false,
        error: `recentRuns[${index}].kills 값은 0 이상의 숫자여야 합니다.`,
      };
    }

    if (!isFiniteNumber(entry.level) || entry.level < 1) {
      return {
        ok: false,
        error: `recentRuns[${index}].level 값은 1 이상의 숫자여야 합니다.`,
      };
    }

    if (typeof entry.cleared !== "boolean") {
      return {
        ok: false,
        error: `recentRuns[${index}].cleared 값은 불리언이어야 합니다.`,
      };
    }

    runs.push({
      playedAt: entry.playedAt,
      stageId: entry.stageId,
      characterId: entry.characterId,
      survivalSeconds: entry.survivalSeconds,
      kills: entry.kills,
      level: entry.level,
      cleared: entry.cleared,
    });
  }

  return { ok: true, value: runs.slice(0, MAX_RECENT_RUNS) };
};

export const parseSaveData = (input: unknown): SaveParseResult => {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      error: "세이브 데이터 최상위 구조는 JSON 객체여야 합니다.",
    };
  }

  if (input.schemaVersion !== SAVE_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `지원하지 않거나 누락된 schemaVersion입니다. (필수: ${SAVE_SCHEMA_VERSION})`,
    };
  }

  let selectedCharacterId = DEFAULT_CHARACTER_ID;
  if (input.selectedCharacterId !== undefined) {
    if (!isNonEmptyString(input.selectedCharacterId)) {
      return {
        ok: false,
        error: "selectedCharacterId는 비어 있지 않은 문자열이어야 합니다.",
      };
    }
    selectedCharacterId = input.selectedCharacterId;
  }

  const options = parseOptions(input.options);
  if (!options.ok) {
    return { ok: false, error: options.error };
  }

  const stageRecords = parseStageRecords(input.stageRecords);
  if (!stageRecords.ok) {
    return { ok: false, error: stageRecords.error };
  }

  const recentRuns = parseRecentRuns(input.recentRuns);
  if (!recentRuns.ok) {
    return { ok: false, error: recentRuns.error };
  }

  const data: SaveData = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    selectedCharacterId,
    options: options.value,
    stageRecords: stageRecords.value,
    recentRuns: recentRuns.value,
  };

  return { ok: true, data };
};

export const parseSaveJson = (rawText: string): SaveParseResult => {
  const jsonResult = parseJsonString(rawText);
  if (!jsonResult.ok) {
    return {
      ok: false,
      error: `JSON 파싱에 실패했습니다: ${jsonResult.error}`,
    };
  }

  return parseSaveData(jsonResult.value);
};

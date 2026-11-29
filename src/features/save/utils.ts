import { MAX_RECENT_RUNS } from "./defaults";
import type {
  RecordRunOutcome,
  RunRecord,
  RunResultInput,
  SaveData,
  SaveOptions,
  StageRecord,
} from "./types";

export const clampVolume = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(1, Math.max(0, value));
};

export const normalizeOptionsPatch = (
  current: SaveOptions,
  partial: Partial<SaveOptions>,
): SaveOptions => ({
  masterVolume:
    partial.masterVolume !== undefined
      ? clampVolume(partial.masterVolume)
      : current.masterVolume,
  bgmVolume:
    partial.bgmVolume !== undefined
      ? clampVolume(partial.bgmVolume)
      : current.bgmVolume,
  sfxVolume:
    partial.sfxVolume !== undefined
      ? clampVolume(partial.sfxVolume)
      : current.sfxVolume,
  showDamageNumbers:
    partial.showDamageNumbers !== undefined
      ? partial.showDamageNumbers
      : current.showDamageNumbers,
  screenShake:
    partial.screenShake !== undefined
      ? partial.screenShake
      : current.screenShake,
});

export const applyRunResultToSave = (
  current: SaveData,
  runInput: RunResultInput,
): { nextSave: SaveData; outcome: RecordRunOutcome } => {
  const survivalSeconds = Number.isFinite(runInput.survivalSeconds)
    ? Math.max(0, runInput.survivalSeconds)
    : 0;
  const kills = Number.isFinite(runInput.kills)
    ? Math.max(0, Math.floor(runInput.kills))
    : 0;
  const level = Number.isFinite(runInput.level)
    ? Math.max(1, Math.floor(runInput.level))
    : 1;

  const previous = current.stageRecords[runInput.stageId];
  const previousBestSurvivalSeconds = previous?.bestSurvivalSeconds ?? 0;
  const isNewRecord = survivalSeconds > previousBestSurvivalSeconds;

  const stageRecord: StageRecord = {
    bestSurvivalSeconds: Math.max(previousBestSurvivalSeconds, survivalSeconds),
    bestKills: Math.max(previous?.bestKills ?? 0, kills),
    cleared: Boolean(previous?.cleared || runInput.cleared),
    clearCount: (previous?.clearCount ?? 0) + (runInput.cleared ? 1 : 0),
  };

  const runRecord: RunRecord = {
    playedAt: runInput.playedAt ?? new Date().toISOString(),
    stageId: runInput.stageId,
    characterId: runInput.characterId,
    survivalSeconds,
    kills,
    level,
    cleared: runInput.cleared,
  };

  const nextSave: SaveData = {
    ...current,
    stageRecords: {
      ...current.stageRecords,
      [runInput.stageId]: stageRecord,
    },
    recentRuns: [runRecord, ...current.recentRuns].slice(0, MAX_RECENT_RUNS),
  };

  return {
    nextSave,
    outcome: {
      isNewRecord,
      previousBestSurvivalSeconds,
      stageRecord,
      runRecord,
    },
  };
};

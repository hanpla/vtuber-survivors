import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

import {
  exportSaveToJsonFile,
  loadSaveData,
  parseSaveFromJsonText,
  persistSaveData,
  resetSaveData,
} from "./api";
import { MAX_RECENT_RUNS } from "./defaults";
import type {
  RecordRunOutcome,
  RunRecord,
  RunResultInput,
  SaveActionResult,
  SaveData,
  SaveOptions,
  SaveParseResult,
  StageRecord,
} from "./types";

export type SaveStoreValue = {
  save: SaveData;
  selectCharacter: (characterId: string) => void;
  updateOptions: (partial: Partial<SaveOptions>) => void;
  recordRunResult: (runInput: RunResultInput) => RecordRunOutcome;
  importSaveText: (rawText: string) => SaveParseResult;
  exportSave: () => SaveActionResult;
  resetSave: () => void;
};

export const SaveStoreContext = createContext<SaveStoreValue | null>(null);

const clampVolume = (value: number): number => {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.min(1, Math.max(0, value));
};

const normalizeOptionsPatch = (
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

export const useSaveStoreState = (): SaveStoreValue => {
  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const saveRef = useRef<SaveData>(save);

  const commitSave = useCallback((nextSave: SaveData) => {
    saveRef.current = nextSave;
    persistSaveData(nextSave);
    setSave(nextSave);
  }, []);

  const selectCharacter = useCallback(
    (characterId: string) => {
      const trimmedId = characterId.trim();
      if (trimmedId.length === 0) {
        return;
      }

      const current = saveRef.current;
      if (current.selectedCharacterId === trimmedId) {
        return;
      }

      commitSave({
        ...current,
        selectedCharacterId: trimmedId,
      });
    },
    [commitSave],
  );

  const updateOptions = useCallback(
    (partial: Partial<SaveOptions>) => {
      const current = saveRef.current;
      const nextOptions = normalizeOptionsPatch(current.options, partial);

      commitSave({
        ...current,
        options: nextOptions,
      });
    },
    [commitSave],
  );

  const recordRunResult = useCallback(
    (runInput: RunResultInput): RecordRunOutcome => {
      const { nextSave, outcome } = applyRunResultToSave(
        saveRef.current,
        runInput,
      );
      commitSave(nextSave);
      return outcome;
    },
    [commitSave],
  );

  const importSaveText = useCallback(
    (rawText: string): SaveParseResult => {
      const parsed = parseSaveFromJsonText(rawText);
      if (!parsed.ok) {
        return parsed;
      }

      commitSave(parsed.data);
      return parsed;
    },
    [commitSave],
  );

  const exportSave = useCallback(
    (): SaveActionResult => exportSaveToJsonFile(saveRef.current),
    [],
  );

  const resetSave = useCallback(() => {
    const defaultData = resetSaveData();
    saveRef.current = defaultData;
    setSave(defaultData);
  }, []);

  return useMemo(
    () => ({
      save,
      selectCharacter,
      updateOptions,
      recordRunResult,
      importSaveText,
      exportSave,
      resetSave,
    }),
    [
      save,
      selectCharacter,
      updateOptions,
      recordRunResult,
      importSaveText,
      exportSave,
      resetSave,
    ],
  );
};

export const useSaveStore = (): SaveStoreValue => {
  const context = useContext(SaveStoreContext);
  if (context === null) {
    throw new Error("useSaveStore must be used within AppProviders.");
  }

  return context;
};

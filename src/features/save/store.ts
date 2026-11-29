import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  exportSaveToJsonFile,
  loadSaveData,
  parseSaveFromJsonText,
  persistSaveData,
  resetSaveData,
} from "./api";
import type {
  RecordRunOutcome,
  RunResultInput,
  SaveActionResult,
  SaveData,
  SaveOptions,
  SaveParseResult,
} from "./types";
import { applyRunResultToSave, normalizeOptionsPatch } from "./utils";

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

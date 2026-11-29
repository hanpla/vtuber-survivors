import {
  readStorageItem,
  removeStorageItem,
  writeStorageItem,
} from "@/lib/storage";

import {
  createDefaultSaveData,
  SAVE_EXPORT_FILENAME,
  SAVE_STORAGE_KEY,
} from "./defaults";
import { parseSaveJson } from "./schema";
import type { SaveActionResult, SaveData, SaveParseResult } from "./types";

export const loadSaveData = (): SaveData => {
  const readResult = readStorageItem(SAVE_STORAGE_KEY);
  if (!readResult.ok) {
    console.warn("[save] Failed to read localStorage:", readResult.error);
    return createDefaultSaveData();
  }

  if (readResult.value === null) {
    return createDefaultSaveData();
  }

  const parsed = parseSaveJson(readResult.value);
  if (!parsed.ok) {
    console.warn(
      "[save] Stored save data is invalid. Existing storage was preserved:",
      parsed.error,
    );
    return createDefaultSaveData();
  }

  return parsed.data;
};

export const persistSaveData = (data: SaveData): SaveActionResult => {
  try {
    const serialized = JSON.stringify(data);
    const writeResult = writeStorageItem(SAVE_STORAGE_KEY, serialized);
    if (!writeResult.ok) {
      console.error("[save] Failed to persist save data:", writeResult.error);
      return { ok: false, error: writeResult.error };
    }

    return { ok: true };
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : "세이브 데이터를 직렬화하는 중 오류가 발생했습니다.";
    console.error("[save] Failed to serialize save data:", message);
    return { ok: false, error: message };
  }
};

export const resetSaveData = (): SaveData => {
  const removeResult = removeStorageItem(SAVE_STORAGE_KEY);
  if (!removeResult.ok) {
    console.warn("[save] Failed to remove localStorage key:", removeResult.error);
  }

  const defaultData = createDefaultSaveData();
  persistSaveData(defaultData);
  return defaultData;
};

export const exportSaveToJsonFile = (data: SaveData): SaveActionResult => {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return {
      ok: false,
      error: "브라우저 환경에서만 세이브 파일을 내보낼 수 있습니다.",
    };
  }

  let objectUrl: string | null = null;

  try {
    const serialized = JSON.stringify(data, null, 2);
    const blob = new Blob([serialized], { type: "application/json" });
    objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = SAVE_EXPORT_FILENAME;
    anchor.style.display = "none";

    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    return { ok: true };
  } catch (error: unknown) {
    const message =
      error instanceof Error && error.message.trim().length > 0
        ? error.message
        : "세이브 JSON 파일을 내보내는 중 오류가 발생했습니다.";
    console.error("[save] Failed to export save file:", message);
    return { ok: false, error: message };
  } finally {
    if (objectUrl !== null) {
      URL.revokeObjectURL(objectUrl);
    }
  }
};

export const parseSaveFromJsonText = (rawText: string): SaveParseResult =>
  parseSaveJson(rawText);

export type StorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return fallback;
};

const isQuotaExceededError = (error: unknown): boolean => {
  if (!(error instanceof DOMException)) {
    return false;
  }

  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED"
  );
};

const resolveLocalStorage = (): StorageResult<Storage> => {
  try {
    if (typeof window === "undefined" || !("localStorage" in window)) {
      return {
        ok: false,
        error: "브라우저 localStorage를 사용할 수 없는 환경입니다.",
      };
    }

    return { ok: true, value: window.localStorage };
  } catch (error: unknown) {
    return {
      ok: false,
      error: getErrorMessage(error, "localStorage 접근이 거부되었습니다."),
    };
  }
};

export const readStorageItem = (key: string): StorageResult<string | null> => {
  const storageResult = resolveLocalStorage();
  if (!storageResult.ok) {
    return storageResult;
  }

  try {
    return { ok: true, value: storageResult.value.getItem(key) };
  } catch (error: unknown) {
    return {
      ok: false,
      error: getErrorMessage(error, "저장 데이터를 읽는 중 오류가 발생했습니다."),
    };
  }
};

export const writeStorageItem = (
  key: string,
  value: string,
): StorageResult<void> => {
  const storageResult = resolveLocalStorage();
  if (!storageResult.ok) {
    return storageResult;
  }

  try {
    storageResult.value.setItem(key, value);
    return { ok: true, value: undefined };
  } catch (error: unknown) {
    if (isQuotaExceededError(error)) {
      return {
        ok: false,
        error: "브라우저 저장 공간이 부족하여 데이터를 저장할 수 없습니다.",
      };
    }

    return {
      ok: false,
      error: getErrorMessage(error, "데이터를 저장하는 중 오류가 발생했습니다."),
    };
  }
};

export const removeStorageItem = (key: string): StorageResult<void> => {
  const storageResult = resolveLocalStorage();
  if (!storageResult.ok) {
    return storageResult;
  }

  try {
    storageResult.value.removeItem(key);
    return { ok: true, value: undefined };
  } catch (error: unknown) {
    return {
      ok: false,
      error: getErrorMessage(error, "저장 데이터를 삭제하는 중 오류가 발생했습니다."),
    };
  }
};

export const parseJsonString = (raw: string): StorageResult<unknown> => {
  try {
    const parsed: unknown = JSON.parse(raw);
    return { ok: true, value: parsed };
  } catch (error: unknown) {
    return {
      ok: false,
      error: getErrorMessage(error, "올바른 JSON 형식이 아닙니다."),
    };
  }
};

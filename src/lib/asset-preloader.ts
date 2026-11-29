import { resolveAssetUrl } from "./asset-manifest";

export type AssetPreloadProgress = {
  loaded: number;
  total: number;
  ratio: number;
  lastUrl: string | null;
};

export type AssetPreloadResult = {
  total: number;
  loadedUrls: readonly string[];
  failedUrls: readonly string[];
};

export type PreloadAssetsOptions = {
  imageUrls?: readonly (string | undefined)[];
  audioUrls?: readonly (string | undefined)[];
  onProgress?: (progress: AssetPreloadProgress) => void;
  signal?: AbortSignal;
};

const PRELOADED_IMAGES = new Map<string, HTMLImageElement>();
const IN_FLIGHT_IMAGE_LOADS = new Map<string, Promise<boolean>>();

const PRELOADED_AUDIO_BUFFERS = new Map<string, ArrayBuffer>();
const IN_FLIGHT_AUDIO_LOADS = new Map<string, Promise<boolean>>();

export const dedupeAssetUrls = (
  urls: readonly (string | undefined)[],
): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const rawUrl of urls) {
    if (rawUrl === undefined) {
      continue;
    }
    const resolved = resolveAssetUrl(rawUrl);
    if (resolved.length === 0 || seen.has(resolved)) {
      continue;
    }
    seen.add(resolved);
    result.push(resolved);
  }

  return result;
};

export const getPreloadedImage = (url: string): HTMLImageElement | null => {
  const resolved = resolveAssetUrl(url);
  if (resolved.length === 0) {
    return null;
  }

  const cached = PRELOADED_IMAGES.get(resolved);
  if (cached === undefined) {
    return null;
  }

  if (cached.complete && cached.naturalWidth > 0) {
    return cached;
  }

  return null;
};

export const getPreloadedAudioBuffer = (url: string): ArrayBuffer | null => {
  const resolved = resolveAssetUrl(url);
  if (resolved.length === 0) {
    return null;
  }
  return PRELOADED_AUDIO_BUFFERS.get(resolved) ?? null;
};

export const clearPreloadedAssetCache = (): void => {
  PRELOADED_IMAGES.clear();
  IN_FLIGHT_IMAGE_LOADS.clear();
  PRELOADED_AUDIO_BUFFERS.clear();
  IN_FLIGHT_AUDIO_LOADS.clear();
};

const preloadSingleImage = (resolvedUrl: string): Promise<boolean> => {
  const cached = PRELOADED_IMAGES.get(resolvedUrl);
  if (cached !== undefined && cached.complete && cached.naturalWidth > 0) {
    return Promise.resolve(true);
  }

  const existingLoad = IN_FLIGHT_IMAGE_LOADS.get(resolvedUrl);
  if (existingLoad !== undefined) {
    return existingLoad;
  }

  if (typeof Image === "undefined") {
    return Promise.resolve(false);
  }

  const loadPromise = new Promise<boolean>((resolve) => {
    const image = new Image();
    let isSettled = false;

    const finish = (isSuccess: boolean) => {
      if (isSettled) {
        return;
      }
      isSettled = true;
      IN_FLIGHT_IMAGE_LOADS.delete(resolvedUrl);

      if (isSuccess && image.naturalWidth > 0) {
        PRELOADED_IMAGES.set(resolvedUrl, image);
        resolve(true);
      } else {
        resolve(false);
      }
    };

    image.onload = () => {
      finish(true);
    };
    image.onerror = () => {
      finish(false);
    };
    image.src = resolvedUrl;

    if (image.complete && image.naturalWidth > 0) {
      finish(true);
    }
  });

  IN_FLIGHT_IMAGE_LOADS.set(resolvedUrl, loadPromise);
  return loadPromise;
};

const preloadSingleAudio = (
  resolvedUrl: string,
  signal?: AbortSignal,
): Promise<boolean> => {
  if (PRELOADED_AUDIO_BUFFERS.has(resolvedUrl)) {
    return Promise.resolve(true);
  }

  const existingLoad = IN_FLIGHT_AUDIO_LOADS.get(resolvedUrl);
  if (existingLoad !== undefined) {
    return existingLoad;
  }

  if (typeof fetch !== "function") {
    return Promise.resolve(false);
  }

  const loadPromise = fetch(resolvedUrl, { signal })
    .then(async (response) => {
      if (!response.ok) {
        return false;
      }
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength === 0) {
        return false;
      }
      PRELOADED_AUDIO_BUFFERS.set(resolvedUrl, buffer);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      IN_FLIGHT_AUDIO_LOADS.delete(resolvedUrl);
    });

  IN_FLIGHT_AUDIO_LOADS.set(resolvedUrl, loadPromise);
  return loadPromise;
};

/**
 * 이미지 및 오디오 URL 목록을 중복 제거 후 병렬 프리로드한다.
 * 일부 파일이 없거나 네트워크 오류가 발생해도 예외를 던지지 않고 실패 목록만 기록한다.
 */
export const preloadAssets = async ({
  imageUrls = [],
  audioUrls = [],
  onProgress,
  signal,
}: PreloadAssetsOptions): Promise<AssetPreloadResult> => {
  const uniqueImages = dedupeAssetUrls(imageUrls);
  const uniqueAudios = dedupeAssetUrls(audioUrls);
  const total = uniqueImages.length + uniqueAudios.length;

  if (total === 0) {
    return {
      total: 0,
      loadedUrls: [],
      failedUrls: [],
    };
  }

  const loadedUrls: string[] = [];
  const failedUrls: string[] = [];
  let loaded = 0;

  const report = (url: string, isSuccess: boolean) => {
    loaded += 1;
    if (isSuccess) {
      loadedUrls.push(url);
    } else {
      failedUrls.push(url);
    }

    if (signal?.aborted !== true) {
      onProgress?.({
        loaded,
        total,
        ratio: loaded / total,
        lastUrl: url,
      });
    }
  };

  const imageTasks = uniqueImages.map(async (url) => {
    const isSuccess = await preloadSingleImage(url);
    report(url, isSuccess);
  });

  const audioTasks = uniqueAudios.map(async (url) => {
    const isSuccess = await preloadSingleAudio(url, signal);
    report(url, isSuccess);
  });

  await Promise.all([...imageTasks, ...audioTasks]);

  return {
    total,
    loadedUrls,
    failedUrls,
  };
};

export const preloadImages = (
  imageUrls: readonly (string | undefined)[],
  onProgress?: (progress: AssetPreloadProgress) => void,
  signal?: AbortSignal,
): Promise<AssetPreloadResult> =>
  preloadAssets({
    imageUrls,
    onProgress,
    signal,
  });

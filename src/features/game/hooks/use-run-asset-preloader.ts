import { useEffect, useMemo, useState } from "react";

import type { CharacterConfig } from "@/features/characters/types";
import {
  getPassiveById,
  getSpecialById,
  getWeaponById,
} from "@/features/skills/registry";
import { getEnemyById } from "@/features/stages/registry";
import type { StageConfig } from "@/features/stages/types";
import { XP_GEM_SPRITE_PATHS } from "@/lib/asset-manifest";
import {
  dedupeAssetUrls,
  preloadAssets,
  type AssetPreloadProgress,
} from "@/lib/asset-preloader";

export type UseRunAssetPreloaderParams = {
  character: CharacterConfig;
  stage: StageConfig;
};

export type UseRunAssetPreloaderResult = {
  isReady: boolean;
  progress: AssetPreloadProgress;
};

const collectRunImageUrls = (
  character: CharacterConfig,
  stage: StageConfig,
): string[] => {
  const candidates: (string | undefined)[] = [
    character.visual.spriteConfig?.sheetUrl,
    character.visual.portraitUrl,
    character.visual.cutInUrl,
    ...(stage.backgroundVisual?.tileUrls ?? []),
    ...(stage.backgroundVisual?.propUrls ?? []),
    XP_GEM_SPRITE_PATHS.small,
    XP_GEM_SPRITE_PATHS.medium,
    XP_GEM_SPRITE_PATHS.large,
  ];

  const signatureWeapon = getWeaponById(character.signatureWeaponId);
  if (signatureWeapon !== undefined) {
    candidates.push(
      signatureWeapon.icon.imageUrl,
      signatureWeapon.projectileSpriteUrl,
    );
  }

  const signaturePassive = getPassiveById(character.signaturePassiveId);
  if (signaturePassive !== undefined) {
    candidates.push(signaturePassive.icon.imageUrl);
  }

  const special = getSpecialById(character.specialId);
  if (special !== undefined) {
    candidates.push(
      special.icon.imageUrl,
      special.barrage.projectileSpriteUrl,
      special.barrage.noteSpriteUrl,
    );
  }

  const enemyIds = new Set<string>();
  for (const phase of stage.normalWaves) {
    for (const entry of phase.spawnTable) {
      enemyIds.add(entry.enemyId);
    }
  }
  for (const event of stage.specialEvents) {
    enemyIds.add(event.enemyId);
  }

  for (const enemyId of enemyIds) {
    const enemy = getEnemyById(enemyId);
    candidates.push(enemy?.visual.spriteConfig?.sheetUrl);
  }

  return dedupeAssetUrls(candidates);
};

export const useRunAssetPreloader = ({
  character,
  stage,
}: UseRunAssetPreloaderParams): UseRunAssetPreloaderResult => {
  const runKey = `${character.id}::${stage.id}`;
  const imageUrls = useMemo(
    () => collectRunImageUrls(character, stage),
    [character, stage],
  );

  const [completedRunKey, setCompletedRunKey] = useState<string | null>(null);
  const [progressState, setProgressState] = useState<{
    runKey: string;
    progress: AssetPreloadProgress;
  } | null>(null);

  const isReady = imageUrls.length === 0 || completedRunKey === runKey;

  useEffect(() => {
    if (imageUrls.length === 0) {
      return;
    }

    const controller = new AbortController();

    void preloadAssets({
      imageUrls,
      signal: controller.signal,
      onProgress: (nextProgress) => {
        if (!controller.signal.aborted) {
          setProgressState({ runKey, progress: nextProgress });
        }
      },
    }).then(() => {
      if (!controller.signal.aborted) {
        setCompletedRunKey(runKey);
      }
    });

    return () => {
      controller.abort();
    };
  }, [imageUrls, runKey]);

  const progress: AssetPreloadProgress =
    imageUrls.length === 0
      ? { loaded: 0, total: 0, ratio: 1, lastUrl: null }
      : progressState !== null && progressState.runKey === runKey
        ? progressState.progress
        : {
            loaded: isReady ? imageUrls.length : 0,
            total: imageUrls.length,
            ratio: isReady ? 1 : 0,
            lastUrl: null,
          };

  return {
    isReady,
    progress,
  };
};

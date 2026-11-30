import { useEffect, useMemo } from "react";

import { resolveCharacterById } from "@/features/characters/registry";
import type { CharacterConfig } from "@/features/characters/types";
import { GameCanvas } from "@/features/game/components/game-canvas";
import { GameHud } from "@/features/game/components/game-hud";
import { LevelUpModal } from "@/features/game/components/level-up-modal";
import { PauseModal } from "@/features/game/components/pause-modal";
import { SpecialCutIn } from "@/features/game/components/special-cut-in";
import { SpecialWarningBanner } from "@/features/game/components/special-warning-banner";
import { useGameEngine } from "@/features/game/hooks/use-game-engine";
import { useRunAssetPreloader } from "@/features/game/hooks/use-run-asset-preloader";
import type { RunResult } from "@/features/game/types";
import { useSaveStore } from "@/features/save/store";
import type { SaveOptions } from "@/features/save/types";
import { resolveStageById } from "@/features/stages/registry";
import type { StageConfig } from "@/features/stages/types";
import { BGM_KEY } from "@/lib/asset-manifest";
import { audioManager } from "@/lib/audio/audio-manager";

import styles from "./game-page.module.css";

export type GamePageProps = {
  stageId: string;
  characterId: string;
  onFinishGame: (result: RunResult) => void;
  onExitToLobby: () => void;
};

type GameSessionProps = {
  character: CharacterConfig;
  stage: StageConfig;
  options: SaveOptions;
  onFinishGame: (result: RunResult) => void;
  onExitToLobby: () => void;
};

function GameSession({
  character,
  stage,
  options,
  onFinishGame,
  onExitToLobby,
}: GameSessionProps) {
  const callbacks = useMemo(
    () => ({
      onGameEnd: (result: RunResult) => {
        onFinishGame(result);
      },
    }),
    [onFinishGame],
  );

  const {
    canvasRef,
    hudSnapshot,
    specialWarning,
    specialCutIn,
    levelUpPayload,
    selectLevelUpChoice,
    resume,
  } = useGameEngine({
    character,
    stage,
    options,
    callbacks,
  });

  const isLevelUpOpen = levelUpPayload !== null;
  const isPauseModalOpen = (hudSnapshot?.isPaused ?? false) && !isLevelUpOpen;
  const isBgmDucked = isLevelUpOpen || isPauseModalOpen;

  useEffect(() => {
    void audioManager.playBgm(stage.bgmKey ?? BGM_KEY.STAGE_1, {
      restartIfSame: true,
    });
  }, [stage.bgmKey]);

  useEffect(() => {
    audioManager.setBgmDucked(isBgmDucked);
    return () => {
      audioManager.setBgmDucked(false);
    };
  }, [isBgmDucked]);

  return (
    <>
      <GameCanvas canvasRef={canvasRef} />

      {hudSnapshot !== null ? (
        <GameHud snapshot={hudSnapshot} stageName={stage.name} />
      ) : null}

      <SpecialWarningBanner warning={specialWarning} />

      <SpecialCutIn cutIn={specialCutIn} characterVisual={character.visual} />

      <LevelUpModal
        payload={levelUpPayload}
        onSelectChoice={selectLevelUpChoice}
      />

      <PauseModal
        isOpen={isPauseModalOpen}
        stageName={stage.name}
        characterName={character.name}
        elapsedSeconds={hudSnapshot?.elapsedSeconds ?? 0}
        durationSeconds={stage.durationSeconds}
        kills={hudSnapshot?.kills ?? 0}
        level={hudSnapshot?.level ?? 1}
        onResume={resume}
        onExitToLobby={onExitToLobby}
      />
    </>
  );
}

export function GamePage({
  stageId,
  characterId,
  onFinishGame,
  onExitToLobby,
}: GamePageProps) {
  const { save } = useSaveStore();
  const stage = resolveStageById(stageId);
  const character = resolveCharacterById(characterId);
  const { isReady, progress } = useRunAssetPreloader({ character, stage });

  const percent = Math.round(progress.ratio * 100);

  return (
    <section className={styles.stage} aria-label="인게임 전투 화면">
      {isReady ? (
        <GameSession
          character={character}
          stage={stage}
          options={save.options}
          onFinishGame={onFinishGame}
          onExitToLobby={onExitToLobby}
        />
      ) : (
        <div
          className={styles.loadingOverlay}
          role="status"
          aria-live="polite"
        >
          <p className={styles.loadingTitle}>STAGE LOADING...</p>
          <p className={styles.loadingMeta}>
            {progress.loaded} / {progress.total} ({percent}%)
          </p>
        </div>
      )}
    </section>
  );
}

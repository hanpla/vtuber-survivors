import { useMemo } from "react";

import {
  getCharacterById,
  getDefaultCharacter,
} from "@/features/characters/registry";
import { GameCanvas } from "@/features/game/components/game-canvas";
import { GameHud } from "@/features/game/components/game-hud";
import { PauseModal } from "@/features/game/components/pause-modal";
import { SpecialWarningBanner } from "@/features/game/components/special-warning-banner";
import { useGameEngine } from "@/features/game/hooks/use-game-engine";
import { useSaveStore } from "@/features/save/store";
import { getDefaultStage, getStageById } from "@/features/stages/registry";

import styles from "./game-page.module.css";

export type GamePageProps = {
  stageId: string;
  characterId: string;
  onFinishGame: () => void;
  onExitToLobby: () => void;
};

export function GamePage({
  stageId,
  characterId,
  onFinishGame,
  onExitToLobby,
}: GamePageProps) {
  const { save } = useSaveStore();
  const stage = getStageById(stageId) ?? getDefaultStage();
  const character = getCharacterById(characterId) ?? getDefaultCharacter();

  const callbacks = useMemo(
    () => ({
      onGameEnd: () => {
        onFinishGame();
      },
    }),
    [onFinishGame],
  );

  const { canvasRef, hudSnapshot, specialWarning, resume } = useGameEngine({
    character,
    stage,
    options: save.options,
    callbacks,
  });

  const isPaused = hudSnapshot?.isPaused ?? false;

  return (
    <section className={styles.stage} aria-label="인게임 전투 화면">
      <GameCanvas canvasRef={canvasRef} />

      {hudSnapshot !== null ? (
        <GameHud snapshot={hudSnapshot} stageName={stage.name} />
      ) : null}

      <SpecialWarningBanner warning={specialWarning} />

      <PauseModal
        isOpen={isPaused}
        stageName={stage.name}
        characterName={character.name}
        elapsedSeconds={hudSnapshot?.elapsedSeconds ?? 0}
        durationSeconds={stage.durationSeconds}
        kills={hudSnapshot?.kills ?? 0}
        level={hudSnapshot?.level ?? 1}
        onResume={resume}
        onExitToLobby={onExitToLobby}
      />
    </section>
  );
}

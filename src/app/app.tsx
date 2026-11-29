import { useCallback, useState } from "react";

import { getDefaultCharacter } from "@/features/characters/registry";
import type { RunResult } from "@/features/game/types";
import type { CompletedRunData } from "@/features/result/types";
import { useSaveStore } from "@/features/save/store";
import { getDefaultStage } from "@/features/stages/registry";
import { CharacterSelectPage } from "@/pages/character-select/character-select-page";
import { GamePage } from "@/pages/game/game-page";
import { LobbyPage } from "@/pages/lobby/lobby-page";
import { OptionsPage } from "@/pages/options/options-page";
import { ResultPage } from "@/pages/result/result-page";
import { StageSelectPage } from "@/pages/stage-select/stage-select-page";

const APP_SCREEN = {
  LOBBY: "lobby",
  CHARACTER_SELECT: "character-select",
  STAGE_SELECT: "stage-select",
  OPTIONS: "options",
  GAME: "game",
  RESULT: "result",
} as const;

export type AppScreen = (typeof APP_SCREEN)[keyof typeof APP_SCREEN];

type CharacterSelectReturnScreen = "lobby" | "stage-select";

export function App() {
  const { recordRunResult } = useSaveStore();
  const [screen, setScreen] = useState<AppScreen>(APP_SCREEN.LOBBY);
  const [selectedStageId, setSelectedStageId] = useState<string>(
    () => getDefaultStage().id,
  );
  const [activeCharacterId, setActiveCharacterId] = useState<string>(
    () => getDefaultCharacter().id,
  );
  const [characterSelectReturnTo, setCharacterSelectReturnTo] =
    useState<CharacterSelectReturnScreen>(APP_SCREEN.LOBBY);
  const [completedRun, setCompletedRun] = useState<CompletedRunData | null>(
    null,
  );
  const [gameSessionKey, setGameSessionKey] = useState<number>(0);

  const handleOpenCharacterSelect = (returnTo: CharacterSelectReturnScreen) => {
    setCharacterSelectReturnTo(returnTo);
    setScreen(APP_SCREEN.CHARACTER_SELECT);
  };

  const handleStartGame = (stageId: string, characterId: string) => {
    setSelectedStageId(stageId);
    setActiveCharacterId(characterId);
    setCompletedRun(null);
    setGameSessionKey((prev) => prev + 1);
    setScreen(APP_SCREEN.GAME);
  };

  const handleFinishGame = useCallback(
    (runResult: RunResult) => {
      const outcome = recordRunResult({
        stageId: runResult.stageId,
        characterId: runResult.characterId,
        survivalSeconds: runResult.survivalSeconds,
        kills: runResult.kills,
        level: runResult.level,
        cleared: runResult.cleared,
      });

      setCompletedRun({
        ...runResult,
        isNewRecord: outcome.isNewRecord,
        previousBestSurvivalSeconds: outcome.previousBestSurvivalSeconds,
      });
      setScreen(APP_SCREEN.RESULT);
    },
    [recordRunResult],
  );

  const handleRetryGame = () => {
    setCompletedRun(null);
    setGameSessionKey((prev) => prev + 1);
    setScreen(APP_SCREEN.GAME);
  };

  const handleReturnToLobby = () => {
    setCompletedRun(null);
    setScreen(APP_SCREEN.LOBBY);
  };

  const renderScreen = () => {
    switch (screen) {
      case APP_SCREEN.LOBBY:
        return (
          <LobbyPage
            onOpenStageSelect={() => setScreen(APP_SCREEN.STAGE_SELECT)}
            onOpenCharacterSelect={() =>
              handleOpenCharacterSelect(APP_SCREEN.LOBBY)
            }
            onOpenOptions={() => setScreen(APP_SCREEN.OPTIONS)}
          />
        );
      case APP_SCREEN.CHARACTER_SELECT:
        return (
          <CharacterSelectPage
            onBack={() => setScreen(characterSelectReturnTo)}
          />
        );
      case APP_SCREEN.STAGE_SELECT:
        return (
          <StageSelectPage
            selectedStageId={selectedStageId}
            onSelectStage={setSelectedStageId}
            onStartGame={handleStartGame}
            onOpenCharacterSelect={() =>
              handleOpenCharacterSelect(APP_SCREEN.STAGE_SELECT)
            }
            onBack={() => setScreen(APP_SCREEN.LOBBY)}
          />
        );
      case APP_SCREEN.OPTIONS:
        return <OptionsPage onBack={() => setScreen(APP_SCREEN.LOBBY)} />;
      case APP_SCREEN.GAME:
        return (
          <GamePage
            key={gameSessionKey}
            stageId={selectedStageId}
            characterId={activeCharacterId}
            onFinishGame={handleFinishGame}
            onExitToLobby={handleReturnToLobby}
          />
        );
      case APP_SCREEN.RESULT:
        return (
          <ResultPage
            result={completedRun}
            onRetry={handleRetryGame}
            onReturnToLobby={handleReturnToLobby}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <main className="screen-stage">{renderScreen()}</main>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";

import {
  OutgameBackdrop,
  type OutgameBackdropVariant,
} from "@/components/layout/outgame-backdrop";
import type { RunResult } from "@/features/game/types";
import type { CompletedRunData } from "@/features/result/types";
import { useSaveStore } from "@/features/save/store";
import { getDefaultStage } from "@/features/stages/registry";
import { BGM_KEY, SFX_KEY } from "@/lib/asset-manifest";
import { audioManager } from "@/lib/audio/audio-manager";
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

type ActiveGameSession = {
  sessionId: number;
  stageId: string;
  characterId: string;
};

const resolveBackdropVariant = (
  screen: AppScreen,
  isCleared?: boolean,
): OutgameBackdropVariant | null => {
  switch (screen) {
    case APP_SCREEN.LOBBY:
      return "lobby";
    case APP_SCREEN.STAGE_SELECT:
      return "stage-select";
    case APP_SCREEN.CHARACTER_SELECT:
      return "character-select";
    case APP_SCREEN.OPTIONS:
      return "options";
    case APP_SCREEN.RESULT:
      return isCleared ? "result-clear" : "result-gameover";
    case APP_SCREEN.GAME:
      return null;
  }
};

export function App() {
  const { save, recordRunResult } = useSaveStore();
  const [screen, setScreen] = useState<AppScreen>(APP_SCREEN.LOBBY);
  const [selectedStageId, setSelectedStageId] = useState<string>(
    () => getDefaultStage().id,
  );
  const [characterSelectReturnTo, setCharacterSelectReturnTo] =
    useState<CharacterSelectReturnScreen>(APP_SCREEN.LOBBY);
  const [activeGameSession, setActiveGameSession] =
    useState<ActiveGameSession | null>(null);
  const [completedRun, setCompletedRun] = useState<CompletedRunData | null>(
    null,
  );

  useEffect(() => {
    void audioManager.preloadSfx([SFX_KEY.UI_CLICK, SFX_KEY.UI_CONFIRM]);
  }, []);

  useEffect(() => {
    switch (screen) {
      case APP_SCREEN.LOBBY:
      case APP_SCREEN.CHARACTER_SELECT:
      case APP_SCREEN.STAGE_SELECT:
      case APP_SCREEN.OPTIONS:
        void audioManager.playBgm(BGM_KEY.LOBBY);
        return;
      case APP_SCREEN.RESULT:
        if (completedRun?.isCleared) {
          void audioManager.playBgm(BGM_KEY.RESULT_CLEAR, {
            fadeSeconds: 0.25,
            restartIfSame: true,
          });
        } else {
          void audioManager.playBgm(BGM_KEY.RESULT_GAMEOVER, {
            fadeSeconds: 0.1,
            loop: false,
            restartIfSame: true,
          });
        }
        return;
      case APP_SCREEN.GAME:
        return;
    }
  }, [screen, completedRun?.isCleared]);

  const handleOpenCharacterSelect = (returnTo: CharacterSelectReturnScreen) => {
    setCharacterSelectReturnTo(returnTo);
    setScreen(APP_SCREEN.CHARACTER_SELECT);
  };

  const handleStartGame = (stageId: string, characterId: string) => {
    setSelectedStageId(stageId);
    setCompletedRun(null);
    setActiveGameSession((prev) => ({
      sessionId: (prev?.sessionId ?? 0) + 1,
      stageId,
      characterId,
    }));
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
        cleared: runResult.isCleared,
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
    setActiveGameSession((prev) => ({
      sessionId: (prev?.sessionId ?? 0) + 1,
      stageId: prev?.stageId ?? selectedStageId,
      characterId: prev?.characterId ?? save.selectedCharacterId,
    }));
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
            key={activeGameSession?.sessionId ?? 0}
            stageId={activeGameSession?.stageId ?? selectedStageId}
            characterId={
              activeGameSession?.characterId ?? save.selectedCharacterId
            }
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

  const backdropVariant = resolveBackdropVariant(screen, completedRun?.isCleared);

  return (
    <div className="app-shell">
      {backdropVariant !== null && (
        <OutgameBackdrop variant={backdropVariant} />
      )}
      <main className="screen-stage">{renderScreen()}</main>
    </div>
  );
}

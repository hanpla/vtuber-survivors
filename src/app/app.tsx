import { useState } from "react";

import { CharacterSelectPage } from "@/pages/character-select-page";
import { GamePage } from "@/pages/game-page";
import { LobbyPage } from "@/pages/lobby-page";
import { OptionsPage } from "@/pages/options-page";
import { ResultPage } from "@/pages/result-page";
import { StageSelectPage } from "@/pages/stage-select-page";

const APP_SCREEN = {
  LOBBY: "lobby",
  CHARACTER_SELECT: "character-select",
  STAGE_SELECT: "stage-select",
  OPTIONS: "options",
  GAME: "game",
  RESULT: "result",
} as const;

export type AppScreen = (typeof APP_SCREEN)[keyof typeof APP_SCREEN];

export function App() {
  const [screen, setScreen] = useState<AppScreen>(APP_SCREEN.LOBBY);

  const renderScreen = () => {
    switch (screen) {
      case APP_SCREEN.LOBBY:
        return (
          <LobbyPage
            onOpenStageSelect={() => setScreen(APP_SCREEN.STAGE_SELECT)}
            onOpenCharacterSelect={() => setScreen(APP_SCREEN.CHARACTER_SELECT)}
            onOpenOptions={() => setScreen(APP_SCREEN.OPTIONS)}
          />
        );
      case APP_SCREEN.CHARACTER_SELECT:
        return <CharacterSelectPage onBack={() => setScreen(APP_SCREEN.LOBBY)} />;
      case APP_SCREEN.STAGE_SELECT:
        return (
          <StageSelectPage
            onStartGame={() => setScreen(APP_SCREEN.GAME)}
            onOpenCharacterSelect={() => setScreen(APP_SCREEN.CHARACTER_SELECT)}
            onBack={() => setScreen(APP_SCREEN.LOBBY)}
          />
        );
      case APP_SCREEN.OPTIONS:
        return <OptionsPage onBack={() => setScreen(APP_SCREEN.LOBBY)} />;
      case APP_SCREEN.GAME:
        return (
          <GamePage
            onFinishGame={() => setScreen(APP_SCREEN.RESULT)}
            onExitToLobby={() => setScreen(APP_SCREEN.LOBBY)}
          />
        );
      case APP_SCREEN.RESULT:
        return (
          <ResultPage
            onRetry={() => setScreen(APP_SCREEN.GAME)}
            onReturnToLobby={() => setScreen(APP_SCREEN.LOBBY)}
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

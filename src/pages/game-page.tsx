import { PixelButton } from "@/components/common/pixel-button";
import {
  getCharacterById,
  getDefaultCharacter,
} from "@/features/characters/registry";
import { GameCanvas } from "@/features/game/components/game-canvas";
import { useGameEngine } from "@/features/game/hooks/use-game-engine";
import { useSaveStore } from "@/features/save/store";
import { getDefaultStage, getStageById } from "@/features/stages/registry";
import { formatTimer } from "@/lib/utils";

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

  const { canvasRef, hudSnapshot, togglePause } = useGameEngine({
    character,
    stage,
    options: save.options,
  });

  const isPaused = hudSnapshot?.isPaused ?? false;
  const elapsedLabel = formatTimer(hudSnapshot?.elapsedSeconds ?? 0);
  const durationLabel = formatTimer(stage.durationSeconds);

  return (
    <section className={styles.stage} aria-label="인게임 전투 화면">
      <GameCanvas canvasRef={canvasRef} />

      <div className={styles.overlay}>
        <div className={styles.topBar}>
          <div className={styles.statusBadge}>
            <span>
              {stage.name} · {character.name}
            </span>
            <span className={styles.statusMeta}>
              TIME {elapsedLabel} / {durationLabel} · WASD 이동 · 마우스 조준 ·
              ESC 일시정지
            </span>
          </div>

          <div className={styles.quickActions}>
            <PixelButton size="sm" variant="secondary" onClick={togglePause}>
              {isPaused ? "재개" : "일시정지"}
            </PixelButton>
            <PixelButton size="sm" variant="primary" onClick={onFinishGame}>
              결과 미리보기
            </PixelButton>
            <PixelButton size="sm" variant="danger" onClick={onExitToLobby}>
              로비로
            </PixelButton>
          </div>
        </div>

        {isPaused ? (
          <div className={styles.pausedBanner} role="status">
            PAUSED — ESC 키 또는 [재개] 버튼으로 계속하기
          </div>
        ) : null}
      </div>
    </section>
  );
}

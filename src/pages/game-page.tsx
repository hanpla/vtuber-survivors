import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { getCharacterById } from "@/features/characters/registry";
import { getStageById } from "@/features/stages/registry";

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
  const stage = getStageById(stageId);
  const character = getCharacterById(characterId);

  return (
    <section className="screen-container">
      <PixelPanel title="인게임 (Canvas 스텁)">
        <p className="screen-subtitle">
          선택 스테이지: {stage?.name ?? stageId} · 출격 캐릭터:{" "}
          {character?.name ?? characterId}
        </p>
        <p className="screen-subtitle">
          60fps Canvas 게임 엔진 및 HUD는 T-06 ~ T-11에서 구현됩니다.
        </p>
        <div className="screen-actions" style={{ marginTop: "var(--space-4)" }}>
          <PixelButton variant="primary" onClick={onFinishGame}>
            결과 화면 미리보기
          </PixelButton>
          <PixelButton variant="danger" onClick={onExitToLobby}>
            로비로 나가기
          </PixelButton>
        </div>
      </PixelPanel>
    </section>
  );
}

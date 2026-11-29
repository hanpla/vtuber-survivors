import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

export type LobbyPageProps = {
  onOpenStageSelect: () => void;
  onOpenCharacterSelect: () => void;
  onOpenOptions: () => void;
};

export function LobbyPage({
  onOpenStageSelect,
  onOpenCharacterSelect,
  onOpenOptions,
}: LobbyPageProps) {
  return (
    <section className="screen-container screen-container--narrow">
      <PixelPanel tone="elevated">
        <h1 className="screen-title">VTUBER SURVIVORS</h1>
        <p className="screen-subtitle">MVP Phase 1 · 도트 감성 뱀서라이크 팬게임</p>
        <div
          className="screen-actions"
          style={{ flexDirection: "column", marginTop: "var(--space-5)" }}
        >
          <PixelButton
            variant="primary"
            size="lg"
            isFullWidth
            onClick={onOpenStageSelect}
          >
            스테이지
          </PixelButton>
          <PixelButton
            variant="secondary"
            size="lg"
            isFullWidth
            onClick={onOpenCharacterSelect}
          >
            캐릭터
          </PixelButton>
          <PixelButton
            variant="secondary"
            size="lg"
            isFullWidth
            onClick={onOpenOptions}
          >
            옵션
          </PixelButton>
        </div>
        <p className="screen-subtitle" style={{ textAlign: "right" }}>
          v0.1.0-mvp
        </p>
      </PixelPanel>
    </section>
  );
}

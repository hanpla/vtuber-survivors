import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

export type StageSelectPageProps = {
  onStartGame: () => void;
  onOpenCharacterSelect: () => void;
  onBack: () => void;
};

export function StageSelectPage({
  onStartGame,
  onOpenCharacterSelect,
  onBack,
}: StageSelectPageProps) {
  return (
    <section className="screen-container">
      <PixelPanel
        title="스테이지 선택"
        headerAction={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      >
        <p className="screen-subtitle">
          Stage 1 캐러셀과 선택 캐릭터 패널은 T-05에서 구현됩니다.
        </p>
        <div className="screen-actions" style={{ marginTop: "var(--space-4)" }}>
          <PixelButton variant="primary" onClick={onStartGame}>
            출격하기
          </PixelButton>
          <PixelButton variant="secondary" onClick={onOpenCharacterSelect}>
            캐릭터 변경
          </PixelButton>
        </div>
      </PixelPanel>
    </section>
  );
}

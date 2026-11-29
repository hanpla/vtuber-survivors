import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

export type ResultPageProps = {
  onRetry: () => void;
  onReturnToLobby: () => void;
};

export function ResultPage({ onRetry, onReturnToLobby }: ResultPageProps) {
  return (
    <section className="screen-container screen-container--narrow">
      <PixelPanel title="결과 화면">
        <p className="screen-subtitle">
          클리어/게임오버 통계 및 기록 저장은 T-12에서 구현됩니다.
        </p>
        <div className="screen-actions" style={{ marginTop: "var(--space-4)" }}>
          <PixelButton variant="primary" onClick={onRetry}>
            다시 도전
          </PixelButton>
          <PixelButton variant="secondary" onClick={onReturnToLobby}>
            로비로
          </PixelButton>
        </div>
      </PixelPanel>
    </section>
  );
}

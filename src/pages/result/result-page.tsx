import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { ResultView } from "@/features/result/components/result-view";
import type { CompletedRunData } from "@/features/result/types";

export type ResultPageProps = {
  result: CompletedRunData | null;
  onRetry: () => void;
  onReturnToLobby: () => void;
};

export function ResultPage({
  result,
  onRetry,
  onReturnToLobby,
}: ResultPageProps) {
  if (result === null) {
    return (
      <section className="screen-container screen-container--narrow">
        <PixelPanel title="결과 정보 없음">
          <p className="screen-subtitle">
            표시할 전투 결과가 없습니다. 로비에서 새 게임을 시작해주세요.
          </p>
          <div className="screen-actions">
            <PixelButton variant="primary" onClick={onReturnToLobby}>
              로비로
            </PixelButton>
          </div>
        </PixelPanel>
      </section>
    );
  }

  return (
    <ResultView
      result={result}
      onRetry={onRetry}
      onReturnToLobby={onReturnToLobby}
    />
  );
}

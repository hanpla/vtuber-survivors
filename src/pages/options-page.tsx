import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

export type OptionsPageProps = {
  onBack: () => void;
};

export function OptionsPage({ onBack }: OptionsPageProps) {
  return (
    <section className="screen-container">
      <PixelPanel
        title="옵션"
        headerAction={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      >
        <p className="screen-subtitle">
          사운드 슬라이더, 게임플레이 토글 및 세이브 JSON 관리는 T-04에서
          구현됩니다.
        </p>
      </PixelPanel>
    </section>
  );
}

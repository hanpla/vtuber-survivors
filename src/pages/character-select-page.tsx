import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

export type CharacterSelectPageProps = {
  onBack: () => void;
};

export function CharacterSelectPage({ onBack }: CharacterSelectPageProps) {
  return (
    <section className="screen-container">
      <PixelPanel
        title="캐릭터 선택"
        headerAction={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      >
        <p className="screen-subtitle">
          캐릭터 상세 정보와 선택 그리드는 T-05에서 구현됩니다.
        </p>
      </PixelPanel>
    </section>
  );
}

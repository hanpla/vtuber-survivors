import { PixelButton } from "@/components/common/pixel-button";
import { ScreenHeader } from "@/components/layout/screen-header";
import { SelectedCharacterSummary } from "@/features/characters/components/selected-character-summary";
import {
  getCharacterById,
  getDefaultCharacter,
} from "@/features/characters/registry";
import { useSaveStore } from "@/features/save/store";
import { StageCarousel } from "@/features/stages/components/stage-carousel";
import {
  STAGE_CATALOG,
  getDefaultStage,
  getStageById,
} from "@/features/stages/registry";

import styles from "./stage-select-page.module.css";

export type StageSelectPageProps = {
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
  onStartGame: (stageId: string, characterId: string) => void;
  onOpenCharacterSelect: () => void;
  onBack: () => void;
};

export function StageSelectPage({
  selectedStageId,
  onSelectStage,
  onStartGame,
  onOpenCharacterSelect,
  onBack,
}: StageSelectPageProps) {
  const { save } = useSaveStore();
  const selectedCharacter =
    getCharacterById(save.selectedCharacterId) ?? getDefaultCharacter();
  const currentStage = getStageById(selectedStageId) ?? getDefaultStage();

  const handleStartGame = () => {
    onStartGame(currentStage.id, selectedCharacter.id);
  };

  return (
    <section className="screen-container">
      <ScreenHeader
        title="스테이지 선택"
        subtitle="도전할 스테이지와 출격 캐릭터를 확인한 뒤 시작하세요."
        action={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      />

      <StageCarousel
        stages={STAGE_CATALOG}
        selectedStageId={currentStage.id}
        stageRecords={save.stageRecords}
        onSelectStage={onSelectStage}
      />

      <div className={styles.footerGrid}>
        <SelectedCharacterSummary
          character={selectedCharacter}
          onChangeCharacter={onOpenCharacterSelect}
        />

        <div className={styles.launchBox}>
          <PixelButton
            variant="primary"
            size="lg"
            isFullWidth
            onClick={handleStartGame}
          >
            출격하기 (START)
          </PixelButton>
          <p className={styles.launchHint}>
            {currentStage.name} · {selectedCharacter.name} 출격 준비 완료
          </p>
        </div>
      </div>
    </section>
  );
}

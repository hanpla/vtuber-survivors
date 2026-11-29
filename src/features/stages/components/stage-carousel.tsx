import { PixelButton } from "@/components/common/pixel-button";
import type { StageRecord } from "@/features/save/types";

import type { StageConfig } from "../types";
import { StageCard } from "./stage-card";
import styles from "./stage-carousel.module.css";

export type StageCarouselProps = {
  stages: readonly StageConfig[];
  selectedStageId: string;
  stageRecords: Record<string, StageRecord>;
  onSelectStage: (stageId: string) => void;
};

export function StageCarousel({
  stages,
  selectedStageId,
  stageRecords,
  onSelectStage,
}: StageCarouselProps) {
  if (stages.length === 0) {
    return null;
  }

  const foundIndex = stages.findIndex((stage) => stage.id === selectedStageId);
  const currentIndex = foundIndex >= 0 ? foundIndex : 0;
  const currentStage = stages[currentIndex];
  const isSingleStage = stages.length <= 1;

  const handleMove = (delta: -1 | 1) => {
    if (isSingleStage) {
      return;
    }

    const nextIndex = (currentIndex + delta + stages.length) % stages.length;
    const nextStage = stages[nextIndex];
    if (nextStage !== undefined) {
      onSelectStage(nextStage.id);
    }
  };

  if (currentStage === undefined) {
    return null;
  }

  return (
    <div className={styles.carousel} role="region" aria-label="스테이지 캐러셀">
      <PixelButton
        variant="secondary"
        className={styles.arrowButton}
        disabled={isSingleStage}
        aria-label="이전 스테이지"
        onClick={() => handleMove(-1)}
      >
        &lt;
      </PixelButton>

      <StageCard
        stage={currentStage}
        stageIndex={currentIndex}
        totalStages={stages.length}
        record={stageRecords[currentStage.id]}
      />

      <PixelButton
        variant="secondary"
        className={styles.arrowButton}
        disabled={isSingleStage}
        aria-label="다음 스테이지"
        onClick={() => handleMove(1)}
      >
        &gt;
      </PixelButton>
    </div>
  );
}

import { PixelButton } from "@/components/common/pixel-button";
import type { CharacterConfig } from "@/features/characters/types";
import type { StageConfig } from "@/features/stages/types";

import type { CompletedRunData } from "../types";
import { ResultLoadoutList } from "./result-loadout-list";
import { ResultSummaryCard } from "./result-summary-card";
import styles from "./result-view.module.css";

export type ResultViewProps = {
  result: CompletedRunData;
  character: CharacterConfig;
  stage: StageConfig;
  onRetry: () => void;
  onReturnToLobby: () => void;
};

export function ResultView({
  result,
  character,
  stage,
  onRetry,
  onReturnToLobby,
}: ResultViewProps) {
  const { isCleared } = result;

  return (
    <section
      className="screen-container"
      aria-label={isCleared ? "스테이지 클리어 결과" : "게임 오버 결과"}
    >
      <header
        className={`${styles.banner} ${isCleared ? styles.bannerClear : styles.bannerGameOver}`}
      >
        <div
          className={`${styles.bannerBackdrop} ${
            isCleared ? styles.backdropClear : styles.backdropGameOver
          }`}
          aria-hidden="true"
        />
        {isCleared ? (
          <div className={styles.sparkleLayer} aria-hidden="true">
            <span className={`${styles.sparkle} ${styles.sparkleA}`} />
            <span className={`${styles.sparkle} ${styles.sparkleB}`} />
            <span className={`${styles.sparkle} ${styles.sparkleC}`} />
            <span className={`${styles.sparkle} ${styles.sparkleD}`} />
          </div>
        ) : null}
        <div className={styles.bannerContent}>
          <span
            className={`${styles.statusBadge} ${
              isCleared ? styles.statusBadgeClear : styles.statusBadgeGameOver
            }`}
          >
            {isCleared ? "★ MISSION COMPLETE ★" : "MISSION FAILED"}
          </span>
          <h1
            className={`${styles.bannerTitle} ${
              isCleared ? styles.bannerTitleClear : styles.bannerTitleGameOver
            }`}
          >
            {isCleared ? "STAGE CLEAR!" : "GAME OVER"}
          </h1>
          <p className={styles.bannerSubtitle}>
            {isCleared
              ? `${stage.name} 목표 생존 시간을 달성했습니다!`
              : "체력이 모두 소진되었습니다. 장비를 정비하고 다시 도전해보세요."}
          </p>
        </div>
      </header>

      <ResultSummaryCard result={result} character={character} stage={stage} />

      <ResultLoadoutList
        weapons={result.weapons}
        passives={result.passives}
      />

      <div className={styles.actions}>
        <PixelButton
          variant="primary"
          size="lg"
          className={styles.actionButton}
          onClick={onRetry}
        >
          다시 도전
        </PixelButton>
        <PixelButton
          variant="secondary"
          size="lg"
          className={styles.actionButton}
          onClick={onReturnToLobby}
        >
          로비로
        </PixelButton>
      </div>
    </section>
  );
}

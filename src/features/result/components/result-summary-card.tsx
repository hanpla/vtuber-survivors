import { PixelPanel } from "@/components/common/pixel-panel";
import { CharacterAvatar } from "@/features/characters/components/character-avatar";
import type { CharacterConfig } from "@/features/characters/types";
import type { StageConfig } from "@/features/stages/types";
import { formatTimer } from "@/lib/utils";

import type { CompletedRunData } from "../types";
import styles from "./result-summary-card.module.css";

export type ResultSummaryCardProps = {
  result: CompletedRunData;
  character: CharacterConfig;
  stage: StageConfig;
};

export function ResultSummaryCard({
  result,
  character,
  stage,
}: ResultSummaryCardProps) {
  const survivalText = formatTimer(result.survivalSeconds);
  const previousBestText = formatTimer(result.previousBestSurvivalSeconds);

  return (
    <PixelPanel title="전투 요약">
      <div className={styles.identityRow}>
        <CharacterAvatar
          visual={character.visual}
          name={character.name}
          size="md"
        />
        <div className={styles.identityMeta}>
          <span className={styles.stageLabel}>{stage.name}</span>
          <h3 className={styles.characterName}>{character.name}</h3>
        </div>
      </div>

      <div className={styles.statGrid}>
        <div
          className={`${styles.statCard} ${result.isNewRecord ? styles.statCardHighlight : ""}`}
        >
          <div className={styles.statHeader}>
            <span className={styles.statLabel}>최종 생존 시간</span>
            {result.isNewRecord ? (
              <span className={styles.newRecordBadge}>NEW RECORD</span>
            ) : null}
          </div>
          <span className={styles.statValue}>{survivalText}</span>
          {!result.isNewRecord && result.previousBestSurvivalSeconds > 0 ? (
            <span className={styles.statSub}>최고 기록 {previousBestText}</span>
          ) : null}
        </div>

        <div className={styles.statCard}>
          <div className={styles.statHeader}>
            <span className={styles.statLabel}>총 처치 수</span>
          </div>
          <span className={styles.statValue}>
            {result.kills.toLocaleString()}
          </span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statHeader}>
            <span className={styles.statLabel}>도달 레벨</span>
          </div>
          <span className={styles.statValue}>LV. {result.level}</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statHeader}>
            <span className={styles.statLabel}>필살기 사용</span>
          </div>
          <span className={styles.statValue}>{result.specialUses}회</span>
        </div>
      </div>
    </PixelPanel>
  );
}

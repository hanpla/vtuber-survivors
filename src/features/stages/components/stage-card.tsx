import type { CSSProperties } from "react";

import { PixelPanel } from "@/components/common/pixel-panel";
import type { StageRecord } from "@/features/save/types";

import type { StageConfig } from "../types";
import styles from "./stage-card.module.css";

export type StageCardProps = {
  stage: StageConfig;
  stageIndex: number;
  totalStages: number;
  record?: StageRecord;
};

const formatDuration = (totalSeconds: number): string => {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const createTilePreviewStyle = (
  tileColors: readonly [string, string],
): CSSProperties => {
  const [primary, secondary] = tileColors;
  return {
    backgroundColor: primary,
    backgroundImage: `linear-gradient(45deg, ${secondary} 25%, transparent 25%), linear-gradient(-45deg, ${secondary} 25%, transparent 25%), linear-gradient(45deg, transparent 75%, ${secondary} 75%), linear-gradient(-45deg, transparent 75%, ${secondary} 75%)`,
    backgroundSize: "32px 32px",
    backgroundPosition: "0 0, 0 16px, 16px -16px, -16px 0",
  };
};

export function StageCard({
  stage,
  stageIndex,
  totalStages,
  record,
}: StageCardProps) {
  const isCleared = Boolean(record?.cleared);
  const hasBestRecord = record !== undefined && record.bestSurvivalSeconds > 0;

  return (
    <PixelPanel className={styles.card}>
      <div className={styles.topRow}>
        <div className={styles.heading}>
          <span className={styles.stageIndex}>
            STAGE {stageIndex + 1} / {totalStages}
          </span>
          <h3 className={styles.name}>{stage.name}</h3>
          <p className={styles.subtitle}>{stage.subtitle}</p>
        </div>

        <span
          className={`${styles.clearBadge} ${isCleared ? styles.cleared : styles.notCleared}`}
        >
          {isCleared ? `CLEAR x${record?.clearCount ?? 1}` : "미클리어"}
        </span>
      </div>

      <div
        className={styles.thumbnail}
        style={createTilePreviewStyle(stage.tileColors)}
        role="img"
        aria-label={`${stage.name} 타일 맵 미리보기`}
      >
        <span className={styles.thumbnailTag}>TILE MAP PREVIEW</span>
        <span className={styles.thumbnailTag}>
          스페셜 웨이브 {stage.specialEvents.length}회
        </span>
      </div>

      <dl className={styles.metaGrid}>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>목표 생존 시간</dt>
          <dd className={styles.metaValue}>
            {formatDuration(stage.durationSeconds)}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>최고 생존 기록</dt>
          <dd className={styles.metaValue}>
            {hasBestRecord ? formatDuration(record.bestSurvivalSeconds) : "--:--"}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>최고 처치 수</dt>
          <dd className={styles.metaValue}>
            {hasBestRecord ? `${record.bestKills} KILL` : "0 KILL"}
          </dd>
        </div>
      </dl>
    </PixelPanel>
  );
}

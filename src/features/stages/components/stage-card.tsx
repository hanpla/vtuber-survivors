import { useState, type CSSProperties } from "react";

import { PixelPanel } from "@/components/common/pixel-panel";
import type { StageRecord } from "@/features/save/types";
import { resolveAssetUrl } from "@/lib/asset-manifest";
import { formatTimer } from "@/lib/utils";

import type { StageConfig } from "../types";
import styles from "./stage-card.module.css";

export type StageCardProps = {
  stage: StageConfig;
  stageIndex: number;
  totalStages: number;
  record?: StageRecord;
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
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(
    null,
  );
  const isCleared = Boolean(record?.cleared);
  const hasBestRecord = record !== undefined && record.bestSurvivalSeconds > 0;
  const rawThumbnailUrl = stage.backgroundVisual?.thumbnailUrl;
  const resolvedThumbnailUrl =
    rawThumbnailUrl !== undefined && rawThumbnailUrl.length > 0
      ? resolveAssetUrl(rawThumbnailUrl)
      : null;
  const shouldShowThumbnail =
    resolvedThumbnailUrl !== null &&
    failedThumbnailUrl !== resolvedThumbnailUrl;

  const handleThumbnailError = () => {
    setFailedThumbnailUrl(resolvedThumbnailUrl);
  };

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
        style={
          shouldShowThumbnail ? undefined : createTilePreviewStyle(stage.tileColors)
        }
        role="img"
        aria-label={`${stage.name} 스테이지 미리보기`}
      >
        {shouldShowThumbnail ? (
          <img
            src={resolvedThumbnailUrl}
            alt=""
            className={styles.thumbnailImage}
            onError={handleThumbnailError}
            draggable={false}
          />
        ) : null}
        <span className={styles.thumbnailTag}>
          {shouldShowThumbnail ? "STAGE PREVIEW" : "TILE MAP PREVIEW"}
        </span>
        <span className={styles.thumbnailTag}>
          스페셜 웨이브 {stage.specialEvents.length}회
        </span>
      </div>

      <dl className={styles.metaGrid}>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>목표 생존 시간</dt>
          <dd className={styles.metaValue}>
            {formatTimer(stage.durationSeconds)}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>최고 생존 기록</dt>
          <dd className={styles.metaValue}>
            {hasBestRecord ? formatTimer(record.bestSurvivalSeconds) : "--:--"}
          </dd>
        </div>
        <div className={styles.metaItem}>
          <dt className={styles.metaLabel}>최고 처치 수</dt>
          <dd className={styles.metaValue}>
            {hasBestRecord
              ? `${record.bestKills.toLocaleString()} KILL`
              : "0 KILL"}
          </dd>
        </div>
      </dl>
    </PixelPanel>
  );
}

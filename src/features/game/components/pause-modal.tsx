import { useId } from "react";

import { PixelButton } from "@/components/common/pixel-button";
import { useNativeDialog } from "@/hooks/use-native-dialog";
import { formatTimer } from "@/lib/utils";

import styles from "./pause-modal.module.css";

export type PauseModalProps = {
  isOpen: boolean;
  stageName: string;
  characterName: string;
  elapsedSeconds: number;
  durationSeconds: number;
  kills: number;
  level: number;
  onResume: () => void;
  onExitToLobby: () => void;
};

export function PauseModal({
  isOpen,
  stageName,
  characterName,
  elapsedSeconds,
  durationSeconds,
  kills,
  level,
  onResume,
  onExitToLobby,
}: PauseModalProps) {
  // Prevent native dialog cancel so InputManager's ESC toggle remains the single source of truth
  const { dialogRef, handleCancel } = useNativeDialog({
    isOpen,
    isCancelPrevented: true,
  });
  const titleId = useId();
  const descId = useId();

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={handleCancel}
    >
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          PAUSED
        </h2>
        <p id={descId} className={styles.subtitle}>
          {stageName} · {characterName}
        </p>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statItem}>
          <span className={styles.statLabel}>생존 시간</span>
          <span className={styles.statValue}>
            {formatTimer(elapsedSeconds)} / {formatTimer(durationSeconds)}
          </span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statLabel}>레벨</span>
          <span className={styles.statValue}>LV.{level}</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statLabel}>처치 수</span>
          <span className={styles.statValue}>{kills.toLocaleString()}</span>
        </div>
      </div>

      <div className={styles.actions}>
        <PixelButton
          variant="primary"
          size="lg"
          isFullWidth
          autoFocus
          onClick={onResume}
        >
          계속하기
        </PixelButton>
        <PixelButton
          variant="danger"
          size="md"
          isFullWidth
          onClick={onExitToLobby}
        >
          포기하고 로비로
        </PixelButton>
      </div>

      <p className={styles.hint}>ESC 키로 게임을 다시 시작할 수 있습니다.</p>
    </dialog>
  );
}

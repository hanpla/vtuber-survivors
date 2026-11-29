import type { ChangeEvent, RefObject } from "react";

import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

import styles from "./save-management-section.module.css";

export type SaveManagementSectionProps = {
  fileInputRef: RefObject<HTMLInputElement | null>;
  stageRecordCount: number;
  recentRunCount: number;
  onExportSave: () => void;
  onRequestImport: () => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onOpenResetDialog: () => void;
};

export function SaveManagementSection({
  fileInputRef,
  stageRecordCount,
  recentRunCount,
  onExportSave,
  onRequestImport,
  onFileChange,
  onOpenResetDialog,
}: SaveManagementSectionProps) {
  return (
    <PixelPanel title="로컬 세이브 JSON 관리">
      <p className={styles.description}>
        현재 브라우저의 로컬 세이브를 .json 파일로 백업하거나 복원할 수
        있습니다. 손상된 파일을 불러오면 기존 세이브는 변경되지 않습니다.
      </p>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="sr-only"
        aria-label="세이브 JSON 파일 선택"
        onChange={onFileChange}
      />

      <div className={styles.saveActionsRow}>
        <PixelButton variant="primary" onClick={onExportSave}>
          세이브 JSON 내보내기
        </PixelButton>
        <PixelButton variant="secondary" onClick={onRequestImport}>
          세이브 JSON 불러오기
        </PixelButton>
        <PixelButton variant="danger" onClick={onOpenResetDialog}>
          데이터 초기화
        </PixelButton>
      </div>

      <p className={styles.saveMetaSummary}>
        저장된 스테이지 기록: {stageRecordCount}건 · 최근 플레이 기록:{" "}
        {recentRunCount}건
      </p>
    </PixelPanel>
  );
}

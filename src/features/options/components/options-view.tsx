import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { ToastBanner } from "@/components/common/toast-banner";
import { ScreenHeader } from "@/components/layout/screen-header";
import { useSaveStore } from "@/features/save/store";

import { useSaveFileActions } from "../hooks/use-save-file-actions";
import { AudioSettingsSection } from "./audio-settings-section";
import { ControlsGuideSection } from "./controls-guide-section";
import { GameplaySettingsSection } from "./gameplay-settings-section";
import { SaveManagementSection } from "./save-management-section";
import styles from "./options-view.module.css";

export type OptionsViewProps = {
  onBack: () => void;
};

export function OptionsView({ onBack }: OptionsViewProps) {
  const { save, updateOptions } = useSaveStore();
  const {
    fileInputRef,
    isResetDialogOpen,
    toast,
    handleDismissToast,
    handleExportSave,
    handleRequestImport,
    handleFileChange,
    handleOpenResetDialog,
    handleCancelReset,
    handleConfirmReset,
  } = useSaveFileActions();

  const stageRecordCount = Object.keys(save.stageRecords).length;
  const recentRunCount = save.recentRuns.length;

  return (
    <section className="screen-container">
      <ScreenHeader
        title="옵션"
        subtitle="사운드, 게임플레이 설정 및 로컬 세이브 데이터를 관리합니다."
        action={
          <PixelButton variant="secondary" onClick={onBack}>
            뒤로가기
          </PixelButton>
        }
      />

      <PixelPanel tone="elevated">
        <div className={styles.grid}>
          <AudioSettingsSection
            masterVolume={save.options.masterVolume}
            bgmVolume={save.options.bgmVolume}
            sfxVolume={save.options.sfxVolume}
            onUpdateOptions={updateOptions}
          />
          <GameplaySettingsSection
            showDamageNumbers={save.options.showDamageNumbers}
            screenShake={save.options.screenShake}
            onUpdateOptions={updateOptions}
          />
          <ControlsGuideSection />
          <SaveManagementSection
            fileInputRef={fileInputRef}
            stageRecordCount={stageRecordCount}
            recentRunCount={recentRunCount}
            onExportSave={handleExportSave}
            onRequestImport={handleRequestImport}
            onFileChange={handleFileChange}
            onOpenResetDialog={handleOpenResetDialog}
          />
        </div>
      </PixelPanel>

      <ConfirmDialog
        isOpen={isResetDialogOpen}
        title="로컬 데이터 초기화"
        message={
          "모든 옵션 설정, 스테이지 최고 기록 및 최근 플레이 기록이 초기 상태로 되돌아갑니다.\n필요한 경우 먼저 세이브 JSON 내보내기로 백업해 주세요."
        }
        confirmLabel="초기화"
        cancelLabel="취소"
        isDanger
        onConfirm={handleConfirmReset}
        onCancel={handleCancelReset}
      />

      <ToastBanner
        isOpen={toast.isOpen}
        message={toast.message}
        tone={toast.tone}
        onDismiss={handleDismissToast}
      />
    </section>
  );
}

import { useCallback, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import type { ToastTone } from "@/components/common/toast-banner";
import { SAVE_EXPORT_FILENAME } from "@/features/save/defaults";
import { useSaveStore } from "@/features/save/store";

export type SaveToastState = {
  isOpen: boolean;
  message: string;
  tone: ToastTone;
};

const INITIAL_TOAST_STATE: SaveToastState = {
  isOpen: false,
  message: "",
  tone: "info",
};

export const useSaveFileActions = () => {
  const { exportSave, importSaveText, resetSave } = useSaveStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [toast, setToast] = useState<SaveToastState>(INITIAL_TOAST_STATE);

  const showToast = useCallback((message: string, tone: ToastTone) => {
    setToast({ isOpen: true, message, tone });
  }, []);

  const handleDismissToast = useCallback(() => {
    setToast((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleExportSave = useCallback(() => {
    const result = exportSave();
    if (!result.ok) {
      showToast(result.error, "error");
      return;
    }

    showToast(
      `세이브 파일(${SAVE_EXPORT_FILENAME})을 내보냈습니다.`,
      "success",
    );
  }, [exportSave, showToast]);

  const handleRequestImport = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const input = event.target;
      const file = input.files?.[0];
      if (!file) {
        return;
      }

      try {
        const rawText = await file.text();
        const result = importSaveText(rawText);
        if (!result.ok) {
          showToast(`불러오기 실패: ${result.error}`, "error");
          return;
        }

        showToast("세이브 JSON을 성공적으로 불러왔습니다.", "success");
      } catch (error: unknown) {
        const reason =
          error instanceof Error && error.message.trim().length > 0
            ? error.message
            : "파일을 읽는 중 오류가 발생했습니다.";
        console.error("[options] Failed to read imported save file:", reason);
        showToast(`파일 읽기 실패: ${reason}`, "error");
      } finally {
        input.value = "";
      }
    },
    [importSaveText, showToast],
  );

  const handleOpenResetDialog = useCallback(() => {
    setIsResetDialogOpen(true);
  }, []);

  const handleCancelReset = useCallback(() => {
    setIsResetDialogOpen(false);
  }, []);

  const handleConfirmReset = useCallback(() => {
    resetSave();
    setIsResetDialogOpen(false);
    showToast("로컬 세이브 데이터를 초기 상태로 되돌렸습니다.", "info");
  }, [resetSave, showToast]);

  return {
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
  };
};

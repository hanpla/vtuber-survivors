import { useId } from "react";

import { useNativeDialog } from "@/hooks/use-native-dialog";

import { PixelButton } from "./pixel-button";
import styles from "./confirm-dialog.module.css";

export type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDanger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = "확인",
  cancelLabel = "취소",
  isDanger = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { dialogRef } = useNativeDialog({ isOpen });
  const titleId = useId();
  const messageId = useId();

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    const result = dialog.returnValue;
    dialog.returnValue = "";

    if (result === "confirm") {
      onConfirm();
    } else {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onClose={handleClose}
    >
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p id={messageId} className={styles.message}>
          {message}
        </p>
      </div>
      <form method="dialog" className={styles.actions}>
        <PixelButton
          type="submit"
          value="cancel"
          variant="secondary"
          autoFocus={isDanger}
        >
          {cancelLabel}
        </PixelButton>
        <PixelButton
          type="submit"
          value="confirm"
          variant={isDanger ? "danger" : "primary"}
          autoFocus={!isDanger}
        >
          {confirmLabel}
        </PixelButton>
      </form>
    </dialog>
  );
}

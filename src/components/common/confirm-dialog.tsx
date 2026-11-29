import { useEffect, useId, useRef } from "react";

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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (!dialog) {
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
        <h1 id={titleId} className={styles.title}>
          {title}
        </h1>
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

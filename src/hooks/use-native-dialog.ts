import { useEffect, useRef } from "react";
import type { RefObject, SyntheticEvent } from "react";

export type UseNativeDialogOptions = {
  isOpen: boolean;
  isCancelPrevented?: boolean;
  onCancel?: () => void;
};

export type UseNativeDialogResult = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  handleCancel: (event: SyntheticEvent<HTMLDialogElement>) => void;
};

export const useNativeDialog = ({
  isOpen,
  isCancelPrevented = false,
  onCancel,
}: UseNativeDialogOptions): UseNativeDialogResult => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (isCancelPrevented) {
      event.preventDefault();
      return;
    }

    onCancel?.();
  };

  return {
    dialogRef,
    handleCancel,
  };
};

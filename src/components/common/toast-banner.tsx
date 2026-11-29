import { useEffect, useId, useRef } from "react";

import styles from "./toast-banner.module.css";

export type ToastTone = "success" | "error" | "info";

export type ToastBannerProps = {
  isOpen: boolean;
  message: string;
  tone?: ToastTone;
  autoHideMs?: number | null;
  onDismiss: () => void;
};

type AriaNotifyCapable = {
  ariaNotify: (
    message: string,
    options?: { priority?: "normal" | "high" },
  ) => void;
};

const hasAriaNotify = (doc: Document): doc is Document & AriaNotifyCapable =>
  "ariaNotify" in doc && typeof doc.ariaNotify === "function";

const supportsPopoverApi = () =>
  typeof HTMLElement !== "undefined" &&
  Object.hasOwn(HTMLElement.prototype, "popover");

export function ToastBanner({
  isOpen,
  message,
  tone = "info",
  autoHideMs = 4000,
  onDismiss,
}: ToastBannerProps) {
  const toastRef = useRef<HTMLDivElement>(null);
  const toastId = useId();
  const isFocusInsideRef = useRef(false);

  useEffect(() => {
    const element = toastRef.current;
    if (!element) {
      return;
    }

    if (supportsPopoverApi()) {
      if (isOpen) {
        if (!element.matches(":popover-open")) {
          element.showPopover();
        }
      } else if (element.matches(":popover-open")) {
        element.hidePopover();
      }
    }

    if (isOpen && message && hasAriaNotify(document)) {
      document.ariaNotify(message, {
        priority: tone === "error" ? "high" : "normal",
      });
    }
  }, [isOpen, message, tone]);

  useEffect(() => {
    if (!isOpen || autoHideMs === null || autoHideMs <= 0) {
      return;
    }

    const timerId = window.setTimeout(() => {
      if (!isFocusInsideRef.current) {
        onDismiss();
      }
    }, autoHideMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [isOpen, autoHideMs, message, onDismiss]);

  const handleFocusIn = () => {
    isFocusInsideRef.current = true;
  };

  const handleFocusOut = () => {
    isFocusInsideRef.current = false;
  };

  const handleDismiss = () => {
    onDismiss();
  };

  const hasNativePopover = supportsPopoverApi();
  const toastClasses = [
    styles.toast,
    styles[tone],
    !hasNativePopover && isOpen ? styles.fallbackOpen : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={styles.region} role="region" aria-label="알림">
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {isOpen ? message : ""}
      </div>
      {(hasNativePopover || isOpen) && (
        <div
          id={toastId}
          ref={toastRef}
          popover="manual"
          className={toastClasses}
          onFocus={handleFocusIn}
          onBlur={handleFocusOut}
        >
          <p className={styles.message}>{message}</p>
          <button
            type="button"
            className={styles.close}
            popoverTarget={toastId}
            popoverTargetAction="hide"
            aria-label="알림 닫기"
            onClick={handleDismiss}
          >
            X
          </button>
        </div>
      )}
    </div>
  );
}

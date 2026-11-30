import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from "react";

import { SFX_KEY } from "@/lib/asset-manifest";
import { audioManager } from "@/lib/audio/audio-manager";

import styles from "./pixel-button.module.css";

export type PixelButtonVariant = "primary" | "secondary" | "danger";

export type PixelButtonSize = "sm" | "md" | "lg";

export type PixelButtonSound = "ui_click" | "ui_confirm" | "none";

export type PixelButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children"
> & {
  children: ReactNode;
  variant?: PixelButtonVariant;
  size?: PixelButtonSize;
  isFullWidth?: boolean;
  sound?: PixelButtonSound;
};

export function PixelButton({
  children,
  variant = "secondary",
  size = "md",
  isFullWidth = false,
  sound,
  type = "button",
  className,
  onClick,
  disabled,
  ...restProps
}: PixelButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    size === "sm" ? styles.sm : "",
    size === "lg" ? styles.lg : "",
    isFullWidth ? styles.full : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (!disabled && sound !== "none") {
      const resolvedSound =
        sound ??
        (variant === "primary" ? SFX_KEY.UI_CONFIRM : SFX_KEY.UI_CLICK);
      audioManager.playSfx(resolvedSound, { volumeScale: 0.75 });
    }
    onClick?.(event);
  };

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      onClick={handleClick}
      {...restProps}
    >
      {children}
    </button>
  );
}

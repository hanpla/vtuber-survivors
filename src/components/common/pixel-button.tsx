import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./pixel-button.module.css";

export type PixelButtonVariant = "primary" | "secondary" | "danger";

export type PixelButtonSize = "sm" | "md" | "lg";

export type PixelButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children"
> & {
  children: ReactNode;
  variant?: PixelButtonVariant;
  size?: PixelButtonSize;
  isFullWidth?: boolean;
};

export function PixelButton({
  children,
  variant = "secondary",
  size = "md",
  isFullWidth = false,
  type = "button",
  className,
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

  return (
    <button type={type} className={classes} {...restProps}>
      {children}
    </button>
  );
}

import type { ButtonHTMLAttributes, ReactNode } from "react";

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
    "pixel-btn",
    `pixel-btn--${variant}`,
    size !== "md" ? `pixel-btn--${size}` : "",
    isFullWidth ? "pixel-btn--full" : "",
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

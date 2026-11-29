import type { HTMLAttributes, ReactNode } from "react";

import styles from "./pixel-panel.module.css";

export type PixelPanelTone = "default" | "elevated" | "inset";

export type PixelPanelProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  children: ReactNode;
  title?: string;
  headerAction?: ReactNode;
  tone?: PixelPanelTone;
};

export function PixelPanel({
  children,
  title,
  headerAction,
  tone = "default",
  className,
  ...restProps
}: PixelPanelProps) {
  const classes = [
    styles.panel,
    tone === "elevated" ? styles.elevated : "",
    tone === "inset" ? styles.inset : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...restProps}>
      {(title !== undefined || headerAction !== undefined) && (
        <div className={styles.header}>
          {title !== undefined && <h2 className={styles.title}>{title}</h2>}
          {headerAction}
        </div>
      )}
      {children}
    </div>
  );
}

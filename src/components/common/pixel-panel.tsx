import type { HTMLAttributes, ReactNode } from "react";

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
    "pixel-panel",
    tone !== "default" ? `pixel-panel--${tone}` : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} {...restProps}>
      {(title !== undefined || headerAction !== undefined) && (
        <div className="pixel-panel__header">
          {title !== undefined && <h2 className="pixel-panel__title">{title}</h2>}
          {headerAction}
        </div>
      )}
      {children}
    </div>
  );
}

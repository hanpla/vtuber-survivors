import { useState } from "react";

import { resolveAssetUrl } from "@/lib/asset-manifest";

import type { SkillIconVisual } from "../types";
import styles from "./skill-icon-badge.module.css";

export type SkillIconBadgeSize = "xs" | "sm" | "md" | "lg";

export type SkillIconBadgeProps = {
  icon?: SkillIconVisual;
  fallbackLabel: string;
  size?: SkillIconBadgeSize;
  className?: string;
};

export function SkillIconBadge({
  icon,
  fallbackLabel,
  size = "md",
  className,
}: SkillIconBadgeProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const rawImageUrl = icon?.imageUrl;
  const resolvedImageUrl =
    rawImageUrl !== undefined && rawImageUrl.length > 0
      ? resolveAssetUrl(rawImageUrl)
      : null;
  const shouldShowImage =
    resolvedImageUrl !== null && failedUrl !== resolvedImageUrl;

  const handleImageError = () => {
    setFailedUrl(resolvedImageUrl);
  };

  const rootClassName = className
    ? `${styles.badge} ${styles[size]} ${shouldShowImage ? styles.withImage : ""} ${className}`
    : `${styles.badge} ${styles[size]} ${shouldShowImage ? styles.withImage : ""}`;

  return (
    <span
      className={rootClassName}
      style={{
        backgroundColor: shouldShowImage
          ? "var(--color-surface-inset)"
          : (icon?.color ?? "var(--color-border)"),
        borderColor: icon?.accentColor ?? "var(--color-border-strong)",
      }}
      aria-hidden="true"
    >
      {shouldShowImage ? (
        <img
          src={resolvedImageUrl}
          alt=""
          className={styles.iconImage}
          onError={handleImageError}
          draggable={false}
        />
      ) : (
        <span className={styles.label}>{icon?.label ?? fallbackLabel}</span>
      )}
    </span>
  );
}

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
  const rootClassName = className
    ? `${styles.badge} ${styles[size]} ${className}`
    : `${styles.badge} ${styles[size]}`;

  return (
    <span
      className={rootClassName}
      style={{
        backgroundColor: icon?.color ?? "var(--color-border)",
        borderColor: icon?.accentColor ?? "var(--color-border-strong)",
      }}
      aria-hidden="true"
    >
      <span className={styles.label}>{icon?.label ?? fallbackLabel}</span>
    </span>
  );
}

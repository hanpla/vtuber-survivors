import type { SpecialPatternType } from "@/features/stages/types";

import type { SpecialWarningPayload } from "../types";
import styles from "./special-warning-banner.module.css";

export type SpecialWarningBannerProps = {
  warning: SpecialWarningPayload | null;
};

const SPECIAL_PATTERN_LABELS: Record<SpecialPatternType, string> = {
  line_rush: "LINE RUSH",
  circle_siege: "CIRCLE SIEGE",
};

const formatWarningText = (text: string): string => {
  const trimmed = text.trim();
  if (/^warning!/i.test(trimmed)) {
    return trimmed;
  }
  return `WARNING! ${trimmed}`;
};

export function SpecialWarningBanner({ warning }: SpecialWarningBannerProps) {
  if (warning === null) {
    return null;
  }

  const patternBadge = SPECIAL_PATTERN_LABELS[warning.pattern];

  return (
    <div
      className={styles.wrapper}
      role="alert"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div className={styles.banner}>
        <div className={styles.hazardStripe} aria-hidden="true" />
        <div className={styles.content}>
          <span className={styles.patternTag}>{patternBadge}</span>
          <span className={styles.message}>
            {formatWarningText(warning.text)}
          </span>
        </div>
        <div className={styles.hazardStripe} aria-hidden="true" />
      </div>
    </div>
  );
}

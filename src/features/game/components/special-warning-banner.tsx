import type { SpecialWarningPayload } from "../types";
import styles from "./special-warning-banner.module.css";

export type SpecialWarningBannerProps = {
  warning: SpecialWarningPayload | null;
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

  const patternBadge =
    warning.pattern === "line_rush" ? "LINE RUSH" : "CIRCLE SIEGE";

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

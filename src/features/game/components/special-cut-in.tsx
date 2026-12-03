import { useState, type CSSProperties } from "react";

import { CharacterAvatar } from "@/features/characters/components/character-avatar";
import type { CharacterVisualConfig } from "@/features/characters/types";
import { resolveAssetUrl } from "@/lib/asset-manifest";

import type { SpecialCutInPayload } from "../types";
import styles from "./special-cut-in.module.css";

export type SpecialCutInProps = {
  cutIn: SpecialCutInPayload | null;
  characterVisual: CharacterVisualConfig;
};

type CutInThemeStyle = CSSProperties & {
  "--cutin-duration": string;
  "--cutin-primary": string;
  "--cutin-accent": string;
};

export function SpecialCutIn({ cutIn, characterVisual }: SpecialCutInProps) {
  const [failedCutInUrl, setFailedCutInUrl] = useState<string | null>(null);

  if (cutIn === null) {
    return null;
  }

  const durationMs = Math.max(100, Math.round(cutIn.durationSeconds * 1000));
  const themeStyle: CutInThemeStyle = {
    "--cutin-duration": `${durationMs}ms`,
    "--cutin-primary": characterVisual.placeholderColor,
    "--cutin-accent":
      characterVisual.accentColor ?? characterVisual.placeholderColor,
  };

  const rawCutInUrl = characterVisual.cutInUrl;
  const resolvedCutInUrl =
    rawCutInUrl !== undefined && rawCutInUrl.length > 0
      ? resolveAssetUrl(rawCutInUrl)
      : null;
  const shouldShowCutInImage =
    resolvedCutInUrl !== null && failedCutInUrl !== resolvedCutInUrl;

  const handleCutInError = () => {
    setFailedCutInUrl(resolvedCutInUrl);
  };

  return (
    <div
      className={styles.overlay}
      style={themeStyle}
      role="status"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div className={styles.backdropFlash} aria-hidden="true" />
      <div className={styles.impactFlash} aria-hidden="true" />
      <div className={styles.band}>
        <div className={styles.speedLines} aria-hidden="true" />
        <div className={`${styles.stripe} ${styles.stripeTop}`} aria-hidden="true" />
        <div className={styles.inner}>
          <div className={styles.portraitSlot}>
            {shouldShowCutInImage ? (
              <div className={styles.cutInFrame}>
                <img
                  src={resolvedCutInUrl}
                  alt={`${cutIn.characterName} 필살기 컷인`}
                  className={styles.cutInImage}
                  onError={handleCutInError}
                  draggable={false}
                />
              </div>
            ) : (
              <CharacterAvatar
                visual={characterVisual}
                name={cutIn.characterName}
                size="lg"
              />
            )}
          </div>

          <div className={styles.textBlock}>
            <div className={styles.badgeRow}>
              <span className={styles.specialTag}>SPECIAL LIVE</span>
              <span className={styles.characterName}>
                {cutIn.characterName}
              </span>
            </div>
            <p className={styles.cutInTitle}>{cutIn.cutInText}</p>
          </div>
        </div>
        <div className={`${styles.stripe} ${styles.stripeBottom}`} aria-hidden="true" />
      </div>
    </div>
  );
}

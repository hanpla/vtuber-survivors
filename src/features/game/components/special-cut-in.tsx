import type { CSSProperties } from "react";

import { CharacterAvatar } from "@/features/characters/components/character-avatar";
import type { CharacterVisualConfig } from "@/features/characters/types";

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

  return (
    <div
      className={styles.overlay}
      style={themeStyle}
      role="status"
      aria-live="assertive"
      aria-atomic="true"
    >
      <div className={styles.backdropFlash} aria-hidden="true" />
      <div className={styles.band}>
        <div className={styles.stripe} aria-hidden="true" />
        <div className={styles.inner}>
          <div className={styles.portraitSlot}>
            <CharacterAvatar
              visual={characterVisual}
              name={cutIn.characterName}
              size="lg"
            />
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
        <div className={styles.stripe} aria-hidden="true" />
      </div>
    </div>
  );
}

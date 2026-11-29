import { CharacterAvatar } from "@/features/characters/components/character-avatar";
import type { CharacterVisualConfig } from "@/features/characters/types";

import type { SpecialCutInPayload } from "../types";
import styles from "./special-cut-in.module.css";

export type SpecialCutInProps = {
  cutIn: SpecialCutInPayload | null;
  characterVisual: CharacterVisualConfig;
};

export function SpecialCutIn({ cutIn, characterVisual }: SpecialCutInProps) {
  if (cutIn === null) {
    return null;
  }

  return (
    <div
      className={styles.overlay}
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
              <span className={styles.characterName}>{cutIn.characterName}</span>
            </div>
            <p className={styles.cutInTitle}>{cutIn.cutInText}</p>
          </div>
        </div>
        <div className={styles.stripe} aria-hidden="true" />
      </div>
    </div>
  );
}

import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { getSpecialById, getWeaponById } from "@/features/skills/registry";

import type { CharacterConfig } from "../types";
import { CharacterAvatar } from "./character-avatar";
import styles from "./selected-character-summary.module.css";

export type SelectedCharacterSummaryProps = {
  character: CharacterConfig;
  onChangeCharacter: () => void;
};

export function SelectedCharacterSummary({
  character,
  onChangeCharacter,
}: SelectedCharacterSummaryProps) {
  const weapon = getWeaponById(character.signatureWeaponId);
  const special = getSpecialById(character.specialId);

  return (
    <PixelPanel tone="elevated" className={styles.panel}>
      <div className={styles.headerRow}>
        <div className={styles.profile}>
          <CharacterAvatar
            visual={character.visual}
            name={character.name}
            size="sm"
          />
          <div className={styles.identity}>
            <span className={styles.eyebrow}>출격 캐릭터</span>
            <div className={styles.nameRow}>
              <h3 className={styles.name}>{character.name}</h3>
              <span className={styles.title}>{character.title}</span>
            </div>
          </div>
        </div>

        <PixelButton variant="secondary" size="sm" onClick={onChangeCharacter}>
          캐릭터 변경
        </PixelButton>
      </div>

      <div className={styles.skills}>
        <div className={styles.skillChip}>
          <span
            className={styles.skillBadge}
            style={{
              backgroundColor: weapon?.icon.color ?? "#4b566e",
              borderColor: weapon?.icon.accentColor ?? "#0d0f14",
            }}
            aria-hidden="true"
          >
            {weapon?.icon.label ?? "WP"}
          </span>
          <div className={styles.skillText}>
            <span className={styles.skillRole}>기본 무기</span>
            <span className={styles.skillName}>
              {weapon?.name ?? "알 수 없는 무기"}
            </span>
          </div>
        </div>

        <div className={styles.skillChip}>
          <span
            className={styles.skillBadge}
            style={{
              backgroundColor: special?.icon.color ?? "#4b566e",
              borderColor: special?.icon.accentColor ?? "#0d0f14",
            }}
            aria-hidden="true"
          >
            {special?.icon.label ?? "SP"}
          </span>
          <div className={styles.skillText}>
            <span className={styles.skillRole}>고유 필살기</span>
            <span className={styles.skillName}>
              {special?.name ?? "알 수 없는 필살기"}
            </span>
          </div>
        </div>
      </div>
    </PixelPanel>
  );
}

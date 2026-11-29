import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { SkillIconBadge } from "@/features/skills/components/skill-icon-badge";
import {
  getSkillIcon,
  getSpecialById,
  getWeaponById,
} from "@/features/skills/registry";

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
          <SkillIconBadge
            icon={getSkillIcon("weapon", character.signatureWeaponId)}
            fallbackLabel="WP"
            size="sm"
          />
          <div className={styles.skillText}>
            <span className={styles.skillRole}>기본 무기</span>
            <span className={styles.skillName}>
              {weapon?.name ?? "알 수 없는 무기"}
            </span>
          </div>
        </div>

        <div className={styles.skillChip}>
          <SkillIconBadge
            icon={getSkillIcon("special", character.specialId)}
            fallbackLabel="SP"
            size="sm"
          />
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

import { useState } from "react";

import { PixelPanel } from "@/components/common/pixel-panel";

import type { CharacterSlot } from "../types";
import { CharacterAvatar } from "./character-avatar";
import styles from "./character-roster-grid.module.css";

export type CharacterRosterGridProps = {
  slots: readonly CharacterSlot[];
  selectedCharacterId: string;
  onSelectCharacter: (characterId: string) => void;
};

export function CharacterRosterGrid({
  slots,
  selectedCharacterId,
  onSelectCharacter,
}: CharacterRosterGridProps) {
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const handleSelectUnlocked = (characterId: string) => {
    setLockedNotice(null);
    onSelectCharacter(characterId);
  };

  const handleClickLocked = (slotIndex: number, hint: string) => {
    setLockedNotice(`슬롯 ${slotIndex + 1}: ${hint}`);
  };

  return (
    <PixelPanel title="캐릭터 로스터" className={styles.panel}>
      <div className={styles.grid} role="list" aria-label="캐릭터 선택 슬롯">
        {slots.map((slot) => {
          if (slot.kind === "unlocked") {
            const isSelected = slot.character.id === selectedCharacterId;
            return (
              <button
                key={slot.character.id}
                type="button"
                role="listitem"
                aria-pressed={isSelected}
                className={`${styles.slotButton} ${isSelected ? styles.selected : ""}`}
                onClick={() => handleSelectUnlocked(slot.character.id)}
              >
                {isSelected && (
                  <span className={styles.selectedBadge}>선택됨</span>
                )}
                <CharacterAvatar
                  visual={slot.character.visual}
                  name={slot.character.name}
                  size="md"
                />
                <span className={styles.slotName}>{slot.character.name}</span>
              </button>
            );
          }

          return (
            <button
              key={`locked-slot-${slot.slotIndex}`}
              type="button"
              role="listitem"
              aria-disabled="true"
              title={slot.hint}
              className={`${styles.slotButton} ${styles.lockedSlot}`}
              onClick={() => handleClickLocked(slot.slotIndex, slot.hint)}
            >
              <span className={styles.silhouette} aria-hidden="true">
                {slot.label}
              </span>
              <span className={styles.lockedLabel}>잠금</span>
            </button>
          );
        })}
      </div>

      {lockedNotice !== null ? (
        <p className={styles.notice} role="status" aria-live="polite">
          {lockedNotice}
        </p>
      ) : (
        <p className={styles.helper}>
          선택한 캐릭터는 자동으로 저장되며 즉시 출격에 반영됩니다.
        </p>
      )}
    </PixelPanel>
  );
}

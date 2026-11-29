import { useEffect, useId } from "react";

import { SkillIconBadge } from "@/features/skills/components/skill-icon-badge";
import { getSkillIcon } from "@/features/skills/registry";
import { useNativeDialog } from "@/hooks/use-native-dialog";

import type { LevelUpChoiceItem, LevelUpChoicePayload } from "../types";
import styles from "./level-up-modal.module.css";

export type LevelUpModalProps = {
  payload: LevelUpChoicePayload | null;
  onSelectChoice: (choiceId: string) => void;
};

const resolveKindLabel = (kind: LevelUpChoiceItem["kind"]): string => {
  if (kind === "weapon") {
    return "무기";
  }
  if (kind === "passive") {
    return "패시브";
  }
  return "보너스";
};

const resolveProgressBadge = (choice: LevelUpChoiceItem): string => {
  if (choice.kind === "fallback") {
    return "BONUS";
  }
  if (choice.isNew) {
    return "NEW";
  }
  return `LV.${choice.currentLevel} → ${choice.nextLevel}`;
};

export function LevelUpModal({ payload, onSelectChoice }: LevelUpModalProps) {
  const titleId = useId();
  const descId = useId();
  const isOpen = payload !== null;

  // Prevent ESC from closing the level-up modal; a choice must be selected
  const { dialogRef, handleCancel } = useNativeDialog({
    isOpen,
    isCancelPrevented: true,
  });

  useEffect(() => {
    if (payload === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }

      let index = -1;
      if (event.code === "Digit1" || event.code === "Numpad1") {
        index = 0;
      } else if (event.code === "Digit2" || event.code === "Numpad2") {
        index = 1;
      } else if (event.code === "Digit3" || event.code === "Numpad3") {
        index = 2;
      }

      if (index < 0) {
        return;
      }

      const choice = payload.choices[index];
      if (choice !== undefined) {
        event.preventDefault();
        onSelectChoice(choice.id);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [payload, onSelectChoice]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={handleCancel}
    >
      {payload !== null ? (
        <>
          <div className={styles.header}>
            <div className={styles.titleRow}>
              <h2 id={titleId} className={styles.title}>
                LEVEL UP!
              </h2>
              <span className={styles.levelBadge}>LV.{payload.level}</span>
            </div>
            <p id={descId} className={styles.subtitle}>
              강화할 스킬을 선택하세요 (클릭 또는 숫자키 1 / 2 / 3)
            </p>
          </div>

          <div className={styles.cardList}>
            {payload.choices.map((choice, index) => {
              const icon = getSkillIcon(choice.kind, choice.id);
              const progressBadge = resolveProgressBadge(choice);
              const kindLabel = resolveKindLabel(choice.kind);

              return (
                <button
                  key={choice.id}
                  type="button"
                  className={styles.card}
                  autoFocus={index === 0}
                  onClick={() => onSelectChoice(choice.id)}
                >
                  <span className={styles.keycap}>{index + 1}</span>

                  <SkillIconBadge
                    icon={icon}
                    fallbackLabel={choice.name.slice(0, 2)}
                    size="lg"
                  />

                  <span className={styles.cardBody}>
                    <span className={styles.cardTop}>
                      <span className={styles.cardName}>{choice.name}</span>
                      <span className={styles.badges}>
                        <span className={styles.kindBadge}>{kindLabel}</span>
                        <span
                          className={`${styles.progressBadge} ${
                            choice.isNew
                              ? styles.badgeNew
                              : choice.kind === "fallback"
                                ? styles.badgeBonus
                                : styles.badgeUpgrade
                          }`}
                        >
                          {progressBadge}
                        </span>
                      </span>
                    </span>
                    <span className={styles.cardDescription}>
                      {choice.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </dialog>
  );
}

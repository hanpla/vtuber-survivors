import { useEffect, useId, useRef } from "react";
import type { SyntheticEvent } from "react";

import {
  BONUS_CARD_POOL,
  getPassiveById,
  getWeaponById,
} from "@/features/skills/registry";
import type { SkillIconVisual } from "@/features/skills/types";

import type { LevelUpChoiceItem, LevelUpChoicePayload } from "../types";
import styles from "./level-up-modal.module.css";

export type LevelUpModalProps = {
  payload: LevelUpChoicePayload | null;
  onSelectChoice: (choiceId: string) => void;
};

const resolveChoiceIcon = (
  choice: LevelUpChoiceItem,
): SkillIconVisual | undefined => {
  if (choice.kind === "weapon") {
    return getWeaponById(choice.id)?.icon;
  }
  if (choice.kind === "passive") {
    return getPassiveById(choice.id)?.icon;
  }
  return BONUS_CARD_POOL.find((card) => card.id === choice.id)?.icon;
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();
  const isOpen = payload !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) {
      return;
    }

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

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

  // Prevent ESC from closing the level-up modal; a choice must be selected
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
  };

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
              <span className={styles.levelBadge}>LV. {payload.level}</span>
            </div>
            <p id={descId} className={styles.subtitle}>
              강화할 스킬을 선택하세요 (클릭 또는 숫자키 1 / 2 / 3)
            </p>
          </div>

          <div className={styles.cardList}>
            {payload.choices.map((choice, index) => {
              const icon = resolveChoiceIcon(choice);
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

                  <span
                    className={styles.iconBox}
                    style={{
                      backgroundColor: icon?.color ?? "#4B566E",
                      borderColor: icon?.accentColor ?? "#0D0F14",
                    }}
                  >
                    <span className={styles.iconLabel}>
                      {icon?.label ?? choice.name.slice(0, 2)}
                    </span>
                  </span>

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

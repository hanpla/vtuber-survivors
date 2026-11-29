import { SkillIconBadge } from "@/features/skills/components/skill-icon-badge";
import { getSkillIcon } from "@/features/skills/registry";
import type { SkillSlotSnapshot } from "@/features/skills/types";

import { MAX_PASSIVE_SLOTS, MAX_WEAPON_SLOTS } from "../constants";
import styles from "./inventory-slot-bar.module.css";

export type InventorySlotBarProps = {
  weapons: readonly SkillSlotSnapshot[];
  passives: readonly SkillSlotSnapshot[];
};

type SlotRowProps = {
  rowLabel: string;
  items: readonly SkillSlotSnapshot[];
  maxSlots: number;
  kind: "weapon" | "passive";
};

function SlotRow({ rowLabel, items, maxSlots, kind }: SlotRowProps) {
  const slots = Array.from({ length: maxSlots }, (_, index) => items[index]);

  return (
    <div className={styles.row} aria-label={rowLabel}>
      <span className={styles.rowTag}>{kind === "weapon" ? "WPN" : "PSV"}</span>
      <div className={styles.slotList}>
        {slots.map((slot, index) => {
          if (slot === undefined) {
            return (
              <div
                key={`empty-${kind}-${index}`}
                className={`${styles.slot} ${styles.slotEmpty}`}
                aria-hidden="true"
              />
            );
          }

          const icon = getSkillIcon(kind, slot.id);
          const isSignature = slot.category === "signature";
          const isMaxLevel = slot.level >= slot.maxLevel;
          const badgeText = isMaxLevel ? "MAX" : `LV.${slot.level}`;

          return (
            <div
              key={slot.id}
              className={`${styles.slot} ${isSignature ? styles.slotSignature : ""}`}
              title={`${slot.name} (${badgeText})`}
            >
              <SkillIconBadge
                icon={icon}
                fallbackLabel={slot.name.slice(0, 2)}
                size="xs"
              />
              <span
                className={`${styles.levelBadge} ${isMaxLevel ? styles.levelMax : ""}`}
              >
                {badgeText}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function InventorySlotBar({ weapons, passives }: InventorySlotBarProps) {
  return (
    <div className={styles.container}>
      <SlotRow
        rowLabel="보유 무기 슬롯"
        items={weapons}
        maxSlots={MAX_WEAPON_SLOTS}
        kind="weapon"
      />
      <SlotRow
        rowLabel="보유 패시브 슬롯"
        items={passives}
        maxSlots={MAX_PASSIVE_SLOTS}
        kind="passive"
      />
    </div>
  );
}

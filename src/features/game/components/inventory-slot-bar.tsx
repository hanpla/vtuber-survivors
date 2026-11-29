import { getPassiveById, getWeaponById } from "@/features/skills/registry";
import type { SkillIconVisual } from "@/features/skills/types";

import type { InventorySlotSnapshot } from "../types";
import styles from "./inventory-slot-bar.module.css";

const MAX_WEAPON_SLOTS = 5;
const MAX_PASSIVE_SLOTS = 5;

export type InventorySlotBarProps = {
  weapons: readonly InventorySlotSnapshot[];
  passives: readonly InventorySlotSnapshot[];
};

type SlotRowProps = {
  rowLabel: string;
  items: readonly InventorySlotSnapshot[];
  maxSlots: number;
  kind: "weapon" | "passive";
};

const resolveSlotIcon = (
  slot: InventorySlotSnapshot,
  kind: "weapon" | "passive",
): SkillIconVisual | undefined => {
  if (kind === "weapon") {
    return getWeaponById(slot.id)?.icon;
  }
  return getPassiveById(slot.id)?.icon;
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

          const icon = resolveSlotIcon(slot, kind);
          const isSignature = slot.category === "signature";
          const isMaxLevel = slot.level >= slot.maxLevel;
          const badgeText = isMaxLevel ? "MAX" : `LV.${slot.level}`;
          const symbolLabel = icon?.label ?? slot.name.slice(0, 2);

          return (
            <div
              key={slot.id}
              className={`${styles.slot} ${isSignature ? styles.slotSignature : ""}`}
              title={`${slot.name} (${badgeText})`}
            >
              <span
                className={styles.iconTile}
                style={{
                  backgroundColor: icon?.color ?? "#4B566E",
                  borderColor: icon?.accentColor ?? "#0D0F14",
                }}
              >
                <span className={styles.iconLabel}>{symbolLabel}</span>
              </span>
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

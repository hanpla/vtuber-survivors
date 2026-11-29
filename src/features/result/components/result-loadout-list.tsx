import { PixelPanel } from "@/components/common/pixel-panel";
import { getPassiveById, getWeaponById } from "@/features/skills/registry";
import type { SkillIconVisual } from "@/features/skills/types";

import type { ResultLoadoutSlot } from "../types";
import styles from "./result-loadout-list.module.css";

export type ResultLoadoutListProps = {
  weapons: readonly ResultLoadoutSlot[];
  passives: readonly ResultLoadoutSlot[];
};

type LoadoutSectionProps = {
  title: string;
  items: readonly ResultLoadoutSlot[];
  kind: "weapon" | "passive";
};

const resolveSkillIcon = (
  slot: ResultLoadoutSlot,
  kind: "weapon" | "passive",
): SkillIconVisual | undefined => {
  if (kind === "weapon") {
    return getWeaponById(slot.id)?.icon;
  }
  return getPassiveById(slot.id)?.icon;
};

function LoadoutSection({ title, items, kind }: LoadoutSectionProps) {
  return (
    <div className={styles.group}>
      <div className={styles.groupHeader}>
        <h3 className={styles.groupTitle}>{title}</h3>
        <span className={styles.groupCount}>{items.length}개 보유</span>
      </div>

      {items.length === 0 ? (
        <p className={styles.emptyText}>보유한 항목이 없습니다.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((slot) => {
            const icon = resolveSkillIcon(slot, kind);
            const isSignature = slot.category === "signature";
            const isMaxLevel = slot.level >= slot.maxLevel;
            const levelText = isMaxLevel ? "MAX" : `LV.${slot.level}`;
            const symbolLabel = icon?.label ?? slot.name.slice(0, 2);

            return (
              <li
                key={slot.id}
                className={`${styles.item} ${isSignature ? styles.itemSignature : ""}`}
              >
                <span
                  className={styles.iconTile}
                  style={{
                    backgroundColor: icon?.color ?? "#4B566E",
                    borderColor: icon?.accentColor ?? "#0D0F14",
                  }}
                  aria-hidden="true"
                >
                  <span className={styles.iconLabel}>{symbolLabel}</span>
                </span>

                <div className={styles.itemInfo}>
                  <span className={styles.itemName}>{slot.name}</span>
                  {isSignature ? (
                    <div className={styles.itemMetaRow}>
                      <span className={styles.categoryTag}>고유</span>
                    </div>
                  ) : null}
                </div>

                <span
                  className={`${styles.levelBadge} ${isMaxLevel ? styles.levelMax : ""}`}
                >
                  {levelText}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ResultLoadoutList({
  weapons,
  passives,
}: ResultLoadoutListProps) {
  return (
    <PixelPanel title="최종 장비 목록">
      <div className={styles.groups}>
        <LoadoutSection title="보유 무기" items={weapons} kind="weapon" />
        <LoadoutSection title="보유 패시브" items={passives} kind="passive" />
      </div>
    </PixelPanel>
  );
}

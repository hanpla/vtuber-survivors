import { formatTimer } from "@/lib/utils";

import type { HudSnapshot } from "../types";
import { HudBottomDock } from "./hud-bottom-dock";
import { InventorySlotBar } from "./inventory-slot-bar";
import styles from "./game-hud.module.css";

export type GameHudProps = {
  snapshot: HudSnapshot;
  stageName: string;
};

const clampPercent = (current: number, max: number): number => {
  if (max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (current / max) * 100));
};

export function GameHud({ snapshot, stageName }: GameHudProps) {
  const xpPercent = clampPercent(snapshot.xp, snapshot.requiredXp);
  const hpPercent = clampPercent(snapshot.hp, snapshot.maxHp);
  const isLowHp = hpPercent <= 30;

  const elapsedLabel = formatTimer(snapshot.elapsedSeconds);
  const durationLabel = formatTimer(snapshot.durationSeconds);

  return (
    <div className={styles.hudRoot} aria-label="인게임 HUD">
      {/* Top edge full-width XP bar */}
      <div
        className={styles.xpBarTrack}
        role="progressbar"
        aria-label="경험치"
        aria-valuenow={snapshot.xp}
        aria-valuemin={0}
        aria-valuemax={snapshot.requiredXp}
      >
        <div
          className={styles.xpBarFill}
          style={{ width: `${xpPercent}%` }}
        />
      </div>

      {/* Upper HUD row */}
      <div className={styles.topRow}>
        {/* Top-left: Level, HP, Inventory slots */}
        <section className={styles.topLeft} aria-label="플레이어 상태">
          <div className={styles.vitalRow}>
            <div className={styles.levelBadge}>LV.{snapshot.level}</div>

            <div
              className={`${styles.hpBarTrack} ${isLowHp ? styles.hpBarLow : ""}`}
              role="progressbar"
              aria-label="체력"
              aria-valuenow={snapshot.hp}
              aria-valuemin={0}
              aria-valuemax={snapshot.maxHp}
            >
              <div
                className={styles.hpBarFill}
                style={{ width: `${hpPercent}%` }}
              />
              <span className={styles.hpText}>
                HP {snapshot.hp} / {snapshot.maxHp}
              </span>
            </div>
          </div>

          <InventorySlotBar
            weapons={snapshot.weapons}
            passives={snapshot.passives}
          />
        </section>

        {/* Top-center: Survival Timer & Kill Counter */}
        <section className={styles.topCenter} aria-label="진행 정보">
          <div className={styles.timerBox}>
            <span className={styles.stageTag}>{stageName}</span>
            <span className={styles.timerValue}>
              {elapsedLabel} / {durationLabel}
            </span>
          </div>
          <div className={styles.killBadge}>
            <span className={styles.killLabel}>KILLS</span>
            <span className={styles.killValue}>
              {snapshot.kills.toLocaleString()}
            </span>
          </div>
        </section>

        {/* Top-right: ESC hint */}
        <div className={styles.topRight}>
          <span className={styles.escHint}>[ESC] PAUSE</span>
        </div>
      </div>

      {/* Bottom HUD: Tension Up & Special Gauge */}
      <HudBottomDock
        tensionStacks={snapshot.tensionStacks}
        maxTensionStacks={snapshot.maxTensionStacks}
        specialGauge={snapshot.specialGauge}
        maxSpecialGauge={snapshot.maxSpecialGauge}
        isSpecialReady={snapshot.isSpecialReady}
        isSpecialActive={snapshot.isSpecialActive}
      />
    </div>
  );
}

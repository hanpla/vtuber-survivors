import { formatTimer } from "@/lib/utils";

import type { HudSnapshot } from "../types";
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
  const specialPercent = clampPercent(
    snapshot.specialGauge,
    snapshot.maxSpecialGauge,
  );
  const specialPercentInt = Math.floor(specialPercent);
  const tensionPercent = clampPercent(
    snapshot.tensionStacks,
    snapshot.maxTensionStacks,
  );

  const isLowHp = hpPercent <= 30;
  const isTensionMax =
    snapshot.maxTensionStacks > 0 &&
    snapshot.tensionStacks >= snapshot.maxTensionStacks;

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
            <div className={styles.levelBadge}>LV. {snapshot.level}</div>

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
            <span className={styles.killValue}>{snapshot.kills}</span>
          </div>
        </section>

        {/* Top-right: ESC hint */}
        <div className={styles.topRight}>
          <span className={styles.escHint}>[ESC] PAUSE</span>
        </div>
      </div>

      {/* Bottom HUD: Tension Up & Special Gauge */}
      <div className={styles.bottomDock}>
        {snapshot.maxTensionStacks > 0 ? (
          <section
            className={`${styles.tensionPanel} ${isTensionMax ? styles.tensionMax : ""}`}
            aria-label="텐션 업 버프"
          >
            <div className={styles.gaugeHeader}>
              <span className={styles.gaugeTitle}>텐션 업</span>
              <span className={styles.gaugeValue}>
                {isTensionMax
                  ? `MAX (${snapshot.tensionStacks}/${snapshot.maxTensionStacks})`
                  : `${snapshot.tensionStacks} / ${snapshot.maxTensionStacks}`}
              </span>
            </div>
            <div className={styles.tensionTrack}>
              <div
                className={styles.tensionFill}
                style={{ width: `${tensionPercent}%` }}
              />
            </div>
          </section>
        ) : null}

        <section
          className={`${styles.specialPanel} ${
            snapshot.isSpecialReady ? styles.specialReady : ""
          } ${snapshot.isSpecialActive ? styles.specialActive : ""}`}
          aria-label="필살기 게이지"
        >
          <div className={styles.gaugeHeader}>
            <span className={styles.gaugeTitle}>SPECIAL</span>
            <span className={styles.gaugeValue}>
              {snapshot.isSpecialActive
                ? "ACTIVE!"
                : `${specialPercentInt}%`}
            </span>
          </div>

          <div
            className={styles.specialTrack}
            role="progressbar"
            aria-label="필살기 게이지"
            aria-valuenow={specialPercentInt}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={styles.specialFill}
              style={{ width: `${specialPercent}%` }}
            />
          </div>

          {snapshot.isSpecialReady && !snapshot.isSpecialActive ? (
            <div className={styles.specialKeyHint}>
              [SPACE] / 우클릭 발동!
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

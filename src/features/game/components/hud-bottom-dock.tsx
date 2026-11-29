import styles from "./hud-bottom-dock.module.css";

export type HudBottomDockProps = {
  tensionStacks: number;
  maxTensionStacks: number;
  specialGauge: number;
  maxSpecialGauge: number;
  isSpecialReady: boolean;
  isSpecialActive: boolean;
};

const clampPercent = (current: number, max: number): number => {
  if (max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, (current / max) * 100));
};

export function HudBottomDock({
  tensionStacks,
  maxTensionStacks,
  specialGauge,
  maxSpecialGauge,
  isSpecialReady,
  isSpecialActive,
}: HudBottomDockProps) {
  const tensionPercent = clampPercent(tensionStacks, maxTensionStacks);
  const specialPercent = clampPercent(specialGauge, maxSpecialGauge);
  const specialPercentInt = Math.floor(specialPercent);
  const isTensionMax =
    maxTensionStacks > 0 && tensionStacks >= maxTensionStacks;

  return (
    <div className={styles.bottomDock}>
      {maxTensionStacks > 0 ? (
        <section
          className={`${styles.panel} ${styles.tensionPanel} ${
            isTensionMax ? styles.tensionMax : ""
          }`}
          aria-label="텐션 업 버프"
        >
          <div className={styles.gaugeHeader}>
            <span className={styles.gaugeTitle}>텐션 업</span>
            <span className={styles.gaugeValue}>
              {isTensionMax
                ? `MAX (${tensionStacks}/${maxTensionStacks})`
                : `${tensionStacks} / ${maxTensionStacks}`}
            </span>
          </div>
          <div
            className={styles.gaugeTrack}
            role="progressbar"
            aria-label="텐션 업 게이지"
            aria-valuenow={tensionStacks}
            aria-valuemin={0}
            aria-valuemax={maxTensionStacks}
          >
            <div
              className={styles.tensionFill}
              style={{ width: `${tensionPercent}%` }}
            />
          </div>
        </section>
      ) : null}

      <section
        className={`${styles.panel} ${styles.specialPanel} ${
          isSpecialReady ? styles.specialReady : ""
        } ${isSpecialActive ? styles.specialActive : ""}`}
        aria-label="필살기 게이지"
      >
        <div className={styles.gaugeHeader}>
          <span className={styles.gaugeTitle}>SPECIAL</span>
          <span className={styles.gaugeValue}>
            {isSpecialActive ? "ACTIVE!" : `${specialPercentInt}%`}
          </span>
        </div>

        <div
          className={styles.gaugeTrack}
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

        {isSpecialReady && !isSpecialActive ? (
          <div className={styles.specialKeyHint}>[SPACE] / 우클릭 발동!</div>
        ) : null}
      </section>
    </div>
  );
}

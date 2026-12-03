import { ASSET_PATHS, resolveAssetUrl } from "@/lib/asset-manifest";

import styles from "./outgame-backdrop.module.css";

const OUTGAME_BACKDROP_VARIANT = {
  LOBBY: "lobby",
  STAGE_SELECT: "stage-select",
  CHARACTER_SELECT: "character-select",
  OPTIONS: "options",
  RESULT_CLEAR: "result-clear",
  RESULT_GAMEOVER: "result-gameover",
} as const;

export type OutgameBackdropVariant =
  (typeof OUTGAME_BACKDROP_VARIANT)[keyof typeof OUTGAME_BACKDROP_VARIANT];

export type OutgameBackdropProps = {
  variant: OutgameBackdropVariant;
};

const PARK_GRASS_TILE_URL = resolveAssetUrl(
  `${ASSET_PATHS.TILES_PARK}/grass-01.png`,
);

const VARIANT_CLASS_MAP: Record<OutgameBackdropVariant, string | undefined> = {
  [OUTGAME_BACKDROP_VARIANT.LOBBY]: styles.lobby,
  [OUTGAME_BACKDROP_VARIANT.STAGE_SELECT]: styles.stageSelect,
  [OUTGAME_BACKDROP_VARIANT.CHARACTER_SELECT]: styles.characterSelect,
  [OUTGAME_BACKDROP_VARIANT.OPTIONS]: styles.options,
  [OUTGAME_BACKDROP_VARIANT.RESULT_CLEAR]: styles.resultClear,
  [OUTGAME_BACKDROP_VARIANT.RESULT_GAMEOVER]: styles.resultGameOver,
};

function renderFloatParticles(variant: OutgameBackdropVariant) {
  if (variant === OUTGAME_BACKDROP_VARIANT.OPTIONS) {
    return null;
  }

  if (variant === OUTGAME_BACKDROP_VARIANT.RESULT_GAMEOVER) {
    return (
      <div className={styles.floatLayer}>
        <span className={`${styles.floatSparkle} ${styles.floatB}`} />
        <span className={`${styles.floatSparkle} ${styles.floatE}`} />
        <span className={`${styles.floatSparkle} ${styles.floatG}`} />
        <span className={`${styles.floatSparkle} ${styles.floatH}`} />
      </div>
    );
  }

  return (
    <div className={styles.floatLayer}>
      <span className={`${styles.floatNote} ${styles.floatA}`}>♪</span>
      <span className={`${styles.floatPetal} ${styles.floatB}`} />
      <span className={`${styles.floatNote} ${styles.floatC}`}>♫</span>
      <span className={`${styles.floatPetal} ${styles.floatD}`} />
      <span className={`${styles.floatSparkle} ${styles.floatE}`} />
      <span className={`${styles.floatNote} ${styles.floatF}`}>♪</span>
      <span className={`${styles.floatPetal} ${styles.floatG}`} />
      <span className={`${styles.floatSparkle} ${styles.floatH}`} />
    </div>
  );
}

export function OutgameBackdrop({ variant }: OutgameBackdropProps) {
  const classes = [styles.backdrop, VARIANT_CLASS_MAP[variant]]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes} aria-hidden="true">
      <div className={styles.skyGlow} />
      {variant === OUTGAME_BACKDROP_VARIANT.CHARACTER_SELECT && (
        <div className={styles.spotlightLayer} />
      )}
      {variant === OUTGAME_BACKDROP_VARIANT.RESULT_CLEAR && (
        <div className={styles.celebrationRays} />
      )}
      <div className={styles.cloudBand} />
      {renderFloatParticles(variant)}
      <div className={styles.parkHorizon} />
      <div
        className={styles.parkGrass}
        style={{ backgroundImage: `url("${PARK_GRASS_TILE_URL}")` }}
      />
    </div>
  );
}

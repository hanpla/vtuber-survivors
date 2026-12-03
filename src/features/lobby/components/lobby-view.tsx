import { useState } from "react";

import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import {
  ASSET_PATHS,
  resolveAssetUrl,
  UI_ASSET_PATHS,
} from "@/lib/asset-manifest";

import styles from "./lobby-view.module.css";

export type LobbyViewProps = {
  onOpenStageSelect: () => void;
  onOpenCharacterSelect: () => void;
  onOpenOptions: () => void;
};

const APP_VERSION_LABEL = "v0.1.0-mvp";
const TITLE_LOGO_URL = resolveAssetUrl(UI_ASSET_PATHS.TITLE_LOGO);
const PARK_GRASS_TILE_URL = resolveAssetUrl(
  `${ASSET_PATHS.TILES_PARK}/grass-01.png`,
);

export function LobbyView({
  onOpenStageSelect,
  onOpenCharacterSelect,
  onOpenOptions,
}: LobbyViewProps) {
  const [hasLogoError, setHasLogoError] = useState(false);

  const handleLogoError = () => {
    setHasLogoError(true);
  };

  return (
    <div className={styles.stageWrap}>
      <div className={styles.parkBackdrop} aria-hidden="true">
        <div className={styles.skyGlow} />
        <div className={styles.cloudBand} />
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
        <div className={styles.parkHorizon} />
        <div
          className={styles.parkGrass}
          style={{ backgroundImage: `url("${PARK_GRASS_TILE_URL}")` }}
        />
      </div>

      <section
        className={`screen-container screen-container--narrow ${styles.foreground}`}
      >
        <PixelPanel tone="elevated" className={styles.panel}>
          <header className={styles.logo}>
            <p className={styles.eyebrow}>PIXEL BULLET HEAVEN</p>
            <h1 className={styles.titleHeading}>
              {!hasLogoError ? (
                <img
                  src={TITLE_LOGO_URL}
                  alt="VTUBER SURVIVORS"
                  className={styles.titleLogo}
                  onError={handleLogoError}
                  draggable={false}
                />
              ) : (
                <span className={styles.titleFallback}>VTUBER SURVIVORS</span>
              )}
            </h1>
            <p className={styles.tagline}>
              도트 감성 버튜버 뱀서라이크 팬게임
            </p>
          </header>

          <nav className={styles.menu} aria-label="메인 메뉴">
            <PixelButton
              variant="primary"
              size="lg"
              isFullWidth
              onClick={onOpenStageSelect}
            >
              스테이지
            </PixelButton>
            <PixelButton
              variant="secondary"
              size="lg"
              isFullWidth
              onClick={onOpenCharacterSelect}
            >
              캐릭터
            </PixelButton>
            <PixelButton
              variant="secondary"
              size="lg"
              isFullWidth
              onClick={onOpenOptions}
            >
              옵션
            </PixelButton>
          </nav>

          <footer className={styles.footer}>
            <p className={styles.version}>{APP_VERSION_LABEL}</p>
          </footer>
        </PixelPanel>
      </section>
    </div>
  );
}

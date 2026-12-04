import { useState } from "react";

import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";
import { resolveAssetUrl, UI_ASSET_PATHS } from "@/lib/asset-manifest";

import styles from "./lobby-view.module.css";

export type LobbyViewProps = {
  onOpenStageSelect: () => void;
  onOpenCharacterSelect: () => void;
  onOpenOptions: () => void;
};

const APP_VERSION_LABEL = "v0.2.1";
const TITLE_LOGO_URL = resolveAssetUrl(UI_ASSET_PATHS.TITLE_LOGO);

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
    <section className="screen-container screen-container--narrow">
      <PixelPanel tone="elevated" className={styles.panel}>
          <header className={styles.logo}>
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
  );
}

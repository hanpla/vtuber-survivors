import { PixelButton } from "@/components/common/pixel-button";
import { PixelPanel } from "@/components/common/pixel-panel";

import styles from "./lobby-view.module.css";

export type LobbyViewProps = {
  onOpenStageSelect: () => void;
  onOpenCharacterSelect: () => void;
  onOpenOptions: () => void;
};

const APP_VERSION_LABEL = "v0.1.0-mvp";

export function LobbyView({
  onOpenStageSelect,
  onOpenCharacterSelect,
  onOpenOptions,
}: LobbyViewProps) {
  return (
    <section className="screen-container screen-container--narrow">
      <PixelPanel tone="elevated" className={styles.panel}>
        <header className={styles.logo}>
          <p className={styles.eyebrow}>PIXEL BULLET HEAVEN</p>
          <h1 className={styles.title}>VTUBER SURVIVORS</h1>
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
  );
}

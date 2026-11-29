import { PixelPanel } from "@/components/common/pixel-panel";
import type { SaveOptions } from "@/features/save/types";

import styles from "./gameplay-settings-section.module.css";

export type GameplaySettingsSectionProps = {
  showDamageNumbers: boolean;
  screenShake: boolean;
  onUpdateOptions: (partial: Partial<SaveOptions>) => void;
};

export function GameplaySettingsSection({
  showDamageNumbers,
  screenShake,
  onUpdateOptions,
}: GameplaySettingsSectionProps) {
  const handleToggleDamageNumbers = () => {
    onUpdateOptions({ showDamageNumbers: !showDamageNumbers });
  };

  const handleToggleScreenShake = () => {
    onUpdateOptions({ screenShake: !screenShake });
  };

  return (
    <PixelPanel title="게임플레이 설정">
      <div className={styles.sectionList}>
        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.label}>데미지 수치 표시</span>
            <p className={styles.description}>
              적 피격 시 화면에 데미지 숫자를 팝업으로 표시합니다.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showDamageNumbers}
            aria-label="데미지 수치 표시"
            className={`${styles.switchButton} ${
              showDamageNumbers ? styles.switchOn : styles.switchOff
            }`}
            onClick={handleToggleDamageNumbers}
          >
            {showDamageNumbers ? "ON" : "OFF"}
          </button>
        </div>

        <div className={styles.toggleRow}>
          <div className={styles.toggleInfo}>
            <span className={styles.label}>화면 흔들림</span>
            <p className={styles.description}>
              피격 및 필살기 폭발 연출 시 미세한 화면 흔들림을 적용합니다.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={screenShake}
            aria-label="화면 흔들림"
            className={`${styles.switchButton} ${
              screenShake ? styles.switchOn : styles.switchOff
            }`}
            onClick={handleToggleScreenShake}
          >
            {screenShake ? "ON" : "OFF"}
          </button>
        </div>
      </div>
    </PixelPanel>
  );
}

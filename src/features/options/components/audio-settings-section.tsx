import { useId } from "react";
import type { ChangeEvent } from "react";

import { PixelPanel } from "@/components/common/pixel-panel";
import { PixelSlider } from "@/components/common/pixel-slider";
import type { SaveOptions } from "@/features/save/types";
import { SFX_KEY } from "@/lib/asset-manifest";
import { audioManager } from "@/lib/audio/audio-manager";

import styles from "./audio-settings-section.module.css";

export type AudioSettingsSectionProps = {
  masterVolume: number;
  bgmVolume: number;
  sfxVolume: number;
  onUpdateOptions: (partial: Partial<SaveOptions>) => void;
};

type VolumeKey = "masterVolume" | "bgmVolume" | "sfxVolume";

const VOLUME_FIELDS: ReadonlyArray<{ key: VolumeKey; label: string }> = [
  { key: "masterVolume", label: "마스터 볼륨" },
  { key: "bgmVolume", label: "BGM 볼륨" },
  { key: "sfxVolume", label: "효과음(SFX) 볼륨" },
];

export function AudioSettingsSection({
  masterVolume,
  bgmVolume,
  sfxVolume,
  onUpdateOptions,
}: AudioSettingsSectionProps) {
  const baseId = useId();
  const values: Record<VolumeKey, number> = {
    masterVolume,
    bgmVolume,
    sfxVolume,
  };

  const handleSliderChange =
    (key: VolumeKey) => (event: ChangeEvent<HTMLInputElement>) => {
      const percent = Number(event.target.value);
      if (!Number.isFinite(percent)) {
        return;
      }

      onUpdateOptions({ [key]: Math.min(100, Math.max(0, percent)) / 100 });
    };

  const handleSliderCommit = (key: VolumeKey) => () => {
    if (key === "sfxVolume" || key === "masterVolume") {
      audioManager.playSfx(SFX_KEY.UI_CLICK, { volumeScale: 0.85 });
    }
  };

  return (
    <PixelPanel title="사운드 설정">
      <div className={styles.sectionList}>
        {VOLUME_FIELDS.map(({ key, label }) => {
          const inputId = `${baseId}-${key}`;
          const percent = Math.round(values[key] * 100);

          return (
            <div key={key} className={styles.sliderRow}>
              <div className={styles.sliderHeader}>
                <label htmlFor={inputId} className={styles.label}>
                  {label}
                </label>
                <span className={styles.value}>{percent}%</span>
              </div>
              <PixelSlider
                id={inputId}
                min={0}
                max={100}
                step={1}
                value={percent}
                onChange={handleSliderChange(key)}
                onPointerUp={handleSliderCommit(key)}
                onKeyUp={handleSliderCommit(key)}
              />
            </div>
          );
        })}
      </div>
    </PixelPanel>
  );
}

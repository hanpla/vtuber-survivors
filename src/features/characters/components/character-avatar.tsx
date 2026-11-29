import type { CharacterVisualConfig } from "../types";
import styles from "./character-avatar.module.css";

export type CharacterAvatarSize = "sm" | "md" | "lg";

export type CharacterAvatarProps = {
  visual: CharacterVisualConfig;
  name: string;
  size?: CharacterAvatarSize;
};

export function CharacterAvatar({
  visual,
  name,
  size = "md",
}: CharacterAvatarProps) {
  const shapeClass = styles[visual.placeholderShape];

  return (
    <div
      className={`${styles.frame} ${styles[size]}`}
      role="img"
      aria-label={`${name} 캐릭터 프리뷰`}
    >
      <span
        className={`${styles.shape} ${shapeClass}`}
        style={{ backgroundColor: visual.placeholderColor }}
      >
        <span
          className={styles.core}
          style={{ backgroundColor: visual.accentColor }}
        />
      </span>
    </div>
  );
}

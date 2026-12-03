import { useState } from "react";

import { resolveAssetUrl } from "@/lib/asset-manifest";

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
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const shapeClass = styles[visual.placeholderShape];
  const rawPortraitUrl = visual.portraitUrl;
  const resolvedPortraitUrl =
    rawPortraitUrl !== undefined && rawPortraitUrl.length > 0
      ? resolveAssetUrl(rawPortraitUrl)
      : null;
  const shouldShowPortrait =
    resolvedPortraitUrl !== null && failedUrl !== resolvedPortraitUrl;

  const handleImageError = () => {
    setFailedUrl(resolvedPortraitUrl);
  };

  return (
    <div
      className={`${styles.frame} ${styles[size]}`}
      role="img"
      aria-label={`${name} 캐릭터 프리뷰`}
    >
      {shouldShowPortrait ? (
        <img
          src={resolvedPortraitUrl}
          alt=""
          className={styles.portraitImage}
          onError={handleImageError}
          draggable={false}
        />
      ) : (
        <span
          className={`${styles.shape} ${shapeClass}`}
          style={{ backgroundColor: visual.placeholderColor }}
        >
          <span
            className={styles.core}
            style={{ backgroundColor: visual.accentColor }}
          />
        </span>
      )}
    </div>
  );
}

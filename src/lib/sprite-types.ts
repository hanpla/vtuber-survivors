export type SpriteAnimationKey = "idle" | "walk" | "special";

export type SpriteAnimationTrack = {
  row: number;
  frames: number;
  fps: number;
  loop: boolean;
};

export type SpriteAnimationConfig = {
  sheetUrl: string;
  frameWidth: number;
  frameHeight: number;
  scale: number;
  anchorX?: number;
  anchorY?: number;
  offsetX?: number;
  offsetY?: number;
  animations: Record<SpriteAnimationKey, SpriteAnimationTrack>;
};

export type StaticSpriteConfig = {
  imageUrl: string;
  width?: number;
  height?: number;
  scale?: number;
  anchorX?: number;
  anchorY?: number;
};

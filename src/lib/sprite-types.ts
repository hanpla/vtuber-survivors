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
  animations: Record<SpriteAnimationKey, SpriteAnimationTrack>;
};

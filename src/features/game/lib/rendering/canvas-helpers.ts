export const PIXEL_OUTLINE_COLOR = "#0D0F14";
export const VIEWPORT_CULL_MARGIN = 64;

export type ViewportBounds = {
  cameraLeft: number;
  cameraTop: number;
  viewportWidth: number;
  viewportHeight: number;
};

export const projectToScreenX = (
  worldX: number,
  cameraLeft: number,
): number => Math.round(worldX - cameraLeft);

export const projectToScreenY = (
  worldY: number,
  cameraTop: number,
): number => Math.round(worldY - cameraTop);

export const isInViewport = (
  screenX: number,
  screenY: number,
  viewport: ViewportBounds,
  margin = VIEWPORT_CULL_MARGIN,
  topMargin = margin,
): boolean =>
  screenX >= -margin &&
  screenX <= viewport.viewportWidth + margin &&
  screenY >= -topMargin &&
  screenY <= viewport.viewportHeight + margin;

export const drawDiamond = (
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  radius: number,
): void => {
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - radius);
  ctx.lineTo(centerX + radius, centerY);
  ctx.lineTo(centerX, centerY + radius);
  ctx.lineTo(centerX - radius, centerY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
};

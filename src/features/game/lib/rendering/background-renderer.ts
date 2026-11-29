import type { ViewportBounds } from "./canvas-helpers";

const TILE_SIZE = 64;
const TILE_ACCENT_ALPHA = 0.08;

export const renderInfiniteTileBackground = (
  ctx: CanvasRenderingContext2D,
  tileColors: readonly [string, string],
  viewport: ViewportBounds,
): void => {
  const { cameraLeft, cameraTop, viewportWidth, viewportHeight } = viewport;
  const startCol = Math.floor(cameraLeft / TILE_SIZE);
  const endCol = Math.floor((cameraLeft + viewportWidth) / TILE_SIZE);
  const startRow = Math.floor(cameraTop / TILE_SIZE);
  const endRow = Math.floor((cameraTop + viewportHeight) / TILE_SIZE);

  for (let row = startRow; row <= endRow; row += 1) {
    const screenY = Math.round(row * TILE_SIZE - cameraTop);

    for (let col = startCol; col <= endCol; col += 1) {
      const screenX = Math.round(col * TILE_SIZE - cameraLeft);
      const colorIndex = (col + row) & 1;

      ctx.fillStyle = colorIndex === 0 ? tileColors[0] : tileColors[1];
      ctx.fillRect(screenX, screenY, TILE_SIZE, TILE_SIZE);

      // Subtle pixel corner marker so player movement speed is immediately readable
      ctx.fillStyle = `rgba(255, 255, 255, ${TILE_ACCENT_ALPHA})`;
      ctx.fillRect(screenX + 4, screenY + 4, 4, 4);
    }
  }
};

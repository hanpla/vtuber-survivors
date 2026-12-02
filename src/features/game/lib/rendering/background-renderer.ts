import type { StageConfig } from "@/features/stages/types";

import type { ViewportBounds } from "./canvas-helpers";
import type { SpriteCache } from "./sprite-cache";

const DEFAULT_TILE_SIZE = 64;
const TILE_ACCENT_ALPHA = 0.08;
const PROP_SPAWN_CHANCE_PERCENT = 18;

const SALT_TILE_VARIANT = 1;
const SALT_PROP_SPAWN = 2;
const SALT_PROP_VARIANT = 3;
const SALT_PROP_OFFSET_X = 4;
const SALT_PROP_OFFSET_Y = 5;

/**
 * Pure deterministic 32-bit integer hash for infinite tile coordinates.
 * Produces stable, well-distributed pseudo-random values for both negative and positive coordinates.
 */
const hashTileCoords = (col: number, row: number, salt: number): number => {
  let h =
    Math.imul(col | 0, 374761393) +
    Math.imul(row | 0, 668265263) +
    Math.imul(salt | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};

export class BackgroundRenderer {
  private readonly readyTiles: HTMLImageElement[] = [];
  private readonly readyProps: HTMLImageElement[] = [];

  public render(
    ctx: CanvasRenderingContext2D,
    stage: StageConfig,
    viewport: ViewportBounds,
    spriteCache: SpriteCache,
  ): void {
    const backgroundVisual = stage.backgroundVisual;
    const rawTileSize = backgroundVisual?.tileSize ?? DEFAULT_TILE_SIZE;
    const tileSize = Math.max(16, Math.round(rawTileSize));

    this.collectReadyImages(
      backgroundVisual?.tileUrls,
      spriteCache,
      this.readyTiles,
    );

    if (this.readyTiles.length === 0) {
      this.renderFallbackCheckerboard(ctx, stage.tileColors, tileSize, viewport);
      return;
    }

    this.collectReadyImages(
      backgroundVisual?.propUrls,
      spriteCache,
      this.readyProps,
    );

    const { cameraLeft, cameraTop, viewportWidth, viewportHeight } = viewport;
    const startCol = Math.floor(cameraLeft / tileSize);
    const endCol = Math.floor((cameraLeft + viewportWidth) / tileSize);
    const startRow = Math.floor(cameraTop / tileSize);
    const endRow = Math.floor((cameraTop + viewportHeight) / tileSize);

    const tileCount = this.readyTiles.length;
    for (let row = startRow; row <= endRow; row += 1) {
      const screenY = Math.round(row * tileSize - cameraTop);
      for (let col = startCol; col <= endCol; col += 1) {
        const tileIndex =
          hashTileCoords(col, row, SALT_TILE_VARIANT) % tileCount;
        const tileImage = this.readyTiles[tileIndex];
        if (tileImage === undefined) {
          continue;
        }
        const screenX = Math.round(col * tileSize - cameraLeft);
        ctx.drawImage(tileImage, screenX, screenY, tileSize, tileSize);
      }
    }

    const propCount = this.readyProps.length;
    if (propCount === 0) {
      return;
    }

    for (let row = startRow; row <= endRow; row += 1) {
      const screenY = Math.round(row * tileSize - cameraTop);
      for (let col = startCol; col <= endCol; col += 1) {
        if (
          hashTileCoords(col, row, SALT_PROP_SPAWN) % 100 >=
          PROP_SPAWN_CHANCE_PERCENT
        ) {
          continue;
        }

        const propIndex =
          hashTileCoords(col, row, SALT_PROP_VARIANT) % propCount;
        const propImage = this.readyProps[propIndex];
        if (propImage === undefined) {
          continue;
        }
        const propWidth = propImage.naturalWidth;
        const propHeight = propImage.naturalHeight;

        const maxOffsetX = Math.max(0, tileSize - propWidth);
        const maxOffsetY = Math.max(0, tileSize - propHeight);
        const offsetX =
          maxOffsetX > 0
            ? hashTileCoords(col, row, SALT_PROP_OFFSET_X) % (maxOffsetX + 1)
            : Math.round((tileSize - propWidth) * 0.5);
        const offsetY =
          maxOffsetY > 0
            ? hashTileCoords(col, row, SALT_PROP_OFFSET_Y) % (maxOffsetY + 1)
            : Math.round((tileSize - propHeight) * 0.5);

        const screenX = Math.round(col * tileSize - cameraLeft);
        ctx.drawImage(
          propImage,
          screenX + offsetX,
          screenY + offsetY,
          propWidth,
          propHeight,
        );
      }
    }
  }

  public clear(): void {
    this.readyTiles.length = 0;
    this.readyProps.length = 0;
  }

  private collectReadyImages(
    urls: readonly string[] | undefined,
    spriteCache: SpriteCache,
    target: HTMLImageElement[],
  ): void {
    target.length = 0;
    if (urls === undefined || urls.length === 0) {
      return;
    }

    for (const url of urls) {
      const image = spriteCache.getReadyImage(url);
      if (image !== null) {
        target.push(image);
      }
    }
  }

  private renderFallbackCheckerboard(
    ctx: CanvasRenderingContext2D,
    tileColors: readonly [string, string],
    tileSize: number,
    viewport: ViewportBounds,
  ): void {
    const { cameraLeft, cameraTop, viewportWidth, viewportHeight } = viewport;
    const startCol = Math.floor(cameraLeft / tileSize);
    const endCol = Math.floor((cameraLeft + viewportWidth) / tileSize);
    const startRow = Math.floor(cameraTop / tileSize);
    const endRow = Math.floor((cameraTop + viewportHeight) / tileSize);

    for (let row = startRow; row <= endRow; row += 1) {
      const screenY = Math.round(row * tileSize - cameraTop);

      for (let col = startCol; col <= endCol; col += 1) {
        const screenX = Math.round(col * tileSize - cameraLeft);
        const colorIndex = (col + row) & 1;

        ctx.fillStyle = colorIndex === 0 ? tileColors[0] : tileColors[1];
        ctx.fillRect(screenX, screenY, tileSize, tileSize);

        // Subtle pixel corner marker so player movement speed is immediately readable
        ctx.fillStyle = `rgba(255, 255, 255, ${TILE_ACCENT_ALPHA})`;
        ctx.fillRect(screenX + 4, screenY + 4, 4, 4);
      }
    }
  }
}

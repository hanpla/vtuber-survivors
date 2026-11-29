export type SpatialGridItem = {
  x: number;
  y: number;
  radius: number;
  isAlive: boolean;
};

// Encodes signed integer cell coordinates into a single safe JS number key
const CELL_COORD_OFFSET = 32768;
const CELL_COORD_STRIDE = 65536;

const encodeCellKey = (cellX: number, cellY: number): number =>
  (cellX + CELL_COORD_OFFSET) * CELL_COORD_STRIDE + (cellY + CELL_COORD_OFFSET);

export class SpatialGrid<T extends SpatialGridItem> {
  private readonly cellSize: number;
  private readonly invCellSize: number;
  private readonly buckets = new Map<number, T[]>();
  private readonly activeKeys: number[] = [];
  private readonly bucketPool: T[][] = [];
  private maxItemRadius = 0;

  constructor(cellSize = 96) {
    this.cellSize = Math.max(16, cellSize);
    this.invCellSize = 1 / this.cellSize;
  }

  public clear(): void {
    for (let i = 0; i < this.activeKeys.length; i += 1) {
      const key = this.activeKeys[i];
      if (key === undefined) {
        continue;
      }
      const bucket = this.buckets.get(key);
      if (bucket !== undefined) {
        bucket.length = 0;
        this.bucketPool.push(bucket);
      }
    }
    this.buckets.clear();
    this.activeKeys.length = 0;
    this.maxItemRadius = 0;
  }

  public rebuild(items: readonly T[]): void {
    this.clear();

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item === undefined || !item.isAlive) {
        continue;
      }

      if (item.radius > this.maxItemRadius) {
        this.maxItemRadius = item.radius;
      }

      const cellX = Math.floor(item.x * this.invCellSize);
      const cellY = Math.floor(item.y * this.invCellSize);
      const key = encodeCellKey(cellX, cellY);

      let bucket = this.buckets.get(key);
      if (bucket === undefined) {
        bucket = this.bucketPool.pop() ?? [];
        this.buckets.set(key, bucket);
        this.activeKeys.push(key);
      }
      bucket.push(item);
    }
  }

  public queryRadius(
    x: number,
    y: number,
    radius: number,
    out: T[],
  ): readonly T[] {
    out.length = 0;
    const searchRadius = radius + this.maxItemRadius;
    const minCellX = Math.floor((x - searchRadius) * this.invCellSize);
    const maxCellX = Math.floor((x + searchRadius) * this.invCellSize);
    const minCellY = Math.floor((y - searchRadius) * this.invCellSize);
    const maxCellY = Math.floor((y + searchRadius) * this.invCellSize);

    for (let cellX = minCellX; cellX <= maxCellX; cellX += 1) {
      for (let cellY = minCellY; cellY <= maxCellY; cellY += 1) {
        const bucket = this.buckets.get(encodeCellKey(cellX, cellY));
        if (bucket === undefined) {
          continue;
        }
        for (let i = 0; i < bucket.length; i += 1) {
          const item = bucket[i];
          if (item !== undefined && item.isAlive) {
            out.push(item);
          }
        }
      }
    }

    return out;
  }
}

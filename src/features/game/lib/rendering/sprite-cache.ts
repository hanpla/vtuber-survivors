type SpriteLoadStatus = "loading" | "loaded" | "error";

type SpriteCacheEntry = {
  image: HTMLImageElement;
  status: SpriteLoadStatus;
};

export class SpriteCache {
  private readonly cache = new Map<string, SpriteCacheEntry>();

  public getReadyImage(url: string): HTMLImageElement | null {
    const existing = this.cache.get(url);
    if (existing !== undefined) {
      if (existing.status === "error") {
        return null;
      }
      if (existing.status === "loaded") {
        return existing.image;
      }
      if (existing.image.complete && existing.image.naturalWidth > 0) {
        existing.status = "loaded";
        return existing.image;
      }
      return null;
    }

    const image = new Image();
    const entry: SpriteCacheEntry = {
      image,
      status: "loading",
    };

    image.onload = () => {
      entry.status = image.naturalWidth > 0 ? "loaded" : "error";
    };
    image.onerror = () => {
      entry.status = "error";
    };
    image.src = url;

    if (image.complete && image.naturalWidth > 0) {
      entry.status = "loaded";
    }

    this.cache.set(url, entry);
    return entry.status === "loaded" ? image : null;
  }

  public clear(): void {
    this.cache.clear();
  }
}

import { resolveAssetUrl } from "@/lib/asset-manifest";
import { getPreloadedImage } from "@/lib/asset-preloader";

type SpriteLoadStatus = "loading" | "loaded" | "error";

type SpriteCacheEntry = {
  image: HTMLImageElement;
  status: SpriteLoadStatus;
};

export class SpriteCache {
  private readonly cache = new Map<string, SpriteCacheEntry>();

  public getReadyImage(url: string): HTMLImageElement | null {
    const resolvedUrl = resolveAssetUrl(url);
    if (resolvedUrl.length === 0) {
      return null;
    }

    const existing = this.cache.get(resolvedUrl);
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

    const preloaded = getPreloadedImage(resolvedUrl);
    if (preloaded !== null) {
      this.cache.set(resolvedUrl, {
        image: preloaded,
        status: "loaded",
      });
      return preloaded;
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
    image.src = resolvedUrl;

    if (image.complete && image.naturalWidth > 0) {
      entry.status = "loaded";
    }

    this.cache.set(resolvedUrl, entry);
    return entry.status === "loaded" ? image : null;
  }

  public clear(): void {
    this.cache.clear();
  }
}

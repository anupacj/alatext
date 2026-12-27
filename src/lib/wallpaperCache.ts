import { Platform } from "react-native";

/**
 * Dedicated, Wallpaper-ONLY persistent browser Cache API store.
 * - Strictly isolated in bucket `alatext-wallpapers-v1` (never caches HTML, JS, API,
 *   chat photos, stickers, voice notes, or avatars).
 * - Hard 120 MB LRU budget with exact byte tracking via `Blob.size`.
 * - Keyed by exact URL so new uploads / partner-synced URLs always fetch fresh
 *   with zero stale wallpapers.
 * - Protected from deletion in `public/sw.js` activate handler.
 */

export const WALLPAPER_CACHE_NAME = "alatext-wallpapers-v1";
const META_STORAGE_KEY = "@alatext_wallpaper_cache_meta_v1";
const MAX_WALLPAPER_CACHE_BYTES = 120 * 1024 * 1024; // 120 MB

type CacheMetaEntry = {
  bytes: number;
  lastUsed: number;
};

type CacheMetaMap = Record<string, CacheMetaEntry>;

const objectUrlMap = new Map<string, string>();
const inFlightMap = new Map<string, Promise<string>>();
let metaCache: CacheMetaMap | null = null;
let metaSaveTimer: any = null;
let reconciledOnce = false;

function isWebCacheSupported(): boolean {
  return (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    typeof caches !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  );
}

export function isCacheableWallpaperUrl(url: string): boolean {
  if (!url || typeof url !== "string") return false;
  return url.startsWith("https://") || url.startsWith("http://");
}

/**
 * Shrink default Unsplash `w=1600` wallpapers on phones to crisp retina `w=1080` WebP.
 * Never mutates user/partner URLs stored in Supabase or custom R2 URLs.
 */
export function getOptimizedWallpaperUrl(rawUrl: string): string {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  if (Platform.OS !== "web" || typeof window === "undefined") return rawUrl;
  try {
    if (rawUrl.includes("images.unsplash.com/")) {
      const u = new URL(rawUrl);
      const isMobile = window.innerWidth < 768;
      if (isMobile) {
        const w = Number(u.searchParams.get("w") || "0");
        if (!w || w > 1080) u.searchParams.set("w", "1080");
        if (!u.searchParams.has("fm")) u.searchParams.set("fm", "webp");
        const q = Number(u.searchParams.get("q") || "0");
        if (!q || q > 80) u.searchParams.set("q", "78");
        return u.toString();
      }
    }
  } catch {}
  return rawUrl;
}

function loadMeta(): CacheMetaMap {
  if (metaCache) return metaCache;
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        metaCache = parsed as CacheMetaMap;
        return metaCache;
      }
    }
  } catch {}
  metaCache = {};
  return metaCache;
}

function scheduleSaveMeta(): void {
  if (typeof window === "undefined" || metaSaveTimer) return;
  metaSaveTimer = setTimeout(() => {
    metaSaveTimer = null;
    try {
      if (metaCache) {
        window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(metaCache));
      }
    } catch {}
  }, 400);
}

function touchMeta(url: string, bytes?: number): void {
  const meta = loadMeta();
  const existing = meta[url];
  meta[url] = {
    bytes: typeof bytes === "number" && bytes > 0 ? bytes : (existing?.bytes || 0),
    lastUsed: Date.now(),
  };
  scheduleSaveMeta();
}

async function reconcileMetaWithCache(cache: Cache): Promise<void> {
  if (reconciledOnce) return;
  reconciledOnce = true;
  try {
    const keys = await cache.keys();
    const presentUrls = new Set(keys.map((req) => req.url));
    const meta = loadMeta();
    let changed = false;

    for (const url of Object.keys(meta)) {
      if (!presentUrls.has(url)) {
        delete meta[url];
        changed = true;
      }
    }

    for (const req of keys) {
      if (!meta[req.url]) {
        try {
          const match = await cache.match(req);
          const cl = Number(match?.headers?.get("content-length") || "0");
          meta[req.url] = {
            bytes: cl > 0 ? cl : 0,
            lastUsed: Date.now() - 1000,
          };
          changed = true;
        } catch {}
      }
    }

    if (changed) scheduleSaveMeta();
  } catch {}
}

async function evictIfNeeded(
  cache: Cache,
  protectedUrl: string,
  extraBytes = 0
): Promise<void> {
  const meta = loadMeta();
  const entries = Object.entries(meta);
  let totalBytes = entries.reduce((sum, [, info]) => sum + (info.bytes || 0), 0) + extraBytes;

  if (totalBytes <= MAX_WALLPAPER_CACHE_BYTES) return;

  // Evict least-recently-used entries first, never evicting the URL currently being saved
  entries.sort((a, b) => (a[1].lastUsed || 0) - (b[1].lastUsed || 0));

  for (const [url, info] of entries) {
    if (totalBytes <= MAX_WALLPAPER_CACHE_BYTES) break;
    if (url === protectedUrl) continue;
    try {
      await cache.delete(url);
    } catch {}
    delete meta[url];
    const objUrl = objectUrlMap.get(url);
    if (objUrl) {
      objectUrlMap.delete(url);
      // Delay revocation slightly so any active cross-fade finishes cleanly
      setTimeout(() => {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {}
      }, 10000);
    }
    totalBytes -= info.bytes || 0;
  }
  scheduleSaveMeta();
}

/** Synchronous in-memory lookup so already-loaded wallpapers render with zero flash. */
export function getCachedWallpaperSync(rawUrl: string): string | null {
  if (!isWebCacheSupported() || !isCacheableWallpaperUrl(rawUrl)) return null;
  const fetchUrl = getOptimizedWallpaperUrl(rawUrl);
  return objectUrlMap.get(fetchUrl) || null;
}

/**
 * Returns a local `blob:` URL from the 120 MB wallpaper-only Cache API store if present,
 * otherwise fetches once over CORS, stores it (with LRU eviction), and returns the `blob:` URL.
 * Falls back gracefully to `fetchUrl` if CORS or storage is unavailable.
 */
export async function getCachedWallpaperUrl(rawUrl: string): Promise<string> {
  if (!rawUrl) return "";
  const fetchUrl = getOptimizedWallpaperUrl(rawUrl);
  if (!isWebCacheSupported() || !isCacheableWallpaperUrl(fetchUrl)) {
    return fetchUrl;
  }

  const memHit = objectUrlMap.get(fetchUrl);
  if (memHit) {
    touchMeta(fetchUrl);
    return memHit;
  }

  const existingPromise = inFlightMap.get(fetchUrl);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<string> => {
    try {
      const cache = await caches.open(WALLPAPER_CACHE_NAME);
      await reconcileMetaWithCache(cache);

      // 1. Persistent Cache API hit (0 network bytes!)
      const cachedResp = await cache.match(fetchUrl);
      if (cachedResp && cachedResp.ok) {
        const blob = await cachedResp.blob();
        if (blob.size > 0) {
          const objUrl = URL.createObjectURL(blob);
          objectUrlMap.set(fetchUrl, objUrl);
          touchMeta(fetchUrl, blob.size);
          return objUrl;
        }
        await cache.delete(fetchUrl).catch(() => {});
      }

      // 2. Cache miss: fetch over CORS once so we know exact byte size
      const netResp = await fetch(fetchUrl, { mode: "cors", credentials: "omit" });
      if (!netResp.ok || netResp.type === "opaque") {
        return fetchUrl;
      }

      const contentType = (netResp.headers.get("content-type") || "").toLowerCase();
      if (contentType && !contentType.startsWith("image/")) {
        return fetchUrl;
      }

      const blob = await netResp.blob();
      if (!blob || blob.size === 0) return fetchUrl;

      // Never store a single wallpaper larger than the entire 120 MB cap
      if (blob.size <= MAX_WALLPAPER_CACHE_BYTES) {
        await evictIfNeeded(cache, fetchUrl, blob.size);
        const toStore = new Response(blob, {
          status: 200,
          headers: {
            "Content-Type": blob.type || contentType || "image/jpeg",
            "Content-Length": String(blob.size),
          },
        });
        try {
          await cache.put(fetchUrl, toStore);
          touchMeta(fetchUrl, blob.size);
        } catch {
          // Retry once after aggressive LRU trim (e.g. QuotaExceededError on mobile)
          try {
            await evictIfNeeded(cache, fetchUrl, blob.size + 25 * 1024 * 1024);
            await cache.put(
              fetchUrl,
              new Response(blob, {
                status: 200,
                headers: {
                  "Content-Type": blob.type || contentType || "image/jpeg",
                  "Content-Length": String(blob.size),
                },
              })
            );
            touchMeta(fetchUrl, blob.size);
          } catch {}
        }
      }

      const objUrl = URL.createObjectURL(blob);
      objectUrlMap.set(fetchUrl, objUrl);
      return objUrl;
    } catch {
      // Non-CORS custom third-party URLs or offline errors fall back cleanly
      return fetchUrl;
    } finally {
      inFlightMap.delete(fetchUrl);
    }
  })();

  inFlightMap.set(fetchUrl, task);
  return task;
}

/** Optional explicit removal helper when a user deletes a custom wallpaper URL. */
export async function removeCachedWallpaper(rawUrl: string): Promise<void> {
  if (!isWebCacheSupported() || !rawUrl) return;
  const fetchUrl = getOptimizedWallpaperUrl(rawUrl);
  try {
    const cache = await caches.open(WALLPAPER_CACHE_NAME);
    await cache.delete(fetchUrl);
  } catch {}
  const meta = loadMeta();
  if (meta[fetchUrl]) {
    delete meta[fetchUrl];
    scheduleSaveMeta();
  }
  const objUrl = objectUrlMap.get(fetchUrl);
  if (objUrl) {
    objectUrlMap.delete(fetchUrl);
    setTimeout(() => {
      try {
        URL.revokeObjectURL(objUrl);
      } catch {}
    }, 5000);
  }
}

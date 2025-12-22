interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

export type CacheResult<T> =
  | { status: "hit"; data: T }
  | { status: "stale"; data: T }
  | { status: "pending" };

const FRESH_TTL = 30 * 1000; // 30 秒新鲜期
const STALE_TTL = 5 * 60 * 1000; // 5 分钟旧数据有效期

const cache = new Map<string, CacheEntry<unknown>>();
const pendingRefresh = new Map<string, Promise<unknown>>();

export function getCachedDataAsync<T>(
  key: string,
  fetcher: () => Promise<T>
): CacheResult<T> {
  const now = Date.now();
  const cached = cache.get(key) as CacheEntry<T> | undefined;

  // 有缓存且在新鲜期内，直接返回
  if (cached && now - cached.timestamp < FRESH_TTL) {
    console.log(`[Cache] ${key}: 命中新鲜缓存`);
    return { status: "hit", data: cached.data };
  }

  // 有缓存但已过新鲜期，在旧数据有效期内
  if (cached && now - cached.timestamp < STALE_TTL) {
    console.log(`[Cache] ${key}: 返回旧缓存，后台刷新`);
    triggerRefresh(key, fetcher);
    return { status: "stale", data: cached.data };
  }

  // 无缓存或已完全过期，触发异步获取，返回 pending
  console.log(`[Cache] ${key}: 无有效缓存，异步获取中`);
  triggerRefresh(key, fetcher);
  return { status: "pending" };
}

function triggerRefresh<T>(key: string, fetcher: () => Promise<T>): void {
  if (pendingRefresh.has(key)) return;

  const refreshPromise = fetcher()
    .then((data) => {
      cache.set(key, { data, timestamp: Date.now() });
      console.log(`[Cache] ${key}: 刷新完成`);
      return data;
    })
    .catch((error) => {
      console.error(`[Cache] ${key}: 刷新失败`, error);
      throw error;
    })
    .finally(() => {
      pendingRefresh.delete(key);
    });

  pendingRefresh.set(key, refreshPromise);
}

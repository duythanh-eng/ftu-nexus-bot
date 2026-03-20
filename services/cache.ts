// cache.ts — Cache layer cho Firestore reads
// Giảm số lần đọc Firestore từ 5-7 reads/request xuống 0 (cache hit).
// TTL mặc định: 5 phút. Admin save → gọi clearAllCache() → data mới có hiệu lực ngay.

const DEFAULT_TTL = 5 * 60 * 1000; // 5 phút

interface CacheEntry<T> {
  data: T;
  expireAt: number;
}

const _store = new Map<string, CacheEntry<any>>();

export const CacheService = {
  // Lấy data từ cache. Trả null nếu chưa có hoặc đã hết hạn.
  get: <T>(key: string): T | null => {
    const entry = _store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expireAt) {
      _store.delete(key);
      return null;
    }
    return entry.data as T;
  },

  // Lưu data vào cache với TTL (mặc định 5 phút).
  set: <T>(key: string, data: T, ttl: number = DEFAULT_TTL): void => {
    _store.set(key, {
      data,
      expireAt: Date.now() + ttl,
    });
  },

  // Xóa 1 key cụ thể
  delete: (key: string): void => {
    _store.delete(key);
  },

  // Xóa tất cả cache — gọi khi admin save config/knowledge/units
  clearAll: (): void => {
    _store.clear();
    console.log('[NEXUS Cache] Cleared all cache');
  },

  // Xóa cache theo prefix — ví dụ clearByPrefix('knowledge') xóa tất cả knowledge cache
  clearByPrefix: (prefix: string): void => {
    const keysToDelete: string[] = [];
    _store.forEach((_, key) => {
      if (key.startsWith(prefix)) keysToDelete.push(key);
    });
    keysToDelete.forEach(k => _store.delete(k));
    if (keysToDelete.length > 0) {
      console.log(`[NEXUS Cache] Cleared ${keysToDelete.length} entries with prefix "${prefix}"`);
    }
  },

  // Helper: Lấy từ cache, nếu miss thì gọi fetcher rồi cache kết quả
  getOrFetch: async <T>(key: string, fetcher: () => Promise<T>, ttl: number = DEFAULT_TTL): Promise<T> => {
    const cached = CacheService.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const data = await fetcher();
    CacheService.set(key, data, ttl);
    return data;
  },
};

export default CacheService;

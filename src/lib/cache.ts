// free signals: https://194-242-56-10.sslip.io/m/gh
// 轻量内存缓存（用于交易日历等低频变化数据）
const cache = new Map<string, { value: unknown; timestamp: number }>()

export function getCached<T>(key: string, ttlMs: number): T | null {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() - entry.timestamp > ttlMs) {
    cache.delete(key)
    return null
  }
  return entry.value as T
}

export function setCache<T>(key: string, value: T): void {
  cache.set(key, { value, timestamp: Date.now() })
}

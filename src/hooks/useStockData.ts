import { useState, useEffect, useCallback, useRef } from 'react'
import { getStockPrices } from '@/services/api'
import type { StockPrice } from '@/services/api'

export function useStockData(thscodes: string[], autoRefresh = true, refreshInterval = 5000) {
  const [data, setData] = useState<StockPrice[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const hasDataRef = useRef(false)

  // 用稳定字符串 key 作为依赖，避免调用方传入内联数组（如 [thscode]）
  // 导致 fetchData 引用每次渲染都变化，进而反复重建定时器 / 触发冗余请求
  const codesKey = thscodes.join(',')

  const fetchData = useCallback(async () => {
    if (!codesKey) {
      setData([])
      setInitialLoading(false)
      return
    }

    // 取消上一次未完成的请求
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    if (!hasDataRef.current) {
      setInitialLoading(true)
    } else {
      setRefreshing(true)
    }
    setError(null)

    try {
      const result = await getStockPrices(codesKey, undefined, undefined, controller.signal)
      if (!controller.signal.aborted) {
        setData(result)
        setLastUpdated(new Date())
        hasDataRef.current = true
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Failed to fetch stock data')
      }
    } finally {
      if (!controller.signal.aborted) {
        setInitialLoading(false)
        setRefreshing(false)
      }
    }
  }, [codesKey])

  // 初始加载
  useEffect(() => {
    fetchData()
    return () => {
      abortRef.current?.abort()
    }
  }, [fetchData])

  // 自动刷新
  useEffect(() => {
    if (!autoRefresh || !codesKey) return

    const interval = setInterval(fetchData, refreshInterval)
    return () => clearInterval(interval)
  }, [autoRefresh, refreshInterval, fetchData, codesKey])

  const refresh = useCallback(() => {
    fetchData()
  }, [fetchData])

  return { data, initialLoading, refreshing, error, lastUpdated, refresh }
}

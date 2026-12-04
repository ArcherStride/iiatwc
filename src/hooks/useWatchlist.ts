import { useState, useEffect, useCallback } from 'react'

export interface WatchlistStock {
  thscode: string
  name: string
}

const STORAGE_KEY = 'a-share-watchlist'

export function useWatchlist() {
  const [stocks, setStocks] = useState<WatchlistStock[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })

  // 持久化存储
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stocks))
    } catch {
      // Storage full or unavailable
    }
  }, [stocks])

  const addStock = useCallback((stock: WatchlistStock) => {
    setStocks(prev => {
      if (prev.some(s => s.thscode === stock.thscode)) {
        return prev
      }
      return [...prev, stock]
    })
  }, [])

  const removeStock = useCallback((thscode: string) => {
    setStocks(prev => prev.filter(s => s.thscode !== thscode))
  }, [])

  const hasStock = useCallback((thscode: string) => {
    return stocks.some(s => s.thscode === thscode)
  }, [stocks])

  return { stocks, addStock, removeStock, hasStock }
}
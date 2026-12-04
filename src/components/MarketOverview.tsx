import { useState, useEffect, useMemo } from 'react'
import { getIndexPrices, searchTickers } from '@/services/api'
import { cn } from '@/lib/utils'

const INDICES = [
  { name: '上证指数', query: '上证指数' },
  { name: '深证成指', query: '深证成指' },
  { name: '创业板指', query: '创业板指' },
]

interface MarketOverviewProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

export function MarketOverview({ onSelect }: MarketOverviewProps) {
  const [codeMap, setCodeMap] = useState<Map<string, string>>(new Map())
  const [data, setData] = useState<Map<string, { last_price?: number; price_change_ratio_pct?: number }>>(new Map())
  const [loading, setLoading] = useState(true)

  // 获取指数 thscode，限定指数类型避免同名股票或基金干扰
  useEffect(() => {
    let cancelled = false
    async function resolveCodes() {
      try {
        const results = await Promise.all(
          INDICES.map(idx => searchTickers(idx.query, undefined, 'a-share-index', 3))
        )
        if (cancelled) return
        const map = new Map<string, string>()
        INDICES.forEach((idx, i) => {
          const list = results[i]
          const exact = list.find(r => r.name === idx.name)
          const code = (exact ?? list[0])?.thscode
          if (code) map.set(idx.name, code)
        })
        setCodeMap(map)
      } catch {
        // 静默失败
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    resolveCodes()
    return () => { cancelled = true }
  }, [])

  // 轮询指数行情
  const codesKey = useMemo(() => [...codeMap.values()].join(','), [codeMap])

  useEffect(() => {
    if (!codesKey) return
    let cancelled = false

    async function fetchPrices() {
      try {
        const prices = await getIndexPrices(codesKey.split(','))
        if (cancelled) return
        const map = new Map<string, { last_price?: number; price_change_ratio_pct?: number }>()
        prices.forEach(p => {
          map.set(p.thscode, { last_price: p.last_price, price_change_ratio_pct: p.price_change_ratio_pct })
        })
        setData(map)
      } catch {
        // 静默失败
      }
    }

    fetchPrices()
    const interval = setInterval(fetchPrices, 10000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [codesKey])

  const indexItems = useMemo(() => {
    return INDICES.map(idx => {
      const code = codeMap.get(idx.name)
      const d = code ? data.get(code) : null
      return { thscode: code, name: idx.name, last_price: d?.last_price, change_pct: d?.price_change_ratio_pct }
    })
  }, [codeMap, data])

  if (loading) return null

  return (
    <div className="flex items-center gap-4 px-4 py-1.5 border-b bg-card/50 overflow-x-auto">
      {indexItems.map(item => {
        const isUp = (item.change_pct ?? 0) > 0
        const isDown = (item.change_pct ?? 0) < 0
        const clickable = !!(item.thscode && onSelect)
        return (
          <button
            key={item.name}
            onClick={() => item.thscode && onSelect?.({ thscode: item.thscode, name: item.name })}
            disabled={!clickable}
            className={cn(
              'flex items-center gap-2 whitespace-nowrap rounded px-1.5 py-0.5 transition-colors',
              clickable && 'hover:bg-muted cursor-pointer'
            )}
          >
            <span className="text-xs text-muted-foreground">{item.name}</span>
            <span className="text-xs font-mono font-medium">
              {item.last_price != null ? item.last_price.toFixed(2) : '-'}
            </span>
            <span className={cn(
              'text-xs font-mono',
              isUp ? 'text-up' : isDown ? 'text-down' : 'text-muted-foreground'
            )}>
              {item.change_pct != null ? `${item.change_pct > 0 ? '+' : ''}${item.change_pct.toFixed(2)}%` : '-'}
            </span>
          </button>
        )
      })}
    </div>
  )
}

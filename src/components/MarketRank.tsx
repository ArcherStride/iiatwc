// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback, useRef } from 'react'
import { getStockPrices, getTickerList } from '@/services/api'
import type { StockPrice } from '@/services/api'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatNumber, formatTurnover } from '@/lib/format'

interface MarketRankProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

type SortKey = 'change_pct' | 'turnover' | 'volume'

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'change_pct', label: '涨跌幅' },
  { key: 'turnover', label: '成交额' },
  { key: 'volume', label: '成交量' },
]

function sortValue(stock: StockPrice, key: SortKey): number {
  switch (key) {
    case 'change_pct': return stock.price_change_ratio_pct ?? 0
    case 'turnover': return stock.turnover ?? 0
    case 'volume': return stock.volume ?? 0
  }
}

export function MarketRank({ onSelect }: MarketRankProps) {
  const [sortKey, setSortKey] = useState<SortKey>('change_pct')
  const [desc, setDesc] = useState(true)
  const [data, setData] = useState<StockPrice[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const offsetRef = useRef(0)
  const pageSize = 100

  const fetchRank = useCallback(async (reset = false) => {
    if (reset) {
      offsetRef.current = 0
      setData([])
    }
    setLoading(true)
    setError(null)
    try {
      const offset = offsetRef.current
      const allStocks = await getTickerList('a-share', 500, offset)
      const nameMap = new Map(allStocks.map(s => [s.thscode, s.name]))
      const codes = allStocks.map(s => s.thscode).join(',')
      const prices = await getStockPrices(codes, 500, offset)

      const enriched = prices.map(p => ({
        ...p,
        name: p.name || nameMap.get(p.thscode) || p.ticker || p.thscode,
      }))

      const sorted = enriched
        .filter(p => sortValue(p, sortKey) !== 0)
        .sort((a, b) => desc
          ? sortValue(b, sortKey) - sortValue(a, sortKey)
          : sortValue(a, sortKey) - sortValue(b, sortKey)
        )
        .slice(0, pageSize)

      setData(prev => reset ? sorted : [...prev, ...sorted])
      offsetRef.current += pageSize
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取排行数据失败')
    } finally {
      setLoading(false)
    }
  }, [sortKey, desc])

  // 切换排序时重置
  useEffect(() => {
    fetchRank(true)
  }, [fetchRank])

  const handleLoadMore = () => fetchRank(false)
  const handleRefresh = () => fetchRank(true)

  return (
    <div className="space-y-4">
      {/* 排序控制 */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {SORT_OPTIONS.map(opt => (
            <Button
              key={opt.key}
              variant={sortKey === opt.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => {
                if (sortKey === opt.key) {
                  setDesc(prev => !prev)
                } else {
                  setSortKey(opt.key)
                  setDesc(true)
                }
              }}
            >
              {opt.label}
              {sortKey === opt.key && (desc ? ' ↓' : ' ↑')}
            </Button>
          ))}
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : '刷新'}
        </Button>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={handleRefresh}>重试</Button>
        </div>
      )}

      {/* 排行表格 */}
      <div className="bg-card rounded-lg border overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">排名</TableHead>
              <TableHead>代码/名称</TableHead>
              <TableHead className="text-right">最新价</TableHead>
              <TableHead className="text-right">涨跌幅</TableHead>
              <TableHead className="text-right hidden md:table-cell">涨跌额</TableHead>
              <TableHead className="text-right hidden lg:table-cell">成交量</TableHead>
              <TableHead className="text-right hidden lg:table-cell">成交额</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 && !loading && !error ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              data.map((stock, index) => {
                const changePercent = stock.price_change_ratio_pct ?? 0
                const isUp = changePercent > 0
                const isDown = changePercent < 0

                return (
                  <TableRow
                    key={stock.thscode}
                    className={onSelect ? 'cursor-pointer hover:bg-muted/50' : ''}
                    onClick={() => onSelect && stock.name && onSelect({ thscode: stock.thscode, name: stock.name })}
                  >
                    <TableCell>
                      <span className={cn(
                        'inline-flex items-center justify-center w-6 h-6 rounded text-xs font-medium',
                        index === 0 ? 'bg-up text-white' :
                        index === 1 ? 'bg-up/80 text-white' :
                        index === 2 ? 'bg-up/60 text-white' :
                        'bg-muted text-muted-foreground'
                      )}>
                        {index + 1}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium">{stock.name}</p>
                        <p className="text-xs text-muted-foreground">{stock.thscode}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {stock.last_price != null ? stock.last_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell className={`text-right font-mono font-medium ${isUp ? 'text-up' : isDown ? 'text-down' : ''}`}>
                      {stock.price_change_ratio_pct != null ? `${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%` : '-'}
                    </TableCell>
                    <TableCell className={`text-right font-mono ${isUp ? 'text-up' : isDown ? 'text-down' : ''}`}>
                      {stock.price_change != null ? `${changePercent > 0 ? '+' : ''}${stock.price_change.toFixed(2)}` : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden lg:table-cell">
                      {stock.volume != null ? formatNumber(stock.volume) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden lg:table-cell">
                      {stock.turnover != null ? formatTurnover(stock.turnover) : '-'}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* 加载更多 */}
      {data.length > 0 && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={handleLoadMore}
            disabled={loading}
          >
            {loading ? '加载中...' : '加载更多'}
          </Button>
        </div>
      )}
    </div>
  )
}

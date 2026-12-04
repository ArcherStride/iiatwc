import { useState, useEffect, useCallback, useRef } from 'react'
import { getHotStockList, getSkyrocketList, getStockPrices } from '@/services/api'
import type { HotListItem, HotPeriod, StockPrice } from '@/services/api'
import { useTradingHours } from '@/hooks/useTradingHours'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTurnover } from '@/lib/format'

interface HotListProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

type ListType = 'hot' | 'skyrocket'

const LIST_TABS: { key: ListType; label: string }[] = [
  { key: 'hot', label: '热股榜' },
  { key: 'skyrocket', label: '飙升榜' },
]

const POLL_INTERVAL = 30000

interface HotRow extends HotListItem {
  last_price?: number
  price_change_ratio_pct?: number
  turnover?: number
}

function formatHeat(heat: string): string {
  const num = parseFloat(heat)
  if (Number.isNaN(num)) return heat
  if (num >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (num >= 10000) return `${(num / 10000).toFixed(2)}万`
  return num.toFixed(0)
}

export function HotList({ onSelect }: HotListProps) {
  const { shouldPoll } = useTradingHours()
  const [listType, setListType] = useState<ListType>('hot')
  const [period, setPeriod] = useState<HotPeriod>('day')
  const [rows, setRows] = useState<HotRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const fetchAll = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const items = listType === 'hot'
        ? await getHotStockList(period, controller.signal)
        : await getSkyrocketList(period, controller.signal)
      if (controller.signal.aborted) return
      // 合并实时行情
      let priceMap: Record<string, StockPrice> = {}
      if (items.length > 0) {
        const prices = await getStockPrices(
          items.map(i => i.thscode).join(','),
          undefined,
          undefined,
          controller.signal
        )
        if (controller.signal.aborted) return
        prices.forEach(p => { priceMap[p.thscode] = p })
      }
      const merged: HotRow[] = items.map(i => {
        const p = priceMap[i.thscode]
        return {
          ...i,
          last_price: p?.last_price,
          price_change_ratio_pct: p?.price_change_ratio_pct,
          turnover: p?.turnover,
        }
      })
      setRows(merged)
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : '获取热榜失败')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [listType, period])

  useEffect(() => {
    fetchAll()
    return () => abortRef.current?.abort()
  }, [fetchAll])

  // 盘中轮询
  useEffect(() => {
    if (!shouldPoll || rows.length === 0) return
    const interval = setInterval(fetchAll, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [shouldPoll, rows.length, fetchAll])

  return (
    <div className="space-y-4">
      {/* 榜单类型 + 周期切换 */}
      <div className="flex items-center gap-2 flex-wrap">
        {LIST_TABS.map(t => (
          <Button
            key={t.key}
            variant={listType === t.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setListType(t.key)}
          >
            {t.label}
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant={period === 'day' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('day')}
          >
            日榜
          </Button>
          <Button
            variant={period === 'hour' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod('hour')}
          >
            小时榜
          </Button>
        </div>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={fetchAll}>重试</Button>
        </div>
      )}

      {/* 热榜表格 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">排名</TableHead>
              <TableHead>名称/代码</TableHead>
              <TableHead className="text-center">趋势</TableHead>
              <TableHead className="text-right">热度</TableHead>
              <TableHead className="text-right hidden sm:table-cell">最新价</TableHead>
              <TableHead className="text-right hidden md:table-cell">涨跌幅</TableHead>
              <TableHead className="text-right hidden lg:table-cell">成交额</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && !loading && !error ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  暂无热榜数据
                </TableCell>
              </TableRow>
            ) : (
              rows.map(row => {
                const change = row.price_change_ratio_pct ?? 0
                const isUp = change > 0
                const isDown = change < 0
                return (
                  <TableRow
                    key={row.thscode}
                    className={cn(onSelect && 'cursor-pointer hover:bg-muted/50')}
                    onClick={() => onSelect && onSelect({ thscode: row.thscode, name: row.name })}
                  >
                    <TableCell>
                      <span className={cn(
                        'inline-flex items-center justify-center w-6 h-6 rounded text-xs font-medium',
                        row.rank === 1 ? 'bg-up text-white' :
                        row.rank === 2 ? 'bg-up/80 text-white' :
                        row.rank === 3 ? 'bg-up/60 text-white' :
                        'bg-muted text-muted-foreground'
                      )}>
                        {row.rank}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.ticker}</p>
                    </TableCell>
                    <TableCell className="text-center">
                      <TrendIcon trend={row.rank_trend} change={row.rank_change} />
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatHeat(row.heat)}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden sm:table-cell">
                      {row.last_price != null ? row.last_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-mono hidden md:table-cell',
                        isUp ? 'text-up' : isDown ? 'text-down' : 'text-muted-foreground'
                      )}
                    >
                      {row.price_change_ratio_pct != null
                        ? `${change > 0 ? '+' : ''}${change.toFixed(2)}%`
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden lg:table-cell">
                      {row.turnover != null ? formatTurnover(row.turnover) : '-'}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {loading && rows.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}

function TrendIcon({ trend, change }: { trend: string; change: number | null }) {
  if (trend === 'up') {
    return (
      <span className="inline-flex items-center gap-1 text-up text-xs font-mono">
        <TrendingUp className="h-3.5 w-3.5" />
        {change != null ? `+${change}` : ''}
      </span>
    )
  }
  if (trend === 'down') {
    return (
      <span className="inline-flex items-center gap-1 text-down text-xs font-mono">
        <TrendingDown className="h-3.5 w-3.5" />
        {change != null ? `${change}` : ''}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground text-xs">
      <Minus className="h-3.5 w-3.5" />
      持平
    </span>
  )
}

// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback, useRef } from 'react'
import { getIndexConstituents, getStockPrices } from '@/services/api'
import type { IndexConstituent, StockPrice } from '@/services/api'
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
import { Loader2, ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTurnover, formatVolume } from '@/lib/format'

interface SectorConstituentsProps {
  indexThscode: string
  indexName: string
  onBack: () => void
  onSelect?: (stock: { thscode: string; name: string }) => void
}

const POLL_INTERVAL = 30000

interface ConstituentRow extends IndexConstituent {
  last_price?: number
  price_change_ratio_pct?: number
  turnover?: number
  volume?: number
}

export function SectorConstituents({
  indexThscode,
  indexName,
  onBack,
  onSelect,
}: SectorConstituentsProps) {
  const { shouldPoll } = useTradingHours()
  const [rows, setRows] = useState<ConstituentRow[]>([])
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
      const constituents = await getIndexConstituents(indexThscode, controller.signal)
      if (controller.signal.aborted) return
      // 合并实时行情
      let priceMap: Record<string, StockPrice> = {}
      if (constituents.length > 0) {
        const prices = await getStockPrices(
          constituents.map(c => c.thscode).join(','),
          undefined,
          undefined,
          controller.signal
        )
        if (controller.signal.aborted) return
        prices.forEach(p => { priceMap[p.thscode] = p })
      }
      const merged: ConstituentRow[] = constituents.map(c => {
        const p = priceMap[c.thscode]
        return {
          ...c,
          last_price: p?.last_price,
          price_change_ratio_pct: p?.price_change_ratio_pct,
          turnover: p?.turnover,
          volume: p?.volume,
        }
      })
      // 按涨跌幅降序
      merged.sort((a, b) => (b.price_change_ratio_pct ?? 0) - (a.price_change_ratio_pct ?? 0))
      setRows(merged)
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : '获取成分股失败')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [indexThscode])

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
      {/* 头部 */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          返回板块
        </Button>
        <div>
          <h3 className="text-lg font-semibold">{indexName}</h3>
          <p className="text-xs text-muted-foreground">
            {indexThscode} · 共 {rows.length} 只成分股
          </p>
        </div>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={fetchAll}>重试</Button>
        </div>
      )}

      {/* 成分股表格 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>名称/代码</TableHead>
              <TableHead className="text-right">最新价</TableHead>
              <TableHead className="text-right">涨跌幅</TableHead>
              <TableHead className="text-right hidden sm:table-cell">成交量</TableHead>
              <TableHead className="text-right hidden md:table-cell">成交额</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && !loading && !error ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  暂无成分股数据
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
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.ticker}</p>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {row.last_price != null ? row.last_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell
                      className={cn(
                        'text-right font-mono',
                        isUp ? 'text-up' : isDown ? 'text-down' : 'text-muted-foreground'
                      )}
                    >
                      {change > 0 ? '+' : ''}{change.toFixed(2)}%
                    </TableCell>
                    <TableCell className="text-right font-mono hidden sm:table-cell">
                      {row.volume != null ? formatVolume(row.volume) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden md:table-cell">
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

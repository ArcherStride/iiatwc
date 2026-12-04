// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback, useRef } from 'react'
import { getLimitUpPool } from '@/services/api'
import type { LimitUpItem } from '@/services/api'
import { useTradingHours } from '@/hooks/useTradingHours'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Loader2, Flame } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTurnover } from '@/lib/format'

interface LimitUpPoolProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

const POLL_INTERVAL = 30000

export function LimitUpPool({ onSelect }: LimitUpPoolProps) {
  const { shouldPoll } = useTradingHours()
  const [data, setData] = useState<LimitUpItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const todayStr = new Date().toISOString().slice(0, 10)

  const fetchData = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const items = await getLimitUpPool(todayStr, controller.signal)
      if (!controller.signal.aborted) {
        setData(items)
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : '获取涨停池失败')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [todayStr])

  useEffect(() => {
    fetchData()
    return () => abortRef.current?.abort()
  }, [fetchData])

  // 盘中轮询
  useEffect(() => {
    if (!shouldPoll) return
    const interval = setInterval(fetchData, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [shouldPoll, fetchData])

  // 统计
  const stats = {
    total: data.length,
    maxContinue: data.reduce((max, d) => Math.max(max, d.continue_day_cnt), 0),
    firstBoard: data.filter(d => d.continue_day_cnt === 1).length,
    multiBoard: data.filter(d => d.continue_day_cnt > 1).length,
  }

  return (
    <div className="space-y-4">
      {/* 统计卡 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="涨停家数" value={String(stats.total)} accent="text-up" />
        <StatCard label="最高连板" value={stats.maxContinue > 0 ? `${stats.maxContinue}连板` : '-'} accent="text-up" />
        <StatCard label="首板" value={String(stats.firstBoard)} />
        <StatCard label="连板" value={String(stats.multiBoard)} />
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={fetchData}>重试</Button>
        </div>
      )}

      {/* 涨停池表格 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">排名</TableHead>
              <TableHead>名称/代码</TableHead>
              <TableHead className="text-right">最新价</TableHead>
              <TableHead className="text-right">涨跌幅</TableHead>
              <TableHead className="text-center">连板</TableHead>
              <TableHead className="text-center hidden md:table-cell">封板时间</TableHead>
              <TableHead className="text-right hidden lg:table-cell">封单额</TableHead>
              <TableHead className="hidden xl:table-cell">涨停原因</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 && !loading && !error ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                  今日暂无涨停股票
                </TableCell>
              </TableRow>
            ) : (
              data.map((stock, index) => (
                <TableRow
                  key={stock.thscode}
                  className={cn(onSelect && 'cursor-pointer hover:bg-muted/50')}
                  onClick={() => onSelect && onSelect({ thscode: stock.thscode, name: stock.name })}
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
                    <div className="flex items-center gap-2">
                      <div>
                        <p className="font-medium flex items-center gap-1">
                          {stock.name}
                          {stock.is_st && <Badge variant="outline" className="text-xs">ST</Badge>}
                          {stock.is_new && <Badge variant="outline" className="text-xs">次新</Badge>}
                        </p>
                        <p className="text-xs text-muted-foreground">{stock.ticker}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {stock.last_price.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right font-mono text-up">
                    +{stock.price_change_ratio_pct.toFixed(2)}%
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge
                      variant={stock.continue_day_cnt > 1 ? 'default' : 'outline'}
                      className={cn(
                        'text-xs',
                        stock.continue_day_cnt > 1 && 'bg-up text-white'
                      )}
                    >
                      {stock.continue_day_text}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center font-mono hidden md:table-cell">
                    {stock.limit_up_time}
                  </TableCell>
                  <TableCell className="text-right font-mono hidden lg:table-cell">
                    {formatTurnover(stock.seal_money)}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell">
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {stock.limit_up_reason || '-'}
                    </p>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {loading && data.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="bg-muted/30 rounded-lg p-3">
      <p className="text-xs text-muted-foreground flex items-center gap-1">
        <Flame className="h-3 w-3" />
        {label}
      </p>
      <p className={cn('text-lg font-bold font-mono', accent)}>{value}</p>
    </div>
  )
}

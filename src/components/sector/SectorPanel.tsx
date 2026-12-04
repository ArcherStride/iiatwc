// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback, useRef } from 'react'
import { getIndexCatalog, getIndexPrices } from '@/services/api'
import type { IndexCatalogItem, IndexTag, StockPrice } from '@/services/api'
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
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatTurnover } from '@/lib/format'

interface SectorPanelProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

type SortKey = 'change' | 'turnover'

const TAGS: { key: IndexTag; label: string }[] = [
  { key: 'industry', label: '行业' },
  { key: 'cn_concept', label: '概念' },
  { key: 'region', label: '区域' },
  { key: 'tszs', label: '特色' },
]

const POLL_INTERVAL = 30000
// 单次快照批量上限（避免 URL 过长与限流）
const BATCH_SIZE = 60

interface SectorRow {
  thscode: string
  name: string
  last_price?: number
  price_change_ratio_pct?: number
  turnover?: number
}

export function SectorPanel({ onSelect }: SectorPanelProps) {
  const { shouldPoll } = useTradingHours()
  const [tag, setTag] = useState<IndexTag>('industry')
  const [sortKey, setSortKey] = useState<SortKey>('change')
  const [catalog, setCatalog] = useState<IndexCatalogItem[]>([])
  const [prices, setPrices] = useState<Record<string, StockPrice>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  // 拉取板块目录
  const fetchCatalog = useCallback(async () => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const items = await getIndexCatalog(tag, controller.signal)
      if (!controller.signal.aborted) setCatalog(items)
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : '获取板块列表失败')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [tag])

  // 批量拉取板块行情（分片）
  const fetchPrices = useCallback(async (codes: string[]) => {
    if (codes.length === 0) return
    const controller = new AbortController()
    abortRef.current = controller
    const chunks: string[][] = []
    for (let i = 0; i < codes.length; i += BATCH_SIZE) {
      chunks.push(codes.slice(i, i + BATCH_SIZE))
    }
    const results = await Promise.all(
      chunks.map(chunk => getIndexPrices(chunk, controller.signal))
    )
    if (controller.signal.aborted) return
    const map: Record<string, StockPrice> = {}
    results.flat().forEach(p => { map[p.thscode] = p })
    setPrices(map)
  }, [])

  useEffect(() => {
    fetchCatalog()
    return () => abortRef.current?.abort()
  }, [fetchCatalog])

  useEffect(() => {
    if (catalog.length === 0) return
    fetchPrices(catalog.map(c => c.thscode))
  }, [catalog, fetchPrices])

  // 盘中轮询行情
  useEffect(() => {
    if (!shouldPoll || catalog.length === 0) return
    const interval = setInterval(() => {
      fetchPrices(catalog.map(c => c.thscode))
    }, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [shouldPoll, catalog, fetchPrices])

  // 组装 + 排序
  const rows: SectorRow[] = catalog
    .map(c => {
      const p = prices[c.thscode]
      return {
        thscode: c.thscode,
        name: c.name,
        last_price: p?.last_price,
        price_change_ratio_pct: p?.price_change_ratio_pct,
        turnover: p?.turnover,
      }
    })
    .filter(r => r.price_change_ratio_pct != null)
    .sort((a, b) => {
      if (sortKey === 'change') return (b.price_change_ratio_pct ?? 0) - (a.price_change_ratio_pct ?? 0)
      return (b.turnover ?? 0) - (a.turnover ?? 0)
    })

  // 涨跌统计
  const upCount = rows.filter(r => (r.price_change_ratio_pct ?? 0) > 0).length
  const downCount = rows.filter(r => (r.price_change_ratio_pct ?? 0) < 0).length
  const topGainer = rows[0]

  return (
    <div className="space-y-4">
      {/* 板块分类切换 */}
      <div className="flex items-center gap-2 flex-wrap">
        {TAGS.map(t => (
          <Button
            key={t.key}
            variant={tag === t.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setTag(t.key)}
          >
            {t.label}
          </Button>
        ))}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant={sortKey === 'change' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortKey('change')}
          >
            涨跌幅
          </Button>
          <Button
            variant={sortKey === 'turnover' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortKey('turnover')}
          >
            成交额
          </Button>
        </div>
      </div>

      {/* 统计卡 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-muted/30 rounded-lg p-3">
          <p className="text-xs text-muted-foreground">板块总数</p>
          <p className="text-lg font-bold font-mono">{rows.length}</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3">
          <p className="text-xs text-muted-foreground">上涨</p>
          <p className="text-lg font-bold font-mono text-up">{upCount}</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3">
          <p className="text-xs text-muted-foreground">下跌</p>
          <p className="text-lg font-bold font-mono text-down">{downCount}</p>
        </div>
        <div className="bg-muted/30 rounded-lg p-3">
          <p className="text-xs text-muted-foreground">领涨板块</p>
          <p className="text-lg font-bold truncate">
            {topGainer ? topGainer.name : '-'}
            {topGainer && (
              <span className="text-sm text-up ml-1">
                +{topGainer.price_change_ratio_pct?.toFixed(2)}%
              </span>
            )}
          </p>
        </div>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={fetchCatalog}>重试</Button>
        </div>
      )}

      {/* 板块表格 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">排名</TableHead>
              <TableHead>板块名称</TableHead>
              <TableHead className="text-right">最新点位</TableHead>
              <TableHead className="text-right">涨跌幅</TableHead>
              <TableHead className="text-right hidden sm:table-cell">成交额</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && !loading && !error ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  暂无板块数据
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, index) => {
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
                        index === 0 ? 'bg-up text-white' :
                        index === 1 ? 'bg-up/80 text-white' :
                        index === 2 ? 'bg-up/60 text-white' :
                        'bg-muted text-muted-foreground'
                      )}>
                        {index + 1}
                      </span>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{row.name}</p>
                      <p className="text-xs text-muted-foreground">{row.thscode}</p>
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
                      {row.turnover != null ? formatTurnover(row.turnover) : '-'}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-4">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}

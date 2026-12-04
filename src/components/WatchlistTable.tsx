// free signals: https://194-242-56-10.sslip.io/m/gh
import { useState, useMemo } from 'react'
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
import { X, TrendingUp, TrendingDown, RefreshCw, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatNumber, formatTurnover } from '@/lib/format'
import type { StockPrice } from '@/services/api'
import type { WatchlistStock } from '@/hooks/useWatchlist'

interface WatchlistTableProps {
  stocks: WatchlistStock[]
  dataMap: Map<string, StockPrice>
  initialLoading: boolean
  refreshing: boolean
  error: string | null
  onRemove: (thscode: string) => void
  onRefresh: () => void
  onSelect: (stock: { thscode: string; name: string }) => void
}

type SortField = 'price' | 'change_pct' | 'change' | 'volume' | 'turnover'

function getSortValue(stock: WatchlistStock, dataMap: Map<string, StockPrice>, field: SortField): number {
  const d = dataMap.get(stock.thscode)
  switch (field) {
    case 'price': return d?.last_price ?? 0
    case 'change_pct': return d?.price_change_ratio_pct ?? 0
    case 'change': return d?.price_change ?? 0
    case 'volume': return d?.volume ?? 0
    case 'turnover': return d?.turnover ?? 0
  }
}

export function WatchlistTable({
  stocks,
  dataMap,
  initialLoading,
  refreshing,
  error,
  onRemove,
  onRefresh,
  onSelect,
}: WatchlistTableProps) {
  const [sortField, setSortField] = useState<SortField | null>(null)
  const [sortDesc, setSortDesc] = useState(true)

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDesc(prev => !prev)
    } else {
      setSortField(field)
      setSortDesc(true)
    }
  }

  const sortedStocks = useMemo(() => {
    if (!sortField) return stocks
    return [...stocks].sort((a, b) => {
      const va = getSortValue(a, dataMap, sortField)
      const vb = getSortValue(b, dataMap, sortField)
      return sortDesc ? vb - va : va - vb
    })
  }, [stocks, dataMap, sortField, sortDesc])

  if (stocks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-20 text-muted-foreground">
        <StarIcon className="h-16 w-16 mb-4 opacity-30" />
        <p className="text-lg mb-2">暂无自选股</p>
        <p className="text-sm">点击"添加自选"搜索并添加股票</p>
      </div>
    )
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 inline ml-1 opacity-40" />
    return sortDesc ? <ArrowDown className="h-3 w-3 inline ml-1" /> : <ArrowUp className="h-3 w-3 inline ml-1" />
  }

  return (
    <div className="space-y-4">
      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          title="自选股数"
          value={String(stocks.length)}
          icon={<StarIcon className="h-4 w-4" />}
        />
        {(() => {
          const upCount = stocks.filter(s => {
            const d = dataMap.get(s.thscode)
            return d?.price_change_ratio_pct && d.price_change_ratio_pct > 0
          }).length
          const downCount = stocks.filter(s => {
            const d = dataMap.get(s.thscode)
            return d?.price_change_ratio_pct && d.price_change_ratio_pct < 0
          }).length
          return (
            <>
              <StatCard
                title="上涨"
                value={String(upCount)}
                color="up"
                icon={<TrendingUp className="h-4 w-4" />}
              />
              <StatCard
                title="下跌"
                value={String(downCount)}
                color="down"
                icon={<TrendingDown className="h-4 w-4" />}
              />
            </>
          )
        })()}
        <div className="flex items-center gap-3 bg-card rounded-lg border p-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/20 text-primary">
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">状态</p>
            {error ? (
              <p className="text-xs text-destructive">获取失败</p>
            ) : (
              <p className="text-xs text-up">实时更新中</p>
            )}
          </div>
        </div>
      </div>

      {/* 行情表格 */}
      <div className="bg-card rounded-lg border overflow-hidden overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>代码/名称</TableHead>
              <TableHead className="text-right cursor-pointer select-none" onClick={() => handleSort('price')} role="button" tabIndex={0} aria-sort={sortField === 'price' ? (sortDesc ? 'descending' : 'ascending') : 'none'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort('price') } }}>
                最新价<SortIcon field="price" />
              </TableHead>
              <TableHead className="text-right cursor-pointer select-none" onClick={() => handleSort('change_pct')} role="button" tabIndex={0} aria-sort={sortField === 'change_pct' ? (sortDesc ? 'descending' : 'ascending') : 'none'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort('change_pct') } }}>
                涨跌幅<SortIcon field="change_pct" />
              </TableHead>
              <TableHead className="text-right cursor-pointer select-none" onClick={() => handleSort('change')} role="button" tabIndex={0} aria-sort={sortField === 'change' ? (sortDesc ? 'descending' : 'ascending') : 'none'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort('change') } }}>
                涨跌额<SortIcon field="change" />
              </TableHead>
              <TableHead className="text-right hidden md:table-cell">开盘</TableHead>
              <TableHead className="text-right hidden md:table-cell">最高</TableHead>
              <TableHead className="text-right hidden md:table-cell">最低</TableHead>
              <TableHead className="text-right hidden lg:table-cell cursor-pointer select-none" onClick={() => handleSort('volume')} role="button" tabIndex={0} aria-sort={sortField === 'volume' ? (sortDesc ? 'descending' : 'ascending') : 'none'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort('volume') } }}>
                成交量<SortIcon field="volume" />
              </TableHead>
              <TableHead className="text-right hidden lg:table-cell cursor-pointer select-none" onClick={() => handleSort('turnover')} role="button" tabIndex={0} aria-sort={sortField === 'turnover' ? (sortDesc ? 'descending' : 'ascending') : 'none'} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSort('turnover') } }}>
                成交额<SortIcon field="turnover" />
              </TableHead>
              <TableHead className="text-center">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {initialLoading ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-muted-foreground">
                  加载中...
                </TableCell>
              </TableRow>
            ) : error ? (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-8 text-destructive">
                  {error}
                  <Button variant="ghost" size="sm" onClick={onRefresh} className="ml-4">
                    重试
                  </Button>
                </TableCell>
              </TableRow>
            ) : (
              sortedStocks.map(stock => {
                const data = dataMap.get(stock.thscode)
                const changePercent = data?.price_change_ratio_pct ?? 0
                const isUp = changePercent > 0
                const isDown = changePercent < 0

                return (
                  <TableRow
                    key={stock.thscode}
                    className="group cursor-pointer"
                    onClick={() => onSelect({ thscode: stock.thscode, name: stock.name })}
                    tabIndex={0}
                    aria-label={`查看 ${stock.name} 详情`}
                    onKeyDown={e => {
                      if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                      e.preventDefault()
                      onSelect({ thscode: stock.thscode, name: stock.name })
                    }}
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div>
                          <p className="font-medium">{stock.name}</p>
                          <p className="text-xs text-muted-foreground">{stock.thscode}</p>
                        </div>
                        {isUp && <Badge variant="up" className="text-xs">涨</Badge>}
                        {isDown && <Badge variant="down" className="text-xs">跌</Badge>}
                        {!isUp && !isDown && <Badge variant="outline" className="text-xs">平</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium">
                      {data?.last_price != null ? data.last_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell className={`text-right font-mono ${isUp ? 'text-up' : isDown ? 'text-down' : ''}`}>
                      {data?.price_change_ratio_pct != null ? `${changePercent > 0 ? '+' : ''}${changePercent.toFixed(2)}%` : '-'}
                    </TableCell>
                    <TableCell className={`text-right font-mono ${isUp ? 'text-up' : isDown ? 'text-down' : ''}`}>
                      {data?.price_change != null ? `${changePercent > 0 ? '+' : ''}${data.price_change.toFixed(2)}` : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden md:table-cell">
                      {data?.open_price != null ? data.open_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden md:table-cell">
                      {data?.high_price != null ? data.high_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden md:table-cell">
                      {data?.low_price != null ? data.low_price.toFixed(2) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden lg:table-cell">
                      {data?.volume != null ? formatNumber(data.volume) : '-'}
                    </TableCell>
                    <TableCell className="text-right font-mono hidden lg:table-cell">
                      {data?.turnover != null ? formatTurnover(data.turnover) : '-'}
                    </TableCell>
                    <TableCell onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-destructive"
                          onClick={() => onRemove(stock.thscode)}
                          aria-label={`移除 ${stock.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function StatCard({
  title,
  value,
  color,
  icon,
}: {
  title: string
  value: string
  color?: 'up' | 'down'
  icon: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-3 bg-card rounded-lg border p-3">
      <div className={cn(
        'flex items-center justify-center w-8 h-8 rounded-full',
        color === 'up' ? 'bg-up/20 text-up' :
        color === 'down' ? 'bg-down/20 text-down' :
        'bg-primary/20 text-primary'
      )}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{title}</p>
        <p className="text-lg font-bold">{value}</p>
      </div>
    </div>
  )
}

function StarIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  )
}

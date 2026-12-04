import { useStockData } from '@/hooks/useStockData'
import { useTradingHours } from '@/hooks/useTradingHours'
import { useWatchlist } from '@/hooks/useWatchlist'
import { Button } from '@/components/ui/button'
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatNumber, formatTurnover } from '@/lib/format'

interface StockHeaderProps {
  thscode: string
  name: string
  onBack?: () => void
}

export function StockHeader({ thscode, name, onBack }: StockHeaderProps) {
  const { shouldPoll } = useTradingHours()
  const { data, initialLoading } = useStockData([thscode], shouldPoll, 5000)
  const { stocks, addStock, removeStock } = useWatchlist()

  const stock = data[0]
  const isWatched = stocks.some(s => s.thscode === thscode)

  const change = stock?.price_change ?? 0
  const changePct = stock?.price_change_ratio_pct ?? 0
  const isUp = change >= 0

  const handleToggleWatch = () => {
    if (isWatched) {
      removeStock(thscode)
    } else {
      addStock({ thscode, name })
    }
  }

  if (initialLoading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-sm text-muted-foreground">加载中...</span>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {/* 第一行：名称 + 操作 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack}>
              ←
            </Button>
          )}
          <h2 className="text-lg font-bold">{name}</h2>
          <span className="text-sm text-muted-foreground">{thscode}</span>
        </div>
        <Button
          variant={isWatched ? 'default' : 'outline'}
          size="sm"
          onClick={handleToggleWatch}
          className="gap-1"
        >
          <Star className={cn('h-3.5 w-3.5', isWatched && 'fill-current')} />
          {isWatched ? '已自选' : '加自选'}
        </Button>
      </div>

      {/* 第二行：最新价 + 涨跌 */}
      <div className="flex items-baseline gap-3">
        <span className={cn(
          'text-3xl font-bold font-mono',
          isUp ? 'text-up' : 'text-down'
        )}>
          {stock?.last_price != null ? stock.last_price.toFixed(2) : '-'}
        </span>
        <span className={cn(
          'text-sm font-mono',
          isUp ? 'text-up' : 'text-down'
        )}>
          {change >= 0 ? '+' : ''}{change.toFixed(2)}
        </span>
        <span className={cn(
          'text-sm font-mono',
          isUp ? 'text-up' : 'text-down'
        )}>
          {changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%
        </span>
      </div>

      {/* 第三行：关键指标 */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs">
        <Metric label="今开" value={stock?.open_price?.toFixed(2)} />
        <Metric label="最高" value={stock?.high_price?.toFixed(2)} up />
        <Metric label="最低" value={stock?.low_price?.toFixed(2)} down />
        <Metric label="昨收" value={stock?.prev_price?.toFixed(2)} />
        <Metric label="成交量" value={stock?.volume != null ? formatNumber(stock.volume) : '-'} />
        <Metric label="成交额" value={stock?.turnover != null ? formatTurnover(stock.turnover) : '-'} />
      </div>
    </div>
  )
}

function Metric({ label, value, up, down }: { label: string; value?: string; up?: boolean; down?: boolean }) {
  return (
    <div>
      <p className="text-muted-foreground">{label}</p>
      <p className={cn(
        'font-mono font-medium',
        up ? 'text-up' : down ? 'text-down' : ''
      )}>
        {value || '-'}
      </p>
    </div>
  )
}

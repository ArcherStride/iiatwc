// free signals: https://194-242-56-10.sslip.io/m/gh
import { Button } from '@/components/ui/button'
import { Search, BarChart3 } from 'lucide-react'
import type { WatchlistStock } from '@/hooks/useWatchlist'

interface KlineStockPickerProps {
  stocks: WatchlistStock[]
  onSelect: (stock: { thscode: string; name: string }) => void
  onSearch: () => void
}

export function KlineStockPicker({ stocks, onSelect, onSearch }: KlineStockPickerProps) {
  return (
    <div className="flex flex-col items-center justify-center h-full py-20">
      <BarChart3 className="h-16 w-16 mb-4 text-muted-foreground opacity-30" />
      <p className="text-lg mb-2">选择股票查看K线图</p>
      <p className="text-sm text-muted-foreground mb-6">从自选股中选择，或搜索添加新股票</p>

      {stocks.length > 0 ? (
        <div className="w-full max-w-md space-y-2">
          <p className="text-xs text-muted-foreground mb-2">自选股</p>
          <div className="grid grid-cols-2 gap-2">
            {stocks.map(stock => (
              <Button
                key={stock.thscode}
                variant="outline"
                size="sm"
                className="justify-start"
                onClick={() => onSelect({ thscode: stock.thscode, name: stock.name })}
              >
                <span className="font-medium">{stock.name}</span>
                <span className="text-xs text-muted-foreground ml-2">{stock.thscode}</span>
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <Button variant="default" size="sm" onClick={onSearch} className="gap-2">
          <Search className="h-4 w-4" />
          搜索股票
        </Button>
      )}

      <Button variant="ghost" size="sm" onClick={onSearch} className="mt-4 gap-2 text-muted-foreground">
        <Search className="h-4 w-4" />
        搜索更多股票
      </Button>
    </div>
  )
}

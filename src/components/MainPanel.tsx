import { useState, useMemo, useCallback } from 'react'
import { useWatchlist } from '@/hooks/useWatchlist'
import { useStockData } from '@/hooks/useStockData'
import { useTheme } from '@/hooks/useTheme'
import { SearchPanel } from './SearchPanel'
import { WatchlistTable } from './WatchlistTable'
import { MarketRank } from './MarketRank'
import { KlineChart } from './KlineChart'
import { KlineStockPicker } from './KlineStockPicker'
import { MarketOverview } from './MarketOverview'
import { StockDetail } from './stock/StockDetail'
import { SpecialData } from './special/SpecialData'
import { SectorView } from './sector/SectorView'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Search,
  TrendingUp,
  Star,
  BarChart3,
  RefreshCw,
  LineChart,
  Zap,
  LayoutGrid,
  Sun,
  Moon,
  Monitor,
} from 'lucide-react'

type TabType = 'watchlist' | 'rank' | 'kline' | 'detail' | 'special' | 'sector'

const NAV_ITEMS: { key: TabType; label: string; icon: typeof Star }[] = [
  { key: 'watchlist', label: '自选', icon: Star },
  { key: 'rank', label: '排行', icon: TrendingUp },
  { key: 'kline', label: 'K线', icon: BarChart3 },
  { key: 'detail', label: '详情', icon: LineChart },
  { key: 'special', label: '异动', icon: Zap },
  { key: 'sector', label: '板块', icon: LayoutGrid },
]

export function MainPanel() {
  const [activeTab, setActiveTab] = useState<TabType>('watchlist')
  const [showSearch, setShowSearch] = useState(false)
  const [selectedStock, setSelectedStock] = useState<{ thscode: string; name: string; isIndex?: boolean } | null>(null)
  const { stocks, addStock, removeStock } = useWatchlist()
  const { theme, setTheme } = useTheme()

  // 获取自选股行情数据（仅自选 Tab 激活时轮询）
  const watchlistCodes = useMemo(() => stocks.map(s => s.thscode), [stocks])
  const { data: watchlistData, initialLoading, refreshing, error, lastUpdated, refresh } = useStockData(
    watchlistCodes,
    activeTab === 'watchlist',
    5000
  )

  // 处理搜索添加
  const handleAddStock = (stock: { thscode: string; name: string }) => {
    addStock(stock)
    setShowSearch(false)
  }

  // 数据映射
  const dataMap = useMemo(() => {
    return new Map(watchlistData.map(d => [d.thscode, d]))
  }, [watchlistData])

  // 排行/自选点击 → 进入个股详情页
  const handleOpenDetail = useCallback((stock: { thscode: string; name: string }) => {
    setSelectedStock(stock)
    setActiveTab('detail')
  }, [])

  // 切换 Tab（详情只接受股票，指数保留在 K 线页）
  const handleTabChange = (key: TabType) => {
    if (key === 'detail' && (!selectedStock || selectedStock.isIndex)) {
      setActiveTab(selectedStock?.isIndex ? 'kline' : 'watchlist')
      return
    }
    setActiveTab(key)
  }

  // 主题切换：light → dark → system 循环
  const cycleTheme = () => {
    const next = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
    setTheme(next)
  }
  const ThemeIcon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor

  return (
    <div className="min-h-screen flex flex-col">
      {/* 顶部导航栏 */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-40">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg font-bold truncate">A股实时行情终端</h1>
            <span className="text-xs text-muted-foreground hidden sm:inline truncate">
              {watchlistCodes.length === 0
                ? '暂无自选股'
                : lastUpdated
                  ? `更新于 ${lastUpdated.toLocaleTimeString('zh-CN')}`
                  : '加载中...'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {watchlistCodes.length > 0 && (
              <Button
                variant="ghost"
                size="icon"
                onClick={refresh}
                disabled={refreshing}
                aria-label="刷新"
              >
                <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
              </Button>
            )}

            <Button
              variant="ghost"
              size="icon"
              onClick={cycleTheme}
              aria-label="切换主题"
              title={theme === 'light' ? '红白' : theme === 'dark' ? '暗色' : '跟随系统'}
            >
              <ThemeIcon className="h-4 w-4" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowSearch(true)}
              aria-label="添加自选"
            >
              <Search className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* 桌面端次级 Tab 栏 */}
        <nav className="hidden md:flex items-center gap-1 px-4 border-t">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => handleTabChange(key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors border-b-2 -mb-px',
                activeTab === key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* 大盘指数条 */}
      <MarketOverview onSelect={(stock) => {
        setSelectedStock({ ...stock, isIndex: true })
        setActiveTab('kline')
      }} />

      {/* 主内容区（移动端预留底部 Tab Bar 空间） */}
      <main className="flex-1 p-4 overflow-auto pb-20 md:pb-4">
        {activeTab === 'watchlist' && (
          <WatchlistTable
            stocks={stocks}
            dataMap={dataMap}
            initialLoading={initialLoading}
            refreshing={refreshing}
            error={error}
            onRemove={removeStock}
            onRefresh={refresh}
            onSelect={handleOpenDetail}
          />
        )}

        {activeTab === 'rank' && <MarketRank onSelect={handleOpenDetail} />}

        {activeTab === 'kline' && selectedStock && (
          <KlineChart
            thscode={selectedStock.thscode}
            name={selectedStock.name}
            isIndex={selectedStock.isIndex}
            onBack={() => {
              setActiveTab('watchlist')
              setSelectedStock(null)
            }}
          />
        )}

        {activeTab === 'kline' && !selectedStock && (
          <KlineStockPicker
            stocks={stocks}
            onSelect={setSelectedStock}
            onSearch={() => setShowSearch(true)}
          />
        )}

        {activeTab === 'detail' && selectedStock && !selectedStock.isIndex && (
          <StockDetail
            thscode={selectedStock.thscode}
            name={selectedStock.name}
            onBack={() => {
              setActiveTab('watchlist')
              setSelectedStock(null)
            }}
          />
        )}

        {activeTab === 'special' && <SpecialData onSelect={handleOpenDetail} />}

        {activeTab === 'sector' && <SectorView onSelect={handleOpenDetail} />}
      </main>

      {/* 移动端底部 Tab Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-card/95 backdrop-blur-sm"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-6">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => handleTabChange(key)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition-colors',
                activeTab === key ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      {/* 搜索面板 */}
      {showSearch && (
        <SearchPanel
          onClose={() => setShowSearch(false)}
          onAdd={handleAddStock}
        />
      )}
    </div>
  )
}

// free signals: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback } from 'react'
import { getIncomeStatements } from '@/services/api'
import type { IncomeStatement } from '@/services/api'
import { useStockData } from '@/hooks/useStockData'
import { useTradingHours } from '@/hooks/useTradingHours'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ValuationPanelProps {
  thscode: string
}

function formatAmount(num: number | undefined): string {
  if (num == null) return '-'
  if (Math.abs(num) >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (Math.abs(num) >= 10000) return `${(num / 10000).toFixed(2)}万`
  return num.toFixed(2)
}

export function ValuationPanel({ thscode }: ValuationPanelProps) {
  const { shouldPoll } = useTradingHours()
  const { data: prices } = useStockData([thscode], shouldPoll, 5000)
  const [statements, setStatements] = useState<IncomeStatement[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      // 取最近 4 个季度用于 EPS 估算
      const items = await getIncomeStatements(thscode, 'quarterly', 4)
      setStatements(items)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取估值数据失败')
    } finally {
      setLoading(false)
    }
  }, [thscode])

  useEffect(() => { fetchData() }, [fetchData])

  const price = prices[0]
  const lastPrice = price?.last_price ?? 0

  // 最近一期归母净利润与 EPS
  const latest = statements[0]
  const latestEps = latest?.basic_eps ?? 0
  const latestNetProfit = latest?.parent_holder_net_profit ?? 0
  const latestPeriod = latest ? `${latest.fiscal_year}${latest.fiscal_period}` : '-'

  // 静态 PE（基于最近一期 EPS，TTM 近似）
  const pe = latestEps > 0 ? lastPrice / latestEps : null

  // 归母净利润同比（最近一期 vs 上一期，季报为环比近似）
  const prevNetProfit = statements[1]?.parent_holder_net_profit ?? null
  let profitChange: number | null = null
  if (prevNetProfit != null && prevNetProfit !== 0) {
    profitChange = ((latestNetProfit - prevNetProfit) / Math.abs(prevNetProfit)) * 100
  }

  const cards = [
    {
      label: '最新价',
      value: lastPrice > 0 ? lastPrice.toFixed(2) : '-',
      sub: price?.name ?? '',
      color: 'text-foreground',
    },
    {
      label: '市盈率 PE',
      value: pe != null ? pe.toFixed(2) : '-',
      sub: `基于 ${latestPeriod} EPS ${latestEps.toFixed(2)}`,
      color: pe != null && pe > 0 ? 'text-foreground' : 'text-muted-foreground',
    },
    {
      label: '市净率 PB',
      value: '-',
      sub: '暂无资产负债表数据',
      color: 'text-muted-foreground',
    },
    {
      label: '归母净利润',
      value: formatAmount(latestNetProfit),
      sub: latestPeriod,
      color: 'text-foreground',
    },
  ]

  return (
    <div className="space-y-4">
      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <button onClick={fetchData} className="text-sm text-primary hover:underline">重试</button>
        </div>
      )}

      {/* 估值卡片 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(card => (
          <div key={card.label} className="bg-card rounded-lg border p-4">
            <p className="text-xs text-muted-foreground mb-1">{card.label}</p>
            <p className={cn('text-xl font-semibold font-mono', card.color)}>{card.value}</p>
            {card.sub && (
              <p className="text-xs text-muted-foreground mt-1 truncate">{card.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* 盈利趋势（最近 4 期归母净利润） */}
      {statements.length > 0 && (
        <div className="bg-card rounded-lg border p-4">
          <h4 className="text-sm font-semibold mb-3">归母净利润趋势（最近 {statements.length} 期）</h4>
          <div className="space-y-2">
            {statements.map((s, i) => {
              const val = s.parent_holder_net_profit
              const max = Math.max(...statements.map(x => Math.abs(x.parent_holder_net_profit)), 1)
              const width = Math.min(100, (Math.abs(val) / max) * 100)
              const isPos = val >= 0
              return (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-16 shrink-0 font-mono">
                    {s.fiscal_year}{s.fiscal_period}
                  </span>
                  <div className="flex-1 h-5 bg-muted rounded overflow-hidden">
                    <div
                      className={cn('h-full rounded', isPos ? 'bg-up/60' : 'bg-down/60')}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className={cn(
                    'text-xs font-mono w-20 shrink-0 text-right',
                    isPos ? 'text-up' : 'text-down'
                  )}>
                    {formatAmount(val)}
                  </span>
                </div>
              )
            })}
          </div>
          {profitChange != null && (
            <p className="text-xs text-muted-foreground mt-3">
              最近一期较上期：
              <span className={cn('font-mono', profitChange >= 0 ? 'text-up' : 'text-down')}>
                {profitChange >= 0 ? '+' : ''}{profitChange.toFixed(1)}%
              </span>
            </p>
          )}
        </div>
      )}

      {loading && statements.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}

// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback } from 'react'
import { getFinancialIndicators } from '@/services/api'
import type { FinancialAbility } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface FinancialIndicatorsProps {
  thscode: string
}

// 动态生成最近 4 个报告期（格式: YYYY-Q，Q=1..4）
function getRecentReportOptions(count = 4): string[] {
  const now = new Date()
  const options: string[] = []
  let y = now.getFullYear()
  let q = Math.floor(now.getMonth() / 3) + 1
  for (let i = 0; i < count; i++) {
    options.push(`${y}-${q}`)
    q--
    if (q === 0) {
      q = 4
      y--
    }
  }
  return options
}

const REPORT_OPTIONS = getRecentReportOptions()

const ABILITY_LABELS: Record<string, string> = {
  growth: '成长能力',
  profitability: '盈利能力',
  solvency: '偿债能力',
  operation: '营运能力',
  'cash-flow': '现金流',
}

// index_id → 中文名（未命中则回退原始 id）
const INDEX_LABELS: Record<string, string> = {
  calculate_operating_income_yoy_growth_ratio: '营业总收入同比增速',
  calculate_operating_profit_yoy_growth_ratio: '营业利润同比增速',
  total_assets_growth_ratio: '总资产同比增速',
  fixed_asset_invest_expansion_ratio: '固定资产投入扩张率',
  calculate_parent_holder_net_profit_yoy_growth_ratio: '归母净利润同比增速',
  total_assets_net_ratio: '总资产净利率',
  index_deduct_weighted_avg_roe: '扣非加权净资产收益率',
  sale_gross_margin: '销售毛利率',
  sale_net_interest_ratio: '销售净利率',
  index_weighted_avg_roe: '加权净资产收益率',
  current_ratio: '流动比率',
  cash_ratio: '现金比率',
  quick_ratio: '速动比率',
  earned_interest_multiple: '利息保障倍数',
  assets_debt_ratio: '资产负债率',
  total_assets_turnover_ratio: '总资产周转率',
  inventory_turnover_ratio: '存货周转率',
  long_term_debt_equity_ratio: '长期负债权益比',
  current_assets_turnover_ratio: '流动资产周转率',
  receive_account_turnover_ratio: '应收账款周转率',
  net_profit_cash_content: '净利润现金含量',
  cash_operating_index: '经营现金指数',
  operating_cash_flow_net_divide_income: '经营现金流净额/收入',
  cash_meet_invest_ratio: '现金满足投资比率',
}

// 增长率类指标（value 本身已是百分比，如 1.46986900 = 1.47%）
const GROWTH_IDS = new Set([
  'calculate_operating_income_yoy_growth_ratio',
  'calculate_operating_profit_yoy_growth_ratio',
  'total_assets_growth_ratio',
  'fixed_asset_invest_expansion_ratio',
  'calculate_parent_holder_net_profit_yoy_growth_ratio',
])

function formatValue(indexId: string, raw: string | null): string {
  if (raw == null) return '-'
  const num = parseFloat(raw)
  if (Number.isNaN(num)) return raw
  if (GROWTH_IDS.has(indexId)) return `${num.toFixed(2)}%`
  return num.toFixed(2)
}

export function FinancialIndicators({ thscode }: FinancialIndicatorsProps) {
  const [report, setReport] = useState(REPORT_OPTIONS[0])
  const [data, setData] = useState<FinancialAbility[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const items = await getFinancialIndicators(thscode, report)
      setData(items)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取财务指标失败')
    } finally {
      setLoading(false)
    }
  }, [thscode, report])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="space-y-4">
      {/* 报告期切换 */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">报告期:</span>
        {REPORT_OPTIONS.map(r => (
          <Button
            key={r}
            variant={report === r ? 'default' : 'outline'}
            size="sm"
            onClick={() => setReport(r)}
          >
            {r}
          </Button>
        ))}
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={fetchData}>重试</Button>
        </div>
      )}

      {/* 指标卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {data.map(ability => (
          <div key={ability.ability} className="bg-card rounded-lg border p-4">
            <h4 className="text-sm font-semibold mb-3 text-foreground">
              {ABILITY_LABELS[ability.ability] ?? ability.ability}
            </h4>
            <div className="space-y-2">
              {ability.indicators.map(ind => (
                <div
                  key={ind.index_id}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-muted-foreground truncate pr-2">
                    {INDEX_LABELS[ind.index_id] ?? ind.index_id}
                  </span>
                  <span
                    className={cn(
                      'font-mono shrink-0',
                      GROWTH_IDS.has(ind.index_id) && ind.value != null &&
                        (parseFloat(ind.value) >= 0 ? 'text-up' : 'text-down')
                    )}
                  >
                    {formatValue(ind.index_id, ind.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {loading && data.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {data.length === 0 && !loading && !error && (
        <div className="text-center py-12 text-muted-foreground">暂无财务指标</div>
      )}
    </div>
  )
}

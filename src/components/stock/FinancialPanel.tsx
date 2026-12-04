// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback } from 'react'
import { getIncomeStatements } from '@/services/api'
import type { IncomeStatement } from '@/services/api'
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

interface FinancialPanelProps {
  thscode: string
}

type Period = 'annual' | 'quarterly'

const PERIOD_LABELS: Record<Period, string> = {
  annual: '年报',
  quarterly: '季报',
}

// 科目定义（key 对应 IncomeStatement 字段）
const ROWS: { key: keyof IncomeStatement; label: string }[] = [
  { key: 'operating_income', label: '营业总收入' },
  { key: 'operating_costs', label: '营业成本' },
  { key: 'operating_profit', label: '营业利润' },
  { key: 'net_profit', label: '净利润' },
  { key: 'parent_holder_net_profit', label: '归母净利润' },
  { key: 'basic_eps', label: '基本每股收益' },
]

function formatAmount(num: number | undefined): string {
  if (num == null) return '-'
  if (Math.abs(num) >= 100000000) return `${(num / 100000000).toFixed(2)}亿`
  if (Math.abs(num) >= 10000) return `${(num / 10000).toFixed(2)}万`
  return num.toFixed(2)
}

export function FinancialPanel({ thscode }: FinancialPanelProps) {
  const [period, setPeriod] = useState<Period>('quarterly')
  const [data, setData] = useState<IncomeStatement[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const items = await getIncomeStatements(thscode, period, 8)
      setData(items)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取财务数据失败')
    } finally {
      setLoading(false)
    }
  }, [thscode, period])

  useEffect(() => { fetchData() }, [fetchData])

  // 期标签
  const periodLabels = data.map(d => `${d.fiscal_year}${d.fiscal_period}`)

  return (
    <div className="space-y-4">
      {/* 报告期切换 */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">报告期:</span>
        {(Object.keys(PERIOD_LABELS) as Period[]).map(p => (
          <Button
            key={p}
            variant={period === p ? 'default' : 'outline'}
            size="sm"
            onClick={() => setPeriod(p)}
          >
            {PERIOD_LABELS[p]}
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

      {/* 利润表 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-card">科目</TableHead>
              {periodLabels.map((label, i) => (
                <TableHead key={i} className="text-right">{label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map(row => (
              <TableRow key={row.key}>
                <TableCell className="sticky left-0 bg-card font-medium">{row.label}</TableCell>
                {data.map((d, i) => {
                  const val = d[row.key] as number | undefined
                  const prev = i > 0 ? (data[i - 1][row.key] as number | undefined) : undefined
                  const isEps = row.key === 'basic_eps'
                  const display = isEps
                    ? (val != null ? val.toFixed(2) : '-')
                    : formatAmount(val)
                  // 环比变化
                  let changePct: number | null = null
                  if (val != null && prev != null && prev !== 0) {
                    changePct = ((val - prev) / Math.abs(prev)) * 100
                  }
                  return (
                    <TableCell key={i} className="text-right font-mono">
                      <div>{display}</div>
                      {changePct != null && (
                        <div className={cn(
                          'text-xs',
                          changePct >= 0 ? 'text-up' : 'text-down'
                        )}>
                          {changePct >= 0 ? '+' : ''}{changePct.toFixed(1)}%
                        </div>
                      )}
                    </TableCell>
                  )
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {loading && data.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {data.length === 0 && !loading && !error && (
        <div className="text-center py-12 text-muted-foreground">暂无财务数据</div>
      )}
    </div>
  )
}

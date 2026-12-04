import { useState, useEffect, useCallback } from 'react'
import { getAdjustmentFactors } from '@/services/api'
import type { AdjustmentFactor } from '@/services/api'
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

interface AdjustmentFactorsProps {
  thscode: string
}

// 时间范围选项（年）
const RANGE_OPTIONS = [
  { label: '近 1 年', years: 1 },
  { label: '近 3 年', years: 3 },
  { label: '近 5 年', years: 5 },
  { label: '近 10 年', years: 10 },
]

function fmtDate(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function fmtMoney(v: number): string {
  if (v === 0) return '0'
  return v.toFixed(4)
}

export function AdjustmentFactors({ thscode }: AdjustmentFactorsProps) {
  const [years, setYears] = useState(3)
  const [data, setData] = useState<AdjustmentFactor[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const now = new Date()
      const to = fmtDate(now.getTime())
      const from = fmtDate(new Date(now.getFullYear() - years, now.getMonth(), now.getDate()).getTime())
      const items = await getAdjustmentFactors(thscode, from, to)
      // 按除权除息日倒序
      items.sort((a, b) => b.ex_date_ms - a.ex_date_ms)
      setData(items)
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取复权因子失败')
    } finally {
      setLoading(false)
    }
  }, [thscode, years])

  useEffect(() => { fetchData() }, [fetchData])

  return (
    <div className="space-y-4">
      {/* 时间范围切换 */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">时间范围:</span>
        {RANGE_OPTIONS.map(opt => (
          <Button
            key={opt.years}
            variant={years === opt.years ? 'default' : 'outline'}
            size="sm"
            onClick={() => setYears(opt.years)}
          >
            {opt.label}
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

      {/* 复权因子表 */}
      <div className="bg-card rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>除权除息日</TableHead>
              <TableHead className="text-right">每股分红</TableHead>
              <TableHead className="text-right">每股送股</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((d, i) => (
              <TableRow key={i}>
                <TableCell className="font-mono">{fmtDate(d.ex_date_ms)}</TableCell>
                <TableCell className="text-right font-mono">{fmtMoney(d.dividend_per_share)}</TableCell>
                <TableCell className="text-right font-mono">{fmtMoney(d.per_share_bonus)}</TableCell>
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
        <div className="text-center py-12 text-muted-foreground">该时间范围内无复权因子</div>
      )}
    </div>
  )
}

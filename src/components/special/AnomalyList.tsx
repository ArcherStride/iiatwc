// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useCallback, useRef } from 'react'
import { getAnomalyList } from '@/services/api'
import type { AnomalyItem } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Loader2, ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AnomalyListProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

const TAG_OPTIONS: { code: string; label: string }[] = [
  { code: 'LIMIT_UP', label: '涨停' },
  { code: 'LIMIT_DOWN', label: '跌停' },
  { code: 'SHARP_RISE', label: '急拉' },
  { code: 'SHARP_FALL', label: '急跌' },
  { code: 'RAPID_RALLY', label: '快速拉升' },
  { code: 'RAPID_DECLINE', label: '快速下跌' },
]

const TAG_COLORS: Record<string, string> = {
  '涨停': 'bg-up/20 text-up',
  '跌停': 'bg-down/20 text-down',
  '急拉': 'bg-up/20 text-up',
  '急跌': 'bg-down/20 text-down',
  '快速拉升': 'bg-up/20 text-up',
  '快速下跌': 'bg-down/20 text-down',
}

export function AnomalyList({ onSelect }: AnomalyListProps) {
  const [activeTag, setActiveTag] = useState('LIMIT_UP')
  const [data, setData] = useState<AnomalyItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const fetchData = useCallback(async (tagCode: string) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError(null)
    try {
      const items = await getAnomalyList([tagCode], controller.signal)
      if (!controller.signal.aborted) {
        setData(items)
        setExpandedIdx(null)
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : '获取异动数据失败')
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData(activeTag)
    return () => abortRef.current?.abort()
  }, [activeTag, fetchData])

  return (
    <div className="space-y-4">
      {/* Tag 切换 */}
      <div className="flex items-center gap-2 flex-wrap">
        {TAG_OPTIONS.map(opt => (
          <Button
            key={opt.code}
            variant={activeTag === opt.code ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTag(opt.code)}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="flex items-center justify-between bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">
          <p className="text-sm text-destructive">{error}</p>
          <Button variant="ghost" size="sm" onClick={() => fetchData(activeTag)}>重试</Button>
        </div>
      )}

      {/* 异动列表 */}
      <div className="space-y-2">
        {data.length === 0 && !loading && !error ? (
          <div className="text-center py-12 text-muted-foreground">
            暂无异动数据
          </div>
        ) : (
          data.map((item, idx) => {
            const isExpanded = expandedIdx === idx
            const tagColor = TAG_COLORS[item.tag_name] || 'bg-muted text-muted-foreground'
            return (
              <div
                key={`${item.thscode}-${idx}`}
                className={cn(
                  'bg-card border rounded-lg p-3 transition-colors',
                  onSelect && 'cursor-pointer hover:bg-muted/30'
                )}
                onClick={() => onSelect && onSelect({ thscode: item.thscode, name: item.stock_name })}
              >
                {/* 头部：股票名 + tag 徽章 */}
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.stock_name}</span>
                    <span className="text-xs text-muted-foreground">{item.thscode}</span>
                    <Badge className={cn('text-xs', tagColor)}>{item.tag_name}</Badge>
                  </div>
                  <button
                    className="text-muted-foreground hover:text-foreground"
                    onClick={e => {
                      e.stopPropagation()
                      setExpandedIdx(isExpanded ? null : idx)
                    }}
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                </div>

                {/* 关键词 chips */}
                {item.keyword_list.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap mb-2">
                    {item.keyword_list.map((kw, i) => (
                      <span
                        key={i}
                        className="text-xs bg-muted rounded px-1.5 py-0.5 text-muted-foreground"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}

                {/* 分析内容（可折叠） */}
                <div
                  className={cn(
                    'text-xs text-muted-foreground whitespace-pre-wrap',
                    isExpanded ? '' : 'line-clamp-2'
                  )}
                >
                  {item.analysis_content}
                </div>
              </div>
            )
          })
        )}
      </div>

      {loading && data.length === 0 && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
    </div>
  )
}

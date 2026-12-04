// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { getHistoricalKline, getIndexHistoricalKline } from '@/services/api'
import { Button } from '@/components/ui/button'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatVolume } from '@/lib/format'

interface KlineChartProps {
  thscode: string
  name: string
  compact?: boolean
  isIndex?: boolean
  onBack?: () => void
}

interface KlineData {
  date: string
  open: number
  close: number
  high: number
  low: number
  volume: number
}

type Adjust = 'forward' | 'backward' | 'none'
type TimeRange = '1m' | '3m' | '6m' | '1y' | 'all'

const ADJUST_LABELS: Record<Adjust, string> = { forward: '前复权', backward: '后复权', none: '不复权' }
const RANGE_LABELS: Record<TimeRange, string> = { '1m': '近1月', '3m': '近3月', '6m': '近6月', '1y': '近1年', all: '全部' }
const MAX_HISTORY_DAYS = 10 * 365
const RANGE_DAYS: Record<TimeRange, number> = { '1m': 30, '3m': 90, '6m': 180, '1y': 365, all: MAX_HISTORY_DAYS }

const MA_PERIODS = [5, 10, 20, 60] as const
const MA_COLORS: Record<number, string> = {
  5: '#f59e0b',
  10: '#3b82f6',
  20: '#ef4444',
  60: '#8b5cf6',
}

// ── 坐标常量 ──
const PLOT_LEFT = 56
const MIN_COUNT = 10
const MAX_DEFAULT_COUNT = 120
const MIN_LABEL_SPACING = 60
const TOOLTIP_W = 160

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}

function formatDateLabel(date: string): string {
  return date.slice(5) // MM-DD
}

export function KlineChart({ thscode, name, compact, isIndex, onBack }: KlineChartProps) {
  const [adjust, setAdjust] = useState<Adjust>('forward')
  const [timeRange, setTimeRange] = useState<TimeRange>('3m')
  const [showMA, setShowMA] = useState<Record<number, boolean>>({ 5: true, 10: true, 20: true, 60: false })
  const [data, setData] = useState<KlineData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [view, setView] = useState<{ offset: number; count: number }>({ offset: 0, count: 0 })

  const chartRef = useRef<HTMLDivElement>(null)
  const dragState = useRef<{ startX: number; startOffset: number } | null>(null)
  const isDragging = useRef(false)
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchState = useRef<{ startDist: number; startCount: number; startOffset: number; anchorIdx: number } | null>(null)
  const activeRequestRef = useRef<AbortController | null>(null)

  // ── 数据加载 ──
  const fetchData = useCallback(async () => {
    activeRequestRef.current?.abort()
    const controller = new AbortController()
    activeRequestRef.current = controller
    setLoading(true)
    setError(null)
    setData([])
    setHoverIndex(null)
    setView({ offset: 0, count: 0 })
    try {
      const end = Date.now()
      const days = RANGE_DAYS[timeRange]
      const start = end - days * 24 * 60 * 60 * 1000
      const result = isIndex
        ? await getIndexHistoricalKline(thscode, start, end, controller.signal)
        : await getHistoricalKline(
            thscode,
            start,
            end,
            adjust,
            controller.signal
          )
      if (controller.signal.aborted || activeRequestRef.current !== controller) return
      const klines: KlineData[] = (result || []).map((item) => ({
        date: new Date(item.date_ms).toISOString().slice(0, 10),
        open: item.open_price,
        close: item.close_price,
        high: item.high_price,
        low: item.low_price,
        volume: item.volume,
      }))
      setData(klines)
    } catch (err) {
      if (controller.signal.aborted || activeRequestRef.current !== controller) return
      setError(err instanceof Error ? err.message : '获取K线数据失败')
    } finally {
      if (activeRequestRef.current === controller) {
        activeRequestRef.current = null
        setLoading(false)
      }
    }
  }, [thscode, timeRange, adjust, isIndex])

  useEffect(() => {
    fetchData()
    return () => {
      const activeRequest = activeRequestRef.current
      activeRequestRef.current = null
      activeRequest?.abort()
    }
  }, [fetchData])

  // ── 数据变化时重置 view ──
  useEffect(() => {
    if (data.length > 0) {
      const count = Math.min(data.length, MAX_DEFAULT_COUNT)
      setView({ offset: data.length - count, count })
    } else {
      setView({ offset: 0, count: 0 })
    }
  }, [data])

  // ── 均线（前缀和优化） ──
  const maData = useMemo(() => {
    const result: Record<number, (number | null)[]> = {}
    if (data.length === 0) return result
    // 前缀和
    const prefix: number[] = new Array(data.length + 1).fill(0)
    for (let i = 0; i < data.length; i++) {
      prefix[i + 1] = prefix[i] + data[i].close
    }
    for (const period of MA_PERIODS) {
      const values: (number | null)[] = new Array(data.length)
      for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
          values[i] = null
        } else {
          values[i] = (prefix[i + 1] - prefix[i + 1 - period]) / period
        }
      }
      result[period] = values
    }
    return result
  }, [data])

  // ── 可见区间 ──
  const visibleData = useMemo(() => {
    if (view.count === 0 || data.length === 0) return []
    const end = Math.min(view.offset + view.count, data.length)
    return data.slice(view.offset, end)
  }, [data, view])

  // ── 图表参数（只对可见区间求 min/max） ──
  const chartParams = useMemo(() => {
    if (visibleData.length === 0) return null

    let minPrice = Infinity
    let maxPrice = -Infinity
    for (const d of visibleData) {
      if (d.high > maxPrice) maxPrice = d.high
      if (d.low < minPrice) minPrice = d.low
    }
    // 包含可见区间的均线值
    for (const period of MA_PERIODS) {
      if (showMA[period]) {
        const vals = maData[period]
        for (let i = view.offset; i < view.offset + view.count && i < data.length; i++) {
          const v = vals[i]
          if (v !== null) {
            if (v > maxPrice) maxPrice = v
            if (v < minPrice) minPrice = v
          }
        }
      }
    }

    if (!isFinite(minPrice) || !isFinite(maxPrice)) return null
    const priceRange = maxPrice - minPrice || 1
    const padding = priceRange * 0.1
    const chartMin = minPrice - padding
    const chartMax = maxPrice + padding
    const fullRange = chartMax - chartMin || 1

    const chartHeight = compact ? 300 : 400
    const volumeHeight = 80
    const priceHeight = chartHeight - volumeHeight - 20

    return {
      chartHeight,
      priceHeight,
      volumeHeight,
      chartMin,
      chartMax,
      fullRange,
      priceToY: (price: number) => priceHeight - ((price - chartMin) / fullRange) * priceHeight,
    }
  }, [visibleData, view, compact, showMA, maData, data.length])

  // ── ResizeObserver（图表渲染后绑定，contentRect 已排除 padding） ──
  useEffect(() => {
    const el = chartRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      setContainerWidth(entries[0].contentRect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [chartParams !== null])

  // ── 几何派生 ──
  const plotWidth = Math.max(0, containerWidth - PLOT_LEFT)
  const slotWidth = view.count > 0 ? plotWidth / view.count : 0
  const bodyWidth = Math.max(1, slotWidth * 0.7)

  const indexToX = useCallback((i: number) => {
    return (i - view.offset) * slotWidth + slotWidth / 2
  }, [view.offset, slotWidth])

  const xToIndex = useCallback((x: number) => {
    return Math.floor(x / slotWidth) + view.offset
  }, [slotWidth, view.offset])

  // ── 日期轴标签（按像素密度 + 去重） ──
  const dateLabels = useMemo(() => {
    if (view.count === 0 || plotWidth <= 0) return []
    const maxLabels = Math.max(1, Math.floor(plotWidth / MIN_LABEL_SPACING))
    const step = Math.max(1, Math.ceil(view.count / maxLabels))
    const labels: { index: number; date: string }[] = []
    const end = Math.min(view.offset + view.count, data.length)
    let lastLabel = ''
    for (let i = view.offset; i < end; i += step) {
      const label = formatDateLabel(data[i].date)
      if (label === lastLabel) continue
      labels.push({ index: i, date: data[i].date })
      lastLabel = label
    }
    return labels
  }, [view, plotWidth, data])

  // ── 指针事件（平移 + 捏合） ──
  const DRAG_THRESHOLD = 5

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic events */ }
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointers.current.size === 1) {
      // 单指：记录起点，等移动超过阈值才进入拖拽
      isDragging.current = false
      dragState.current = { startX: e.clientX, startOffset: view.offset }
    } else if (activePointers.current.size === 2) {
      // 双指：开始捏合
      isDragging.current = false
      const pointers = Array.from(activePointers.current.values())
      const dist = Math.abs(pointers[0].x - pointers[1].x)
      const midX = (pointers[0].x + pointers[1].x) / 2
      const rect = chartRef.current?.getBoundingClientRect()
      const plotX = rect ? midX - rect.left - PLOT_LEFT : 0
      const anchorIdx = xToIndex(plotX)
      pinchState.current = { startDist: dist, startCount: view.count, startOffset: view.offset, anchorIdx }
    }
  }, [view.offset, view.count, xToIndex])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!activePointers.current.has(e.pointerId)) return
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (activePointers.current.size === 2 && pinchState.current) {
      // 双指捏合
      const pointers = Array.from(activePointers.current.values())
      const dist = Math.abs(pointers[0].x - pointers[1].x)
      const midX = (pointers[0].x + pointers[1].x) / 2
      const rect = chartRef.current?.getBoundingClientRect()
      const plotX = rect ? midX - rect.left - PLOT_LEFT : 0

      const ps = pinchState.current
      if (dist > 0 && ps.startDist > 0) {
        const newCount = clamp(Math.round(ps.startCount * ps.startDist / dist), MIN_COUNT, data.length)
        const anchorRatio = plotX / plotWidth
        const newOffset = clamp(
          ps.anchorIdx - Math.round(anchorRatio * newCount),
          0,
          data.length - newCount
        )
        setView({ offset: newOffset, count: newCount })
      }
      return
    }

    if (dragState.current && activePointers.current.size === 1) {
      const dx = e.clientX - dragState.current.startX
      // 超过阈值才进入拖拽模式
      if (!isDragging.current && Math.abs(dx) < DRAG_THRESHOLD) {
        // 未超过阈值，走 hover 逻辑
      } else {
        isDragging.current = true
        const deltaCandles = Math.round(dx / slotWidth)
        const newOffset = clamp(
          dragState.current.startOffset - deltaCandles,
          0,
          data.length - view.count
        )
        setView(v => ({ ...v, offset: newOffset }))
        return
      }
    }

    // Hover（非拖拽状态）
    if (chartRef.current && data.length > 0 && view.count > 0) {
      const rect = chartRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left - PLOT_LEFT
      const idx = xToIndex(x)
      if (idx >= view.offset && idx < view.offset + view.count && idx < data.length) {
        setHoverIndex(idx)
      } else {
        setHoverIndex(null)
      }
    }
  }, [slotWidth, view.count, view.offset, data.length, xToIndex, plotWidth])

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    activePointers.current.delete(e.pointerId)
    if (activePointers.current.size < 2) {
      pinchState.current = null
    }
    if (activePointers.current.size === 0) {
      isDragging.current = false
      dragState.current = null
    } else if (activePointers.current.size === 1) {
      // 回到单指，重置拖拽起点避免跳变
      const remaining = Array.from(activePointers.current.values())[0]
      dragState.current = { startX: remaining.x, startOffset: view.offset }
      isDragging.current = true
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }, [view.offset])

  const handlePointerLeave = useCallback(() => {
    if (!isDragging.current) {
      setHoverIndex(null)
    }
  }, [])

  // ── 滚轮缩放（非被动监听） ──
  useEffect(() => {
    const el = chartRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (data.length === 0 || view.count === 0) return

      const factor = e.deltaY > 0 ? 1.1 : 0.9
      const newCount = clamp(Math.round(view.count * factor), MIN_COUNT, data.length)

      // 以光标为锚点
      const rect = el.getBoundingClientRect()
      const cursorX = e.clientX - rect.left - PLOT_LEFT
      const anchorIdx = xToIndex(cursorX)
      const anchorRatio = cursorX / plotWidth
      const newOffset = clamp(
        anchorIdx - Math.round(anchorRatio * newCount),
        0,
        data.length - newCount
      )
      setView({ offset: newOffset, count: newCount })
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [view.count, data.length, xToIndex, plotWidth])

  // 可见区间的成交量最大值
  const maxVolume = useMemo(() => {
    let max = 0
    for (const d of visibleData) {
      if (d.volume > max) max = d.volume
    }
    return max || 1
  }, [visibleData])

  if (!chartParams) {
    return (
      <div className={cn(
        'flex items-center justify-center py-12',
        loading ? '' : 'text-muted-foreground'
      )}>
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span>加载中...</span>
          </div>
        ) : error ? (
          <div className="text-center">
            <p className="text-destructive mb-2">{error}</p>
            <Button variant="outline" size="sm" onClick={fetchData}>重试</Button>
          </div>
        ) : (
          <p>暂无K线数据</p>
        )}
      </div>
    )
  }

  const { priceHeight, volumeHeight, chartMin, fullRange, priceToY } = chartParams
  const hoveredData = hoverIndex !== null ? data[hoverIndex] : null

  return (
    <div className={cn(
      'p-4 space-y-4',
      compact ? '' : 'min-h-[600px]'
    )}>
      {/* 控制栏 */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <h3 className="font-bold">{name} ({thscode})</h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground px-2">
            {isIndex ? '日K · 指数不复权' : '日K'}
          </span>

          <div className="flex gap-1">
            {(Object.keys(RANGE_LABELS) as TimeRange[]).map(k => (
              <Button
                key={k}
                variant={timeRange === k ? 'default' : 'outline'}
                size="sm"
                onClick={() => setTimeRange(k)}
              >
                {k === 'all' ? '近10年' : RANGE_LABELS[k]}
              </Button>
            ))}
          </div>

          {!isIndex && (
            <div className="flex gap-1">
              {(Object.keys(ADJUST_LABELS) as Adjust[]).map(k => (
                <Button
                  key={k}
                  variant={adjust === k ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setAdjust(k)}
                >
                  {ADJUST_LABELS[k]}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 均线开关 */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground">均线:</span>
        {MA_PERIODS.map(period => (
          <button
            key={period}
            onClick={() => setShowMA(prev => ({ ...prev, [period]: !prev[period] }))}
            className={cn(
              'text-xs font-mono px-2 py-0.5 rounded transition-colors',
              showMA[period]
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground opacity-50'
            )}
            style={showMA[period] ? { color: MA_COLORS[period] } : {}}
          >
            MA{period}
          </button>
        ))}
      </div>

      {/* K线图 */}
      <div
        ref={chartRef}
        className="bg-muted/30 rounded-lg p-3 touch-none select-none cursor-crosshair"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
      >
        <div style={{ width: '100%', height: chartParams.chartHeight + 20 }}>
          {/* 价格轴 + K线 */}
          <div className="relative" style={{ height: priceHeight }}>
            {/* 网格线 */}
            {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
              const price = chartMin + fullRange * ratio
              const y = priceToY(price)
              return (
                <div key={ratio} className="absolute left-0 right-0 flex items-center" style={{ top: y }}>
                  <span className="text-xs text-muted-foreground mr-2 w-14 text-right tabular-nums shrink-0">
                    {price.toFixed(2)}
                  </span>
                  <div className="flex-1 h-px bg-border/50" />
                </div>
              )
            })}

            {/* K线蜡烛 + 均线 + 十字光标 */}
            <svg
              className="absolute top-0"
              style={{ left: PLOT_LEFT, width: plotWidth, height: priceHeight, overflow: 'visible' }}
            >
              {/* K线蜡烛 */}
              {visibleData.map((d, k) => {
                const i = view.offset + k
                const x = indexToX(i)
                const isUp = d.close >= d.open
                const color = isUp ? 'hsl(var(--up))' : 'hsl(var(--down))'

                const openY = priceToY(d.open)
                const closeY = priceToY(d.close)
                const highY = priceToY(d.high)
                const lowY = priceToY(d.low)

                const bodyTop = Math.min(openY, closeY)
                const bodyHeight = Math.max(Math.abs(openY - closeY), 1)

                return (
                  <g key={d.date}>
                    <line
                      x1={x}
                      y1={highY}
                      x2={x}
                      y2={lowY}
                      stroke={color}
                      strokeWidth="1"
                    />
                    <rect
                      x={x - bodyWidth / 2}
                      y={bodyTop}
                      width={bodyWidth}
                      height={bodyHeight}
                      fill={color}
                    />
                  </g>
                )
              })}

              {/* 均线 */}
              {MA_PERIODS.filter(p => showMA[p]).map(period => {
                const values = maData[period]
                const points: string[] = []
                for (let k = 0; k < visibleData.length; k++) {
                  const i = view.offset + k
                  const v = values[i]
                  if (v === null) continue
                  const x = indexToX(i)
                  const y = priceToY(v)
                  points.push(`${x},${y}`)
                }
                if (points.length < 2) return null
                return (
                  <polyline
                    key={period}
                    points={points.join(' ')}
                    fill="none"
                    stroke={MA_COLORS[period]}
                    strokeWidth="1"
                    opacity="0.8"
                  />
                )
              })}

              {/* 十字光标 */}
              {hoverIndex !== null && hoverIndex >= view.offset && hoverIndex < view.offset + view.count && (
                <g>
                  <line
                    x1={indexToX(hoverIndex)}
                    y1={0}
                    x2={indexToX(hoverIndex)}
                    y2={priceHeight}
                    stroke="hsl(var(--muted-foreground))"
                    strokeWidth="1"
                    strokeDasharray="3,3"
                    opacity="0.6"
                  />
                </g>
              )}
            </svg>

            {/* Tooltip */}
            {hoveredData && hoverIndex !== null && (
              <div
                className="absolute z-10 bg-popover border rounded-lg p-3 text-xs shadow-lg pointer-events-none"
                style={{
                  left: (() => {
                    const x = indexToX(hoverIndex)
                    const left = x + 12
                    if (left + TOOLTIP_W > plotWidth) return x - TOOLTIP_W - 12
                    return left
                  })(),
                  top: 8,
                }}
              >
                <p className="font-medium mb-1">{hoveredData.date}</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                  <span className="text-muted-foreground">开盘</span>
                  <span className="font-mono text-right">{hoveredData.open.toFixed(2)}</span>
                  <span className="text-muted-foreground">收盘</span>
                  <span className={cn('font-mono text-right', hoveredData.close >= hoveredData.open ? 'text-up' : 'text-down')}>
                    {hoveredData.close.toFixed(2)}
                  </span>
                  <span className="text-muted-foreground">最高</span>
                  <span className="font-mono text-right">{hoveredData.high.toFixed(2)}</span>
                  <span className="text-muted-foreground">最低</span>
                  <span className="font-mono text-right">{hoveredData.low.toFixed(2)}</span>
                  <span className="text-muted-foreground">成交量</span>
                  <span className="font-mono text-right">{formatVolume(hoveredData.volume)}</span>
                </div>
              </div>
            )}
          </div>

          {/* 成交量 */}
          <div className="relative mt-1" style={{ height: volumeHeight }}>
            <span className="text-xs text-muted-foreground absolute left-0 top-0 w-14 text-right">
              量
            </span>
            <svg
              className="absolute top-0"
              style={{ left: PLOT_LEFT, width: plotWidth, height: volumeHeight, overflow: 'visible' }}
            >
              {visibleData.map((d, k) => {
                const i = view.offset + k
                const x = indexToX(i)
                const isUp = d.close >= d.open
                const height = (d.volume / maxVolume) * (volumeHeight - 10)
                const color = isUp ? 'hsl(var(--up) / 0.7)' : 'hsl(var(--down) / 0.7)'

                return (
                  <rect
                    key={d.date}
                    x={x - bodyWidth / 2}
                    y={volumeHeight - height}
                    width={bodyWidth}
                    height={height}
                    fill={color}
                  />
                )
              })}
            </svg>
          </div>

          {/* 日期轴 */}
          <div className="relative mt-1" style={{ height: 20, marginLeft: PLOT_LEFT }}>
            {dateLabels.map(({ index, date }) => (
              <span
                key={index}
                className="text-xs text-muted-foreground absolute"
                style={{
                  left: indexToX(index),
                  transform: 'translateX(-50%)',
                }}
              >
                {formatDateLabel(date)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 统计信息 */}
      {data.length > 0 && (() => {
        const latest = data[data.length - 1]
        const prev = data.length > 1 ? data[data.length - 2] : latest
        const change = latest.close - prev.close
        const changePercent = (change / prev.close) * 100
        const isUp = change >= 0

        return (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatItem label="最新价" value={latest.close.toFixed(2)} up={isUp} />
            <StatItem label="涨跌" value={`${change >= 0 ? '+' : ''}${change.toFixed(2)}`} up={isUp} />
            <StatItem label="涨跌幅" value={`${changePercent >= 0 ? '+' : ''}${changePercent.toFixed(2)}%`} up={isUp} />
            <StatItem label="成交量" value={formatVolume(latest.volume)} />
          </div>
        )
      })()}
    </div>
  )
}

function StatItem({ label, value, up }: { label: string; value: string; up?: boolean }) {
  return (
    <div className="bg-muted/30 rounded p-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn(
        'text-sm font-bold font-mono',
        up === true ? 'text-up' : up === false ? 'text-down' : ''
      )}>
        {value}
      </p>
    </div>
  )
}

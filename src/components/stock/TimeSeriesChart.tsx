// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { getStockPrices } from '@/services/api'
import { useTradingHours } from '@/hooks/useTradingHours'
import { cn } from '@/lib/utils'
import { formatVolume } from '@/lib/format'

interface TimeSeriesChartProps {
  thscode: string
  prevClose: number
}

interface PricePoint {
  time: string
  close: number
  volume: number
  turnover: number
  avgPrice: number
}

// ── 坐标常量 ──
const PLOT_LEFT = 56
const PLOT_RIGHT = 56
const TOOLTIP_W = 160
const MAX_POINTS = 300
const POLL_INTERVAL = 5000

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v))
}

function formatTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`
}

export function TimeSeriesChart({ thscode, prevClose }: TimeSeriesChartProps) {
  const { isTradingDay, session, shouldPoll } = useTradingHours()
  const [data, setData] = useState<PricePoint[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [view, setView] = useState<{ offset: number; count: number }>({ offset: 0, count: 0 })

  const chartRef = useRef<HTMLDivElement>(null)
  const dragState = useRef<{ startX: number; startOffset: number } | null>(null)
  const isDragging = useRef(false)
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map())
  const lastPointRef = useRef<string>('')
  const requestIdRef = useRef(0)
  const inFlightRef = useRef(false)

  // 切换标的时清空上一只股票的会话内分时点
  useEffect(() => {
    requestIdRef.current += 1
    inFlightRef.current = false
    setData([])
    setHoverIndex(null)
    setView({ offset: 0, count: 0 })
    lastPointRef.current = ''
  }, [thscode])

  // ── 快照轮询（累积价格点） ──
  const fetchSnapshot = useCallback(async (showLoading = false) => {
    // 429 退避可能超过轮询间隔；同一标的不启动重叠请求，避免旧请求持续被淘汰。
    if (inFlightRef.current) return
    inFlightRef.current = true
    const requestId = ++requestIdRef.current
    if (showLoading) {
      setLoading(true)
      setError(null)
    }
    try {
      const prices = await getStockPrices(thscode)
      if (requestIdRef.current !== requestId) return
      const p = prices[0]
      if (!p || p.last_price == null) return

      const now = new Date()
      const timeStr = formatTime(now)

      // 避免同一秒重复添加
      if (timeStr === lastPointRef.current) return
      lastPointRef.current = timeStr

      // 均价 = 当日累计成交额 / 当日累计成交量（API 返回的是累计值，直接除）
      const avgPrice = (p.volume && p.volume > 0)
        ? (p.turnover || 0) / p.volume
        : p.last_price

      const point: PricePoint = {
        time: timeStr,
        close: p.last_price,
        volume: p.volume || 0,
        turnover: p.turnover || 0,
        avgPrice,
      }

      setData(prev => {
        // 第一个点：用开盘价作为起点，让图从开盘画起
        const isContinuousTrading = isTradingDay && (session === 'morning' || session === 'afternoon')
        if (prev.length === 0 && isContinuousTrading && p.open_price != null && p.open_price !== p.last_price) {
          const openTime = '09:30:00'
          return [
            { time: openTime, close: p.open_price, volume: 0, turnover: 0, avgPrice: p.open_price },
            point,
          ]
        }
        const next = [...prev, point]
        if (next.length > MAX_POINTS) return next.slice(next.length - MAX_POINTS)
        return next
      })
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      setError(err instanceof Error ? err.message : '获取分时数据失败')
    } finally {
      if (requestIdRef.current === requestId) {
        inFlightRef.current = false
        setLoading(false)
      }
    }
  }, [thscode, isTradingDay, session])

  // 初始加载
  useEffect(() => {
    if (!shouldPoll) {
      setLoading(false)
      return
    }
    fetchSnapshot(true)
    return () => {
      requestIdRef.current += 1
      inFlightRef.current = false
    }
  }, [fetchSnapshot, shouldPoll])

  // 盘中实时轮询
  useEffect(() => {
    if (!shouldPoll) return
    const interval = setInterval(() => { fetchSnapshot() }, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [shouldPoll, fetchSnapshot])

  // 数据变化时更新 view（跟随最新数据）
  useEffect(() => {
    if (data.length > 0) {
      const count = Math.min(data.length, MAX_POINTS)
      setView({ offset: data.length - count, count })
    } else {
      setView({ offset: 0, count: 0 })
    }
  }, [data.length])

  // ── 可见区间 ──
  const visibleData = useMemo(() => {
    if (view.count === 0 || data.length === 0) return []
    const end = Math.min(view.offset + view.count, data.length)
    return data.slice(view.offset, end)
  }, [data, view])

  // ── 图表参数（昨收居中，上下对称） ──
  const chartParams = useMemo(() => {
    if (visibleData.length === 0 || prevClose <= 0) return null

    let maxPrice = prevClose
    let minPrice = prevClose
    for (const d of visibleData) {
      if (d.close > maxPrice) maxPrice = d.close
      if (d.close < minPrice) minPrice = d.close
      if (d.avgPrice > maxPrice) maxPrice = d.avgPrice
      if (d.avgPrice < minPrice) minPrice = d.avgPrice
    }

    // 以昨收为中心，上下对称扩展
    const rangeUp = maxPrice - prevClose
    const rangeDown = prevClose - minPrice
    const range = Math.max(rangeUp, rangeDown) || prevClose * 0.02
    const chartMax = prevClose + range * 1.1
    const chartMin = prevClose - range * 1.1
    const fullRange = chartMax - chartMin || 1

    const chartHeight = 300
    const volumeHeight = 60
    const priceHeight = chartHeight - volumeHeight - 20

    return {
      chartHeight,
      priceHeight,
      volumeHeight,
      chartMin,
      chartMax,
      fullRange,
      priceToY: (price: number) => priceHeight - ((price - chartMin) / fullRange) * priceHeight,
      pctToY: (pct: number) => priceHeight / 2 - (pct / 100) * (priceHeight / 2) * (100 / ((chartMax - chartMin) / prevClose * 100)),
    }
  }, [visibleData, prevClose])

  // ── ResizeObserver（图表渲染后绑定） ──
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
  const plotWidth = Math.max(0, containerWidth - PLOT_LEFT - PLOT_RIGHT)
  const slotWidth = view.count > 0 ? plotWidth / view.count : 0

  const indexToX = useCallback((i: number) => {
    return (i - view.offset) * slotWidth + slotWidth / 2
  }, [view.offset, slotWidth])

  const xToIndex = useCallback((x: number) => {
    return Math.floor(x / slotWidth) + view.offset
  }, [slotWidth, view.offset])

  // ── 时间轴标签 ──
  const timeLabels = useMemo(() => {
    if (view.count === 0 || plotWidth <= 0) return []
    const maxLabels = Math.max(1, Math.floor(plotWidth / 80))
    const step = Math.max(1, Math.ceil(view.count / maxLabels))
    const labels: { index: number; time: string }[] = []
    const end = Math.min(view.offset + view.count, data.length)
    for (let i = view.offset; i < end; i += step) {
      labels.push({ index: i, time: data[i].time })
    }
    return labels
  }, [view, plotWidth, data])

  // ── 指针事件 ──
  const DRAG_THRESHOLD = 5

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* synthetic */ }
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (activePointers.current.size === 1) {
      isDragging.current = false
      dragState.current = { startX: e.clientX, startOffset: view.offset }
    }
  }, [view.offset])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!activePointers.current.has(e.pointerId)) return
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (dragState.current && activePointers.current.size === 1) {
      const dx = e.clientX - dragState.current.startX
      if (!isDragging.current && Math.abs(dx) < DRAG_THRESHOLD) {
        // 未超过阈值，走 hover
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

    // Hover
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
  }, [slotWidth, view.count, view.offset, data.length, xToIndex])

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    activePointers.current.delete(e.pointerId)
    if (activePointers.current.size === 0) {
      isDragging.current = false
      dragState.current = null
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }, [])

  const handlePointerLeave = useCallback(() => {
    if (!isDragging.current) setHoverIndex(null)
  }, [])

  // ── 滚轮缩放 ──
  useEffect(() => {
    const el = chartRef.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (data.length === 0 || view.count === 0) return

      const factor = e.deltaY > 0 ? 1.1 : 0.9
      const newCount = clamp(Math.round(view.count * factor), 5, data.length)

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

  // 可见区间成交量最大值
  const maxVolume = useMemo(() => {
    let max = 0
    for (const d of visibleData) {
      if (d.volume > max) max = d.volume
    }
    return max || 1
  }, [visibleData])

  if (!chartParams) {
    return (
      <div className="flex items-center justify-center py-12">
        {loading ? (
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <span>加载中...</span>
          </div>
        ) : error ? (
          <div className="text-center">
            <p className="text-destructive mb-2">{error}</p>
            <button onClick={() => { fetchSnapshot(true) }} className="text-sm underline">重试</button>
          </div>
        ) : (
          <p className="text-muted-foreground">暂无分时数据</p>
        )}
      </div>
    )
  }

  const { priceHeight, volumeHeight, chartMin, fullRange, priceToY } = chartParams
  const hoveredData = hoverIndex !== null ? data[hoverIndex] : null

  // 判断整体涨跌（最后一根 vs 昨收）
  const lastClose = data.length > 0 ? data[data.length - 1].close : prevClose
  const isUp = lastClose >= prevClose
  const lineColor = isUp ? 'hsl(var(--up))' : 'hsl(var(--down))'
  const areaColor = isUp ? 'hsl(var(--up) / 0.15)' : 'hsl(var(--down) / 0.15)'

  // 构建折线 points
  const pricePoints: string[] = []
  const avgPoints: string[] = []
  for (let k = 0; k < visibleData.length; k++) {
    const i = view.offset + k
    const x = indexToX(i)
    pricePoints.push(`${x},${priceToY(visibleData[k].close)}`)
    avgPoints.push(`${x},${priceToY(visibleData[k].avgPrice)}`)
  }

  // 面积 polygon（折线 + 昨收基准线闭合）
  const prevCloseY = priceToY(prevClose)
  const areaPoints = pricePoints.length > 0
    ? [...pricePoints, `${indexToX(view.offset + visibleData.length - 1)},${prevCloseY}`, `${indexToX(view.offset)},${prevCloseY}`]
    : []

  return (
    <div
      ref={chartRef}
      className="bg-muted/30 rounded-lg p-3 touch-none select-none cursor-crosshair"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      <p className="text-xs text-muted-foreground mb-2">
        受 API 限制，分时数据从当前时间开始累计，刷新页面后重置
      </p>
      <div style={{ width: '100%', height: chartParams.chartHeight + 20 }}>
        {/* 价格区 */}
        <div className="relative" style={{ height: priceHeight }}>
          {/* 网格线 + 价格轴 + 涨跌幅轴 */}
          {[0, 0.25, 0.5, 0.75, 1].map(ratio => {
            const price = chartMin + fullRange * ratio
            const y = priceToY(price)
            const pct = ((price - prevClose) / prevClose) * 100
            return (
              <div key={ratio} className="absolute left-0 right-0 flex items-center" style={{ top: y }}>
                <span className="text-xs text-muted-foreground w-14 text-right tabular-nums shrink-0">
                  {price.toFixed(2)}
                </span>
                <div className="flex-1 h-px bg-border/50" />
                <span className={cn(
                  'text-xs w-14 text-left tabular-nums shrink-0',
                  pct > 0 ? 'text-up' : pct < 0 ? 'text-down' : 'text-muted-foreground'
                )}>
                  {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
                </span>
              </div>
            )
          })}

          {/* SVG 图表 */}
          <svg
            className="absolute top-0"
            style={{ left: PLOT_LEFT, width: plotWidth, height: priceHeight, overflow: 'visible' }}
          >
            {/* 昨收基准线 */}
            <line
              x1={0}
              y1={prevCloseY}
              x2={plotWidth}
              y2={prevCloseY}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth="1"
              strokeDasharray="4,4"
              opacity="0.5"
            />

            {/* 面积填充 */}
            {areaPoints.length > 2 && (
              <polygon points={areaPoints.join(' ')} fill={areaColor} />
            )}

            {/* 价格折线 */}
            {pricePoints.length > 1 && (
              <polyline
                points={pricePoints.join(' ')}
                fill="none"
                stroke={lineColor}
                strokeWidth="1.5"
              />
            )}

            {/* 均价线 */}
            {avgPoints.length > 1 && (
              <polyline
                points={avgPoints.join(' ')}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1"
                opacity="0.8"
              />
            )}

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
                <line
                  x1={0}
                  y1={priceToY(data[hoverIndex].close)}
                  x2={plotWidth}
                  y2={priceToY(data[hoverIndex].close)}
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
              <p className="font-medium mb-1">{hoveredData.time}</p>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
                <span className="text-muted-foreground">价格</span>
                <span className={cn('font-mono text-right', hoveredData.close >= prevClose ? 'text-up' : 'text-down')}>
                  {hoveredData.close.toFixed(2)}
                </span>
                <span className="text-muted-foreground">涨跌幅</span>
                <span className={cn('font-mono text-right', hoveredData.close >= prevClose ? 'text-up' : 'text-down')}>
                  {((hoveredData.close - prevClose) / prevClose * 100).toFixed(2)}%
                </span>
                <span className="text-muted-foreground">均价</span>
                <span className="font-mono text-right text-amber-500">{hoveredData.avgPrice.toFixed(2)}</span>
                <span className="text-muted-foreground">成交量</span>
                <span className="font-mono text-right">{formatVolume(hoveredData.volume)}</span>
              </div>
            </div>
          )}
        </div>

        {/* 成交量 */}
        <div className="relative mt-1" style={{ height: volumeHeight }}>
          <span className="text-xs text-muted-foreground absolute left-0 top-0 w-14 text-right">量</span>
          <svg
            className="absolute top-0"
            style={{ left: PLOT_LEFT, width: plotWidth, height: volumeHeight, overflow: 'visible' }}
          >
            {visibleData.map((d, k) => {
              const i = view.offset + k
              const x = indexToX(i)
              const isUp = d.close >= prevClose
              const height = (d.volume / maxVolume) * (volumeHeight - 10)
              const color = isUp ? 'hsl(var(--up) / 0.7)' : 'hsl(var(--down) / 0.7)'
              const barWidth = Math.max(1, slotWidth * 0.7)
              return (
                <rect
                  key={i}
                  x={x - barWidth / 2}
                  y={volumeHeight - height}
                  width={barWidth}
                  height={height}
                  fill={color}
                />
              )
            })}
          </svg>
        </div>

        {/* 时间轴 */}
        <div className="relative mt-1" style={{ height: 20, marginLeft: PLOT_LEFT, marginRight: PLOT_RIGHT }}>
          {timeLabels.map(({ index, time }) => (
            <span
              key={index}
              className="text-xs text-muted-foreground absolute"
              style={{ left: indexToX(index), transform: 'translateX(-50%)' }}
            >
              {time}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

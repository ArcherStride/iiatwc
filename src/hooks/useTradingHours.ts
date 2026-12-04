import { useState, useEffect } from 'react'
import { getTradingDays } from '@/services/api'
import { getCached, setCache } from '@/lib/cache'
import { getTradingSession, shouldPoll, isTradingDay } from '@/lib/trading'
import type { TradingSession } from '@/lib/trading'

interface UseTradingHoursResult {
  isTradingDay: boolean
  session: TradingSession
  shouldPoll: boolean
  sessionLabel: string
}

const TRADING_DAYS_CACHE_KEY = 'trading_days'
const TRADING_DAYS_TTL = 24 * 60 * 60 * 1000 // 24 小时缓存

// 模块级单例：多个组件各自调用 useTradingHours 时，仅首个实例发起日历请求，
// 其余实例直接复用，避免重复请求 trading-days
let tradingDaysPromise: Promise<string[]> | null = null
function loadTradingDays(): Promise<string[]> {
  if (!tradingDaysPromise) {
    tradingDaysPromise = getTradingDays()
      .then(days => {
        const dateStrs = days.map(d => d.date)
        setCache(TRADING_DAYS_CACHE_KEY, dateStrs)
        return dateStrs
      })
      .catch(() => {
        tradingDaysPromise = null // 失败允许下次重试
        return []
      })
  }
  return tradingDaysPromise
}

export function useTradingHours(): UseTradingHoursResult {
  const [tradingDays, setTradingDays] = useState<string[]>(() => {
    return getCached<string[]>(TRADING_DAYS_CACHE_KEY, TRADING_DAYS_TTL) || []
  })
  const [session, setSession] = useState<TradingSession>(() => getTradingSession())

  // 加载交易日历（单例，多实例共享）
  useEffect(() => {
    if (tradingDays.length > 0) return
    let cancelled = false
    loadTradingDays().then(dateStrs => {
      if (cancelled || dateStrs.length === 0) return
      setTradingDays(dateStrs)
    })
    return () => { cancelled = true }
  }, [tradingDays.length])

  // 每 30s 重新判断交易时段；仅当时段变化时更新，避免无谓重渲染
  useEffect(() => {
    const interval = setInterval(() => {
      setSession(prev => {
        const next = getTradingSession()
        return next === prev ? prev : next
      })
    }, 30000)
    return () => clearInterval(interval)
  }, [])

  const todayIsTradingDay = tradingDays.length > 0
    ? isTradingDay(new Date(), tradingDays)
    : [1, 2, 3, 4, 5].includes(new Date().getDay())

  const effectiveSession = todayIsTradingDay ? session : 'closed'
  const poll = todayIsTradingDay && shouldPoll(effectiveSession)

  const sessionLabel = todayIsTradingDay
    ? { pre: '集合竞价', morning: '早盘', lunch: '午休', afternoon: '午盘', closed: '已收盘' }[effectiveSession]
    : '非交易日'

  return {
    isTradingDay: todayIsTradingDay,
    session: effectiveSession,
    shouldPoll: poll,
    sessionLabel,
  }
}

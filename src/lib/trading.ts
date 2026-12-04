// A 股交易时段判断

export type TradingSession = 'pre' | 'morning' | 'lunch' | 'afternoon' | 'closed'

export const SESSION_LABELS: Record<TradingSession, string> = {
  pre: '集合竞价',
  morning: '早盘',
  lunch: '午休',
  afternoon: '午盘',
  closed: '已收盘',
}

// 判断当前交易时段（基于本地时间，A 股为北京时间）
export function getTradingSession(date: Date = new Date()): TradingSession {
  const day = date.getDay()
  // 周末休市
  if (day === 0 || day === 6) return 'closed'

  const minutes = date.getHours() * 60 + date.getMinutes()

  if (minutes < 9 * 60 + 15) return 'closed'        // 9:15 前
  if (minutes < 9 * 60 + 25) return 'pre'            // 9:15-9:25 集合竞价
  if (minutes < 9 * 60 + 30) return 'closed'         // 9:25-9:30 竞价撮合
  if (minutes < 11 * 60 + 30) return 'morning'       // 9:30-11:30 早盘
  if (minutes < 13 * 60) return 'lunch'              // 11:30-13:00 午休
  if (minutes < 15 * 60) return 'afternoon'          // 13:00-15:00 午盘
  return 'closed'                                    // 15:00 后
}

// 是否应该轮询（盘中实时刷新）
export function shouldPoll(session: TradingSession): boolean {
  return session === 'pre' || session === 'morning' || session === 'afternoon'
}

// 判断是否交易日（基于交易日历）
export function isTradingDay(date: Date, tradingDays: string[]): boolean {
  const dateStr = date.toISOString().slice(0, 10)
  return tradingDays.includes(dateStr)
}

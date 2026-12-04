// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { describe, it, expect } from 'vitest'
import { getTradingSession, shouldPoll, isTradingDay } from '@/lib/trading'

describe('getTradingSession', () => {
  it('周末返回 closed', () => {
    // 2026-09-05 是周六
    expect(getTradingSession(new Date(2026, 8, 5))).toBe('closed')
    // 2026-09-06 是周日
    expect(getTradingSession(new Date(2026, 8, 6))).toBe('closed')
  })

  it('9:15 前返回 closed', () => {
    // 2026-09-01 是周二
    expect(getTradingSession(new Date(2026, 8, 1, 9, 10))).toBe('closed')
  })

  it('9:15-9:25 返回 pre（集合竞价）', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 9, 20))).toBe('pre')
  })

  it('9:25-9:30 返回 closed（竞价撮合）', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 9, 27))).toBe('closed')
  })

  it('9:30-11:30 返回 morning（早盘）', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 10, 0))).toBe('morning')
    expect(getTradingSession(new Date(2026, 8, 1, 11, 29))).toBe('morning')
  })

  it('11:30-13:00 返回 lunch（午休）', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 12, 0))).toBe('lunch')
  })

  it('13:00-15:00 返回 afternoon（午盘）', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 14, 0))).toBe('afternoon')
  })

  it('15:00 后返回 closed', () => {
    expect(getTradingSession(new Date(2026, 8, 1, 15, 30))).toBe('closed')
  })
})

describe('shouldPoll', () => {
  it('盘中时段应轮询', () => {
    expect(shouldPoll('pre')).toBe(true)
    expect(shouldPoll('morning')).toBe(true)
    expect(shouldPoll('afternoon')).toBe(true)
  })

  it('非盘中时段不轮询', () => {
    expect(shouldPoll('lunch')).toBe(false)
    expect(shouldPoll('closed')).toBe(false)
  })
})

describe('isTradingDay', () => {
  it('日期在交易日历中返回 true', () => {
    const date = new Date('2026-09-01T00:00:00Z')
    expect(isTradingDay(date, ['2026-09-01', '2026-09-02'])).toBe(true)
  })

  it('日期不在交易日历中返回 false', () => {
    const date = new Date('2026-09-03T00:00:00Z')
    expect(isTradingDay(date, ['2026-09-01', '2026-09-02'])).toBe(false)
  })
})

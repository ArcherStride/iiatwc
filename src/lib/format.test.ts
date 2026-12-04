// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { describe, it, expect } from 'vitest'
import { formatNumber, formatTurnover, formatVolume } from '@/lib/format'

describe('formatNumber', () => {
  it('小于 1 万直接显示', () => {
    expect(formatNumber(9999)).toBe('9999')
    expect(formatNumber(0)).toBe('0')
  })

  it('1 万 ~ 1 亿显示为万', () => {
    expect(formatNumber(10000)).toBe('1.00万')
    expect(formatNumber(123456)).toBe('12.35万')
    expect(formatNumber(99999999)).toBe('10000.00万')
  })

  it('大于等于 1 亿显示为亿', () => {
    expect(formatNumber(100000000)).toBe('1.00亿')
    expect(formatNumber(1234567890)).toBe('12.35亿')
  })
})

describe('formatTurnover', () => {
  it('与 formatNumber 行为一致', () => {
    expect(formatTurnover(50000)).toBe('5.00万')
    expect(formatTurnover(200000000)).toBe('2.00亿')
    expect(formatTurnover(500)).toBe('500')
  })
})

describe('formatVolume', () => {
  it('与 formatNumber 行为一致', () => {
    expect(formatVolume(15000)).toBe('1.50万')
    expect(formatVolume(300000000)).toBe('3.00亿')
  })
})

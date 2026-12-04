import { afterEach, describe, expect, it, vi } from 'vitest'
import { getHistoricalKline, getIndexHistoricalKline, getIndexPrices } from '@/services/api'

function mockApiResponse() {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ code: 0, message: 'ok', request_id: 'test', data: { item: [] } }),
  })
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('localStorage', { getItem: () => 'test-api-key' })
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('指数行情 API', () => {
  it('指数快照使用指数端点并传递代码列表', async () => {
    const fetchMock = mockApiResponse()

    await getIndexPrices(['000001.SH', '399001.SZ'])

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/api/a-share-index/prices/snapshot')
    expect(url.searchParams.get('thscodes')).toBe('000001.SH,399001.SZ')
  })

  it('指数历史 K 线固定日线且不发送复权参数', async () => {
    const fetchMock = mockApiResponse()

    await getIndexHistoricalKline('000001.SH', 1000, 2000)

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/api/a-share-index/prices/historical')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      thscode: '000001.SH',
      interval: '1d',
      start: '1000',
      end: '2000',
    })
    expect(url.searchParams.has('adjust')).toBe(false)
  })
})

describe('股票历史行情 API', () => {
  it('固定日线并始终传递起止时间', async () => {
    const fetchMock = mockApiResponse()

    await getHistoricalKline('600000.SH', 1000, 2000, 'forward')

    const url = new URL(fetchMock.mock.calls[0][0])
    expect(url.pathname).toBe('/api/a-share/prices/historical')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      thscode: '600000.SH',
      interval: '1d',
      start: '1000',
      end: '2000',
      adjust: 'forward',
    })
  })
})

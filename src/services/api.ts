// API 配置
const API_BASE_URL = 'https://fuyao.aicubes.cn'

interface ApiResponse<T> {
  code: number
  message: string
  request_id: string
  data: T
}

// 行情快照响应
interface PriceSnapshotData {
  timestamp: number
  total: number
  item: StockPrice[]
}

export interface StockPrice {
  thscode: string
  ticker?: string
  name?: string
  last_price?: number
  price_change?: number
  price_change_ratio_pct?: number
  open_price?: number
  high_price?: number
  low_price?: number
  prev_price?: number
  volume?: number
  turnover?: number
}

// K线响应
interface KlineData {
  timestamp: number | null
  thscode: string
  interval: string
  adjust: string
  item: KlineItem[]
}

export interface KlineItem {
  date_ms: number
  open_price: number
  close_price: number
  high_price: number
  low_price: number
  volume: number
  turnover: number
}

// 搜索响应
interface SearchResultData {
  timestamp: number
  item: SearchResult[]
}

export interface SearchResult {
  thscode: string
  name: string
  ticker?: string
  exchange?: string
  asset_type: string
  currency?: string
}

// 获取 API Key（从 localStorage）
function getApiKey(): string {
  const key = localStorage.getItem('api_key')
  if (!key) {
    throw new Error('API Key not configured')
  }
  return key
}

// ===== 请求级缓存 + 限流退避 =====

// 短 TTL 请求缓存：同一 endpoint+params 在 TTL 内复用结果，
// 避免多个组件（如详情页头部 + 分时图）在轮询周期内重复拉取同一快照
const requestCache = new Map<string, { value: unknown; timestamp: number }>()
const REQUEST_CACHE_TTL = 3000 // 3s：远小于 5s 轮询间隔，轮询时缓存必已过期

// 429 限流指数退避配置
const MAX_RETRIES = 3
const BASE_BACKOFF_MS = 1000

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })
  })
}

// 通用请求方法（带 429 退避重试 + 短 TTL 缓存）
async function request<T>(
  endpoint: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
  useCache: boolean = true
): Promise<T> {
  const url = new URL(`${API_BASE_URL}${endpoint}`)
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.append(key, value)
  })

  // 命中缓存直接返回（仅对非取消场景生效）
  if (useCache && !signal?.aborted) {
    const cached = requestCache.get(url.toString())
    if (cached && Date.now() - cached.timestamp < REQUEST_CACHE_TTL) {
      return cached.value as T
    }
  }

  let lastError: Error | null = null
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError')
    }
    if (attempt > 0) {
      // 指数退避：1s → 2s → 4s
      await sleep(BASE_BACKOFF_MS * 2 ** (attempt - 1), signal)
    }

    let response: Response
    try {
      response = await fetch(url.toString(), {
        headers: { 'X-api-key': getApiKey() },
        signal,
      })
    } catch (err) {
      // 网络错误 / 主动取消：不重试，直接抛出
      throw err
    }

    // 429 限流：退避后重试
    if (response.status === 429 && attempt < MAX_RETRIES) {
      const retryAfter = Number(response.headers.get('Retry-After'))
      const backoff = Number.isFinite(retryAfter) && retryAfter > 0
        ? retryAfter * 1000
        : BASE_BACKOFF_MS * 2 ** attempt
      lastError = new Error('API rate limited (429)')
      await sleep(backoff, signal)
      continue
    }

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`)
    }

    const result: ApiResponse<T> = await response.json()
    if (result.code !== 0) {
      throw new Error(`API error: ${result.message} (code: ${result.code})`)
    }

    if (useCache) {
      requestCache.set(url.toString(), { value: result.data, timestamp: Date.now() })
    }
    return result.data
  }

  throw lastError ?? new Error('API request failed after retries')
}

// A 股行情快照
export async function getStockPrices(thscodes?: string, limit?: number, offset?: number, signal?: AbortSignal): Promise<StockPrice[]> {
  const params: Record<string, string> = {}
  if (thscodes) params.thscodes = thscodes
  if (limit) params.limit = String(limit)
  if (offset) params.offset = String(offset)

  const data = await request<PriceSnapshotData>('/api/a-share/prices/snapshot', params, signal)
  return data.item || []
}

// A 股历史 K 线
export async function getHistoricalKline(
  thscode: string,
  start: number,
  end: number,
  adjust: string = 'forward',
  signal?: AbortSignal
): Promise<KlineItem[]> {
  const params: Record<string, string> = {
    thscode,
    interval: '1d',
    start: String(start),
    end: String(end),
    adjust,
  }

  const data = await request<KlineData>('/api/a-share/prices/historical', params, signal)
  return data.item || []
}

// 指数历史 K 线
export async function getIndexHistoricalKline(
  thscode: string,
  start: number,
  end: number,
  signal?: AbortSignal
): Promise<KlineItem[]> {
  const params: Record<string, string> = {
    thscode,
    interval: '1d',
    start: String(start),
    end: String(end),
  }

  const data = await request<KlineData>('/api/a-share-index/prices/historical', params, signal)
  return data.item || []
}

// 标的搜索
export async function searchTickers(
  q: string,
  exchange?: string,
  asset_type?: string,
  limit: number = 20,
  signal?: AbortSignal
): Promise<SearchResult[]> {
  const params: Record<string, string> = {
    q,
    limit: String(limit),
  }
  if (exchange) params.exchange = exchange
  if (asset_type) params.asset_type = asset_type

  const data = await request<SearchResultData>('/api/meta/tickers/search', params, signal)
  return data.item || []
}

// 全市场标的列表
export async function getTickerList(
  asset_type: string = 'a-share',
  limit: number = 100,
  offset: number = 0
): Promise<SearchResult[]> {
  const params: Record<string, string> = {
    asset_type,
    limit: String(limit),
    offset: String(offset),
  }

  const data = await request<SearchResultData>('/api/meta/tickers/list', params)
  return data.item || []
}

// 交易日历
interface TradingDayData {
  timestamp: number
  item: TradingDay[]
}

export interface TradingDay {
  date_ms: number
  date: string
}

export async function getTradingDays(signal?: AbortSignal): Promise<TradingDay[]> {
  const data = await request<TradingDayData>('/api/a-share/calendar/trading-days', {}, signal)
  return data.item || []
}

// 涨停池
interface LimitUpPoolData {
  timestamp: number
  pagination: { total: number; pages: number; size: number; page: number }
  item: LimitUpItem[]
}

export interface LimitUpItem {
  thscode: string
  ticker: string
  name: string
  is_st: boolean
  is_new: boolean
  last_price: number
  price_change_ratio_pct: number
  limit_up_time: string
  limit_up_reason: string | null
  continue_day_text: string
  continue_day_cnt: number
  seal_money: number
  max_seal_money: number
}

export async function getLimitUpPool(date: string, signal?: AbortSignal): Promise<LimitUpItem[]> {
  const data = await request<LimitUpPoolData>('/api/a-share/special-data/limit-up-pool', { date }, signal)
  return data.item || []
}

// 异动分析
interface AnomalyListData {
  timestamp: number
  item: AnomalyItem[]
}

export interface AnomalyItem {
  thscode: string
  stock_name: string
  tag_name: string
  analysis_content: string
  keyword_list: string[]
}

export async function getAnomalyList(tagCodes: string[], signal?: AbortSignal): Promise<AnomalyItem[]> {
  const data = await request<AnomalyListData>('/api/a-share/special-data/anomaly-analysis-list', {
    tag_codes: tagCodes.join(','),
  }, signal)
  return data.item || []
}

// 利润表
interface IncomeStatementsData {
  timestamp: number
  item: IncomeStatement[]
}

export interface IncomeStatement {
  thscode: string
  ticker: string
  period: string
  fiscal_year: number
  fiscal_period: string
  report_date_ms: number
  period_end_ms: number
  currency: string
  operating_income: number
  operating_costs: number
  operating_expenses: number
  sales_fee: number
  manage_fee: number
  research_and_development_expenses: number
  operating_profit: number
  interest_expenses: number
  profit_total: number
  income_tax_expense: number
  net_profit: number
  parent_holder_net_profit: number
  basic_eps: number
}

export async function getIncomeStatements(
  thscode: string,
  period: 'annual' | 'quarterly' = 'quarterly',
  limit: number = 8,
  signal?: AbortSignal
): Promise<IncomeStatement[]> {
  const data = await request<IncomeStatementsData>('/api/a-share/financials/income-statements', {
    thscode,
    period,
    limit: String(limit),
  }, signal)
  return data.item || []
}

// 财务指标
interface FinancialIndicatorsData {
  thscode: string
  report: string
  abilities: {
    ability: string
    indicators: { index_id: string; value: string | null }[]
  }[]
}

export interface FinancialIndicator {
  index_id: string
  value: string | null
}

export interface FinancialAbility {
  ability: string
  indicators: FinancialIndicator[]
}

export async function getFinancialIndicators(
  thscode: string,
  report: string,
  signal?: AbortSignal
): Promise<FinancialAbility[]> {
  const data = await request<FinancialIndicatorsData>('/api/a-share/financials/indicators', {
    thscode,
    report,
  }, signal)
  return data.abilities || []
}

// 复权因子
interface AdjustmentFactorsData {
  thscode: string
  ticker: string
  item: AdjustmentFactor[]
}

export interface AdjustmentFactor {
  ticker: string
  ex_date_ms: number
  dividend_per_share: number
  per_share_bonus: number
}

export async function getAdjustmentFactors(
  thscode: string,
  from: string,
  to: string,
  signal?: AbortSignal
): Promise<AdjustmentFactor[]> {
  const data = await request<AdjustmentFactorsData>('/api/a-share/corporate-actions/adjustment-factors', {
    thscode,
    from,
    to,
  }, signal)
  return data.item || []
}

// ===== 指数 / 板块 =====

// 同花顺指数目录
interface IndexCatalogData {
  timestamp: number
  item: IndexCatalogItem[]
}

export interface IndexCatalogItem {
  thscode: string
  name: string
}

export type IndexTag = 'cn_concept' | 'region' | 'tszs' | 'industry'

export async function getIndexCatalog(
  tag: IndexTag = 'industry',
  signal?: AbortSignal
): Promise<IndexCatalogItem[]> {
  const data = await request<IndexCatalogData>('/api/a-share-index/catalog/ths-index-list', {
    tag,
  }, signal)
  return data.item || []
}

// 指数成分股
interface IndexConstituentsData {
  timestamp: number
  item: IndexConstituent[]
}

export interface IndexConstituent {
  thscode: string
  ticker: string
  name: string
}

export async function getIndexConstituents(
  thscode: string,
  signal?: AbortSignal
): Promise<IndexConstituent[]> {
  const data = await request<IndexConstituentsData>('/api/a-share-index/constituents/ths-stock-list', {
    thscode,
  }, signal)
  return data.item || []
}

// 指数行情快照（必须传 thscodes，逗号分隔）
export async function getIndexPrices(
  thscodes: string[],
  signal?: AbortSignal
): Promise<StockPrice[]> {
  const data = await request<PriceSnapshotData>('/api/a-share-index/prices/snapshot', {
    thscodes: thscodes.join(','),
  }, signal)
  return data.item || []
}

// ===== 同花顺热榜 =====

interface HotListData {
  timestamp: number
  item: HotListItem[]
}

export interface HotListItem {
  thscode: string
  ticker: string
  name: string
  rank: number
  heat: string
  rank_change: number | null
  rank_trend: 'up' | 'down' | 'flat' | 'unknown'
}

export type HotPeriod = 'day' | 'hour'

// A 股热股榜单 Top30
export async function getHotStockList(
  period: HotPeriod = 'day',
  signal?: AbortSignal
): Promise<HotListItem[]> {
  const data = await request<HotListData>('/api/a-share/special-data/hot-stock-list', {
    period,
  }, signal)
  return data.item || []
}

// A 股热度飙升榜 Top30
export async function getSkyrocketList(
  period: HotPeriod = 'day',
  signal?: AbortSignal
): Promise<HotListItem[]> {
  const data = await request<HotListData>('/api/a-share/special-data/skyrocket-list', {
    period,
  }, signal)
  return data.item || []
}

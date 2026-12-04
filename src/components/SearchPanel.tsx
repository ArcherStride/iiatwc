// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { useState, useEffect, useRef, useCallback } from 'react'
import { searchTickers } from '@/services/api'
import type { SearchResult } from '@/services/api'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { X, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

interface SearchPanelProps {
  onClose: () => void
  onAdd: (stock: { thscode: string; name: string }) => void
}

const HISTORY_KEY = 'a-share-search-history'

export function SearchPanel({ onClose, onAdd }: SearchPanelProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showResults, setShowResults] = useState(false)
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY)
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })
  const [highlightIndex, setHighlightIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  // 自动聚焦
  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  // ESC 关闭
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // 保存搜索历史
  const saveHistory = useCallback((q: string) => {
    setHistory(prev => {
      const next = [q, ...prev.filter(h => h !== q)].slice(0, 10)
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

  // 搜索防抖 + AbortController
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setShowResults(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)
    const controller = new AbortController()
    abortRef.current = controller

    const timer = setTimeout(async () => {
      try {
        const data = await searchTickers(query.trim(), undefined, 'a-share', 20, controller.signal)
        if (!controller.signal.aborted) {
          setResults(data)
          setShowResults(true)
          setHighlightIndex(-1)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : '搜索失败')
          setResults([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }, 300)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const handleAdd = (stock: { thscode: string; name: string }) => {
    saveHistory(query.trim())
    onAdd(stock)
    setQuery('')
    setResults([])
    setShowResults(false)
  }

  // 键盘导航
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showResults || results.length === 0) return

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightIndex(prev => (prev + 1) % results.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightIndex(prev => (prev <= 0 ? results.length - 1 : prev - 1))
    } else if (e.key === 'Enter' && highlightIndex >= 0) {
      e.preventDefault()
      const stock = results[highlightIndex]
      handleAdd({ thscode: stock.thscode, name: stock.name })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/50"
      onClick={onClose}
    >
      <Card
        className="w-full max-w-lg bg-card border-border shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">添加自选股</CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={inputRef}
              placeholder="输入股票代码、名称或拼音搜索..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="pl-9"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* 错误提示 */}
          {error && (
            <div className="px-4 py-3 border-t">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          )}

          {showResults && (
            <div className="max-h-80 overflow-auto border-t">
              {results.length === 0 && !error ? (
                <div className="py-8 text-center text-muted-foreground text-sm">
                  {loading ? '搜索中...' : '未找到相关股票'}
                </div>
              ) : (
                results.map((stock, index) => (
                  <div
                    key={stock.thscode}
                    className={cn(
                      'flex items-center justify-between px-4 py-3 border-b last:border-b-0 transition-colors',
                      index === highlightIndex ? 'bg-muted' : 'hover:bg-muted/50'
                    )}
                  >
                    <div>
                      <p className="font-medium text-sm">{stock.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {stock.thscode} {stock.exchange ? `· ${stock.exchange}` : ''}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAdd({ thscode: stock.thscode, name: stock.name })}
                    >
                      添加
                    </Button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 搜索历史 */}
          {!showResults && history.length > 0 && (
            <div className="p-4">
              <p className="text-xs text-muted-foreground mb-3">最近搜索</p>
              <div className="flex flex-wrap gap-2 mb-4">
                {history.map(name => (
                  <Button
                    key={name}
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => setQuery(name)}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* 热门股票 */}
          {!showResults && (
            <div className="p-4">
              <p className="text-xs text-muted-foreground mb-3">热门股票</p>
              <div className="flex flex-wrap gap-2">
                {['上证指数', '深证成指', '创业板指', '沪深300', '贵州茅台', '宁德时代', '比亚迪', '中国平安'].map(name => (
                  <Button
                    key={name}
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery(name)
                    }}
                  >
                    {name}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

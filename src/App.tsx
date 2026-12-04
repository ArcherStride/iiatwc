// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { useState } from 'react'
import { MainPanel } from './components/MainPanel'
import { Button } from './components/ui/button'
import { KeyRound, Eye, EyeOff } from 'lucide-react'

function App() {
  const [showKey, setShowKey] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [inputKey, setInputKey] = useState('')
  const [isConfigured, setIsConfigured] = useState(() => {
    return !!localStorage.getItem('api_key')
  })

  const handleSave = () => {
    const key = inputKey.trim()
    if (!key) {
      setError('请输入 API Key')
      return
    }
    localStorage.setItem('api_key', key)
    setError(null)
    setIsConfigured(true)
  }

  if (!isConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-primary/10">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary/20 text-primary mb-4">
              <svg className="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
                <polyline points="16 7 22 7 22 13" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold mb-2">A股实时行情终端</h1>
            <p className="text-muted-foreground text-sm">
              基于同花顺金融数据 API
            </p>
          </div>

          <div className="bg-card rounded-xl border p-6 space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">
                API Key
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type={showKey ? 'text' : 'password'}
                  className="flex h-10 w-full rounded-md border border-input bg-background pl-9 pr-10 text-sm"
                  placeholder="请输入你的 API Key"
                  value={inputKey}
                  onChange={e => {
                    setInputKey(e.target.value)
                    setError(null)
                  }}
                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 p-0"
                  onClick={() => setShowKey(!showKey)}
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              {error && (
                <p className="text-xs text-destructive mt-1">{error}</p>
              )}
            </div>

            <Button
              className="w-full"
              onClick={handleSave}
            >
              启动终端
            </Button>

            <p className="text-xs text-muted-foreground text-center">
              还没有 API Key？{' '}
              <a
                href="https://fuyao.aicubes.cn/admin/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                登录同花顺后台创建 API Key
              </a>
            </p>
          </div>
        </div>
      </div>
    )
  }

  return <MainPanel />
}

export default App
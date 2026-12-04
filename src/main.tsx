// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'

// 首屏同步应用主题，避免闪烁（FOUC）
;(function applyInitialTheme() {
  const saved = localStorage.getItem('theme')
  const theme = saved === 'dark' || saved === 'system' ? saved : 'light'
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme
  document.documentElement.dataset.theme = resolved
})()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)

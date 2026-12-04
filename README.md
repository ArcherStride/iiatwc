> 📊 **free trading signals — daily picks** · [daily picks](https://194-242-56-10.sslip.io/m/gh)

# A-Share Real-Time Market Terminal

A responsive web terminal for watching A-share market moves and digging into individual stocks.

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20%20%7C%2022%20%7C%2024%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)

Live quotes · K-line and intraday charts · Financial metrics · Limit-up and unusual activity · Hot stocks and sectors

> [!IMPORTANT]
> The data shown in this project comes from third-party services and is intended for learning and technical exchange only. It is not investment advice. Quotes may be delayed, incomplete, or inaccurate — always defer to the exchanges and licensed institutions.

**Data source:** Every data endpoint in this project uses the Tonghuashun financial data service provided by
[HiThink-Tech/Financial-API](https://github.com/HiThink-Tech/Financial-API).

## Contents

- [Highlights](#highlights)
- [Features](#features)
- [Quick start](#quick-start)
- [Common commands](#common-commands)
- [Project structure](#project-structure)
- [Data and refresh behavior](#data-and-refresh-behavior)
- [Local storage and privacy](#local-storage-and-privacy)
- [Deployment](#deployment)
- [FAQ](#faq)
- [Contributing](#contributing)
- [License](#license)

## Highlights

- **One view for the whole market**: watchlists, market rankings, stock details, special-market screens, and sector constituents.
- **Interactive charts**: daily / weekly / monthly K-lines, forward and backward adjustment, moving-average overlays, drag and zoom, plus intraday trend lines.
- **A-share conventions built in**: red for gains, green for losses, with opening auction, morning session, lunch break, afternoon session, and close all recognized.
- **Responsive layout**: fits both desktop and mobile, with light, dark, and follow-system themes.
- **Frontend only**: nothing to host on the backend; your API key, watchlist, theme, and search history all stay in the current browser.

## Features

| Module | What it does |
| --- | --- |
| Watchlist | Search and add stocks, live quotes, sorting, gain/loss stats, local persistence |
| Market rankings | A-share rankings by change, turnover value, and volume |
| K-line analysis | Daily / weekly / monthly K-lines, ranges from the past month through all history, forward / backward / no adjustment, MA5 / MA10 / MA20 / MA60 |
| Stock details | Intraday trend, price and volume data, financial metrics, income statement, adjustment factors, and valuation data |
| Special-market screens | Limit-up pool, unusual-activity tags, the Tonghuashun hot-stock list, and the heat-surge list |
| Sector data | Industry, concept, region, and featured indices, plus their constituents |
| Trading calendar | Uses trading-day data to determine open/closed status and to gate intraday polling for trend lines, hot lists, sectors, and more |

## Quick start

### Requirements

- [Node.js](https://nodejs.org/) 20, 22, or 24+
- npm (comes with Node.js)
- A working third-party market data API key

### 1. Clone and install

```bash
git clone https://github.com/Super-liang/a-share-market-terminal.git
cd a-share-market-terminal
npm ci
```

### 2. Start the dev server

```bash
npm run dev
```

Open the local address printed in the terminal (the default is <http://localhost:5173>).

### 3. Configure your API key

On first load, enter the API key you obtained from the
[data service console](https://fuyao.aicubes.cn/admin/), then click “启动终端”.
The app saves the key to the current browser's `localStorage` and sends it straight to the data service in the `X-api-key` request header.

> [!CAUTION]
> Never put your API key in source code, commit history, screenshots, or public issues. On a shared or public device, clear that site's browser data when you're done.

## Common commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run test` | Run the Vitest unit tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Run the TypeScript type check |
| `npm run build` | Type-check and produce the `dist/` production build |
| `npm run preview` | Preview the production build locally |

## Project structure

```text
.
├── src/
│   ├── components/
│   │   ├── sector/          # Sector data and constituents
│   │   ├── special/         # Limit-up pool, unusual activity, and hot lists
│   │   ├── stock/           # Stock details, intraday, financials, and valuation
│   │   ├── ui/              # Base components: Button, Badge, Card, Table, Tabs, etc.
│   │   ├── KlineChart.tsx   # Interactive K-line chart
│   │   └── MainPanel.tsx    # Main navigation and page composition
│   ├── hooks/               # Hooks for quotes, trading sessions, watchlist, and theme
│   ├── lib/                 # Caching, formatting, trading sessions, and shared utilities
│   ├── services/api.ts      # Third-party API requests, caching, and rate-limit backoff
│   ├── App.tsx              # API key setup entry point
│   └── main.tsx             # App entry and error boundary
├── index.html
├── tailwind.config.ts
├── vite.config.ts
└── package.json
```

## Data and refresh behavior

Every data endpoint in this project uses
[HiThink-Tech/Financial-API](https://github.com/HiThink-Tech/Financial-API)
through its `https://fuyao.aicubes.cn` service to fetch quote snapshots, historical K-lines, the trading calendar, financial data, special-market data, and index/sector data.

- While the watchlist page is active, it refreshes every **5 seconds** by default; stock detail snapshots and intraday data also refresh every **5 seconds** by default during valid trading sessions.
- The main indices at the top refresh every **10 seconds** by default.
- The limit-up pool, hot lists, and sector data refresh every **30 seconds** by default during valid trading sessions.
- Polling that depends on trading sessions stops during lunch break, after close, and on non-trading days; visiting the relevant page again still triggers one initial load.
- Identical requests are cached in memory for a short time, and HTTP `429` responses trigger a limited number of backoff retries.

Endpoint permissions, quotas, CORS policy, and availability for third-party services are controlled by the provider and are outside this repository's operational guarantees.

## Local storage and privacy

This project is a purely static single-page app. It has no self-hosted backend, user accounts, analytics, or cookie tracking. The following data is stored in the current browser's `localStorage`:
| 数据 | 用途 |
| --- | --- |
| `api_key` | 调用第三方行情 API |
| `a-share-watchlist` | 保存自选股列表 |
| `a-share-search-history` | 保存最近搜索记录 |
| `theme` | 保存主题偏好 |

清除浏览器站点数据会同时移除以上配置。应用代码不会主动将这些本地数据上传到本项目自有服务器；行情请求会按功能需要直接发送给第三方数据服务。

## 部署

先生成生产产物：

```bash
npm run build
```

将 `dist/` 发布到 Vercel、Netlify、Cloudflare Pages 或任意静态服务器即可。若平台需要填写配置：

| 配置项 | 值 |
| --- | --- |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | `20`、`22` 或 `>= 24` |

使用 Nginx 托管时，请为单页应用配置 fallback：

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

> [!NOTE]
> 部署到新域名后，如果浏览器报告 CORS 错误，需要由第三方数据服务允许该站点来源；前端静态托管配置本身无法绕过服务端跨域策略。

## 常见问题

### 页面提示 API Key 未配置或鉴权失败

确认 Key 已正确复制且仍然有效。需要更换时，可在浏览器开发者工具中清除当前站点的 `api_key`，刷新页面后重新输入。

### 行情没有自动刷新

分时、个股详情、涨停池、热榜和板块行情会根据交易日历及 A 股交易时段
控制轮询。当前交易时段判断使用浏览器本地时间，因此在中国大陆以外使用时，
请将设备时区设为 `Asia/Shanghai`。午休、收盘、周末或非交易日停止这些模块的
自动刷新属于预期行为；顶部指数和已激活的自选股页面使用各自的固定刷新周期。

### 请求返回 429

这表示触发了第三方 API 的频率限制。应用会自动进行有限次数的退避重试；若仍失败，请等待配额恢复或检查当前账号套餐。

## 参与贡献

欢迎通过
[Issues](https://github.com/Super-liang/a-share-market-terminal/issues)
报告问题或提出建议。提交 Pull Request 前，请先运行：

```bash
npm run test
npm run typecheck
npm run build
```

## 许可证

本项目采用 [MIT License](LICENSE) 开源许可证。


---

### 📡 Follow

free trading signals — daily picks → https://194-242-56-10.sslip.io/m/gh

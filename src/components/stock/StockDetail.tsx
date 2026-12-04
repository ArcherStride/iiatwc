// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useState } from 'react'
import { StockHeader } from './StockHeader'
import { TimeSeriesChart } from './TimeSeriesChart'
import { KlineChart } from '@/components/KlineChart'
import { Tabs } from '@/components/ui/tabs'
import { useStockData } from '@/hooks/useStockData'
import { useTradingHours } from '@/hooks/useTradingHours'
import { FinancialPanel } from './FinancialPanel'
import { FinancialIndicators } from './FinancialIndicators'
import { AdjustmentFactors } from './AdjustmentFactors'
import { ValuationPanel } from './ValuationPanel'

interface StockDetailProps {
  thscode: string
  name: string
  onBack: () => void
}

type SubTab = 'timeseries' | 'kline' | 'financial' | 'adjust' | 'valuation'

const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: 'timeseries', label: '分时' },
  { key: 'kline', label: 'K线' },
  { key: 'financial', label: '财务' },
  { key: 'adjust', label: '复权' },
  { key: 'valuation', label: '估值' },
]

export function StockDetail({ thscode, name, onBack }: StockDetailProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('timeseries')
  const { shouldPoll } = useTradingHours()
  const { data } = useStockData([thscode], shouldPoll, 5000)

  const prevClose = data[0]?.prev_price ?? 0

  return (
    <div className="space-y-4">
      {/* 个股头部 */}
      <StockHeader thscode={thscode} name={name} onBack={onBack} />

      {/* 子 Tab 切换 */}
      <Tabs
        tabs={SUB_TABS}
        active={activeSubTab}
        onChange={key => setActiveSubTab(key as SubTab)}
      />

      {/* 子 Tab 内容 */}
      <div>
        {activeSubTab === 'timeseries' && (
          <TimeSeriesChart thscode={thscode} prevClose={prevClose} />
        )}

        {activeSubTab === 'kline' && (
          <KlineChart thscode={thscode} name={name} compact />
        )}

        {activeSubTab === 'financial' && (
          <div className="space-y-6">
            <FinancialPanel thscode={thscode} />
            <FinancialIndicators thscode={thscode} />
          </div>
        )}

        {activeSubTab === 'adjust' && (
          <AdjustmentFactors thscode={thscode} />
        )}

        {activeSubTab === 'valuation' && (
          <ValuationPanel thscode={thscode} />
        )}
      </div>
    </div>
  )
}

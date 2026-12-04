// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { useState } from 'react'
import { Tabs } from '@/components/ui/tabs'
import { LimitUpPool } from './LimitUpPool'
import { AnomalyList } from './AnomalyList'
import { HotList } from './HotList'

interface SpecialDataProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

type SubTab = 'limitup' | 'anomaly' | 'hot'

const SUB_TABS: { key: SubTab; label: string }[] = [
  { key: 'limitup', label: '涨停池' },
  { key: 'anomaly', label: '异动分析' },
  { key: 'hot', label: '热榜' },
]

export function SpecialData({ onSelect }: SpecialDataProps) {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('limitup')

  return (
    <div className="space-y-4">
      <Tabs
        tabs={SUB_TABS}
        active={activeSubTab}
        onChange={key => setActiveSubTab(key as SubTab)}
      />

      {activeSubTab === 'limitup' && <LimitUpPool onSelect={onSelect} />}
      {activeSubTab === 'anomaly' && <AnomalyList onSelect={onSelect} />}
      {activeSubTab === 'hot' && <HotList onSelect={onSelect} />}
    </div>
  )
}

import { useState } from 'react'
import { SectorPanel } from './SectorPanel'
import { SectorConstituents } from './SectorConstituents'

interface SectorViewProps {
  onSelect?: (stock: { thscode: string; name: string }) => void
}

interface SelectedSector {
  thscode: string
  name: string
}

export function SectorView({ onSelect }: SectorViewProps) {
  const [selected, setSelected] = useState<SelectedSector | null>(null)

  // 点击板块行 → 进入成分股视图
  const handleSelectSector = (sector: SelectedSector) => {
    setSelected(sector)
  }

  if (selected) {
    return (
      <SectorConstituents
        indexThscode={selected.thscode}
        indexName={selected.name}
        onBack={() => setSelected(null)}
        onSelect={onSelect}
      />
    )
  }

  return <SectorPanel onSelect={handleSelectSector} />
}

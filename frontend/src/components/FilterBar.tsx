import { Search, X } from 'lucide-react'
import type { Kind } from '../lib/categories'
import { isoDate } from '../lib/format'
import { Button } from './ui'

export type FilterState = { q: string; label: string; from: string; to: string }
export const NO_FILTERS: FilterState = { q: '', label: '', from: '', to: '' }

export function FilterBar({ value, onChange, options, allLabel }: { value: FilterState; onChange: (v: FilterState) => void; options: Kind[]; allLabel: string }) {
  const set = (change: Partial<FilterState>) => onChange({ ...value, ...change })
  return (
    <div className="filters">
      <div className="search"><Search size={17} /><input type="search" aria-label="Search" placeholder="Search title or notes" value={value.q} onChange={(e) => set({ q: e.target.value })} /></div>
      <select aria-label={allLabel} value={value.label} onChange={(e) => set({ label: e.target.value })}>
        <option value="">{allLabel}</option>
        {options.map((o) => <option key={o.name}>{o.name}</option>)}
      </select>
      <label>From<input type="date" max={value.to || isoDate()} value={value.from} onChange={(e) => set({ from: e.target.value })} /></label>
      <label>To<input type="date" min={value.from} max={isoDate()} value={value.to} onChange={(e) => set({ to: e.target.value })} /></label>
      {Object.values(value).some(Boolean) && <Button look="ghost" icon={X} onClick={() => onChange(NO_FILTERS)}>Clear</Button>}
    </div>
  )
}

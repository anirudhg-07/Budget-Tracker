import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useMoney } from '../lib/auth'
import { kindOf, SERIES } from '../lib/categories'
import { dayName, monthName, shortMonth } from '../lib/format'
import { reducedMotion } from '../lib/motion'
import type { Day, MonthPoint } from '../lib/types'
import { IconTile } from './ui'

type Tip = { active?: boolean; label?: unknown; payload?: readonly { name?: unknown; value?: unknown; color?: string }[] }
const NAMES = { income: 'Income', expenses: 'Expenses', savings: 'Saved' }
const axis = { tickLine: false, axisLine: false, tick: { fill: '#6B5A82', fontSize: 12 } } as const

function ChartTip({ active, label, payload, title }: Tip & { title: (label: string) => string }) {
  const { money } = useMoney()
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tip">
      <strong>{title(String(label))}</strong>
      {payload.map((p) => <span key={String(p.name)}><i style={{ background: p.color }} />{String(p.name)}<b>{money(Number(p.value))}</b></span>)}
    </div>
  )
}

export function MonthlyBars({ data, show = ['income', 'expenses'], height = 270 }: { data: MonthPoint[]; show?: (keyof typeof SERIES)[]; height?: number }) {
  const { short } = useMoney()
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#EDE4F5" />
        <XAxis dataKey="month" tickFormatter={shortMonth} {...axis} />
        <YAxis width={56} tickFormatter={short} {...axis} />
        <Tooltip cursor={{ fill: '#F4ECFB' }} content={(p) => <ChartTip {...(p as Tip)} title={monthName} />} />
        {show.length > 1 && <Legend itemSorter={null} iconType="circle" iconSize={9} formatter={(name) => <span className="legend-text">{name}</span>} />}
        {show.map((key) => <Bar key={key} dataKey={key} name={NAMES[key]} fill={SERIES[key]} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={!reducedMotion()} />)}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function DailyBars({ data }: { data: Day[] }) {
  const { short } = useMoney()
  return (
    <ResponsiveContainer width="100%" height="100%" minHeight={220} className="chart-fill">
      <BarChart data={data} barCategoryGap={2} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="#EDE4F5" />
        <XAxis dataKey="date" tickFormatter={(d: string) => String(Number(d.slice(8)))} minTickGap={16} {...axis} />
        <YAxis width={56} tickFormatter={short} {...axis} />
        <Tooltip cursor={{ fill: '#F4ECFB' }} content={(p) => <ChartTip {...(p as Tip)} title={dayName} />} />
        <Bar dataKey="amount" name="Spent" fill={SERIES.expenses} radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={!reducedMotion()} />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Ranked bars with the exact amount written beside each one. */
export function BreakdownBars({ rows, linkTo }: { rows: { name: string; amount: number }[]; linkTo?: (name: string) => string }) {
  const { money } = useMoney()
  const sorted = rows.filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount)
  const total = sorted.reduce((sum, r) => sum + r.amount, 0)
  return (
    <ul className="breakdown">
      {sorted.map(({ name, amount }) => {
        const kind = kindOf(name)
        const row = (
          <>
            <IconTile icon={kind.icon} color={kind.soft} size={38} />
            <span className="breakdown-main">
              <span className="split"><span>{name}</span><b>{money(amount)}</b></span>
              <span className="breakdown-track"><i style={{ width: `${(amount / sorted[0].amount) * 100}%`, background: kind.color }} /></span>
            </span>
            <span className="breakdown-share">{Math.round((amount / total) * 100)}%</span>
          </>
        )
        return <li key={name}>{linkTo ? <Link to={linkTo(name)}>{row}</Link> : <div>{row}</div>}</li>
      })}
    </ul>
  )
}

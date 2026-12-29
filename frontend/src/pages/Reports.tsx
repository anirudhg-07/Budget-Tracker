import { FileSpreadsheet, FileText } from 'lucide-react'
import { useState } from 'react'
import { BreakdownBars, MonthlyBars } from '../components/charts'
import { Button, Card, Empty, Loaded, MonthPicker, PageHead, Progress, useToast } from '../components/ui'
import { download } from '../lib/api'
import { useMoney } from '../lib/auth'
import { GOAL_COLORS } from '../lib/categories'
import { useReport } from '../lib/data'
import { monthName, thisMonth } from '../lib/format'
import { tilt } from '../lib/motion'
import type { Report } from '../lib/types'

export default function Reports() {
  const [month, setMonth] = useState(thisMonth()), [months, setMonths] = useState(6)
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null)
  const query = useReport(month, months), toast = useToast()

  const save = async (kind: 'pdf' | 'csv') => {
    setBusy(kind)
    try {
      await download(`/reports/${kind}?month=${month}`, `budget-report-${month}.${kind}`)
      toast(`${kind.toUpperCase()} downloaded`)
    } catch (e) { toast((e as Error).message, true) } finally { setBusy(null) }
  }

  return (
    <>
      <PageHead title="Reports">
        <MonthPicker month={month} onChange={setMonth} max={thisMonth()} />
        <Button icon={FileText} busy={busy === 'pdf'} onClick={() => save('pdf')}>PDF</Button>
        <Button look="soft" icon={FileSpreadsheet} busy={busy === 'csv'} onClick={() => save('csv')}>CSV</Button>
      </PageHead>
      <Loaded query={query}>{(data) => <Body data={data} months={months} onMonths={setMonths} />}</Loaded>
    </>
  )
}

function Body({ data, months, onMonths }: { data: Report; months: number; onMonths: (n: number) => void }) {
  const { money } = useMoney(), { totals } = data, name = monthName(data.month)
  const figures = [['Income', totals.income], ['Expenses', totals.expenses], ['Saved', totals.savings], ['Change in balance', totals.balance]] as const
  return (
    <div className="stack">
      <div className="tiles tiles-4">{figures.map(([label, value]) => <div key={label} className="tile tilt" {...tilt}><span className="tile-text"><span>{label}</span><b>{money(value)}</b><small>{name}</small></span></div>)}</div>
      {data.summary.length > 0 && <Card title={`${name} in short`}><ul className="summary">{data.summary.map((line) => <li key={line}>{line}</li>)}</ul></Card>}

      <Card title="Month by month" action={<select aria-label="Months to compare" value={months} onChange={(e) => onMonths(Number(e.target.value))}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select>}>
        <MonthlyBars data={data.series} show={['income', 'expenses', 'savings']} height={300} />
        <div className="table-wrap">
          <table>
            <thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Saved</th><th>Change in balance</th></tr></thead>
            <tbody>{[...data.series].reverse().map((m) => <tr key={m.month}><td>{monthName(m.month)}</td><td>{money(m.income)}</td><td>{money(m.expenses)}</td><td>{money(m.savings)}</td><td>{money(Math.round((m.income - m.expenses - m.savings) * 100) / 100)}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>

      <div className="grid-2">
        <Card title="Expenses by category">{totals.expenses ? <BreakdownBars rows={data.by_category.map((c) => ({ name: c.category, amount: c.amount }))} linkTo={(c) => `/expenses?category=${encodeURIComponent(c)}&month=${data.month}`} /> : <Empty title="No expenses" message={`Nothing was spent in ${name}.`} />}</Card>
        <Card title="Income by source">{totals.income ? <BreakdownBars rows={data.income_by_source.map((s) => ({ name: s.source, amount: s.amount }))} /> : <Empty title="No income" message={`Nothing was received in ${name}.`} />}</Card>
      </div>

      <Card title="Savings">
        {data.goals.length ? (
          <div className="grid-2 savings-report">
            <div><h3>Saved each month</h3><MonthlyBars data={data.series} show={['savings']} height={220} /></div>
            <div><h3>Goal progress today</h3><ul className="rows">{data.goals.map((g) => (
              <li key={g.id} className="goal-line"><span className="split"><strong>{g.name}</strong><b>{Math.round(g.percent)}%</b></span><Progress percent={g.percent} color={GOAL_COLORS[g.color].deep} label={`${g.name} progress`} /><small>{money(g.saved)} of {money(g.target_amount)}</small></li>
            ))}</ul></div>
          </div>
        ) : <Empty title="No savings goals" message="Create a goal to see how your savings grow." />}
      </Card>
    </div>
  )
}

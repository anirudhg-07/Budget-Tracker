import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FilterBar, NO_FILTERS, type FilterState } from '../components/FilterBar'
import { RecurringList } from '../components/RecurringList'
import { TransactionDialog } from '../components/TransactionDialog'
import { PAGE_SIZE, TransactionList } from '../components/TransactionList'
import { Button, Card, Empty, Loaded, MonthPicker, PageHead } from '../components/ui'
import { useMoney } from '../lib/auth'
import { CATEGORIES } from '../lib/categories'
import { useDaily, useExpenses } from '../lib/data'
import { dayName, isoDate, lastDay, monthName, thisMonth } from '../lib/format'
import { useDebounced } from '../lib/useDebounced'
import { DaySkyline } from '../three'

const wholeMonth = (month: string) => ({ from: `${month}-01`, to: month === thisMonth() ? isoDate() : lastDay(month) })

export default function Expenses() {
  const { money } = useMoney()
  const [params, setParams] = useSearchParams()
  const [month, setMonth] = useState(params.get('month') ?? thisMonth())
  const [filters, setFilters] = useState<FilterState>({ ...NO_FILTERS, label: params.get('category') ?? '', ...wholeMonth(month) })
  const [offset, setOffset] = useState(0), [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const q = useDebounced(filters.q)
  const recurring = params.get('tab') === 'recurring'
  const daily = useDaily(month)
  const list = useExpenses({ q, category: filters.label, date_from: filters.from, date_to: filters.to, limit: PAGE_SIZE, offset })

  const filter = (next: FilterState) => { setFilters(next); setOffset(0) }
  const changeMonth = (next: string) => { setMonth(next); setPicked(null); filter({ ...filters, ...wholeMonth(next) }) }

  return (
    <>
      <PageHead title="Expenses">
        <MonthPicker month={month} onChange={changeMonth} max={thisMonth()} />
        <Button icon={Plus} onClick={() => setAdding(true)}>Add expense</Button>
      </PageHead>
      <div className="stack">
        <Loaded query={daily}>
          {(days) => {
            const total = days.reduce((sum, d) => sum + Math.round(d.amount * 100), 0) / 100
            const passed = month === thisMonth() ? Number(isoDate().slice(8)) : days.length
            const top = days.reduce((a, b) => (b.amount > a.amount ? b : a))
            const day = days.find((d) => d.date === picked)
            return (
              <section className="hero hero-peach">
                <div className="hero-text">
                  <p className="hero-label">Spent in {monthName(month)}</p>
                  <p className="hero-value">{money(total)}</p>
                  {total > 0
                    ? <ul className="summary"><li>That's about {money(Math.round(total / passed))} a day.</li><li>{dayName(top.date)} was the biggest day at {money(top.amount)}.</li></ul>
                    : <p>No spending yet. Each day becomes a block that grows with what you spend.</p>}
                </div>
                <div className="hero-scene">
                  <DaySkyline days={days} picked={picked} onPick={setPicked} />
                  <div className="scene-chip">
                    {day
                      ? <button type="button" onClick={() => { filter({ ...filters, from: day.date, to: day.date }); setParams({}) }}>{dayName(day.date)}<b>{money(day.amount)}</b><span>Show this day</span></button>
                      : <span>Touch a block to see that day</span>}
                  </div>
                </div>
              </section>
            )
          }}
        </Loaded>
        <Card>
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!recurring} onClick={() => setParams({})}>All expenses</button>
            <button type="button" role="tab" aria-selected={recurring} onClick={() => setParams({ tab: 'recurring' })}>Recurring</button>
          </div>
          {recurring ? <RecurringList onAdd={() => setAdding(true)} /> : (
            <>
              <FilterBar value={filters} onChange={filter} options={CATEGORIES} allLabel="All categories" />
              <Loaded query={list}>
                {({ items, count, total }) => items.length ? (
                  <><p className="list-total">{count} {count === 1 ? 'expense' : 'expenses'}, {money(total)} in total</p><TransactionList kind="expense" items={items} count={count} offset={offset} onOffset={setOffset} /></>
                ) : filters.q || filters.label ? <Empty title="No matches" message="Try a different word, category or date range." />
                  : <Empty title="No expenses here" message="Nothing was recorded for these dates."><Button onClick={() => setAdding(true)}>Add expense</Button></Empty>}
              </Loaded>
            </>
          )}
        </Card>
      </div>
      {adding && <TransactionDialog kind="expense" onClose={() => setAdding(false)} />}
    </>
  )
}

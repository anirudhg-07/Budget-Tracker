import { Plus } from 'lucide-react'
import { useState } from 'react'
import { FilterBar, NO_FILTERS, type FilterState } from '../components/FilterBar'
import { TransactionDialog } from '../components/TransactionDialog'
import { PAGE_SIZE, TransactionList } from '../components/TransactionList'
import { Button, Card, Empty, Loaded, MonthPicker, PageHead } from '../components/ui'
import { useMoney } from '../lib/auth'
import { SOURCES } from '../lib/categories'
import { useIncome } from '../lib/data'
import { lastDay, monthName, thisMonth } from '../lib/format'
import { useDebounced } from '../lib/useDebounced'
import { CoinStacks } from '../three'

export default function IncomePage() {
  const { money } = useMoney()
  const [month, setMonth] = useState(thisMonth())
  const [filters, setFilters] = useState<FilterState>(NO_FILTERS)
  const [offset, setOffset] = useState(0), [adding, setAdding] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const q = useDebounced(filters.q)
  const monthly = useIncome({ date_from: `${month}-01`, date_to: lastDay(month), limit: 1 })
  const list = useIncome({ q, source: filters.label, date_from: filters.from, date_to: filters.to, limit: PAGE_SIZE, offset })
  const filtered = Object.values(filters).some(Boolean)

  return (
    <>
      <PageHead title="Income">
        <MonthPicker month={month} onChange={setMonth} max={thisMonth()} />
        <Button icon={Plus} onClick={() => setAdding(true)}>Add income</Button>
      </PageHead>
      <div className="stack">
        <Loaded query={monthly}>
          {({ total, by_source }) => (
            <section className="hero hero-mint">
              <div className="hero-text">
                <p className="hero-label">Received in {monthName(month)}</p>
                <p className="hero-value">{money(total)}</p>
                <ul className="source-list">
                  {SOURCES.map(({ name, soft }) => (
                    <li key={name} className={picked === name ? 'active' : ''} onPointerEnter={() => setPicked(name)}><i style={{ background: soft }} />{name}<b>{money(by_source[name] ?? 0)}</b></li>
                  ))}
                </ul>
              </div>
              <div className="hero-scene"><CoinStacks amounts={by_source} picked={picked} onPick={setPicked} /></div>
            </section>
          )}
        </Loaded>
        <Card title="Income history">
          <FilterBar value={filters} onChange={(f) => { setFilters(f); setOffset(0) }} options={SOURCES} allLabel="All sources" />
          <Loaded query={list}>
            {({ items, count, total }) => items.length ? (
              <><p className="list-total">{count} {count === 1 ? 'entry' : 'entries'}, {money(total)} in total</p><TransactionList kind="income" items={items} count={count} offset={offset} onOffset={setOffset} /></>
            ) : filtered ? <Empty title="No matches" message="Try a different word or a wider date range." />
              : <Empty title="No income yet" message="Pocket money, a part-time job, a scholarship: it all goes here."><Button onClick={() => setAdding(true)}>Add income</Button></Empty>}
          </Loaded>
        </Card>
      </div>
      {adding && <TransactionDialog kind="income" onClose={() => setAdding(false)} />}
    </>
  )
}

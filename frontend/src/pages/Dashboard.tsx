import { ArrowDownLeft, ArrowUpRight, PiggyBank, Plus, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertItem } from '../components/AppShell'
import { BreakdownBars, DailyBars, MonthlyBars } from '../components/charts'
import { TransactionDialog } from '../components/TransactionDialog'
import { Button, Card, Empty, IconTile, Loaded, MonthPicker, PageHead, Progress } from '../components/ui'
import { useMoney, useUser } from '../lib/auth'
import { GOAL_COLORS, kindOf } from '../lib/categories'
import { useAlerts, useDashboard } from '../lib/data'
import { monthName, relativeDay, thisMonth } from '../lib/format'
import { tilt, useCountUp } from '../lib/motion'
import type { Dashboard as Data } from '../lib/types'
import { MoneyIsland } from '../three'

export default function Dashboard() {
  const user = useUser()
  const [month, setMonth] = useState(thisMonth())
  const [adding, setAdding] = useState<'income' | 'expense' | null>(null)
  const query = useDashboard(month)
  return (
    <>
      <PageHead title={`Hi, ${user.name.split(' ')[0]}`}>
        <MonthPicker month={month} onChange={setMonth} max={thisMonth()} />
        <Button look="soft" icon={Plus} onClick={() => setAdding('income')}>Add income</Button>
      </PageHead>
      <Loaded query={query}>{(data) => <Body data={data} onAdd={setAdding} />}</Loaded>
      {adding && <TransactionDialog kind={adding} onClose={() => setAdding(null)} />}
    </>
  )
}

function Body({ data, onAdd }: { data: Data; onAdd: (kind: 'income' | 'expense') => void }) {
  const { money } = useMoney(), navigate = useNavigate()
  const { data: alerts = [] } = useAlerts()
  const [picked, setPicked] = useState<string | null>(null)
  const { totals, month_totals: now, budget } = data
  const balance = useCountUp(totals.balance)
  const spent = data.by_category.find((c) => c.category === picked)
  const isNew = !totals.income && !totals.expenses
  const name = monthName(data.month)
  const current = data.month === thisMonth()

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-text">
          <p className="hero-label">Available balance</p>
          <p className="hero-value">{money(balance)}</p>
          {isNew
            ? <><p>Add your first income to bring your island to life. Every category you spend on becomes a tower.</p><Button icon={Plus} onClick={() => onAdd('income')}>Add income</Button></>
            : <ul className="summary">{(data.summary.length ? data.summary : [`Nothing recorded in ${name} yet.`]).map((line) => <li key={line}>{line}</li>)}</ul>}
        </div>
        <div className="hero-scene">
          <MoneyIsland categories={data.by_category} picked={picked} onPick={setPicked} worried={totals.balance < 0 || budget?.status === 'over'} />
          {!isNew && (
            <div className="scene-chip">
              {spent
                ? <Link to={`/expenses?category=${encodeURIComponent(spent.category)}&month=${data.month}`}><i style={{ background: kindOf(spent.category).soft }} />{spent.category}<b>{money(spent.amount)}</b></Link>
                : <span>Touch a tower to see what it cost</span>}
            </div>
          )}
        </div>
      </section>

      <div className="tiles">
        <Tile label="Total income" value={totals.income} month={now.income} name={name} icon={ArrowDownLeft} color="#B5E6D3" to="/income" />
        <Tile label="Total expenses" value={totals.expenses} month={now.expenses} name={name} icon={ArrowUpRight} color="#F9BBD0" to="/expenses" />
        <Tile label="Total savings" value={totals.savings} month={now.savings} name={name} icon={PiggyBank} color="#C9B6F2" to="/goals" />
      </div>

      {current && alerts.length > 0 && <div className="alert-row">{alerts.slice(0, 3).map((a) => <AlertItem key={a.title} alert={a} />)}</div>}

      <div className="grid-2 wide-left">
        <Card title="Income and expenses"><MonthlyBars data={data.series} /></Card>
        <Card title="Budget status" action={<Link to="/budgets">Open budgets</Link>}>
          {budget ? (
            <div className="budget-mini">
              <p className="big-number">{money(Math.abs(budget.remaining))}<small>{budget.remaining < 0 ? 'over budget' : `left of ${money(budget.amount)}`}</small></p>
              <Progress percent={budget.percent} status={budget.status} label="Monthly budget used" />
              {[...budget.categories].sort((a, b) => b.percent - a.percent).slice(0, 4).map((c) => (
                <div key={c.category} className="mini-line"><span className="split"><span>{c.category}</span><b>{Math.round(c.percent)}%</b></span><Progress percent={c.percent} status={c.status} label={`${c.category} budget used`} /></div>
              ))}
            </div>
          ) : <Empty title="No budget for this month" message="Set a limit and we'll warn you before you reach it."><Button onClick={() => navigate('/budgets')}>Set a budget</Button></Empty>}
        </Card>
      </div>

      <div className="grid-2">
        <Card className="card-fill" title={`Daily spending in ${name}`}>
          {now.expenses ? <DailyBars data={data.daily} /> : <Empty title="No spending recorded" message="Each day's total will show up here." />}
        </Card>
        <Card title="Where it went" action={<Link to="/reports">See reports</Link>}>
          {now.expenses
            ? <BreakdownBars rows={data.by_category.map((c) => ({ name: c.category, amount: c.amount }))} linkTo={(c) => `/expenses?category=${encodeURIComponent(c)}&month=${data.month}`} />
            : <Empty title="Nothing to break down yet" message="Add an expense to see your categories."><Button onClick={() => onAdd('expense')}>Add expense</Button></Empty>}
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Recent transactions" action={<Link to="/expenses">See expenses</Link>}>
          {data.recent.length ? (
            <ul className="rows">
              {data.recent.map((t) => {
                const kind = kindOf(t.label)
                return (
                  <li key={t.kind + t.id} className="row">
                    <IconTile icon={kind.icon} color={kind.soft} />
                    <span className="row-main"><strong>{t.title}</strong><small>{t.label}, {relativeDay(t.date)}</small></span>
                    <b className={t.kind === 'income' ? 'plus' : ''}>{t.kind === 'income' ? '+' : '-'}{money(t.amount)}</b>
                  </li>
                )
              })}
            </ul>
          ) : <Empty title="No transactions this month" message="Your latest income and expenses will appear here." />}
        </Card>
        <Card title="Savings goals" action={<Link to="/goals">See goals</Link>}>
          {data.goals.length ? (
            <ul className="rows">
              {data.goals.slice(0, 4).map((g) => (
                <li key={g.id} className="goal-line">
                  <span className="split"><strong>{g.name}</strong><b>{Math.round(g.percent)}%</b></span>
                  <Progress percent={g.percent} color={GOAL_COLORS[g.color].deep} label={`${g.name} progress`} />
                  <small>{money(g.saved)} of {money(g.target_amount)}</small>
                </li>
              ))}
            </ul>
          ) : <Empty title="No goals yet" message="Saving for a laptop or a trip? Give it a jar."><Button onClick={() => navigate('/goals')}>Create a goal</Button></Empty>}
        </Card>
      </div>
    </div>
  )
}

function Tile({ label, value, month, name, icon, color, to }: { label: string; value: number; month: number; name: string; icon: LucideIcon; color: string; to: string }) {
  const { money } = useMoney()
  const shown = useCountUp(value)
  return (
    <Link to={to} className="tile tilt" {...tilt}>
      <IconTile icon={icon} color={color} size={52} />
      <span className="tile-text"><span>{label}</span><b>{money(shown)}</b><small>{money(month)} in {name}</small></span>
    </Link>
  )
}

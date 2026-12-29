import { Copy, Lightbulb, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, checkAmount, Confirm, Empty, FormError, IconTile, Loaded, Modal, MonthPicker, PageHead, Progress, TextField, useForm, useToast } from '../components/ui'
import { useMoney } from '../lib/auth'
import { CATEGORIES, kindOf } from '../lib/categories'
import { useBudget, useSave } from '../lib/data'
import { monthName, shiftMonth, thisMonth } from '../lib/format'
import type { Budget, BudgetLine, BudgetView, Limits } from '../lib/types'
import { BudgetTank } from '../three'

export default function Budgets() {
  const [month, setMonth] = useState(thisMonth())
  const [draft, setDraft] = useState<Limits | null>(null), [deleting, setDeleting] = useState(false)
  const query = useBudget(month), save = useSave()
  return (
    <>
      <PageHead title="Budgets"><MonthPicker month={month} onChange={setMonth} max={shiftMonth(thisMonth(), 6)} /></PageHead>
      <Loaded query={query}>
        {(view) => view.budget
          ? <Overview view={view} budget={view.budget} onEdit={setDraft} onDelete={() => setDeleting(true)} />
          : <Start view={view} onStart={setDraft} />}
      </Loaded>
      {draft && <BudgetDialog month={month} start={draft} onClose={() => setDraft(null)} />}
      {deleting && <Confirm title={`Delete the ${monthName(month)} budget?`} message="Your limits for this month will be removed. Your expenses stay as they are." action="Delete budget" onConfirm={() => save.mutateAsync({ path: `/budgets/${month}`, method: 'DELETE' })} onClose={() => setDeleting(false)} />}
    </>
  )
}

const limitsOf = (budget: Budget): Limits => ({ amount: budget.amount, categories: Object.fromEntries(budget.categories.map((c) => [c.category, c.amount])) })

function Start({ view, onStart }: { view: BudgetView; onStart: (limits: Limits) => void }) {
  const { money } = useMoney()
  return (
    <div className="stack">
      <Card><Empty title={`No budget for ${monthName(view.month)}`} message="Choose how much you want to spend this month, then split it by category if you like."><Button onClick={() => onStart({ amount: 0, categories: {} })}>Set a budget</Button></Empty></Card>
      <div className="grid-2">
        {view.recommendation && <Suggestion view={view} onUse={onStart} />}
        {view.previous && (
          <Card title="Same as last month">
            <p className="big-number">{money(view.previous.amount)}</p>
            <p className="muted">Start from last month's limits and adjust them.</p>
            <Button look="soft" icon={Copy} onClick={() => onStart(view.previous!)}>Copy last month</Button>
          </Card>
        )}
      </div>
    </div>
  )
}

function Suggestion({ view, onUse }: { view: BudgetView; onUse: (limits: Limits) => void }) {
  const { money } = useMoney()
  const tip = view.recommendation!
  return (
    <Card title="Suggested budget">
      <p className="big-number">{money(tip.amount)}</p>
      <p className="muted">{tip.basis}</p>
      <ul className="suggestion">{Object.entries(tip.categories).map(([name, amount]) => <li key={name}><i style={{ background: kindOf(name).soft }} />{name}<b>{money(amount)}</b></li>)}</ul>
      <Button look="soft" icon={Lightbulb} onClick={() => onUse(tip)}>Use these limits</Button>
    </Card>
  )
}

function Overview({ view, budget, onEdit, onDelete }: { view: BudgetView; budget: Budget; onEdit: (start: Limits) => void; onDelete: () => void }) {
  const { money } = useMoney()
  const edit = () => onEdit(limitsOf(budget))
  const over = budget.remaining < 0
  const words = { ok: 'You are on track.', warning: 'You are close to your limit.', over: 'You have gone over your limit.' }[budget.status]
  return (
    <div className="stack">
      <section className="hero hero-lavender">
        <div className="hero-text">
          <p className="hero-label">{over ? 'Over budget by' : 'Left to spend'}</p>
          <p className="hero-value">{money(Math.abs(budget.remaining))}</p>
          <p>{words} You've spent {money(budget.spent)} of {money(budget.amount)}.</p>
          <Progress percent={budget.percent} status={budget.status} label="Monthly budget used" />
          <div className="actions actions-left"><Button icon={Pencil} onClick={edit}>Edit budget</Button><Button look="ghost" icon={Trash2} onClick={onDelete}>Delete</Button></div>
        </div>
        <div className="hero-scene"><BudgetTank left={budget.remaining / budget.amount} status={budget.status} /></div>
      </section>
      <Card title="By category">
        {budget.categories.length ? (
          <div className="category-grid">{budget.categories.map((c) => <CategoryBudget key={c.category} {...c} />)}</div>
        ) : <Empty title="No category limits" message="Split your budget to see which category needs attention."><Button look="soft" onClick={edit}>Add category limits</Button></Empty>}
        {budget.unbudgeted.length > 0 && <p className="muted note">No limit set for {budget.unbudgeted.map((u) => `${u.category} (${money(u.spent)} spent)`).join(', ')}.</p>}
      </Card>
      {view.recommendation && <Suggestion view={view} onUse={onEdit} />}
    </div>
  )
}

function CategoryBudget({ category, amount, spent, remaining, percent, status }: BudgetLine & { category: string }) {
  const { money } = useMoney(), kind = kindOf(category)
  return (
    <div className={`category-card is-${status}`}>
      <div className="category-top"><IconTile icon={kind.icon} color={kind.soft} /><span><strong>{category}</strong><small>{money(spent)} of {money(amount)}</small></span><b>{Math.round(percent)}%</b></div>
      <Progress percent={percent} status={status} label={`${category} budget used`} />
      <small className={`status-${status}`}>{status === 'over' ? `${money(-remaining)} over` : `${money(remaining)} left`}{status === 'warning' && ', almost there'}</small>
    </div>
  )
}

const cents = (text: string) => Math.round((Number(text) || 0) * 100)

/** What is left of the overall budget after the category limits. Counted in cents so decimals add up exactly. */
const unassigned = (v: { amount: string; limits: Record<string, string> }) =>
  (cents(v.amount) - Object.values(v.limits).reduce((sum, text) => sum + cents(text), 0)) / 100

function BudgetDialog({ month, start, onClose }: { month: string; start: Limits; onClose: () => void }) {
  const { money } = useMoney(), save = useSave(), toast = useToast()
  const { values: v, errors, busy, set, submit } = useForm(
    { amount: start.amount ? String(start.amount) : '', limits: Object.fromEntries(CATEGORIES.map((c) => [c.name, start.categories[c.name] ? String(start.categories[c.name]) : ''])) as Record<string, string> },
    (v) => {
      const wrong = Object.entries(v.limits).find(([, text]) => text.trim() && checkAmount(text))
      return { amount: checkAmount(v.amount), limits: wrong ? `${wrong[0]}: ${checkAmount(wrong[1])}` : unassigned(v) < 0 ? `Your categories add up to ${money(-unassigned(v))} more than the budget` : undefined }
    },
    async (v) => {
      const categories = Object.fromEntries(Object.entries(v.limits).filter(([, text]) => text.trim()).map(([k, text]) => [k, text.trim()]))
      await save.mutateAsync({ path: `/budgets/${month}`, method: 'PUT', body: { amount: v.amount.trim(), categories } })
      toast('Budget saved')
      onClose()
    },
  )
  const left = unassigned(v)
  return (
    <Modal title={`${monthName(month)} budget`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack">
        <TextField className="amount-input" label="Overall budget" inputMode="decimal" placeholder="0" autoFocus value={v.amount} error={errors.amount} onChange={(e) => set('amount', e.target.value)} />
        <fieldset className="limit-list">
          <legend>Category limits (optional)</legend>
          {CATEGORIES.map(({ name, icon, soft }) => (
            <label key={name}><IconTile icon={icon} color={soft} size={36} /><span>{name}</span><input inputMode="decimal" placeholder="No limit" value={v.limits[name]} onChange={(e) => set('limits', { ...v.limits, [name]: e.target.value })} /></label>
          ))}
        </fieldset>
        {Number(v.amount) > 0 && <p className={left < 0 ? 'field-error' : 'muted'}>{left < 0 ? `${money(-left)} more than your overall budget` : `${money(left)} not assigned to a category`}</p>}
        <FormError message={errors.form ?? errors.limits} />
        <div className="actions"><Button look="soft" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save budget</Button></div>
      </form>
    </Modal>
  )
}

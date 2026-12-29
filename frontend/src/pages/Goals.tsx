import { ChevronLeft, ChevronRight, Minus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Button, Card, checkAmount, Confirm, Empty, FormError, IconButton, Loaded, Modal, PageHead, Progress, TextField, useForm, useToast } from '../components/ui'
import { useMoney } from '../lib/auth'
import { GOAL_COLORS } from '../lib/categories'
import { useContributions, useDashboard, useGoals, useSave } from '../lib/data'
import { dayName, isoDate, thisMonth } from '../lib/format'
import { tilt } from '../lib/motion'
import type { Goal, GoalColor } from '../lib/types'
import { GoalShelf } from '../three'

const SHELF = 5
type Open = { kind: 'edit' | 'add' | 'withdraw' | 'delete'; goal: Goal } | { kind: 'new' } | null

export default function Goals() {
  const { money } = useMoney(), query = useGoals(), save = useSave()
  const [open, setOpen] = useState<Open>(null), [picked, setPicked] = useState<string | null>(null), [shelf, setShelf] = useState(0)
  const close = () => setOpen(null)
  return (
    <>
      <PageHead title="Savings"><Button icon={Plus} onClick={() => setOpen({ kind: 'new' })}>New goal</Button></PageHead>
      <Loaded query={query}>
        {(goals) => {
          if (!goals.length) return <Card><Empty title="Start your first jar" message="Name what you're saving for and set a target. The jar fills with coins as you add money."><Button onClick={() => setOpen({ kind: 'new' })}>Create a goal</Button></Empty></Card>
          const saved = goals.reduce((sum, g) => sum + g.saved, 0), target = goals.reduce((sum, g) => sum + g.target_amount, 0)
          const last = Math.ceil(goals.length / SHELF) - 1, page = Math.min(shelf, last)
          return (
            <div className="stack">
              <section className="hero hero-tall hero-lavender">
                <div className="hero-text">
                  <p className="hero-label">Saved across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}</p>
                  <p className="hero-value">{money(saved)}</p>
                  <p>{Math.round((saved / target) * 100)}% of the {money(target)} you're aiming for.</p>
                  {last > 0 && <div className="pager"><IconButton label="Previous jars" icon={ChevronLeft} disabled={!page} onClick={() => setShelf(page - 1)} /><span>Shelf {page + 1} of {last + 1}</span><IconButton label="Next jars" icon={ChevronRight} disabled={page === last} onClick={() => setShelf(page + 1)} /></div>}
                </div>
                <div className="hero-scene"><GoalShelf key={`${page}-${goals.length}`} goals={goals.slice(page * SHELF, page * SHELF + SHELF)} picked={picked} onPick={setPicked} /></div>
              </section>
              <div className="goal-grid">
                {goals.map((g) => (
                  <article key={g.id} className={`goal-card tilt ${picked === String(g.id) ? 'active' : ''}`} style={{ '--goal': GOAL_COLORS[g.color].soft } as CSSProperties} {...tilt} onPointerEnter={() => setPicked(String(g.id))}>
                    <header><h2>{g.name}</h2><span className="row-tools"><IconButton label={`Edit ${g.name}`} icon={Pencil} onClick={() => setOpen({ kind: 'edit', goal: g })} /><IconButton label={`Delete ${g.name}`} icon={Trash2} onClick={() => setOpen({ kind: 'delete', goal: g })} /></span></header>
                    <p className="big-number">{Math.round(g.percent)}%<small>{money(g.saved)} of {money(g.target_amount)}</small></p>
                    <Progress percent={g.percent} color={GOAL_COLORS[g.color].deep} label={`${g.name} progress`} />
                    <p className="muted">
                      {!g.remaining ? 'You did it. This jar is full.' : g.monthly_needed ? `Save ${money(g.monthly_needed)} a month to finish by ${dayName(g.target_date!)}.` : g.target_date ? `Target date was ${dayName(g.target_date)}. ${money(g.remaining)} to go.` : `${money(g.remaining)} to go.`}
                    </p>
                    <div className="actions actions-left"><Button icon={Plus} onClick={() => setOpen({ kind: 'add', goal: g })}>Add money</Button>{g.saved > 0 && <Button look="ghost" icon={Minus} onClick={() => setOpen({ kind: 'withdraw', goal: g })}>Take out</Button>}</div>
                  </article>
                ))}
              </div>
            </div>
          )
        }}
      </Loaded>
      {open?.kind === 'new' && <GoalDialog onClose={close} />}
      {open?.kind === 'edit' && <GoalDialog goal={open.goal} onClose={close} />}
      {(open?.kind === 'add' || open?.kind === 'withdraw') && <MoneyDialog goal={open.goal} kind={open.kind} onClose={close} />}
      {open?.kind === 'delete' && <Confirm title={`Delete "${open.goal.name}"?`} message={open.goal.saved ? `The ${money(open.goal.saved)} saved here goes back to your available balance, and this goal's history is removed.` : 'This goal will be removed.'} action="Delete goal" onConfirm={() => save.mutateAsync({ path: `/goals/${open.goal.id}`, method: 'DELETE' })} onClose={close} />}
    </>
  )
}

function GoalDialog({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const save = useSave(), toast = useToast()
  const { values: v, errors, busy, set, submit } = useForm(
    { name: goal?.name ?? '', target_amount: goal ? String(goal.target_amount) : '', target_date: goal?.target_date ?? '', color: (goal?.color ?? 'lavender') as GoalColor },
    (v) => ({
      name: v.name.trim() ? undefined : 'Name your goal', target_amount: checkAmount(v.target_amount),
      target_date: v.target_date && v.target_date !== goal?.target_date && v.target_date <= isoDate() ? 'Pick a date after today' : undefined,
    }),
    async (v) => {
      await save.mutateAsync({ path: goal ? `/goals/${goal.id}` : '/goals', method: goal ? 'PUT' : 'POST', body: { ...v, target_amount: v.target_amount.trim(), target_date: v.target_date || null } })
      toast(goal ? 'Goal updated' : 'Goal created')
      onClose()
    },
  )
  return (
    <Modal title={goal ? 'Edit goal' : 'New goal'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack">
        <TextField label="What are you saving for?" placeholder="New laptop" maxLength={80} autoFocus value={v.name} error={errors.name} onChange={(e) => set('name', e.target.value)} />
        <div className="form-row">
          <TextField label="Target amount" inputMode="decimal" placeholder="0" value={v.target_amount} error={errors.target_amount} onChange={(e) => set('target_amount', e.target.value)} />
          <TextField label="Target date (optional)" type="date" value={v.target_date} error={errors.target_date} onChange={(e) => set('target_date', e.target.value)} />
        </div>
        <fieldset className="swatches"><legend>Coin colour</legend>
          {(Object.keys(GOAL_COLORS) as GoalColor[]).map((c) => <label key={c} title={c}><input type="radio" name="color" aria-label={c} checked={v.color === c} onChange={() => set('color', c)} /><span style={{ background: GOAL_COLORS[c].soft }} /></label>)}
        </fieldset>
        <FormError message={errors.form} />
        <div className="actions"><Button look="soft" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>{goal ? 'Save changes' : 'Create goal'}</Button></div>
      </form>
    </Modal>
  )
}

function MoneyDialog({ goal, kind, onClose }: { goal: Goal; kind: 'add' | 'withdraw'; onClose: () => void }) {
  const { money } = useMoney(), save = useSave(), toast = useToast()
  const history = useContributions(goal.id), balance = useDashboard(thisMonth()).data?.totals.balance
  const adding = kind === 'add'
  const { values: v, errors, busy, set, submit } = useForm(
    { amount: '' }, (v) => ({ amount: checkAmount(v.amount) }),
    async (v) => {
      await save.mutateAsync({ path: `/goals/${goal.id}/contributions`, method: 'POST', body: { amount: v.amount.trim(), kind } })
      toast(adding ? 'Money added to your jar' : 'Money moved back to your balance')
      onClose()
    },
  )
  const hint = adding ? balance !== undefined ? `${money(Math.max(balance, 0))} available${goal.remaining ? `, ${money(goal.remaining)} to reach the goal` : ''}` : undefined : `${money(goal.saved)} in this jar`
  return (
    <Modal title={adding ? `Add to ${goal.name}` : `Take out of ${goal.name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack">
        <TextField className="amount-input" label="Amount" inputMode="decimal" placeholder="0" autoFocus autoComplete="off" hint={hint} value={v.amount} error={errors.amount} onChange={(e) => set('amount', e.target.value)} />
        <FormError message={errors.form} />
        <div className="actions"><Button look="soft" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>{adding ? 'Add money' : 'Take out'}</Button></div>
      </form>
      {!!history.data?.length && (
        <div className="history"><h3>History</h3><ul>{history.data.map((c) => <li key={c.id}><span>{dayName(c.date)}</span><b className={c.amount > 0 ? 'plus' : ''}>{c.amount > 0 ? '+' : '-'}{money(Math.abs(c.amount))}</b></li>)}</ul></div>
      )}
    </Modal>
  )
}

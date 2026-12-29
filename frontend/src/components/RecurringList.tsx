import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useMoney } from '../lib/auth'
import { kindOf } from '../lib/categories'
import { useRecurring, useSave } from '../lib/data'
import { dayName } from '../lib/format'
import type { Recurring } from '../lib/types'
import { TransactionDialog } from './TransactionDialog'
import { Button, Confirm, Empty, IconButton, IconTile, Loaded, useToast } from './ui'

const EVERY = { weekly: 'Every week', monthly: 'Every month', yearly: 'Every year' }

export function RecurringList({ onAdd }: { onAdd: () => void }) {
  const { money } = useMoney(), query = useRecurring(), save = useSave(), toast = useToast()
  const [editing, setEditing] = useState<Recurring | null>(null), [deleting, setDeleting] = useState<Recurring | null>(null)

  const toggle = (rule: Recurring) => save.mutate(
    { path: `/recurring/${rule.id}`, method: 'PUT', body: { ...rule, active: !rule.active } },
    { onSuccess: () => toast(rule.active ? 'Paused' : 'Resumed'), onError: (e) => toast(e.message, true) },
  )

  return (
    <Loaded query={query}>
      {(rules) => rules.length ? (
        <>
          <p className="list-total">Added to your expenses automatically on the day they're due.</p>
          <ul className="rows">
            {rules.map((rule) => {
              const kind = kindOf(rule.category)
              return (
                <li key={rule.id} className={`row ${rule.active ? '' : 'row-off'}`}>
                  <IconTile icon={kind.icon} color={kind.soft} />
                  <span className="row-main"><strong>{rule.title}</strong><small>{EVERY[rule.frequency]}, {rule.active ? `next on ${dayName(rule.next_date)}` : 'paused'}</small></span>
                  <b>{money(rule.amount)}</b>
                  <span className="row-tools">
                    <IconButton label={`${rule.active ? 'Pause' : 'Resume'} ${rule.title}`} icon={rule.active ? Pause : Play} disabled={save.isPending} onClick={() => toggle(rule)} />
                    <IconButton label={`Edit ${rule.title}`} icon={Pencil} onClick={() => setEditing(rule)} />
                    <IconButton label={`Delete ${rule.title}`} icon={Trash2} onClick={() => setDeleting(rule)} />
                  </span>
                </li>
              )
            })}
          </ul>
          {editing && <TransactionDialog kind="expense" rule={editing} onClose={() => setEditing(null)} />}
          {deleting && <Confirm title={`Stop "${deleting.title}"?`} message="No new payments will be added. Expenses already recorded stay in your history." action="Stop it" onConfirm={() => save.mutateAsync({ path: `/recurring/${deleting.id}`, method: 'DELETE' })} onClose={() => setDeleting(null)} />}
        </>
      ) : <Empty title="No recurring expenses" message="Rent, phone plan, subscriptions: add it once, set how often it repeats, and it records itself."><Button onClick={onAdd}>Add one</Button></Empty>}
    </Loaded>
  )
}

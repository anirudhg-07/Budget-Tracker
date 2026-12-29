import { ChevronLeft, ChevronRight, Pencil, Repeat, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useMoney } from '../lib/auth'
import { kindOf } from '../lib/categories'
import { useSave } from '../lib/data'
import { relativeDay } from '../lib/format'
import type { Expense, Income } from '../lib/types'
import { TransactionDialog } from './TransactionDialog'
import { Confirm, IconButton, IconTile, useToast } from './ui'

export const PAGE_SIZE = 15

type Props = { kind: 'income' | 'expense'; items: (Income | Expense)[]; count: number; offset: number; onOffset: (n: number) => void }

export function TransactionList({ kind, items, count, offset, onOffset }: Props) {
  const { money } = useMoney(), save = useSave(), toast = useToast()
  const [editing, setEditing] = useState<Income | Expense | null>(null)
  const [deleting, setDeleting] = useState<Income | Expense | null>(null)
  const path = kind === 'income' ? '/income' : '/expenses'

  const remove = async () => {
    await save.mutateAsync({ path: `${path}/${deleting!.id}`, method: 'DELETE' })
    if (items.length === 1 && offset) onOffset(offset - PAGE_SIZE)
    toast('Deleted')
  }

  return (
    <>
      <ul className="rows">
        {items.map((item) => {
          const label = 'source' in item ? item.source : item.category
          const look = kindOf(label)
          return (
            <li key={item.id} className="row">
              <IconTile icon={look.icon} color={look.soft} />
              <span className="row-main">
                <strong>{item.title}{'recurring_id' in item && item.recurring_id && <Repeat size={14} aria-label="Recurring" />}</strong>
                <small>{label}, {relativeDay(item.date)}</small>
                {item.notes && <small className="row-note">{item.notes}</small>}
              </span>
              <b className={kind === 'income' ? 'plus' : ''}>{kind === 'income' ? '+' : '-'}{money(item.amount)}</b>
              <span className="row-tools">
                <IconButton label={`Edit ${item.title}`} icon={Pencil} onClick={() => setEditing(item)} />
                <IconButton label={`Delete ${item.title}`} icon={Trash2} onClick={() => setDeleting(item)} />
              </span>
            </li>
          )
        })}
      </ul>
      {count > PAGE_SIZE && (
        <div className="pager">
          <IconButton label="Newer" icon={ChevronLeft} disabled={!offset} onClick={() => onOffset(offset - PAGE_SIZE)} />
          <span>{offset + 1} to {Math.min(offset + PAGE_SIZE, count)} of {count}</span>
          <IconButton label="Older" icon={ChevronRight} disabled={offset + PAGE_SIZE >= count} onClick={() => onOffset(offset + PAGE_SIZE)} />
        </div>
      )}
      {editing && <TransactionDialog kind={kind} item={editing} onClose={() => setEditing(null)} />}
      {deleting && <Confirm title={`Delete "${deleting.title}"?`} message={`${money(deleting.amount)} will be removed from your ${kind === 'income' ? 'income' : 'expenses'}. This can't be undone.`} action="Delete" onConfirm={remove} onClose={() => setDeleting(null)} />}
    </>
  )
}

import type { CSSProperties } from 'react'
import { CATEGORIES, SOURCES } from '../lib/categories'
import { useSave } from '../lib/data'
import { isoDate } from '../lib/format'
import type { Expense, Income, Recurring } from '../lib/types'
import { Button, checkAmount, Field, FormError, Modal, TextField, useForm, useToast } from './ui'

type Props = { kind: 'income' | 'expense'; item?: Income | Expense; rule?: Recurring; onClose: () => void }

/** Add or edit income, a one-off expense, or a recurring expense. */
export function TransactionDialog({ kind, item, rule, onClose }: Props) {
  const save = useSave(), toast = useToast()
  const isIncome = kind === 'income', editing = item ?? rule
  const options = isIncome ? SOURCES : CATEGORIES
  const current = item ? ('source' in item ? item.source : item.category) : rule?.category

  const form = useForm(
    {
      amount: editing ? String(editing.amount) : '', title: editing?.title ?? '', label: current ?? options[0].name,
      date: item?.date ?? rule?.start_date ?? isoDate(), notes: item?.notes ?? '', repeat: (rule?.frequency ?? 'never') as string,
    },
    (v) => ({
      amount: checkAmount(v.amount),
      title: v.title.trim() ? undefined : 'Give it a short name',
      date: !v.date ? 'Pick a date' : v.repeat === 'never' && v.date > isoDate() ? "Date can't be in the future" : undefined,
    }),
    async (v) => {
      const base = { title: v.title, amount: v.amount.trim(), [isIncome ? 'source' : 'category']: v.label }
      const repeats = v.repeat !== 'never'
      const path = isIncome ? '/income' : repeats ? '/recurring' : '/expenses'
      await save.mutateAsync({
        path: editing ? `${path}/${editing.id}` : path, method: editing ? 'PUT' : 'POST',
        body: repeats ? { ...base, frequency: v.repeat, start_date: v.date, active: rule?.active ?? true } : { ...base, date: v.date, notes: v.notes },
      })
      toast(editing ? 'Changes saved' : repeats ? 'Recurring expense added' : isIncome ? 'Income added' : 'Expense added')
      onClose()
    },
  )
  const { values: v, errors, set } = form
  const noun = isIncome ? 'income' : rule ? 'recurring expense' : 'expense'

  return (
    <Modal title={`${editing ? 'Edit' : 'Add'} ${noun}`} onClose={onClose}>
      <form onSubmit={form.submit} noValidate className="stack">
        <TextField className="amount-input" label="Amount" inputMode="decimal" placeholder="0" autoFocus autoComplete="off" value={v.amount} error={errors.amount} onChange={(e) => set('amount', e.target.value)} />
        <TextField label={isIncome ? 'Where it came from' : 'What it was for'} placeholder={isIncome ? 'July allowance' : 'Lunch at the canteen'} maxLength={120} value={v.title} error={errors.title} onChange={(e) => set('title', e.target.value)} />
        <fieldset className="chips">
          <legend>{isIncome ? 'Source' : 'Category'}</legend>
          {options.map(({ name, icon: Icon, soft }) => (
            <label key={name} style={{ '--tile': soft } as CSSProperties}>
              <input type="radio" name="label" checked={v.label === name} onChange={() => set('label', name)} /><Icon size={17} />{name}
            </label>
          ))}
        </fieldset>
        <div className="form-row">
          <TextField label={v.repeat === 'never' ? 'Date' : 'First payment'} type="date" max={v.repeat === 'never' ? isoDate() : undefined} value={v.date} error={errors.date} onChange={(e) => set('date', e.target.value)} />
          {!isIncome && !item && (
            <Field label="Repeats">
              {(p) => (
                <select {...p} value={v.repeat} onChange={(e) => set('repeat', e.target.value)}>
                  {!rule && <option value="never">Never</option>}
                  <option value="weekly">Every week</option><option value="monthly">Every month</option><option value="yearly">Every year</option>
                </select>
              )}
            </Field>
          )}
        </div>
        {v.repeat === 'never' && <Field label="Notes (optional)">{(p) => <textarea {...p} rows={2} maxLength={500} value={v.notes} onChange={(e) => set('notes', e.target.value)} />}</Field>}
        <FormError message={errors.form} />
        <div className="actions"><Button look="soft" onClick={onClose}>Cancel</Button><Button type="submit" busy={form.busy}>{editing ? 'Save changes' : `Add ${noun}`}</Button></div>
      </form>
    </Modal>
  )
}

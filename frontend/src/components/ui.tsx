import { AlertTriangle, ChevronLeft, ChevronRight, Loader2, X, type LucideIcon } from 'lucide-react'
import {
  createContext, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode,
} from 'react'
import { ApiError } from '../lib/api'
import { monthName, shiftMonth } from '../lib/format'
import type { Status } from '../lib/types'
import { PigArt } from './PigArt'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'primary' | 'soft' | 'ghost' | 'danger'; icon?: LucideIcon; busy?: boolean }

export function Button({ look = 'primary', icon: Icon, busy, children, className = '', disabled, ...rest }: ButtonProps) {
  return (
    <button type="button" className={`btn btn-${look} ${className}`} disabled={disabled || busy} {...rest}>
      {busy ? <Loader2 className="spin" size={18} /> : Icon && <Icon size={18} />}{children}
    </button>
  )
}

export function IconButton({ label, icon: Icon, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon }) {
  return <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}><Icon size={18} /></button>
}

export function IconTile({ icon: Icon, color, size = 44 }: { icon: LucideIcon; color: string; size?: number }) {
  return <span className="icon-tile" style={{ '--tile': color, width: size, height: size } as CSSProperties}><Icon size={size * 0.46} /></span>
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{note}</p>}
    </div>
  )
}

export function TextField({ label, error, hint, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string; hint?: string }) {
  return <Field label={label} error={error} hint={hint}>{(props) => <input {...input} {...props} />}</Field>
}

export function Switch({ label, detail, checked, onChange }: { label: string; detail: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span><strong>{label}</strong><small>{detail}</small></span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref} aria-labelledby={heading} className="modal"
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="modal-body">
        <header><h2 id={heading}>{title}</h2><IconButton label="Close" icon={X} onClick={onClose} /></header>
        {children}
      </div>
    </dialog>
  )
}

export function Confirm({ title, message, action, onConfirm, onClose }: { title: string; message: string; action: string; onConfirm: () => Promise<unknown>; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async () => {
    setBusy(true)
    try { await onConfirm(); onClose() } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <p className="muted">{message}</p>
      <FormError message={error} />
      <div className="actions"><Button look="soft" onClick={onClose}>Cancel</Button><Button look="danger" busy={busy} onClick={run}>{action}</Button></div>
    </Modal>
  )
}

export function FormError({ message }: { message?: string }) {
  return message ? <p className="form-error" role="alert"><AlertTriangle size={17} />{message}</p> : null
}

export function Progress({ percent, status = 'ok', color, label }: { percent: number; status?: Status; color?: string; label: string }) {
  return (
    <div className={`progress progress-${status}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.min(Math.max(percent, 0), 100)}%`, ...(color && { background: color }) }} />
    </div>
  )
}

export function Card({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {title && <header className="card-head"><h2>{title}</h2>{action}</header>}
      {children}
    </section>
  )
}

export function Empty({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return <div className="empty"><PigArt size={112} /><h3>{title}</h3><p>{message}</p>{children}</div>
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  useEffect(() => { document.title = `${title} | Student Budget Planner` }, [title])
  return <div className="page-head"><h1>{title}</h1><div className="page-tools">{children}</div></div>
}

export function MonthPicker({ month, onChange, max }: { month: string; onChange: (month: string) => void; max: string }) {
  return (
    <div className="month-picker">
      <IconButton label="Previous month" icon={ChevronLeft} onClick={() => onChange(shiftMonth(month, -1))} />
      <span aria-live="polite">{monthName(month)}</span>
      <IconButton label="Next month" icon={ChevronRight} disabled={month >= max} onClick={() => onChange(shiftMonth(month, 1))} />
    </div>
  )
}

export function Skeleton({ height = 120 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} />
}

/** Shows a loading shape, an error with a retry button, or the page. */
export function Loaded<T>({ query, children, skeleton }: { query: { data: T | undefined; error: Error | null; refetch: () => unknown }; children: (data: T) => ReactNode; skeleton?: ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>
  if (query.error) return <div className="card"><Empty title="This didn't load" message={query.error.message}><Button onClick={() => query.refetch()}>Try again</Button></Empty></div>
  return <div role="status" aria-label="Loading" className="stack">{skeleton ?? <><Skeleton height={320} /><Skeleton height={180} /></>}</div>
}

// --- toasts ---
type Toast = { id: number; text: string; bad: boolean }
const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {})
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const show = useCallback((text: string, bad = false) => {
    const id = Date.now() + Math.random()
    setToasts((all) => [...all.slice(-2), { id, text, bad }])
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), 4000)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={`toast ${t.bad ? 'toast-bad' : ''}`}>{t.text}</div>)}</div>
    </ToastContext.Provider>
  )
}

// --- forms ---
type Errors<V> = Partial<Record<keyof V | 'form', string>>

/** Form state, with errors from both the browser checks and the server shown beside the right field. */
export function useForm<V extends object>(initial: V, check: (values: V) => Errors<V>, save: (values: V) => Promise<unknown>) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<Errors<V>>({})
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof V>(key: K, value: V[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }))
  }
  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault()
    const found = check(values)
    if (Object.values(found).some(Boolean)) return setErrors(found)
    setBusy(true)
    try {
      await save(values)
    } catch (e) {
      const fields = e instanceof ApiError ? e.fields : {}
      const known = Object.fromEntries(Object.entries(fields).filter(([k]) => k in values)) as Errors<V>
      setErrors(Object.keys(known).length ? known : { form: (e as Error).message } as Errors<V>)
    } finally {
      setBusy(false)
    }
  }
  return { values, errors, busy, set, submit, reset: setValues }
}

export function checkAmount(text: string): string | undefined {
  if (!text.trim()) return 'Enter an amount'
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) return 'Use numbers only, with up to 2 decimals'
  if (Number(text) <= 0) return 'Amount must be more than zero'
  if (Number(text) > 99999999.99) return 'That amount is too large'
}

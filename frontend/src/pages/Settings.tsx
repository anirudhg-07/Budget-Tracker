import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, Field, FormError, Modal, PageHead, Switch, TextField, useForm, useToast } from '../components/ui'
import { api } from '../lib/api'
import { useAuth, useUser } from '../lib/auth'
import { useSave } from '../lib/data'
import { CURRENCIES, dayName } from '../lib/format'
import type { User } from '../lib/types'
import { checkEmail, checkPassword } from '../lib/validate'
import { PigPortrait } from '../three'

export default function Settings() {
  const user = useUser(), { setUser } = useAuth(), save = useSave<User>(), toast = useToast()
  const [deleting, setDeleting] = useState(false)

  const update = async (change: Partial<User>) => setUser(await save.mutateAsync({ path: '/users/me', method: 'PATCH', body: change }))
  const updateNow = (change: Partial<User>) => update(change).then(() => toast('Saved'), (e: Error) => toast(e.message, true))

  return (
    <>
      <PageHead title="Settings" />
      <div className="settings">
        <section className="card profile-card">
          <div className="profile-scene"><PigPortrait /></div>
          <h2>{user.name}</h2>
          <p className="muted">{[user.course, user.college].filter(Boolean).join(', ') || user.email}</p>
          <p className="muted">Planning since {dayName(user.created_at.slice(0, 10))}</p>
        </section>
        <div className="stack">
          <ProfileForm user={user} onSave={update} />
          <Card title="Currency">
            <Field label="Show amounts in" hint="This changes the symbol only. Amounts you've already entered are not converted.">
              {(p) => <select {...p} value={user.currency} disabled={save.isPending} onChange={(e) => updateNow({ currency: e.target.value })}>{Object.entries(CURRENCIES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select>}
            </Field>
          </Card>
          <Card title="Alerts">
            <div className="switches">
              <Switch label="Budget alerts" detail="When a budget is nearly used up or exceeded" checked={user.notify_budget} onChange={(on) => updateNow({ notify_budget: on })} />
              <Switch label="Unusual spending" detail="When a category runs well above your usual" checked={user.notify_unusual} onChange={(on) => updateNow({ notify_unusual: on })} />
              <Switch label="Upcoming payments" detail="Recurring expenses due in the next 3 days" checked={user.notify_recurring} onChange={(on) => updateNow({ notify_recurring: on })} />
              <Switch label="Savings goals" detail="When a goal is complete or its date is close" checked={user.notify_goals} onChange={(on) => updateNow({ notify_goals: on })} />
            </div>
            <Field label="Warn me when a budget is">
              {(p) => <select {...p} value={user.alert_threshold} disabled={save.isPending} onChange={(e) => updateNow({ alert_threshold: Number(e.target.value) })}>{[50, 60, 70, 75, 80, 85, 90, 95].map((n) => <option key={n} value={n}>{n}% used</option>)}</select>}
            </Field>
            <p className="field-hint">Alerts appear inside the app, on your dashboard and under the bell.</p>
          </Card>
          <PasswordForm />
          <Card title="Delete account"><p className="muted">This permanently removes your account and every record in it.</p><Button look="danger" onClick={() => setDeleting(true)}>Delete my account</Button></Card>
        </div>
      </div>
      {deleting && <DeleteDialog onClose={() => setDeleting(false)} />}
    </>
  )
}

function ProfileForm({ user, onSave }: { user: User; onSave: (change: Partial<User>) => Promise<void> }) {
  const toast = useToast()
  const { values: v, errors, busy, set, submit } = useForm(
    { name: user.name, email: user.email, phone: user.phone, college: user.college, course: user.course },
    (v) => ({ name: v.name.trim().length < 2 ? 'Enter your name' : undefined, email: checkEmail(v.email), phone: /^(\+?[0-9 -]{7,20})?$/.test(v.phone.trim()) ? undefined : 'Enter a valid phone number' }),
    async (v) => { await onSave(v); toast('Profile saved') },
  )
  return (
    <Card title="Your details">
      <form onSubmit={submit} noValidate className="stack">
        <div className="form-row"><TextField label="Name" autoComplete="name" maxLength={80} value={v.name} error={errors.name} onChange={(e) => set('name', e.target.value)} /><TextField label="Email" type="email" autoComplete="email" value={v.email} error={errors.email} onChange={(e) => set('email', e.target.value)} /></div>
        <div className="form-row"><TextField label="College" maxLength={120} value={v.college} error={errors.college} onChange={(e) => set('college', e.target.value)} /><TextField label="Course" maxLength={120} value={v.course} error={errors.course} onChange={(e) => set('course', e.target.value)} /></div>
        <TextField label="Phone" type="tel" autoComplete="tel" maxLength={20} value={v.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} />
        <FormError message={errors.form} />
        <div className="actions"><Button type="submit" busy={busy}>Save details</Button></div>
      </form>
    </Card>
  )
}

function PasswordForm() {
  const toast = useToast()
  const blank = { current_password: '', new_password: '', again: '' }
  const { values: v, errors, busy, set, submit, reset } = useForm(
    blank,
    (v) => ({ current_password: v.current_password ? undefined : 'Enter your current password', new_password: checkPassword(v.new_password), again: v.again === v.new_password ? undefined : "The passwords don't match" }),
    async (v) => {
      await api('/users/me/password', 'POST', { current_password: v.current_password, new_password: v.new_password })
      reset(blank)
      toast('Password changed. Other devices were logged out.')
    },
  )
  return (
    <Card title="Password">
      <form onSubmit={submit} noValidate className="stack">
        <TextField label="Current password" type="password" autoComplete="current-password" value={v.current_password} error={errors.current_password} onChange={(e) => set('current_password', e.target.value)} />
        <div className="form-row"><TextField label="New password" type="password" autoComplete="new-password" value={v.new_password} error={errors.new_password} onChange={(e) => set('new_password', e.target.value)} /><TextField label="New password again" type="password" autoComplete="new-password" value={v.again} error={errors.again} onChange={(e) => set('again', e.target.value)} /></div>
        <FormError message={errors.form} />
        <div className="actions"><Button type="submit" busy={busy}>Change password</Button></div>
      </form>
    </Card>
  )
}

function DeleteDialog({ onClose }: { onClose: () => void }) {
  const { setUser } = useAuth(), navigate = useNavigate()
  const { values: v, errors, busy, set, submit } = useForm(
    { password: '' }, (v) => ({ password: v.password ? undefined : 'Enter your password to confirm' }),
    async (v) => { await api('/users/me/delete', 'POST', v); setUser(null); navigate('/login', { replace: true }) },
  )
  return (
    <Modal title="Delete your account?" onClose={onClose}>
      <form onSubmit={submit} noValidate className="stack">
        <p className="muted">All your income, expenses, budgets and goals will be erased. This can't be undone.</p>
        <TextField label="Password" type="password" autoComplete="current-password" value={v.password} error={errors.password} onChange={(e) => set('password', e.target.value)} />
        <FormError message={errors.form} />
        <div className="actions"><Button look="soft" onClick={onClose}>Keep my account</Button><Button look="danger" type="submit" busy={busy}>Delete everything</Button></div>
      </form>
    </Modal>
  )
}

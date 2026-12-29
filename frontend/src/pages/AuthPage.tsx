import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, FormError, IconButton, TextField, useForm } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { checkEmail, checkPassword } from '../lib/validate'
import type { User } from '../lib/types'
import { LoginScene } from '../three'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const { setUser } = useAuth()
  const [show, setShow] = useState(false), [typing, setTyping] = useState(false)
  const signup = mode === 'signup'
  useEffect(() => { document.title = `${signup ? 'Create account' : 'Log in'} | Student Budget Planner` }, [signup])

  const { values: v, errors, busy, set, submit } = useForm(
    { name: '', email: '', password: '' },
    (v) => ({
      name: signup && v.name.trim().length < 2 ? 'Enter your name' : undefined,
      email: checkEmail(v.email),
      password: signup ? checkPassword(v.password) : v.password ? undefined : 'Enter your password',
    }),
    async (v) => setUser(await api<User>(signup ? '/auth/register' : '/auth/login', 'POST', signup ? v : { email: v.email, password: v.password })),
  )

  return (
    <div className="auth">
      <div className="auth-scene"><LoginScene sleepy={typing && !show} /></div>
      <main className="auth-card">
        <div className="brand"><img src="/favicon.svg" alt="" width={42} height={42} /><span>Student<br />Budget Planner</span></div>
        <h1>{signup ? 'Make your money last the month' : 'Welcome back'}</h1>
        <p className="muted">{signup ? 'Create a free account to track what comes in, what goes out and what you save.' : 'Log in to see how your month is going.'}</p>
        <form onSubmit={submit} noValidate className="stack">
          {signup && <TextField label="Name" autoComplete="name" maxLength={80} value={v.name} error={errors.name} onChange={(e) => set('name', e.target.value)} />}
          <TextField label="Email" type="email" autoComplete="email" value={v.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
          <div className="password">
            <TextField
              label="Password" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} maxLength={128}
              hint={signup ? 'At least 8 characters, with a letter and a number' : undefined} value={v.password} error={errors.password}
              onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => set('password', e.target.value)}
            />
            <IconButton label={show ? 'Hide password' : 'Show password'} icon={show ? EyeOff : Eye} onClick={() => setShow(!show)} />
          </div>
          <FormError message={errors.form} />
          <Button type="submit" busy={busy}>{signup ? 'Create account' : 'Log in'}</Button>
        </form>
        <p className="auth-switch">{signup ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New here? <Link to="/signup">Create an account</Link></>}</p>
      </main>
    </div>
  )
}

import { Bell, ChartColumn, CircleAlert, CircleCheck, Home, Info, LogOut, Menu, PiggyBank, Plus, Receipt, Settings, Target, TriangleAlert, Wallet, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth, useUser } from '../lib/auth'
import { useAlerts } from '../lib/data'
import type { Alert } from '../lib/types'
import { ErrorBoundary } from './ErrorBoundary'
import { TransactionDialog } from './TransactionDialog'
import { Button, IconButton, IconTile, Modal, useToast } from './ui'

const PAGES = [
  { to: '/', name: 'Dashboard', icon: Home, color: '#F9BBD0' },
  { to: '/income', name: 'Income', icon: Wallet, color: '#B5E6D3' },
  { to: '/expenses', name: 'Expenses', icon: Receipt, color: '#FFCDA8' },
  { to: '/budgets', name: 'Budgets', icon: Target, color: '#C9B6F2' },
  { to: '/goals', name: 'Savings', icon: PiggyBank, color: '#F9BBD0' },
  { to: '/reports', name: 'Reports', icon: ChartColumn, color: '#B5E6D3' },
  { to: '/settings', name: 'Settings', icon: Settings, color: '#E3D8FA' },
]
const TABS = [PAGES[0], PAGES[2], PAGES[3]]
const MORE = [PAGES[1], PAGES[4], PAGES[5], PAGES[6]]

export function AppShell() {
  const user = useUser(), { setUser } = useAuth()
  const [adding, setAdding] = useState(false), [more, setMore] = useState(false)
  const { pathname } = useLocation(), navigate = useNavigate(), toast = useToast()

  useEffect(() => { window.scrollTo(0, 0); setMore(false) }, [pathname])

  const logout = async () => {
    try {
      await api('/auth/logout', 'POST')
      setUser(null)
      navigate('/login', { replace: true })
    } catch (e) { toast((e as Error).message, true) }
  }

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar">
        <Link to="/" className="brand"><img src="/favicon.svg" alt="" width={42} height={42} /><span>Student<br />Budget Planner</span></Link>
        <Button icon={Plus} onClick={() => setAdding(true)}>Add expense</Button>
        <nav aria-label="Main">
          {PAGES.map((p) => <NavLink key={p.to} to={p.to} end={p.to === '/'}><IconTile icon={p.icon} color={p.color} size={36} />{p.name}</NavLink>)}
        </nav>
        <button type="button" className="logout" onClick={logout}><LogOut size={18} />Log out</button>
      </aside>

      <div className="content">
        <header className="topbar">
          <Link to="/" className="brand brand-small"><img src="/favicon.svg" alt="" width={36} height={36} /><span>Budget Planner</span></Link>
          <AlertBell />
          <Link to="/settings" className="avatar" aria-label="Your profile">{user.name[0].toUpperCase()}</Link>
        </header>
        <main id="main" key={pathname} className="page"><ErrorBoundary><Outlet /></ErrorBoundary></main>
      </div>

      <nav className="tabbar" aria-label="Main">
        {TABS.slice(0, 2).map((p) => <Tab key={p.to} {...p} />)}
        <button type="button" className="tab-add" aria-label="Add expense" onClick={() => setAdding(true)}><Plus size={26} /></button>
        <Tab {...TABS[2]} />
        <button type="button" className={`tab ${MORE.some((p) => p.to === pathname) ? 'active' : ''}`} onClick={() => setMore(true)}><Menu size={21} />More</button>
      </nav>

      {more && (
        <Modal title="More" onClose={() => setMore(false)}>
          <nav className="more-grid" aria-label="More pages">
            {MORE.map((p) => <Link key={p.to} to={p.to} onClick={() => setMore(false)}><IconTile icon={p.icon} color={p.color} size={48} />{p.name}</Link>)}
          </nav>
          <Button look="soft" icon={LogOut} onClick={logout}>Log out</Button>
        </Modal>
      )}
      {adding && <TransactionDialog kind="expense" onClose={() => setAdding(false)} />}
    </div>
  )
}

function Tab({ to, name, icon: Icon }: (typeof PAGES)[number]) {
  return <NavLink to={to} end={to === '/'} className="tab"><Icon size={21} />{name}</NavLink>
}

const LEVEL = { danger: CircleAlert, warning: TriangleAlert, info: Info, success: CircleCheck }

export function AlertItem({ alert, onOpen }: { alert: Alert; onOpen?: () => void }) {
  const Icon = LEVEL[alert.level]
  return <Link to={alert.link} onClick={onOpen} className={`alert alert-${alert.level}`}><Icon size={20} /><span><strong>{alert.title}</strong>{alert.message}</span></Link>
}

function AlertBell() {
  const { data: alerts = [] } = useAlerts()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const urgent = alerts.filter((a) => a.level === 'danger' || a.level === 'warning').length

  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])

  return (
    <div className="bell" ref={box}>
      <IconButton label={`Alerts, ${alerts.length}`} icon={open ? X : Bell} aria-expanded={open} onClick={() => setOpen(!open)} />
      {urgent > 0 && !open && <span className="badge">{urgent}</span>}
      {open && (
        <div className="bell-panel">
          <h2>Alerts</h2>
          {alerts.length ? alerts.map((a) => <AlertItem key={a.title} alert={a} onOpen={() => setOpen(false)} />) : <p className="muted">Nothing needs your attention.</p>}
        </div>
      )}
    </div>
  )
}

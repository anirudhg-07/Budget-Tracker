import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { PigArt } from './components/PigArt'
import { Button, Empty, Skeleton } from './components/ui'
import { useAuth } from './lib/auth'
import AuthPage from './pages/AuthPage'
import Budgets from './pages/Budgets'
import Expenses from './pages/Expenses'
import Goals from './pages/Goals'
import IncomePage from './pages/Income'
import Settings from './pages/Settings'

// These two carry the chart library, so they load on demand.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Reports = lazy(() => import('./pages/Reports'))

export default function App() {
  const { user, loading, error, retry } = useAuth()
  if (loading) return <div className="splash" role="status" aria-label="Loading"><PigArt /></div>
  if (error) return <div className="splash"><Empty title="We can't reach your planner" message={error.message}><Button onClick={retry}>Try again</Button></Empty></div>
  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage key="login" mode="login" />} />
        <Route path="/signup" element={<AuthPage key="signup" mode="signup" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route element={<Suspense fallback={<Skeleton height={420} />}><Outlet /></Suspense>}>
          <Route index element={<Dashboard />} />
          <Route path="income" element={<IncomePage />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="budgets" element={<Budgets />} />
          <Route path="goals" element={<Goals />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/** Scenes load after the page itself, so the numbers never wait for the 3D. */
import { lazy, Suspense, type ComponentType } from 'react'

function later<P extends object>(pick: (m: typeof import('./scenes')) => ComponentType<P>) {
  const Scene = lazy(() => import('./scenes').then((m) => ({ default: pick(m) })))
  return function LazyScene(props: P) {
    return <Suspense fallback={<div className="stage stage-loading" />}><Scene {...props} /></Suspense>
  }
}

export const LoginScene = later((m) => m.LoginScene)
export const MoneyIsland = later((m) => m.MoneyIsland)
export const DaySkyline = later((m) => m.DaySkyline)
export const CoinStacks = later((m) => m.CoinStacks)
export const BudgetTank = later((m) => m.BudgetTank)
export const GoalShelf = later((m) => m.GoalShelf)
export const PigPortrait = later((m) => m.PigPortrait)

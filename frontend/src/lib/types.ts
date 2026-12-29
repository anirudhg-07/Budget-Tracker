export type User = {
  id: number; name: string; email: string; phone: string; college: string; course: string
  currency: string; alert_threshold: number
  notify_budget: boolean; notify_unusual: boolean; notify_recurring: boolean; notify_goals: boolean
  created_at: string
}
export type Income = { id: number; title: string; source: string; amount: number; date: string; notes: string }
export type Expense = { id: number; title: string; category: string; amount: number; date: string; notes: string; recurring_id: number | null }
export type IncomePage = { items: Income[]; count: number; total: number; by_source: Record<string, number> }
export type ExpensePage = { items: Expense[]; count: number; total: number }
export type Recurring = {
  id: number; title: string; category: string; amount: number; frequency: 'weekly' | 'monthly' | 'yearly'
  start_date: string; next_date: string; active: boolean
}
export type Status = 'ok' | 'warning' | 'over'
export type BudgetLine = { amount: number; spent: number; remaining: number; percent: number; status: Status }
export type Budget = BudgetLine & {
  categories: (BudgetLine & { category: string })[]
  unbudgeted: { category: string; spent: number }[]
}
export type Limits = { amount: number; categories: Record<string, number> }
export type BudgetView = { month: string; budget: Budget | null; previous: Limits | null; recommendation: (Limits & { basis: string }) | null }
export type GoalColor = 'pink' | 'lavender' | 'purple' | 'peach' | 'mint'
export type Goal = {
  id: number; name: string; target_amount: number; target_date: string | null; color: GoalColor
  saved: number; remaining: number; percent: number; monthly_needed: number | null
}
export type Contribution = { id: number; amount: number; date: string }
export type Totals = { income: number; expenses: number; savings: number; balance: number }
export type MonthPoint = { month: string; income: number; expenses: number; savings: number }
export type CategoryAmount = { category: string; amount: number }
export type Day = { date: string; amount: number }
export type Transaction = { id: number; kind: 'income' | 'expense'; title: string; label: string; amount: number; date: string }
export type Dashboard = {
  month: string; totals: Totals; month_totals: Totals; by_category: CategoryAmount[]; daily: Day[]
  series: MonthPoint[]; recent: Transaction[]; goals: Goal[]; budget: Budget | null; summary: string[]
}
export type Alert = { level: 'danger' | 'warning' | 'info' | 'success'; title: string; message: string; link: string }
export type Report = {
  month: string; totals: Totals; income_by_source: { source: string; amount: number }[]
  by_category: CategoryAmount[]; series: MonthPoint[]; goals: Goal[]; budget: Budget | null; summary: string[]
}

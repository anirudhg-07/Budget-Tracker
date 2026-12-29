import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, query } from './api'
import type { Alert, BudgetView, Contribution, Dashboard, Day, ExpensePage, Goal, IncomePage, Recurring, Report } from './types'

const read = <T,>(path: string, keep = true) => ({
  queryKey: ['data', path], queryFn: () => api<T>(path), placeholderData: keep ? keepPreviousData : undefined,
})

export type Filters = { q?: string; category?: string; source?: string; date_from?: string; date_to?: string; limit?: number; offset?: number }

export const useDashboard = (month: string) => useQuery(read<Dashboard>(`/dashboard${query({ month })}`))
export const useAlerts = () => useQuery(read<Alert[]>('/alerts'))
export const useIncome = (filters: Filters) => useQuery(read<IncomePage>(`/income${query(filters)}`))
export const useExpenses = (filters: Filters) => useQuery(read<ExpensePage>(`/expenses${query(filters)}`))
export const useDaily = (month: string) => useQuery(read<Day[]>(`/expenses/daily${query({ month })}`))
export const useRecurring = () => useQuery(read<Recurring[]>('/recurring'))
export const useBudget = (month: string) => useQuery(read<BudgetView>(`/budgets/${month}`))
export const useGoals = () => useQuery(read<Goal[]>('/goals'))
export const useContributions = (goalId: number) => useQuery(read<Contribution[]>(`/goals/${goalId}/contributions`, false))
export const useReport = (month: string, months: number) => useQuery(read<Report>(`/reports${query({ month, months })}`))

type Change = { path: string; method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown }

/** Save, edit or delete anything, then refresh every figure that could depend on it. */
export function useSave<T = unknown>() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ path, method, body }: Change) => api<T>(path, method, body),
    onSuccess: () => client.invalidateQueries({ queryKey: ['data'] }),
  })
}

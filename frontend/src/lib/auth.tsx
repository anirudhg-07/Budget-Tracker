import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useMemo, type ReactNode } from 'react'
import { api, ApiError } from './api'
import { money, shortMoney } from './format'
import type { User } from './types'

type Auth = { user: User | null; loading: boolean; error: Error | null; retry: () => void; setUser: (user: User | null) => void }
const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient()
  const me = useQuery({
    queryKey: ['me'],
    staleTime: Infinity,
    queryFn: () => api<User>('/auth/me').catch((error) => {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }),
  })
  const setUser = useCallback((user: User | null) => {
    // Another student may use this browser next: never leave old data in memory.
    if (!user) client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
    client.setQueryData(['me'], user)
  }, [client])
  const { data, isPending, error, refetch } = me
  const value = useMemo(
    () => ({ user: data ?? null, loading: isPending, error, retry: () => void refetch(), setUser }),
    [data, isPending, error, refetch, setUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}

/** The signed-in student. Only for pages behind the login. */
export function useUser(): User {
  return useAuth().user!
}

export function useMoney() {
  const currency = useAuth().user?.currency ?? 'INR'
  return useMemo(() => ({
    money: (value: number) => money(value, currency),
    short: (value: number) => shortMoney(value, currency),
  }), [currency])
}

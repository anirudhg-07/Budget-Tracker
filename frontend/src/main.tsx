import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './styles/base.css'
import './styles/components.css'
import './styles/pages.css'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/ui'
import { ApiError } from './lib/api'
import { AuthProvider } from './lib/auth'

/** A session that ended (expired, or password changed elsewhere) sends the student to the login page. */
const onError = (error: Error) => {
  if (error instanceof ApiError && error.status === 401) client.setQueryData(['me'], null)
}
const client: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: (count, e) => count < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

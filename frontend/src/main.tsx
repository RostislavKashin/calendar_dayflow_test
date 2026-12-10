import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/manrope'
import './styles.css'
import { App } from './App'
import { api } from './services/api'
import { keys } from './hooks/useDashboard'
import { Problem, Skeleton } from './components/ui'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
})

function Bootstrap() {
  const session = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      const profile = await api.session()
      queryClient.setQueryData(keys.profile, profile)
      return true
    },
    staleTime: Infinity,
  })
  if (session.isSuccess) return <App />
  return (
    <main className="welcome-status">
      <a className="brand" href="/"><img src="/mark.svg" alt="" />DayFlow</a>
      {session.isError ? <Problem error={session.error} retry={() => void session.refetch()} /> : <Skeleton />}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <MotionConfig reducedMotion="user"><Bootstrap /></MotionConfig>
  </QueryClientProvider>,
)

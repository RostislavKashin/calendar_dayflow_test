import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../services/api'
import type { Day } from '../types'
import { monthKey, todayKey } from '../utils/dates'

export const keys = {
  profile: ['profile'] as const,
  habits: (day: Day, month: Day) => ['habits', day, month] as const,
  content: (day: Day) => ['daily', day] as const,
  dice: (day: Day) => ['dice', day] as const,
  news: (day: Day, limit: number) => ['news', day, limit] as const,
  recommendations: ['recommendations'] as const,
}

export function useDashboard() {
  const [today, setToday] = useState(todayKey)
  const [day, setDay] = useState(todayKey)
  const [month, setMonth] = useState(() => monthKey(day))
  useEffect(() => {
    const tick = () => setToday(todayKey())
    const timer = window.setInterval(tick, 15_000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])

  const profile = useQuery({ queryKey: keys.profile, queryFn: api.profile })
  const habits = useQuery({ queryKey: keys.habits(day, month), queryFn: () => api.habits(day, month) })

  const selectDay = (next: Day) => {
    setDay(next)
    setMonth(monthKey(next))
  }

  return { today, day, month, setMonth, selectDay, profile, habits }
}

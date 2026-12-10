import type {
  DailyContent, Day, DiceResult, DiceRoll, Feedback, Habit, HabitInput, HabitSummary, News,
  Profile, ProfileInput, Recommendations, Theme,
} from '../types'
import { timezone } from '../utils/dates'

const tz = encodeURIComponent(timezone)

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) {
    const payload: { detail?: unknown } = await response.json().catch(() => ({}))
    const message = typeof payload.detail === 'string'
      ? payload.detail
      : response.status === 422 ? 'Проверьте введённые данные' : 'Не удалось выполнить запрос'
    throw new Error(message)
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

export const api = {
  session: () => request<Profile>(`/session?tz=${tz}`, 'POST'),
  profile: () => request<Profile>(`/profile?tz=${tz}`),
  editProfile: (data: ProfileInput) => request<Profile>('/profile', 'PUT', data),
  theme: (theme: Theme) => request<Profile>(`/profile/theme?tz=${tz}`, 'PUT', { theme }),
  habits: (day: Day, month: Day) => request<HabitSummary>(`/habits?day=${day}&month=${month}`),
  createHabit: (day: Day, data: HabitInput) => request<Habit>(`/habits?day=${day}`, 'POST', data),
  editHabit: (id: string, day: Day, data: HabitInput) => request<Habit>(`/habits/${id}?day=${day}`, 'PUT', data),
  deleteHabit: (id: string) => request<void>(`/habits/${id}`, 'DELETE'),
  completion: (id: string, day: Day, completed: boolean) => request<void>(`/habits/${id}/completions/${day}`, 'PUT', { completed }),
  habitHistory: (id: string) => request<{ dates: Day[] }>(`/habits/${id}/history`),
  content: (day: Day) => request<DailyContent>(`/days/${day}`),
  tarot: (day: Day) => request<{ card: number }>(`/days/${day}/tarot`, 'PUT'),
  dice: (day: Day) => request<DiceRoll[]>(`/days/${day}/dice`),
  roll: (day: Day, requestId: string) => request<DiceResult>(`/days/${day}/dice`, 'POST', { request_id: requestId }),
  news: (day: Day, limit: number) => request<News>(`/news?day=${day}&limit=${limit}&tz=${tz}`),
  refresh: (day: Day, limit: number) => request<News>(`/news/refresh?day=${day}&limit=${limit}&tz=${tz}`, 'POST'),
  recommendations: () => request<Recommendations>('/news/recommendations'),
  feedback: (id: string, value: Feedback) => request<Recommendations>(`/news/${id}/feedback`, 'PUT', { value }),
  reset: () => request<Recommendations>('/news/recommendations', 'DELETE'),
}

export function newRequestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = aVersion(bytes[6] ?? 0, 0x0f, 0x40)
  bytes[8] = aVersion(bytes[8] ?? 0, 0x3f, 0x80)
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

function aVersion(byte: number, lowBits: number, highBits: number): number {
  return (byte & lowBits) | highBits
}

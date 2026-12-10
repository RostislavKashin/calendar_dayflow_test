import type { Day } from '../types'

export const MIN_DATE = '1900-01-01'
export const MAX_DATE = '2200-12-31'
export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function dateKey(date: Date): Day {
  const part = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`
}

export function asDate(day: Day): Date {
  return new Date(`${day}T12:00:00`)
}

export function todayKey(): Day {
  return dateKey(new Date())
}

export function monthKey(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

export function moveMonth(month: Day, offset: number): Day {
  const date = asDate(monthKey(month))
  date.setMonth(date.getMonth() + offset)
  return monthKey(dateKey(date))
}

export function moveDay(day: Day, offset: number): Day {
  const date = asDate(day)
  date.setDate(date.getDate() + offset)
  return dateKey(date)
}

export function calendarDays(month: Day): Day[] {
  const start = monthKey(month)
  const offset = (asDate(start).getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => moveDay(start, index - offset))
}

export function formatDay(day: Day, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('ru-RU', options).format(asDate(day))
}

export function formatTime(instant: string): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(instant))
}

export function birthError(day: Day, today = todayKey()): string | null {
  if (!day) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || dateKey(asDate(day)) !== day) return 'Введите существующую дату'
  if (day < MIN_DATE || day > today) return 'Введите дату с 1900 года по сегодняшний день'
  return null
}

export function plural(value: number, [one, few, many]: [string, string, string]): string {
  const remainder = value % 10
  if (value % 100 >= 11 && value % 100 <= 14) return many
  if (remainder === 1) return one
  return remainder >= 2 && remainder <= 4 ? few : many
}

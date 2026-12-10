import type { Day } from '../types'

export const MIN_DATE = '1900-01-01'
export const MAX_DATE = '2200-12-31'
export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function dateKey(year: number, month: number, day: number): Day {
  const part = (value: number) => String(value).padStart(2, '0')
  return `${year}-${part(month)}-${part(day)}`
}

function utcKey(date: Date): Day {
  return dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

function asDate(day: Day): Date {
  return new Date(`${day}T00:00:00Z`)
}

export function todayKey(): Day {
  const local = new Date()
  return dateKey(local.getFullYear(), local.getMonth() + 1, local.getDate())
}

export function monthKey(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

export function moveMonth(month: Day, offset: number): Day {
  const date = asDate(monthKey(month))
  date.setUTCMonth(date.getUTCMonth() + offset)
  return monthKey(utcKey(date))
}

export function moveDay(day: Day, offset: number): Day {
  const date = asDate(day)
  date.setUTCDate(date.getUTCDate() + offset)
  return utcKey(date)
}

export function calendarDays(month: Day): Day[] {
  const start = monthKey(month)
  const offset = (asDate(start).getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => moveDay(start, index - offset))
}

export function formatDay(day: Day, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('ru-RU', { ...options, timeZone: 'UTC' }).format(asDate(day))
}

export function formatTime(instant: string): string {
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(instant))
}

export function birthError(day: Day, today = todayKey()): string | null {
  if (!day) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || utcKey(asDate(day)) !== day) return 'Введите существующую дату'
  if (day < MIN_DATE || day > today) return 'Введите дату с 1900 года по сегодняшний день'
  return null
}

export function plural(value: number, [one, few, many]: [string, string, string]): string {
  const remainder = value % 10
  if (value % 100 >= 11 && value % 100 <= 14) return many
  if (remainder === 1) return one
  return remainder >= 2 && remainder <= 4 ? few : many
}

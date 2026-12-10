import { describe, expect, it } from 'vitest'
import { birthError, calendarDays, moveDay, moveMonth, plural } from './dates'

describe('local calendar dates', () => {
  it('keeps leap days and crosses month, year and DST boundaries by calendar date', () => {
    expect(moveDay('2024-02-28', 1)).toBe('2024-02-29')
    expect(moveDay('2026-12-31', 1)).toBe('2027-01-01')
    expect(moveDay('2026-03-29', 1)).toBe('2026-03-30')
    expect(moveMonth('2026-12-01', 1)).toBe('2027-01-01')
  })

  it('renders six Monday-first weeks', () => {
    const days = calendarDays('2026-12-01')
    expect(days).toHaveLength(42)
    expect(days[0]).toBe('2026-11-30')
    expect(days.at(-1)).toBe('2027-01-10')
  })

  it('rejects normalized, future and unsupported birth dates', () => {
    const today = '2026-12-10'
    for (const date of ['2026-02-29', '2026-04-31', '2026-12-11', '1899-12-31']) {
      expect(birthError(date, today)).not.toBeNull()
    }
    expect(birthError('2000-02-29', today)).toBeNull()
    expect(birthError(today, today)).toBeNull()
  })

  it('uses Russian plural forms', () => {
    const labels: [string, string, string] = ['день', 'дня', 'дней']
    expect([1, 2, 5, 11, 22].map((n) => plural(n, labels))).toEqual(['день', 'дня', 'дней', 'дней', 'дня'])
  })
})

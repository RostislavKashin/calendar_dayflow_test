import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { Heading, IconButton } from '../components/ui'
import type { Day } from '../types'
import { calendarDays, formatDay, MAX_DATE, MIN_DATE, monthKey, moveDay, moveMonth } from '../utils/dates'

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const months = Array.from({ length: 12 }, (_, index) => formatDay(`2000-${String(index + 1).padStart(2, '0')}-01`, { month: 'long' }))
const years = Array.from({ length: 301 }, (_, index) => index + 1900)

export function Calendar({ day, month, today, marks, onMonth, onDay }: {
  day: Day; month: Day; today: Day; marks: Record<Day, number>; onMonth: (month: Day) => void; onDay: (day: Day) => void
}) {
  const grid = useRef<HTMLDivElement>(null)
  const setPeriod = (year: string, monthIndex: string) => onMonth(`${year}-${monthIndex.padStart(2, '0')}-01`)
  const selectKey = (event: KeyboardEvent<HTMLButtonElement>, value: Day) => {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
    const offset = offsets[event.key]
    if (offset === undefined) return
    event.preventDefault()
    const next = moveDay(value, offset)
    if (next < MIN_DATE || next > MAX_DATE) return
    onDay(next)
    requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus())
  }
  return <section className="card calendar-card" id="calendar" aria-label="Календарь">
    <Heading icon={<CalendarDays size={20} />} title="Календарь" action={<button className="button-small today-button" onClick={() => onDay(today)}>Сегодня</button>} />
    <div className="calendar-controls">
      <IconButton label="Предыдущий месяц" disabled={month === monthKey(MIN_DATE)} onClick={() => onMonth(moveMonth(month, -1))}><ChevronLeft size={17} /></IconButton>
      <div className="period">
        <select aria-label="Месяц" value={Number(month.slice(5, 7))} onChange={(event) => setPeriod(month.slice(0, 4), event.target.value)}>
          {months.map((label, index) => <option key={label} value={index + 1}>{label[0]?.toUpperCase()}{label.slice(1)}</option>)}
        </select>
        <select aria-label="Год" value={month.slice(0, 4)} onChange={(event) => setPeriod(event.target.value, month.slice(5, 7))}>
          {years.map((year) => <option key={year}>{year}</option>)}
        </select>
      </div>
      <IconButton label="Следующий месяц" disabled={month === monthKey(MAX_DATE)} onClick={() => onMonth(moveMonth(month, 1))}><ChevronRight size={17} /></IconButton>
    </div>
    <div className="day-grid" ref={grid}>
      {weekdays.map((label) => <span key={label} className="weekday">{label}</span>)}
      {calendarDays(month).map((value) => {
        const progress = marks[value]
        return <button
          key={value} data-day={value} type="button" aria-pressed={day === value}
          className={`day-cell ${monthKey(value) !== month ? 'outside' : ''} ${value === today ? 'is-today' : ''}`}
          aria-label={`${formatDay(value, { dateStyle: 'full' })}${progress === undefined ? '' : `, прогресс ${progress}%`}`}
          aria-current={value === today ? 'date' : undefined}
          disabled={value < MIN_DATE || value > MAX_DATE}
          onClick={() => onDay(value)} onKeyDown={(event) => selectKey(event, value)}
        >
          {Number(value.slice(-2))}
          {progress !== undefined && <span className={progress === 100 ? 'day-dot complete' : 'day-dot'} />}
        </button>
      })}
    </div>
    <div className="calendar-legend"><i /><span>Есть отметки выполнения</span></div>
  </section>
}

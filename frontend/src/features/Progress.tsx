import { motion } from 'framer-motion'
import { Activity, TrendingUp } from 'lucide-react'
import { Heading, Problem, Skeleton } from '../components/ui'
import type { Day, HabitSummary } from '../types'
import { formatDay, plural } from '../utils/dates'

export function Progress({ day, data, error, retry, onDay }: {
  day: Day; data?: HabitSummary; error: unknown; retry: () => void; onDay: (date: Day) => void
}) {
  return <section className="card progress-card" aria-label="Прогресс дня">
    <Heading icon={<Activity size={20} />} title="Прогресс дня" action={<TrendingUp className="muted" size={18} aria-hidden="true" />} />
    {!data && (error ? <Problem error={error} retry={retry} /> : <Skeleton />)}
    {data && <>
      <div className="progress-overview">
        <div className="progress-value" aria-live="polite">
          <strong>{data.percent}<span>%</span></strong>
          <p><b>{data.completed} из {data.total}</b> {plural(data.total, ['привычки', 'привычек', 'привычек'])} выполнено</p>
        </div>
        <svg className="progress-ring" viewBox="0 0 84 84" role="img" aria-label={`Выполнено ${data.percent}%`}>
          <circle cx="42" cy="42" r="34" fill="none" stroke="var(--line)" strokeWidth="8" />
          <motion.circle cx="42" cy="42" r="34" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round"
            transform="rotate(-90 42 42)" initial={false} animate={{ pathLength: data.percent / 100 }} />
          <path d="m31 42 7 7 15-15" fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="week-heading">Последние 7 дней</div>
      <div className="mini-chart" aria-label="График за семь дней">
        {data.week.map((entry) => <button
          key={entry.date} type="button" aria-pressed={entry.date === day}
          aria-label={`${formatDay(entry.date, { day: 'numeric', month: 'long' })}: ${entry.percent}%`}
          title={`${entry.completed} выполнено · ${entry.percent}%`} onClick={() => onDay(entry.date)}
        >
          <span className="chart-track"><motion.i initial={false} animate={{ height: `${Math.max(entry.percent, 8)}%` }} /></span>
          <span>{formatDay(entry.date, { weekday: 'short' })}</span>
        </button>)}
      </div>
    </>}
  </section>
}

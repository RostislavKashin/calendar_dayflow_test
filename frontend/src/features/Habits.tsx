import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpen, Check, CheckCheck, Coffee, Droplet, Flame, Footprints, Heart, History, Leaf,
  ListChecks, Moon, Pencil, Plus, Sun, Target, Trash2, Zap,
} from 'lucide-react'
import { Button, Heading, IconButton, Modal, Problem, Skeleton } from '../components/ui'
import { api } from '../services/api'
import type { Day, Habit, HabitColor, HabitIcon, HabitInput, HabitSummary } from '../types'
import { formatDay, plural } from '../utils/dates'

const habitIcons = {
  drop: { component: Droplet, label: 'Капля' },
  book: { component: BookOpen, label: 'Книга' },
  walk: { component: Footprints, label: 'Шаги' },
  sun: { component: Sun, label: 'Солнце' },
  heart: { component: Heart, label: 'Сердце' },
  target: { component: Target, label: 'Цель' },
  moon: { component: Moon, label: 'Луна' },
  leaf: { component: Leaf, label: 'Лист' },
  zap: { component: Zap, label: 'Молния' },
  coffee: { component: Coffee, label: 'Чашка' },
}
const colors: Record<HabitColor, string> = {
  mint: 'Мятный', violet: 'Сиреневый', sky: 'Голубой', peach: 'Персиковый', rose: 'Розовый', olive: 'Оливковый',
}
const suggestions: HabitInput[] = [
  { name: 'Пить воду', color: 'sky', icon: 'drop' },
  { name: 'Читать 15 минут', color: 'violet', icon: 'book' },
  { name: 'Гулять на свежем воздухе', color: 'mint', icon: 'walk' },
]

type Panel =
  | { kind: 'edit'; habit?: Habit; suggestion?: HabitInput }
  | { kind: 'history'; habit: Habit }
  | { kind: 'delete'; habit: Habit }

function HabitEditor({ day, habit, suggestion, onClose, notify }: {
  day: Day; habit?: Habit; suggestion?: HabitInput; onClose: () => void; notify: (message: string) => void
}) {
  const [values, setValues] = useState<HabitInput>(habit ?? suggestion ?? { name: '', color: 'mint', icon: 'target' })
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: (data: HabitInput) => habit ? api.editHabit(habit.id, day, data) : api.createHabit(day, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['habits'] })
      notify(habit ? 'Привычка обновлена' : 'Привычка добавлена')
      onClose()
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (values.name.trim()) save.mutate({ name: values.name.trim(), color: values.color, icon: values.icon })
  }

  return <Modal title={habit ? 'Редактировать привычку' : 'Новая привычка'} onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <label className="field">Название<input value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} maxLength={64} required placeholder="Например, читать 15 минут" /></label>
      <fieldset><legend>Цвет</legend><div className="swatch-list">
        {Object.entries(colors).map(([key, label]) => <button key={key} type="button" className={`swatch tone-${key}`}
          aria-label={label} aria-pressed={values.color === key} title={label}
          onClick={() => setValues({ ...values, color: key as HabitColor })}>{values.color === key && <Check size={17} />}</button>)}
      </div></fieldset>
      <fieldset><legend>Иконка</legend><div className="swatch-list">
        {Object.entries(habitIcons).map(([key, item]) => <IconButton key={key} label={item.label} aria-pressed={values.icon === key}
          onClick={() => setValues({ ...values, icon: key as HabitIcon })}><item.component size={19} /></IconButton>)}
      </div></fieldset>
      {save.isError && <Problem error={save.error} />}
      <div className="form-actions"><Button className="button-secondary" onClick={onClose}>Отмена</Button>
        <Button type="submit" pending={save.isPending} disabled={!values.name.trim()}>Сохранить</Button></div>
    </form>
  </Modal>
}

function HabitHistory({ habit, onClose }: { habit: Habit; onClose: () => void }) {
  const history = useQuery({ queryKey: ['habit-history', habit.id], queryFn: () => api.habitHistory(habit.id) })
  return <Modal title="История привычки" description={habit.name} onClose={onClose}>
    <div className="habit-metrics">
      <span><b>{habit.week}</b>За 7 дней</span><span><b>{habit.month}</b>В этом месяце</span>
      <span><b>{habit.current_streak}</b>Текущая серия</span><span><b>{habit.best_streak}</b>Лучшая серия</span>
    </div>
    <h3 className="form-subhead">Дни выполнения</h3>
    {history.isPending && <Skeleton rows={2} />}
    {history.isError && <Problem error={history.error} retry={() => void history.refetch()} />}
    {history.data?.dates.length === 0 && <p className="muted">У этой привычки пока нет отметок.</p>}
    {history.data && <ul className="history-list">
      {history.data.dates.map((date) => <li key={date}><Check size={16} />{formatDay(date, { dateStyle: 'long' })}</li>)}
    </ul>}
  </Modal>
}

function DeleteHabit({ habit, onClose, notify }: { habit: Habit; onClose: () => void; notify: (message: string) => void }) {
  const client = useQueryClient()
  const remove = useMutation({
    mutationFn: () => api.deleteHabit(habit.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['habits'] })
      notify('Привычка удалена')
      onClose()
    },
  })
  return <Modal title="Удалить привычку?" description={`«${habit.name}» и её отметки будут удалены.`} onClose={onClose}>
    {remove.isError && <Problem error={remove.error} />}
    <div className="form-actions"><Button className="button-secondary" onClick={onClose}>Отмена</Button>
      <Button className="button-danger" pending={remove.isPending} onClick={() => remove.mutate()}>Удалить</Button></div>
  </Modal>
}

export function Habits({ day, data, error, retry, notify }: {
  day: Day; data?: HabitSummary; error: unknown; retry: () => void; notify: (message: string) => void
}) {
  const [panel, setPanel] = useState<Panel | null>(null)
  const client = useQueryClient()
  const toggle = useMutation({
    mutationFn: ({ habit, date }: { habit: Habit; date: Day }) => api.completion(habit.id, date, !habit.completed),
    onSuccess: async (_, { habit }) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['habits'] }),
        client.invalidateQueries({ queryKey: ['habit-history', habit.id] }),
      ])
      notify(habit.completed ? 'Отметка снята' : 'Привычка выполнена')
    },
  })
  const closePanel = () => setPanel(null)

  return <section className="card habits-card" id="habits" aria-label="Привычки">
    <Heading icon={<ListChecks size={21} />} title="Мои привычки" subtitle={formatDay(day, { day: 'numeric', month: 'long', weekday: 'long' })}
      action={<Button className="button-primary button-compact" onClick={() => setPanel({ kind: 'edit' })}><Plus size={18} /><span>Добавить</span></Button>} />
    {!data && (error ? <Problem error={error} retry={retry} /> : <Skeleton />)}
    {toggle.isError && <Problem error={toggle.error} retry={() => { if (toggle.variables) toggle.mutate(toggle.variables) }} />}
    {data?.total === 0 && <div className="habit-empty">
      <span className="empty-emblem" aria-hidden="true"><CheckCheck size={31} strokeWidth={1.5} /></span>
      <h3>Начните с маленького шага</h3>
      <p>Добавьте привычку, которую хотите сделать частью дня.</p>
      <div className="suggestions">
        {suggestions.map((habit) => {
          const Icon = habitIcons[habit.icon].component
          return <button className="button-chip" type="button" key={habit.name} onClick={() => setPanel({ kind: 'edit', suggestion: habit })}>
            <Icon size={15} />{habit.name}<Plus size={13} className="muted" />
          </button>
        })}
      </div>
    </div>}
    {!!data?.total && <ul className="habit-list">
      {data.habits.map((habit) => {
        const Icon = habitIcons[habit.icon].component
        return <li className={`habit-row ${habit.completed ? 'habit-done' : ''}`} key={habit.id}>
          <button type="button" className="habit-check" aria-pressed={habit.completed}
            aria-label={`${habit.completed ? 'Снять отметку' : 'Отметить'}: ${habit.name}`}
            disabled={toggle.isPending} onClick={() => toggle.mutate({ habit, date: day })}>
            {habit.completed && <Check size={15} strokeWidth={3} />}
          </button>
          <span className={`feature-icon habit-icon tone-${habit.color}`} aria-hidden="true"><Icon size={19} /></span>
          <div className="habit-copy"><strong>{habit.name}</strong><span>{habit.week} из 7 за неделю</span></div>
          {habit.current_streak > 0 && <span className="streak" title="Текущая серия"><Flame size={15} />{habit.current_streak} <span>{plural(habit.current_streak, ['день', 'дня', 'дней'])}</span></span>}
          <div className="habit-actions">
            <IconButton label={`История: ${habit.name}`} onClick={() => setPanel({ kind: 'history', habit })}><History size={16} /></IconButton>
            <IconButton label={`Изменить: ${habit.name}`} onClick={() => setPanel({ kind: 'edit', habit })}><Pencil size={15} /></IconButton>
            <IconButton label={`Удалить: ${habit.name}`} onClick={() => setPanel({ kind: 'delete', habit })}><Trash2 size={15} /></IconButton>
          </div>
        </li>
      })}
    </ul>}
    {panel?.kind === 'edit' && <HabitEditor day={day} habit={panel.habit} suggestion={panel.suggestion} onClose={closePanel} notify={notify} />}
    {panel?.kind === 'history' && <HabitHistory habit={panel.habit} onClose={closePanel} />}
    {panel?.kind === 'delete' && <DeleteHabit habit={panel.habit} onClose={closePanel} notify={notify} />}
  </section>
}

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, BookOpen, Check, Dice5, Layers2, MoonStar, Quote, Sparkles } from 'lucide-react'
import { Button, Heading, Problem, Skeleton } from '../components/ui'
import { keys } from '../hooks/useDashboard'
import { api, newRequestId } from '../services/api'
import type { DailyContent, Day } from '../types'
import { formatDay, formatTime } from '../utils/dates'
import { arcana } from '../utils/tarot'

function Tarot({ day, content, notify }: { day: Day; content?: DailyContent; notify: (message: string) => void }) {
  const client = useQueryClient()
  const reduced = useReducedMotion()
  const draw = useMutation({
    mutationFn: () => api.tarot(day),
    onSuccess: ({ card }) => {
      client.setQueryData<DailyContent>(keys.content(day), (data) => data ? { ...data, tarot: card } : data)
      notify('Карта дня открыта')
    },
  })
  const card = content?.tarot
  const details = card != null ? arcana[card] : undefined
  return <article className="card daily-card tarot-card" id="tarot">
    <Heading icon={<Layers2 size={20} />} tone="violet" title="Карта Таро" />
    {!content ? <Skeleton rows={2} /> : <>
      <div className="tarot-content">
        <motion.img
          key={card ?? 'back'} alt={details ? `Аркан «${details[0]}»` : 'Рубашка карты Таро'}
          src={`/cards/${card ?? 'back'}.svg`} width="78" height="111"
          initial={draw.isSuccess && !reduced ? { rotateY: -90 } : false} animate={{ rotateY: 0 }}
          transition={{ duration: 0.48, ease: 'easeOut' }}
        />
        <div>
          {details ? <><h3>{details[0]}</h3><span className="tarot-keywords">{details[1]}</span><p>{details[2]}</p></>
            : <><h3>Аркан дня</h3><p>Одна карта на выбранную дату. Она сохранится после открытия.</p></>}
        </div>
      </div>
      {draw.isError && <Problem error={draw.error} retry={() => draw.mutate()} />}
      {details ? <span className="drawn-label"><Check size={16} /> Карта открыта</span>
        : <Button className="button-secondary" pending={draw.isPending} onClick={() => draw.mutate()}>Вытянуть карту <ArrowRight size={16} /></Button>}
    </>}
    <span className="entertainment">Развлекательный контент</span>
  </article>
}

const faces = [
  { value: 1, pips: [4], rotation: [0, 0] },
  { value: 2, pips: [0, 8], rotation: [0, -90] },
  { value: 3, pips: [0, 4, 8], rotation: [90, 0] },
  { value: 4, pips: [0, 2, 6, 8], rotation: [-90, 0] },
  { value: 5, pips: [0, 2, 4, 6, 8], rotation: [0, 90] },
  { value: 6, pips: [0, 2, 3, 5, 6, 8], rotation: [0, 180] },
] as const

function Dice({ day, notify }: { day: Day; notify: (message: string) => void }) {
  const client = useQueryClient()
  const reduced = useReducedMotion()
  const [spin, setSpin] = useState(0)
  const history = useQuery({ queryKey: keys.dice(day), queryFn: () => api.dice(day) })
  const roll = useMutation({
    mutationFn: async (id: string) => {
      const result = await api.roll(day, id)
      if (!reduced) await new Promise((resolve) => setTimeout(resolve, 210))
      return result
    },
    onSuccess: (result) => {
      client.setQueryData(keys.dice(day), result.history)
      notify(`Выпало ${result.roll.value}`)
    },
  })
  const value = history.data?.[0]?.value
  const face = faces.find((item) => item.value === value)
  const throwCube = (id = newRequestId()) => {
    setSpin((turn) => turn + 1)
    roll.mutate(id)
  }
  const rotation = face?.rotation ?? [0, 0]
  return <article className="card daily-card dice-card" id="dice">
    <Heading icon={<Dice5 size={21} />} tone="peach" title="Кубик" />
    {history.isPending ? <Skeleton rows={2} /> : history.isError ? <Problem error={history.error} retry={() => void history.refetch()} /> : <>
      <div className="dice-content">
        <div className="dice-stage" aria-hidden="true">
          {face || roll.isPending ? <motion.div className="cube" initial={false}
            animate={{ rotateX: rotation[0] + (reduced ? 0 : spin * 360 + (roll.isPending ? 180 : 0)),
              rotateY: rotation[1] + (reduced ? 0 : spin * 720 + (roll.isPending ? 270 : 0)) }}
            transition={{ duration: reduced ? 0 : 0.53, ease: 'easeOut' }}>
            {faces.map((item) => <div key={item.value} className={`cube-face face-${item.value}`}>
              {Array.from({ length: 9 }, (_, index) => <i key={index} data-pip={item.pips.some((pip) => pip === index)} />)}
            </div>)}
          </motion.div> : <div className="dice-idle">?</div>}
        </div>
        <div><h3 aria-live="polite">{roll.isPending ? 'Кубик в движении' : value ? `Выпало ${value}` : 'От 1 до 6'}</h3>
          <p>{value ? 'Можно бросить снова' : 'Бросьте кубик, чтобы увидеть результат.'}</p></div>
      </div>
      <Button className="button-secondary" pending={roll.isPending} onClick={() => throwCube()}><Dice5 size={17} />Бросить кубик</Button>
      <div className="dice-history" aria-label="Последние 10 бросков">
        {history.data?.length ? history.data.map((item) => <span key={item.id} title={formatTime(item.created_at)}>{item.value}</span>)
          : <p className="muted">За эту дату бросков ещё нет</p>}
      </div>
      {roll.isError && <Problem error={roll.error} retry={() => throwCube(roll.variables)} />}
    </>}
    <span className="entertainment">Развлекательный контент</span>
  </article>
}

export function Daily({ day, onProfile, notify }: { day: Day; onProfile: () => void; notify: (message: string) => void }) {
  const content = useQuery({ queryKey: keys.content(day), queryFn: () => api.content(day) })
  const [saved, setSaved] = useState(false)
  const [copyError, setCopyError] = useState(false)
  async function copy() {
    if (!content.data) return
    try {
      await navigator.clipboard.writeText(content.data.affirmation)
      setSaved(true)
      setCopyError(false)
    } catch {
      setCopyError(true)
    }
  }

  return <section className="section-block" id="daily">
    <div className="section-heading">
      <div><h2>Пауза на сегодня</h2><p>{formatDay(day, { day: 'numeric', month: 'long' })} · время для себя</p></div>
    </div>
    {content.isError && <Problem error={content.error} retry={() => void content.refetch()} />}
    <div className="daily-grid">
      <article className="card daily-card affirmation-card">
        <Heading icon={<Quote size={21} />} tone="olive" title="Установка дня" />
        {content.data ? <>
          <blockquote>{content.data.affirmation}</blockquote>
          <button type="button" className="text-button" onClick={() => void copy()}>{saved ? <Check size={16} /> : <BookOpen size={16} />}{saved ? 'Скопировано' : 'Скопировать'}</button>
          {copyError && <Problem error={new Error('Не удалось скопировать текст')} retry={() => void copy()} />}
        </> : <Skeleton rows={2} />}
        <span className="entertainment">Развлекательный контент</span>
      </article>
      <article className="card daily-card horoscope-card">
        <Heading icon={<MoonStar size={21} />} tone="violet" title="Гороскоп" />
        {content.data ? <div className="horoscope-content">{content.data.horoscope ?
          <><span className="zodiac-label"><Sparkles size={14} />{content.data.zodiac}</span><p>{content.data.horoscope}</p></>
          : <><p>Добавьте дату рождения, чтобы открыть гороскоп для вашего знака.</p><button className="text-button" onClick={onProfile}>Указать дату <ArrowRight size={15} /></button></>}
        </div> : <Skeleton rows={2} />}
        <span className="entertainment">Развлекательный контент</span>
      </article>
      <Tarot day={day} content={content.data} notify={notify} />
      <Dice day={day} notify={notify} />
    </div>
  </section>
}

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  ArrowDown, ArrowDownRight, ArrowUpRight, ChevronDown, CircleHelp, Newspaper, RefreshCw, RotateCcw, SlidersHorizontal,
  ThumbsDown, ThumbsUp,
} from 'lucide-react'
import { Button, IconButton, Modal, Problem, Skeleton } from '../components/ui'
import { keys } from '../hooks/useDashboard'
import { api } from '../services/api'
import type { Article, Day, Feedback, Recommendations } from '../types'
import { categories, categoryOf } from '../utils/categories'
import { formatTime } from '../utils/dates'

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const signed = (value: number) => value > 0 ? `+${number.format(value)}` : number.format(value)

function Factors({ article }: { article: Article }) {
  const values = article.factors
  return <details className="factors">
    <summary><CircleHelp size={15} />Почему эта новость?<ChevronDown size={15} className="detail-chevron" /></summary>
    <dl>
      <div><dt>Выбранная категория</dt><dd>{signed(values.interest_score)}</dd></div>
      <div><dt>Оценки и вес категории</dt><dd>{signed(values.feedback_score)}</dd></div>
      <div><dt>Свежесть</dt><dd>{signed(values.freshness_score)}</dd></div>
      <div><dt>Совпадение тегов</dt><dd>{signed(values.tags_score)}</dd></div>
      <div><dt>Повторы источника</dt><dd>{signed(-values.diversity_penalty)}</dd></div>
      <div className="score-total"><dt>Итоговый балл</dt><dd>{number.format(values.score)}</dd></div>
    </dl>
    {values.matching_tags.length > 0 && <p>Совпадения · {values.matching_tags.map((id) => categoryOf(id)?.label ?? id).join(', ')}</p>}
  </details>
}

function NewsImage({ article }: { article: Article }) {
  const [failed, setFailed] = useState(false)
  const category = categoryOf(article.category)
  const Icon = category?.icon ?? Newspaper
  return <div className={`article-image tone-${category?.tone ?? 'mint'}`}>
    {article.image_url && !failed
      ? <img src={article.image_url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      : <div className="article-image-fallback" aria-hidden="true"><Icon strokeWidth={1.2} size={49} /></div>}
    <span className="article-category">{category?.label ?? article.category}</span>
  </div>
}

function ArticleCard({ article, disabled, onFeedback }: { article: Article; disabled: boolean; onFeedback: (article: Article, feedback: Feedback) => void }) {
  return <motion.article layout="position" className="card article-card">
    <NewsImage key={article.image_url ?? 'none'} article={article} />
    <div className="article-body">
      <div className="article-meta"><span>{article.source}</span><span aria-hidden="true">·</span>
        {article.published_at ? <time dateTime={article.published_at}>{formatTime(article.published_at)}</time> : <span>Дата не указана</span>}
      </div>
      <h3><a href={article.url} target="_blank" rel="noopener noreferrer">{article.title}<ArrowUpRight size={17} aria-label="Открыть в новой вкладке" /></a></h3>
      {article.description && <details className="article-summary">
        <summary>{article.description}</summary>
      </details>}
      <div className="article-bottom">
        <Factors article={article} />
        <div className="feedback-buttons">
          <IconButton label="Интересно" aria-pressed={article.feedback === 1} disabled={disabled}
            onClick={() => onFeedback(article, 1)}><ThumbsUp size={17} /></IconButton>
          <IconButton label="Не интересно" aria-pressed={article.feedback === -1} disabled={disabled}
            onClick={() => onFeedback(article, -1)}><ThumbsDown size={17} /></IconButton>
          {article.feedback !== null && <IconButton label="Отменить оценку" disabled={disabled}
            onClick={() => onFeedback(article, null)}><RotateCcw size={16} /></IconButton>}
        </div>
      </div>
    </div>
  </motion.article>
}

function SettingsContent({ data, onInterests, reset, pending, error }: {
  data: Recommendations; onInterests: () => void; reset: () => void; pending: boolean; error: unknown
}) {
  const [confirm, setConfirm] = useState(false)
  return <>
    <div className="rec-caption"><h3>Выбранные интересы</h3><button className="text-button" onClick={onInterests}>Изменить</button></div>
    <div className="choice-chips">
      {data.interests.length ? data.interests.map((item) => <span className="button-chip selected-chip" key={item}>{categoryOf(item)?.label ?? item}</span>)
        : <p className="muted">Вы ещё не выбрали интересы.</p>}
    </div>
    <div className="rec-metrics"><span><ThumbsUp size={17} /><strong>{data.positive}</strong>Положительные</span>
      <span><ThumbsDown size={17} /><strong>{data.negative}</strong>Отрицательные</span></div>
    <h3 className="form-subhead">Адаптивные веса</h3>
    <div className="weight-list">
      {categories.map((category) => {
        const value = data.weights[category.id] ?? 0
        return <div className="weight-row" key={category.id}>
          <span><category.icon size={15} />{category.label}</span>
          <div className="weight-track" role="meter" aria-label={category.label} aria-valuemin={-6} aria-valuemax={6} aria-valuenow={value}>
            <motion.i className={value < 0 ? 'negative' : 'positive'} initial={false}
              animate={{ width: `${Math.abs(value) / 6 * 50}%` }} />
          </div>
          <strong>{signed(value)}</strong>
        </div>
      })}
    </div>
    <details className="factors rec-explain">
      <summary><CircleHelp size={16} />Как устроено ранжирование<ChevronDown size={16} className="detail-chevron" /></summary>
      <p>Выбранная категория даёт +5. Оценки меняют вес категории на ±2 в диапазоне от −6 до +6, а оценённая статья дополнительно получает +1 или −3.</p>
      <p>Свежесть даёт до +4 с линейным спадом за семь дней. Каждый совпавший тег добавляет +0,8, учитываются до четырёх тегов. Каждый предыдущий материал того же издателя снижает балл на 1,4, суммарно до 7.</p>
    </details>
    {error != null && <Problem error={error} />}
    {confirm && <p className="muted">Оценки новостей и адаптивные веса будут удалены. Выбранные темы останутся.</p>}
    <div className="form-actions">
      {confirm ? <><Button className="button-secondary" onClick={() => setConfirm(false)}>Отмена</Button>
        <Button className="button-danger" pending={pending} onClick={() => { reset(); setConfirm(false) }}>Сбросить оценки</Button></>
        : <Button className="button-secondary" pending={pending} onClick={() => setConfirm(true)}><RotateCcw size={16} />Сбросить адаптацию</Button>}
    </div>
  </>
}

function RecommendationSettings({ onClose, onInterests, notify, onReset }: { onClose: () => void; onInterests: () => void; notify: (message: string) => void; onReset: () => void }) {
  const client = useQueryClient()
  const preferences = useQuery({ queryKey: keys.recommendations, queryFn: api.recommendations })
  const reset = useMutation({
    mutationFn: api.reset,
    onSuccess: async (data) => {
      client.setQueryData(keys.recommendations, data)
      await client.invalidateQueries({ queryKey: ['news'] })
      onReset()
      notify('Адаптация сброшена')
    },
  })
  return <Modal title="Настройки рекомендаций" description="Управляйте темами и смотрите, как оценки меняют подборку." onClose={onClose}>
    {preferences.isPending && <Skeleton />}
    {preferences.isError && <Problem error={preferences.error} retry={() => void preferences.refetch()} />}
    {preferences.data && <SettingsContent data={preferences.data} onInterests={onInterests}
      reset={() => reset.mutate()} pending={reset.isPending} error={reset.error} />}
  </Modal>
}

export function NewsFeed({ day, onInterests, notify }: { day: Day; onInterests: () => void; notify: (message: string) => void }) {
  const [visible, setVisible] = useState(3)
  const [settings, setSettings] = useState(false)
  const [change, setChange] = useState<{ article: Article; value: Feedback; before: number; after: number } | null>(null)
  const client = useQueryClient()
  const query = useQuery({ queryKey: keys.news(day, visible), queryFn: () => api.news(day, visible), staleTime: 60_000 })
  const refresh = useMutation({
    mutationFn: () => api.refresh(day, visible),
    onSuccess: (payload) => {
      client.setQueryData(keys.news(day, visible), payload)
      if (payload.updated_at && !payload.failed_sources.length && payload.updated_at !== query.data?.updated_at) {
        notify('Источники обновлены')
      }
    },
  })
  const feedback = useMutation({
    mutationFn: async ({ article, value }: { article: Article; value: Feedback }) => {
      const current = client.getQueryData<Recommendations>(keys.recommendations) ?? await api.recommendations()
      const next = await api.feedback(article.id, value)
      return { next, previous: current.weights[article.category] ?? 0 }
    },
    onSuccess: async ({ next, previous }, { article, value }) => {
      client.setQueryData(keys.recommendations, next)
      setChange({ article, value, before: previous, after: next.weights[article.category] ?? 0 })
      await client.invalidateQueries({ queryKey: ['news'] })
      notify(value === null ? 'Оценка отменена' : 'Подборка пересчитана')
    },
  })
  return <section className="section-block news-section" id="news">
    <div className="section-heading">
      <div><h2>Новости для вас</h2><p>Подборка по интересам из открытых RSS-источников</p></div>
      <div className="section-actions"><Button className="button-secondary button-compact" onClick={() => setSettings(true)}><SlidersHorizontal size={17} />Настройки</Button>
        <IconButton label="Обновить новости" disabled={refresh.isPending || query.isFetching} onClick={() => refresh.mutate()}>
          <RefreshCw size={18} className={refresh.isPending ? 'spinner' : ''} />
        </IconButton>
      </div>
    </div>
    <div className="news-status">
      {query.data?.updated_at && <span>Обновлено <time dateTime={query.data.updated_at}>{formatTime(query.data.updated_at)}</time></span>}
      {!!query.data?.failed_sources.length && <span className="news-warning" title={query.data.failed_sources.join(', ')}>
        Источники с ошибкой: {query.data.failed_sources.length}
      </span>}
      {change && <span className="weight-change">
        <span role="status">{categoryOf(change.article.category)?.label ?? change.article.category} · {signed(change.before)}</span>
        <ArrowDownRight size={13} aria-hidden="true" /><span>{signed(change.after)}</span>
        {change.value !== null && <button className="text-button" type="button" disabled={feedback.isPending}
          onClick={() => feedback.mutate({ article: change.article, value: null })}>Отменить оценку</button>}
      </span>}
    </div>
    {query.isError && <Problem error={query.error} retry={() => void query.refetch()} />}
    {refresh.isError && <Problem error={refresh.error} retry={() => refresh.mutate()} />}
    {feedback.isError && <Problem error={feedback.error} retry={() => { if (feedback.variables) feedback.mutate(feedback.variables) }} />}
    {query.isPending && <div className="news-grid">{[1, 2, 3].map((item) => <div key={item} className="card news-loading"><Skeleton /></div>)}</div>}
    {query.data?.articles.length === 0 && <div className="card empty-news">
      <span className="feature-icon tone-sky"><Newspaper size={21} /></span>
      <div><h3>{query.data.updated_at ? 'За этот период пока нет публикаций' : 'Новостные источники недоступны'}</h3>
        <p>{query.data.updated_at ? 'Выберите более свежую дату или обновите ленту.' : 'Сохранённых статей пока нет. Попробуйте обновить позже.'}</p></div>
      <Button className="button-secondary" pending={refresh.isPending} onClick={() => refresh.mutate()}>Обновить</Button>
    </div>}
    {query.data && <div className="news-grid">
      {query.data.articles.map((article) => <ArticleCard key={article.id} article={article} disabled={feedback.isPending}
        onFeedback={(item, value) => feedback.mutate({ article: item, value })} />)}
    </div>}
    {query.data?.articles.length === visible && visible < 60 && <div className="news-more">
      <Button className="button-secondary" onClick={() => setVisible((previous) => Math.min(previous + 3, 60))}>Ещё новости <ArrowDown size={16} /></Button>
    </div>}
    {settings && <RecommendationSettings onClose={() => setSettings(false)} notify={notify} onReset={() => setChange(null)}
      onInterests={() => { setSettings(false); onInterests() }} />}
  </section>
}

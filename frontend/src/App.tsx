import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowDownRight, ArrowRight, CalendarDays, CircleUserRound, LayoutGrid, ListChecks, Moon, Newspaper, Sparkles, Sun, X } from 'lucide-react'
import { IconButton, Problem } from './components/ui'
import { Calendar } from './features/Calendar'
import { Daily } from './features/Daily'
import { Habits } from './features/Habits'
import { NewsFeed } from './features/News'
import { ProfileEditor } from './features/Profile'
import { Progress } from './features/Progress'
import { keys, useDashboard } from './hooks/useDashboard'
import { api } from './services/api'
import type { Theme } from './types'
import { formatDay } from './utils/dates'

const navigation = [
  { href: '#overview', icon: LayoutGrid, label: 'Обзор' },
  { href: '#habits', icon: ListChecks, label: 'Привычки' },
  { href: '#news', icon: Newspaper, label: 'Новости' },
  { href: '#daily', icon: Sparkles, label: 'Досуг' },
]

export function App() {
  const dashboard = useDashboard()
  const profile = dashboard.profile.data
  const theme = profile?.theme ?? 'light'
  const client = useQueryClient()
  const [editProfile, setEditProfile] = useState(false)
  const [toast, setToast] = useState('')
  const [active, setActive] = useState(window.location.hash || '#overview')
  const toastTimer = useRef<number | undefined>(undefined)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#171e1a' : '#f5f6f0')
  }, [theme])
  useEffect(() => () => clearTimeout(toastTimer.current), [])
  useEffect(() => {
    const update = () => setActive(window.location.hash || '#overview')
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  const switchTheme = useMutation({
    mutationFn: (next: Theme) => api.theme(next),
    onSuccess: (saved) => client.setQueryData(keys.profile, saved),
  })

  const notify = (message: string) => {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => setToast(''), 3500)
  }
  const openProfile = () => setEditProfile(true)
  const retryHabits = () => void dashboard.habits.refetch()
  const dateIsToday = dashboard.day === dashboard.today

  return <>
    <a className="skip-link" href="#overview" onClick={() => mainRef.current?.focus()}>Перейти к содержимому</a>
    <header className="topbar">
      <div className="topbar-inner">
        <a className="brand" href="#overview" aria-label="DayFlow, обзор"><img src="/mark.svg" width="38" height="38" alt="" /><span>DayFlow<span className="brand-dot">.</span></span></a>
        <nav className="nav" aria-label="Основная навигация">{navigation.map((item) => <a
          key={item.href} href={item.href} aria-current={active === item.href ? 'location' : undefined}>
          <item.icon size={17} /><span>{item.label}</span>
        </a>)}</nav>
        <div className="topbar-actions">
          <IconButton label={theme === 'light' ? 'Тёмная тема' : 'Светлая тема'} className="theme-toggle"
            disabled={switchTheme.isPending} onClick={() => switchTheme.mutate(theme === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={19} />}
          </IconButton>
          <button type="button" className="profile-button" aria-label="Открыть профиль" onClick={openProfile}>
            <span className="avatar">{profile?.name ? Array.from(profile.name)[0]?.toLocaleUpperCase('ru-RU') : <CircleUserRound size={20} />}</span>
            <span className="profile-name">{profile?.name || 'Профиль'}</span>
          </button>
        </div>
      </div>
    </header>
    <main ref={mainRef} className="page-shell" id="overview" tabIndex={-1}>
      {switchTheme.isError && <Problem error={switchTheme.error} retry={() => switchTheme.mutate(theme === 'light' ? 'dark' : 'light')} />}
      {dashboard.profile.isError && <Problem error={dashboard.profile.error} retry={() => void dashboard.profile.refetch()} />}
      <div className="page-intro">
        <div><h1>Мой день</h1><p>Твой день. Твои привычки. Твои интересы.</p></div>
        <a href="#calendar" className="date-pill"><CalendarDays size={17} /><span>{formatDay(dashboard.day, { day: 'numeric', month: 'long', year: 'numeric' })}</span><ArrowDownRight size={15} /></a>
      </div>
      <div className="top-grid">
        <section className="hero" aria-label="Приветствие">
          <div className="hero-content">
            <div className="hero-label"><span />{dateIsToday ? 'Сегодня' : 'Выбранный день'}<span className="hero-label-divider">/</span>{formatDay(dashboard.day, { weekday: 'long' })}</div>
            <h2>{profile?.name ? `Привет, ${profile.name}!` : 'Привет! Как ваш день?'}</h2>
            <p>{profile?.name ? 'Выберите, чему хотите уделить время сегодня.' : 'Привычки, которые хочется сохранить, и новости по вашим интересам.'}</p>
            <button type="button" className="hero-button" onClick={openProfile}>{profile?.name ? 'Мой профиль' : 'Настроить профиль'}<ArrowRight size={17} /></button>
          </div>
        </section>
        <Progress day={dashboard.day} data={dashboard.habits.data} error={dashboard.habits.error} retry={retryHabits} onDay={dashboard.selectDay} />
      </div>
      <div className="planner-grid">
        <Calendar day={dashboard.day} month={dashboard.month} today={dashboard.today} marks={dashboard.habits.data?.calendar ?? {}}
          onMonth={dashboard.setMonth} onDay={dashboard.selectDay} />
        <Habits day={dashboard.day} data={dashboard.habits.data} error={dashboard.habits.error} retry={retryHabits} notify={notify} />
      </div>
      <NewsFeed key={`news:${dashboard.day}`} day={dashboard.day} onInterests={openProfile} notify={notify} />
      <Daily key={`daily:${dashboard.day}`} day={dashboard.day} onProfile={openProfile} notify={notify} />
      <footer className="footer"><span className="brand"><img src="/mark.svg" alt="" />DayFlow<span className="brand-dot">.</span></span>
        <a className="text-button" href="#overview">К началу страницы <ArrowRight size={15} /></a></footer>
    </main>
    <div className="toast-region" aria-live="polite">{toast && <div className="toast"><span>{toast}</span><IconButton label="Скрыть уведомление" onClick={() => setToast('')}><X size={15} /></IconButton></div>}</div>
    {editProfile && profile && <ProfileEditor profile={profile} onClose={() => setEditProfile(false)} notify={notify} />}
  </>
}

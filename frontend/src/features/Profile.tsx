import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Cake, Check, CircleUserRound, Sparkles } from 'lucide-react'
import { Button, Modal, Problem } from '../components/ui'
import { keys } from '../hooks/useDashboard'
import { api } from '../services/api'
import type { Profile } from '../types'
import { categories } from '../utils/categories'
import { birthError, MIN_DATE, plural, timezone, todayKey } from '../utils/dates'

export function ProfileEditor({ profile, onClose, notify }: { profile: Profile; onClose: () => void; notify: (message: string) => void }) {
  const [name, setName] = useState(profile.name ?? '')
  const [birth, setBirth] = useState(profile.birth_date ?? '')
  const [interests, setInterests] = useState(profile.interests)
  const [invalid, setInvalid] = useState<string | null>(null)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: () => api.editProfile({ name: name.trim() || null, birth_date: birth || null, interests, timezone }),
    onSuccess: async (saved) => {
      client.setQueryData(keys.profile, saved)
      await Promise.all([
        client.invalidateQueries({ queryKey: ['news'] }),
        client.invalidateQueries({ queryKey: ['daily'] }),
        client.invalidateQueries({ queryKey: keys.recommendations }),
      ])
      notify('Профиль сохранён')
      onClose()
    },
  })
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const issue = birthError(birth)
    setInvalid(issue)
    if (!issue) save.mutate()
  }

  return <Modal title="Ваш профиль" description="Имя для приветствия, дата рождения для календаря и темы для подборки." onClose={onClose}>
    {profile.age !== null && <div className="profile-details">
      <span><CircleUserRound size={16} />{profile.age} {plural(profile.age, ['год', 'года', 'лет'])}</span>
      <span><Sparkles size={16} />{profile.zodiac}</span>
      <span><Cake size={16} />{profile.days_to_birthday === 0 ? 'День рождения сегодня' : `До дня рождения: ${profile.days_to_birthday} дн.`}</span>
    </div>}
    <form className="form-stack" onSubmit={submit}>
      <div className="fields-two">
        <label className="field">Имя<input value={name} onChange={(event) => setName(event.target.value)} maxLength={64} autoComplete="given-name" placeholder="Как к вам обращаться" /></label>
        <label className="field">Дата рождения<input type="date" value={birth} min={MIN_DATE} max={todayKey()}
          aria-invalid={!!invalid} onChange={(event) => { setBirth(event.target.value); setInvalid(null) }} /></label>
      </div>
      {invalid && <Problem error={new Error(invalid)} />}
      <fieldset><legend>Интересы</legend><div className="choice-chips">
        {categories.map((category) => <button key={category.id} type="button" className="button-chip"
          aria-pressed={interests.includes(category.id)}
          onClick={() => setInterests((saved) => saved.includes(category.id) ? saved.filter((value) => value !== category.id) : [...saved, category.id])}>
          <category.icon size={16} />{category.label}{interests.includes(category.id) && <Check size={14} />}
        </button>)}
      </div></fieldset>
      {save.isError && <Problem error={save.error} />}
      <div className="form-actions"><Button className="button-secondary" onClick={onClose}>Отмена</Button>
        <Button type="submit" pending={save.isPending}>Сохранить профиль</Button></div>
    </form>
  </Modal>
}

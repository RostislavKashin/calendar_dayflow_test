import { Atom, Banknote, Bot, BriefcaseBusiness, CarFront, Code2, Dumbbell, Gamepad2, HeartPulse, Laptop, Palette, Plane } from 'lucide-react'

export const categories = [
  { id: 'technology', label: 'Технологии', icon: Laptop, tone: 'sky' },
  { id: 'programming', label: 'Программирование', icon: Code2, tone: 'mint' },
  { id: 'ai', label: 'Искусственный интеллект', icon: Bot, tone: 'violet' },
  { id: 'sport', label: 'Спорт', icon: Dumbbell, tone: 'peach' },
  { id: 'science', label: 'Наука', icon: Atom, tone: 'sky' },
  { id: 'business', label: 'Бизнес', icon: BriefcaseBusiness, tone: 'olive' },
  { id: 'economy', label: 'Экономика', icon: Banknote, tone: 'mint' },
  { id: 'health', label: 'Здоровье', icon: HeartPulse, tone: 'rose' },
  { id: 'cars', label: 'Автомобили', icon: CarFront, tone: 'sky' },
  { id: 'culture', label: 'Культура', icon: Palette, tone: 'peach' },
  { id: 'games', label: 'Игры', icon: Gamepad2, tone: 'violet' },
  { id: 'travel', label: 'Путешествия', icon: Plane, tone: 'olive' },
] as const

export function categoryOf(id: string) {
  return categories.find((category) => category.id === id)
}

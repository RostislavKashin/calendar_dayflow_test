export type Day = string
export type Theme = 'light' | 'dark'
export type Feedback = -1 | 1 | null

export interface Profile {
  name: string | null
  birth_date: Day | null
  interests: string[]
  theme: Theme
  age: number | null
  zodiac: string | null
  days_to_birthday: number | null
}

export type ProfileInput = Pick<Profile, 'name' | 'birth_date' | 'interests'> & { timezone: string }
export type HabitColor = 'mint' | 'violet' | 'sky' | 'peach' | 'rose' | 'olive'
export type HabitIcon = 'drop' | 'book' | 'walk' | 'sun' | 'heart' | 'target' | 'moon' | 'leaf' | 'zap' | 'coffee'

export interface HabitInput {
  name: string
  color: HabitColor
  icon: HabitIcon
}

export interface Habit extends HabitInput {
  id: string
  completed: boolean
  week: number
  month: number
  current_streak: number
  best_streak: number
}

export interface DayProgress {
  date: Day
  completed: number
  percent: number
}

export interface HabitSummary {
  habits: Habit[]
  completed: number
  total: number
  percent: number
  calendar: Record<Day, number>
  week: DayProgress[]
}

export interface DailyContent {
  affirmation: string
  horoscope: string | null
  zodiac: string | null
  tarot: number | null
}

export interface DiceRoll {
  id: number
  value: number
  created_at: string
}

export interface DiceResult {
  roll: DiceRoll
  history: DiceRoll[]
}

export interface Factors {
  interest_score: number
  feedback_score: number
  freshness_score: number
  tags_score: number
  diversity_penalty: number
  score: number
  matching_tags: string[]
}

export interface Article {
  id: string
  title: string
  description: string
  source: string
  category: string
  published_at: string | null
  image_url: string | null
  url: string
  feedback: Feedback
  factors: Factors
}

export interface News {
  articles: Article[]
  updated_at: string | null
  failed_sources: string[]
}

export interface Recommendations {
  interests: string[]
  weights: Record<string, number>
  positive: number
  negative: number
}

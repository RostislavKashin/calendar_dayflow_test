import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'

const appUrl = process.env.DAYFLOW_URL || 'http://127.0.0.1:8080'
const destination = fileURLToPath(new URL('../../docs/screenshots/', import.meta.url))
await mkdir(destination, { recursive: true })
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  timezoneId: 'Europe/Moscow',
  reducedMotion: 'reduce',
  deviceScaleFactor: 1,
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const screenshot = (filename, fullPage = false) => page.screenshot({
  path: `${destination}${filename}.png`, fullPage, animations: 'disabled',
})

try {
  const feedResponse = page.waitForResponse((response) =>
    response.url().includes('/api/news?') && response.ok(),
  )
  await page.goto(appUrl)
  await expect(page.getByRole('heading', { name: 'Мой день', exact: true })).toBeVisible()
  const feed = await (await feedResponse).json()
  if (!feed.articles.length || feed.articles.some((item) => item.url.includes('/fixture/'))) {
    throw new Error('Для скриншотов нужна работающая лента с реальными публикациями')
  }
  console.log(`Рабочая лента: ${feed.articles.length} карточки, последнее обновление ${feed.updated_at}`)

  await page.getByRole('button', { name: 'Настроить профиль' }).click()
  const modal = page.getByRole('dialog')
  await modal.getByLabel('Имя', { exact: true }).fill('Саша')
  await modal.getByLabel('Дата рождения').fill('1997-04-18')
  for (const interest of ['Технологии', 'Наука', 'Искусственный интеллект']) {
    await modal.getByRole('button', { name: interest, exact: true }).click()
  }
  await modal.getByRole('button', { name: 'Сохранить профиль' }).click()
  await expect(page.getByRole('heading', { name: 'Привет, Саша!' })).toBeVisible()

  const habits = page.getByRole('region', { name: 'Привычки' })
  for (const [name, color, icon] of [
    ['Стакан воды утром', 'Голубой', 'Капля'],
    ['Читать 15 минут', 'Сиреневый', 'Книга'],
    ['Прогулка на свежем воздухе', 'Мятный', 'Шаги'],
    ['План на завтра', 'Персиковый', 'Солнце'],
  ]) {
    await habits.getByRole('button', { name: 'Добавить' }).click()
    await modal.getByLabel('Название').fill(name)
    await modal.getByRole('button', { name: color }).click()
    await modal.getByRole('button', { name: icon }).click()
    await modal.getByRole('button', { name: 'Сохранить', exact: true }).click()
    await expect(habits.getByText(name, { exact: true })).toBeVisible()
  }
  const calendar = page.getByRole('region', { name: 'Календарь' })
  const today = await calendar.locator('[aria-current=date]').getAttribute('data-day')
  const yesterday = new Date(`${today}T12:00:00Z`)
  async function mark(name) {
    await habits.getByRole('button', { name: `Отметить: ${name}` }).click()
    await expect(habits.getByRole('button', { name: `Снять отметку: ${name}` })).toBeVisible()
  }
  for (const packed of [
    ['Стакан воды утром', 'Читать 15 минут', 'Прогулка на свежем воздухе'],
    ['Стакан воды утром', 'Читать 15 минут'],
    ['Стакан воды утром', 'Читать 15 минут', 'Прогулка на свежем воздухе', 'План на завтра'],
    ['Читать 15 минут'],
    ['Стакан воды утром', 'План на завтра'],
    ['Стакан воды утром', 'Читать 15 минут', 'Прогулка на свежем воздухе'],
  ]) {
    yesterday.setUTCDate(yesterday.getUTCDate() - 1)
    const key = yesterday.toISOString().slice(0, 10)
    const cell = calendar.locator(`[data-day="${key}"]`)
    if (await cell.count()) {
      await cell.click()
      for (const name of packed) await mark(name)
    }
  }
  await calendar.getByRole('button', { name: 'Сегодня', exact: true }).click()
  for (const name of ['Стакан воды утром', 'Читать 15 минут', 'Прогулка на свежем воздухе']) await mark(name)
  await expect(page.getByRole('img', { name: 'Выполнено 75%' })).toBeVisible()

  const tarot = page.locator('#tarot')
  const dice = page.locator('#dice')
  await tarot.getByRole('button', { name: 'Вытянуть карту' }).click()
  await expect(tarot.getByText('Карта открыта')).toBeVisible()
  await expect(tarot.getByRole('img', { name: /^Аркан «/ })).toBeVisible()
  for (let count = 1; count <= 4; count++) {
    await dice.getByRole('button', { name: 'Бросить кубик' }).click()
    await expect(dice.locator('.dice-history span')).toHaveCount(count)
  }
  await expect(dice.getByRole('heading', { name: /^Выпало [1-6]$/ })).toBeVisible()

  const news = page.locator('#news')
  await expect(news.locator('.article-card')).toHaveCount(3)
  const first = news.locator('.article-card').first()
  await first.getByRole('button', { name: 'Интересно', exact: true }).click()
  await expect(news.locator('.weight-change')).toContainText('+2')
  await expect(first.getByRole('button', { name: 'Интересно', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await first.getByText('Почему эта новость?').click()
  await expect(first.getByText('Итоговый балл')).toBeVisible()
  await news.scrollIntoViewIfNeeded()
  await page.locator('.article-image img').evaluateAll((images) =>
    Promise.race([
      Promise.all(images.map((image) => image.decode().catch(() => undefined))),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]),
  )
  const notice = page.getByRole('button', { name: 'Скрыть уведомление' })
  if (await notice.isVisible()) await notice.click()
  await page.evaluate(() => document.fonts.ready)
  await page.evaluate(() => window.scrollTo(0, 0))

  await screenshot('dashboard', true)
  await screenshot('light')
  await calendar.screenshot({ path: `${destination}calendar.png`, animations: 'disabled' })
  await habits.screenshot({ path: `${destination}habits.png`, animations: 'disabled' })

  await news.getByRole('button', { name: 'Настройки' }).click()
  await expect(modal.getByText('Адаптивные веса')).toBeVisible()
  await expect(modal.locator('[aria-valuenow="2"]')).toHaveCount(1)
  await screenshot('recommendations')
  await modal.getByRole('button', { name: 'Закрыть' }).click()

  await tarot.screenshot({ path: `${destination}tarot.png`, animations: 'disabled' })
  await dice.screenshot({ path: `${destination}dice.png`, animations: 'disabled' })
  await page.getByRole('button', { name: 'Тёмная тема' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.evaluate(() => window.scrollTo(0, 0))
  await screenshot('dark')

  await page.getByRole('button', { name: 'Светлая тема' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.setViewportSize({ width: 375, height: 900 })
  await page.evaluate(() => window.scrollTo(0, 0))
  await screenshot('mobile', true)

  if (process.env.DAYFLOW_SCREENSHOT_STATE) {
    await context.storageState({ path: process.env.DAYFLOW_SCREENSHOT_STATE })
  }
  if (errors.length) throw new Error(errors.join('\n'))
  console.log(`9 скриншотов сохранены в ${destination}`)
} finally {
  await browser.close()
}

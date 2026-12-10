# Использование AI

Codex GPT-6.2 Sol High

> «Интерфейс в стиле Bento Grid».

> «Используй прозрачную формулу: score = interest_score + feedback_score + freshness_score + tags_score - diversity_penalty».

> «Для тестирования новостных источников используй моки, но не подменяй ими реальные новости в рабочем приложении».

> «После завершения разработки запусти приложение и сделай реальные скриншоты через Playwright».

Для `frontend/public/hero.jpg` использован встроенный инструмент ImageGen. Точный отправленный промпт:

> Stylized editorial app hero background for DayFlow. Landscape 3:2. An original serene photographic macro scene of a translucent pale chartreuse frosted glass sphere hovering just above a subtle reflective forest green plane, at the center-right, delicate concentric topographic lines and tiny glints surrounding it, dark forest green gradient. Premium wellness journal, gallery art direction, subtle paper grain, spotlight through fog. Left 45 percent nearly empty dark solid pine green with smooth transition for white UI overlay copy. Color palette dark pine, antique ivory and acid green. No lettering, no numbers, no logos, no watermark. Restrained composition, sphere in full with generous breathing space.

Полученный PNG преобразован через macOS `sips` в JPEG для приложения. Линейные иллюстрации арканов созданы отдельно из SVG-контуров в `scripts/draw-tarot.py`. Тексты установки, гороскопа и значений арканов написаны для проекта, а новости загружаются из RSS.

## Ошибки и как их проверили

| Наблюдение | Исправление и проверка |
| --- | --- |
| SQLAlchemy принял имя колонки `date` за имя Python-типа в аннотации ORM. | Для типа даты введён отдельный алиас. Повторно запущены генерация миграции, применение и `alembic check`. |
| Первый набор frontend-зависимостей установился с предупреждением аудита. Обновление поверх старого дерева остановилось на конфликте peer dependencies Vite. | Подобраны совместимые версии Vite, Vitest, React-плагина и ESLint, пересоздан lockfile. Проверены `npm ci`, аудит и production build. |
| Первый E2E-прогон сохранил интерес в API, но карточки не обновились на экране. В консоли React сообщил об одинаковых ключах соседних секций. | У новостей и досуга разные ключи для той же даты. Повторный Playwright-тест подтвердил смену первого материала и обновление весов. |
| Некоторые RSS-запросы завершались тайм-аутом, в том числе к «Коммерсанту». | Добавлена ограниченная повторная попытка для сетевого сбоя. Ручное обновление и недоступность лент проверены через реальный UI и мок PostgreSQL-интеграции. |
| Параллельный запуск Vite и E2E столкнулся с блокировкой проекта. Несколько проверок также прервал сон macOS. | E2E использует отдельную production-сборку и порты. Последний прогон выполнен под `caffeinate`. |
| При ревью найден риск подсчёта прогресса по двум разным снимкам данных при параллельной записи привычки. | Репозиторий читает список привычек и отметки одним запросом. Повторно проверены отметки, день, статистика и изоляция. |

Команды и результаты итоговых проверок перечислены в [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).

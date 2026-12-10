# DayFlow

**Твой день. Твои привычки. Твои интересы.**

DayFlow объединяет ежедневный календарь, трекер привычек и персональную новостную ленту. Выбранная дата управляет отметками, статистикой, подборкой новостей и разделом досуга. Данные профиля и действий сохраняются в PostgreSQL и доступны в той же анонимной сессии.

![Главный экран DayFlow](docs/screenshots/dashboard.png)

## Быстрый запуск

Запустите Docker Desktop и выполните в корне репозитория.

```bash
docker compose up --build
```

Приложение доступно на [localhost:8080](http://localhost:8080). Сборка поднимает Nginx, FastAPI и PostgreSQL. Backend применяет миграции Alembic перед запуском. Docker Compose ожидает готовности сервисов по health checks, а данные PostgreSQL хранит в томе `pgdata`.

Для разработки на macOS с Docker Desktop, Node.js 24 LTS и [uv](https://docs.astral.sh/uv/) используйте скрипт с Vite и локальным FastAPI. PostgreSQL запускается в отдельном контейнере с собственным томом. Скрипт проверен на Apple Silicon.

```bash
./scripts/dev-macos.sh
```

Откройте [localhost:5173](http://localhost:5173). В режиме разработки FastAPI слушает порт 8000, PostgreSQL слушает локальный порт 5432. OpenAPI доступен в [Docker Compose](http://localhost:8080/api/docs) и при [локальном запуске](http://localhost:8000/api/docs).

Настройки перечислены в [`.env.example`](.env.example). Для Compose используйте `DAYFLOW_PORT` и учётные данные `POSTGRES_*`. Если пароль содержит символы со специальным значением в URL, задайте `COMPOSE_DATABASE_URL` с URL-кодированным паролем. Для локального backend используется `DATABASE_URL`. Значения по умолчанию предназначены для разработки на loopback. При развёртывании за HTTPS задайте собственный пароль БД, допустимые `CORS_ORIGINS` и `COOKIE_SECURE=true`.

Остановка через `docker compose down` сохраняет том базы. Повторный запуск восстанавливает данные.

## Стек и структура

| Часть | Реализация |
| --- | --- |
| Интерфейс | React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, Lucide |
| API | Python 3.12, FastAPI, Pydantic, HTTPX, Feedparser |
| Хранение | PostgreSQL 16, SQLAlchemy 2, Psycopg 3, Alembic |
| Инфраструктура и проверки | Docker Compose, Nginx, GitHub Actions, Ruff, ESLint, Pytest, Vitest, Playwright |

```text
backend/
  app/
    api/             HTTP-маршруты и зависимости
    database/        Конфигурация и сессии SQLAlchemy
    models/          ORM-модели
    repositories/    Запросы и транзакционные записи
    schemas/         Контракты API
    services/        Календарная логика, RSS и рекомендации
  alembic/           Миграции и начальный каталог
  tests/             Unit-, integration-тесты и RSS-мок для E2E
frontend/
  src/
    components/      Общие элементы интерфейса
    features/        Профиль, календарь, привычки, новости и досуг
    hooks/           Состояние даты и ключи запросов
    services/        Типизированный клиент API
    types/           Типы данных
    utils/           Логика дат и каталоги
  public/cards/      22 оригинальных аркана и рубашка в SVG
  e2e/               Playwright-тесты и захват скриншотов
docs/screenshots/    Скриншоты работающего приложения
scripts/             Локальный запуск и генерация SVG
```

Подробнее о границах модулей, датах и транзакциях в [ARCHITECTURE.md](ARCHITECTURE.md).

## Модель данных

```mermaid
erDiagram
    users ||--|| user_preferences : has
    users ||--o{ user_interests : selects
    interests ||--o{ user_interests : joins
    users ||--o{ habits : owns
    habits ||--o{ habit_completions : tracks
    interests ||--o{ news_sources : categorizes
    interests ||--o{ news_articles : categorizes
    news_sources ||--o{ news_articles : publishes
    users ||--o{ news_feedback : rates
    news_articles ||--o{ news_feedback : receives
    users ||--o{ recommendation_weights : adapts
    interests ||--o{ recommendation_weights : weights
    users ||--o{ tarot_draws : draws
    users ||--o{ dice_rolls : rolls

    users {
        uuid id PK
        string session_hash UK
        string name
        date birth_date
    }
    user_preferences {
        uuid user_id PK, FK
        string theme
    }
    user_interests {
        uuid user_id PK, FK
        string interest_id PK, FK
    }
    interests {
        string id PK
        string label
    }
    habits {
        uuid id PK
        uuid user_id FK
        string name
        string color
        string icon
    }
    habit_completions {
        uuid habit_id PK, FK
        date date PK
    }
    news_sources {
        string id PK
        string category FK
        string url UK
        datetime last_success_at
    }
    news_articles {
        uuid id PK
        string source_id FK
        string category FK
        string url UK
        string fingerprint UK
        datetime published_at
    }
    news_feedback {
        uuid user_id PK, FK
        uuid article_id PK, FK
        int value
    }
    recommendation_weights {
        uuid user_id PK, FK
        string category PK, FK
        int weight
    }
    tarot_draws {
        uuid user_id PK, FK
        date date PK
        int card
    }
    dice_rolls {
        int id PK
        uuid user_id FK
        uuid request_id
        date date
        int value
    }
```

Отметка привычки уникальна по `(habit_id, date)`, карта по `(user_id, date)`, оценка по `(user_id, article_id)`. Повтор HTTP-запроса с тем же идентификатором броска возвращает сохранённый результат.

## Рекомендации

```text
score = interest_score + feedback_score + freshness_score + tags_score - diversity_penalty
```

| Фактор | Правило |
| --- | --- |
| `interest_score` | +5 за категорию, выбранную в профиле. |
| `feedback_score` | Вес категории равен `clamp(2 × (положительные − отрицательные), −6, +6)`. Оценка самой статьи добавляет +1 или −3. |
| `freshness_score` | `4 × max(0, 1 − возраст_в_днях / 7)` на выбранную дату. Статья без даты получает 0. |
| `tags_score` | +0,8 за совпадение интереса с тегом, максимум четыре совпадения. Теги извлекаются из названия, описания и тегов RSS через словарь тем. |
| `diversity_penalty` | 1,4 за каждый ранее выбранный материал того же издателя, максимум 7. Штраф пересчитывается перед выбором следующей карточки. |

Учитываются до 500 последних доступных публикаций к концу выбранного дня в часовом поясе браузера. Для сегодняшней и будущих дат отсечка ограничена текущим временем. При равном балле приоритет у более свежей статьи. В блоке «Почему эта новость?» показаны составляющие балла и совпавшие интересы.

Оценка заменяет предыдущую. «Отменить оценку» удаляет её влияние. В настройках можно увидеть веса и количество активных оценок. Сброс убирает оценки и веса, сохраняя профиль, вручную выбранные интересы и привычки. Для подбора используются интересы и оценки публикаций.

## Источники новостей

| Тема | RSS |
| --- | --- |
| Технологии | [Хабр](https://habr.com/ru/rss/articles/) |
| Программирование | [Хабр](https://habr.com/ru/rss/hubs/programming/articles/), [GitHub Blog](https://github.blog/feed/) |
| Искусственный интеллект | [Хабр](https://habr.com/ru/rss/hubs/artificial_intelligence/articles/) |
| Спорт | [Спортс”](https://www.sports.ru/rss/all_news.xml) |
| Наука | [N + 1](https://nplus1.ru/rss) |
| Бизнес | [Коммерсантъ](https://www.kommersant.ru/rss/section-business.xml) |
| Экономика | [Коммерсантъ](https://www.kommersant.ru/rss/section-economics.xml) |
| Здоровье | [BBC](https://feeds.bbci.co.uk/news/health/rss.xml) |
| Автомобили | [Мотор](https://motor.ru/exports/rss.xml) |
| Культура | [Коммерсантъ](https://www.kommersant.ru/rss/section-culture.xml) |
| Игры | [PC Gamer](https://www.pcgamer.com/rss/) |
| Путешествия | [The Guardian](https://www.theguardian.com/uk/travel/rss) |

Ленты загружаются параллельно при обращении к новостям. По умолчанию кэш проверяется раз в 20 минут, ручное обновление ограничено одним обращением за 30 секунд на источник. Статьи дедуплицируются по каноническому URL и нормализованному заголовку. При сбое используются ранее сохранённые статьи и отображается время последнего успешного обновления. Если кэш пуст, интерфейс сообщает об ошибке. Заголовки и описания превращаются в обычный текст, ссылки проверяются, у изображений есть запасное оформление.

## Календарь, привычки и досуг

- Календарь позволяет переключать месяцы и годы, выбирать дату мышью или стрелками и возвращаться к сегодняшнему дню. Процент дня — доля отмеченных привычек из текущего списка.
- История привычки показывает отмеченные даты. Статистика использует последние семь дней и текущий месяц до выбранного дня включительно. Серия считается на выбранную дату. День без отметки оставляет открытой серию, продолжавшуюся вчера.
- Для родившихся 29 февраля дата годовщины в невисокосный год — 28 февраля.
- Установка определяется датой, гороскоп — датой и знаком. Оба используют оригинальные детерминированные шаблоны.
- Карта Таро скрыта до первого действия. Для одной даты сохраняется один аркан. Его оригинальная SVG-иллюстрация и символическое описание открываются после переворота.
- Кубик даёт целое число от 1 до 6 после нажатия. Броски можно повторять. Для выбранной даты показываются последние 10 результатов.
- Все четыре карточки досуга помечены как развлекательный контент.

## Тестирование

Backend-интеграции используют отдельную временную схему PostgreSQL. Для E2E нужна выделенная база с именем, оканчивающимся на `_test` или `_e2e`. Если уже запущен скрипт macOS, тестовую базу можно создать в его контейнере.

```bash
docker exec dayflow-local-postgres createdb -U dayflow dayflow_test
export TEST_DATABASE_URL=postgresql+psycopg://dayflow:dayflow_dev@localhost:5432/dayflow_test

(cd backend && uv sync --locked && uv run ruff check && uv run ruff format --check && uv run pytest)
(cd frontend && npm ci && npm run lint && npm run typecheck && npm test && npm run build)
(cd frontend && npx playwright install chromium && npm run e2e)
```

Pytest покрывает даты, границы зодиака, изоляцию, операции привычек и досуга, идемпотентность, ранжирование, оценки, дедупликацию и сбои RSS. Playwright проверяет сценарии в Chromium и ширины 375, 768, 1024, 1440 и 1920 пикселей. Интеграционные тесты подменяют транспорт RSS только в тестовом процессе. Конфигурация [GitHub Actions](.github/workflows/ci.yml) выполняет проверки, тесты и production build.

## Скриншоты

Снято Playwright на работающей сборке Docker Compose. Демонстрационный профиль и отметки созданы через интерфейс. Статьи получены из рабочих RSS.

| Экран | Файл |
| --- | --- |
| Главная страница целиком | [dashboard.png](docs/screenshots/dashboard.png) |
| Светлая тема | [light.png](docs/screenshots/light.png) |
| Тёмная тема | [dark.png](docs/screenshots/dark.png) |
| Мобильная версия 375 px | [mobile.png](docs/screenshots/mobile.png) |
| Календарь | [calendar.png](docs/screenshots/calendar.png) |
| Привычки | [habits.png](docs/screenshots/habits.png) |
| Настройки рекомендаций | [recommendations.png](docs/screenshots/recommendations.png) |
| Открытый аркан Таро | [tarot.png](docs/screenshots/tarot.png) |
| Кубик с результатом и историей | [dice.png](docs/screenshots/dice.png) |

Для повторного захвата запустите Compose, затем выполните `npm --prefix frontend run screenshots`. Переменная `DAYFLOW_URL` позволяет указать адрес работающего экземпляра.

## Известные ограничения

- Сессия привязана к cookie браузера. Для другого браузера или после удаления cookie создаётся новая сессия. Синхронизация между устройствами и восстановление доступа по учётной записи отсутствуют.
- Глубина новостной ленты зависит от сохранённой RSS-истории. Редакции могут временно ограничивать доступ, убирать изображения, сокращать описания или публиковать материалы на другом языке.
- Список активных привычек служит знаменателем и для прошлых дат. Удаление привычки удаляет её историю.
- GitHub Actions настроен в репозитории. Результаты проверены локально, запуск на GitHub требует опубликованного репозитория.

"""Seed DayFlow interests and public RSS sources."""

from sqlalchemy import Boolean, String, column, table
from sqlalchemy.dialects.postgresql import insert

from alembic import op

revision = "0002"
down_revision = "0001"

INTERESTS = (
    ("technology", "Технологии"),
    ("programming", "Программирование"),
    ("ai", "Искусственный интеллект"),
    ("sport", "Спорт"),
    ("science", "Наука"),
    ("business", "Бизнес"),
    ("economy", "Экономика"),
    ("health", "Здоровье"),
    ("cars", "Автомобили"),
    ("culture", "Культура"),
    ("games", "Игры"),
    ("travel", "Путешествия"),
)
SOURCES = (
    ("habr-tech", "Хабр", "https://habr.com/ru/rss/articles/", "technology"),
    (
        "habr-code",
        "Хабр · Разработка",
        "https://habr.com/ru/rss/hubs/programming/articles/",
        "programming",
    ),
    ("github", "GitHub Blog", "https://github.blog/feed/", "programming"),
    (
        "habr-ai",
        "Хабр · ИИ",
        "https://habr.com/ru/rss/hubs/artificial_intelligence/articles/",
        "ai",
    ),
    ("sports", "Спортс”", "https://www.sports.ru/rss/all_news.xml", "sport"),
    ("nplus1", "N + 1", "https://nplus1.ru/rss", "science"),
    (
        "kom-business",
        "Коммерсантъ · Бизнес",
        "https://www.kommersant.ru/rss/section-business.xml",
        "business",
    ),
    (
        "kom-economy",
        "Коммерсантъ · Экономика",
        "https://www.kommersant.ru/rss/section-economics.xml",
        "economy",
    ),
    ("bbc-health", "BBC · Health", "https://feeds.bbci.co.uk/news/health/rss.xml", "health"),
    ("motor", "Мотор", "https://motor.ru/exports/rss.xml", "cars"),
    (
        "kom-culture",
        "Коммерсантъ · Культура",
        "https://www.kommersant.ru/rss/section-culture.xml",
        "culture",
    ),
    ("pcgamer", "PC Gamer", "https://www.pcgamer.com/rss/", "games"),
    ("guardian", "The Guardian · Travel", "https://www.theguardian.com/uk/travel/rss", "travel"),
)


def upgrade() -> None:
    interests = table("interests", column("id", String), column("label", String))
    sources = table(
        "news_sources",
        column("id", String),
        column("name", String),
        column("url", String),
        column("category", String),
        column("failed", Boolean),
    )
    op.execute(
        insert(interests)
        .values([dict(id=key, label=label) for key, label in INTERESTS])
        .on_conflict_do_nothing(index_elements=["id"])
    )
    op.execute(
        insert(sources)
        .values(
            [
                dict(id=key, name=name, url=url, category=category, failed=False)
                for key, name, url, category in SOURCES
            ]
        )
        .on_conflict_do_nothing(index_elements=["id"])
    )


def downgrade() -> None:
    # Rows may already be referenced. Keep the catalog until the schema is removed.
    pass

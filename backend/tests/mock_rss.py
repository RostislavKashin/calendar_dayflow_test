"""Fixture feeds for the standalone Playwright API process."""

from datetime import UTC, datetime, timedelta
from email.utils import format_datetime
from xml.sax.saxutils import escape

from app.services.catalog import SOURCES

TITLE_BY_CATEGORY = {
    "technology": "Тестовая публикация о технологиях",
    "programming": "Тестовая публикация о Python",
    "ai": "Тестовая публикация о нейросетях",
    "sport": "Тестовая публикация о футболе",
    "science": "Тестовая публикация о космосе",
    "business": "Тестовая публикация о стартапах",
    "economy": "Тестовая публикация об экономике",
    "health": "Тестовая публикация о здоровье",
    "cars": "Тестовая публикация об автомобилях",
    "culture": "Тестовая публикация об искусстве",
    "games": "Тестовая публикация об играх",
    "travel": "Тестовая публикация о путешествиях",
}


async def fetch_bytes(url: str) -> tuple[bytes, str]:
    key, label, _, category = next(source for source in SOURCES if source[2] == url)
    entries = []
    for index in range(3):
        published = format_datetime(datetime.now(UTC) - timedelta(days=index + 1))
        title = f"{TITLE_BY_CATEGORY[category]} · {key} {index + 1}"
        entries.append(f"""
            <item>
                <title>{escape(title)}</title>
                <link>https://example.com/fixture/{key}/{index}</link>
                <description>Данные E2E для проверки рекомендаций.</description>
                <pubDate>{published}</pubDate>
            </item>
        """)
    return (
        f'<rss version="2.0"><channel><title>{escape(label)}</title>{"".join(entries)}</channel></rss>'.encode(),
        url,
    )

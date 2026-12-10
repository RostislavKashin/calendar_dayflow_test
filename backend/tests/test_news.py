from datetime import UTC, datetime, timedelta
from email.utils import format_datetime

from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models import NewsArticle, NewsSource
from app.services import rss


def rss_document(*items: tuple[str, str, str]) -> bytes:
    published = format_datetime(datetime.now(UTC) - timedelta(minutes=5))
    entries = "".join(
        f"<item><title>{title}</title><link>{url}</link>"
        f"<pubDate>{published}</pubDate><description><![CDATA[{body}]]></description></item>"
        for title, url, body in items
    )
    return f'<?xml version="1.0"?><rss version="2.0"><channel><title>Test</title>{entries}</channel></rss>'.encode()


def test_rank_feedback_replacement_reset_and_interest_updates(
    client: TestClient, database: Session, monkeypatch: MonkeyPatch
) -> None:
    technology = rss_document(("Новости Python", "https://example.com/tech", "Про Python и React"))
    science = rss_document(("Открытие в космосе", "https://example.com/science", "Новости науки"))
    sports = rss_document(("Главный матч", "https://example.com/sport", "Футбол"))
    data = {
        "habr.com/ru/rss/articles/": technology,
        "nplus1.ru/rss": science,
        "www.sports.ru/rss/all_news.xml": sports,
    }

    async def upstream(url: str) -> tuple[bytes, str]:
        body = data.get(url.removeprefix("https://"))
        if body is None:
            raise TimeoutError("mock timeout")
        return body, url

    monkeypatch.setattr(rss, "fetch_bytes", upstream)
    day = datetime.now(UTC).date()
    path = f"/api/news?day={day}"
    assert client.put("/api/profile", json={"name": "Лена", "interests": ["science"]}).is_success
    assert client.post(
        f"/api/habits?day={day}", json={"name": "Шаги", "color": "mint", "icon": "walk"}
    ).is_success
    articles = client.get(path).json()["articles"]
    assert len(articles) == 3
    assert articles[0]["category"] == "science"
    assert articles[0]["factors"]["interest_score"] == 5
    assert articles[0]["factors"]["tags_score"] == 0.8
    science_id = articles[0]["id"]
    assert client.put("/api/profile", json={"name": "Лена", "interests": ["sport"]}).is_success
    articles = client.get(path).json()["articles"]
    assert articles[0]["category"] == "sport"

    response = client.put(f"/api/news/{science_id}/feedback", json={"value": 1})
    assert response.json()["weights"]["science"] == 2
    assert response.json()["positive"] == 1
    assert client.put(f"/api/news/{science_id}/feedback", json={"value": 1}).json()["positive"] == 1
    response = client.put(f"/api/news/{science_id}/feedback", json={"value": -1})
    assert response.json()["weights"]["science"] == -2
    assert response.json()["positive"] == 0 and response.json()["negative"] == 1
    science_row = next(
        item for item in client.get(path).json()["articles"] if item["id"] == science_id
    )
    assert science_row["feedback"] == -1
    assert science_row["factors"]["feedback_score"] == -5
    assert (
        client.put(f"/api/news/{science_id}/feedback", json={"value": None}).json()["negative"] == 0
    )
    assert client.put(f"/api/news/{science_id}/feedback", json={"value": 1}).is_success
    assert client.delete("/api/news/recommendations").json() == {
        "weights": {},
        "positive": 0,
        "negative": 0,
        "interests": ["sport"],
    }
    assert client.get("/api/profile").json()["name"] == "Лена"
    assert client.get(f"/api/habits?day={day}&month={day}").json()["total"] == 1
    assert database.scalar(select(func.count()).select_from(NewsArticle)) == 3


def test_deduplication_plain_text_and_stale_news(
    client: TestClient, database: Session, monkeypatch: MonkeyPatch
) -> None:
    base = "https://example.com/article"
    body = rss_document(
        (
            "&lt;b&gt;Заголовок&lt;/b&gt;",
            f"{base}?utm_source=feed",
            "<script>hidden</script><b>Текст</b>",
        ),
        ("Заголовок", "https://example.com/other", "дубликат"),
        ("Иная формулировка", base, "та же ссылка"),
    )

    async def upstream(url: str) -> tuple[bytes, str]:
        if "nplus1.ru" in url:
            return body, url
        raise TimeoutError("not reachable")

    monkeypatch.setattr(rss, "fetch_bytes", upstream)
    day = datetime.now(UTC).date()
    before = client.get(f"/api/news?day={day}").json()
    assert len(before["articles"]) == 1
    assert before["articles"][0]["url"] == base
    assert before["articles"][0]["title"] == "Заголовок"
    assert before["articles"][0]["description"] == "Текст"
    assert before["failed_sources"]

    async def outage(url: str) -> tuple[bytes, str]:
        raise TimeoutError("all unavailable")

    monkeypatch.setattr(rss, "fetch_bytes", outage)
    database.execute(update(NewsSource).values(last_attempt_at=None))
    database.commit()
    after = client.post(f"/api/news/refresh?day={day}").json()
    assert len(after["failed_sources"]) == 13
    assert after["updated_at"] == before["updated_at"]
    assert after["articles"] == before["articles"]


def test_safe_rss_link_rules() -> None:
    assert not rss.safe_url("javascript:alert(1)")
    assert not rss.safe_url("https://good.org@127.0.0.1/")
    assert not rss.safe_url("http://127.0.0.1/x")
    assert not rss.safe_url("https://127.1/x")
    assert not rss.safe_url("https://host.local/a")
    assert not rss.safe_url("https://other.example:9001/a")
    assert rss.safe_url("https://example.com/page?utm_medium=rss&query=1#heading", clean=True) == (
        "https://example.com/page?query=1"
    )


async def test_feed_requests_block_private_resolutions_and_redirect_hosts(
    monkeypatch: MonkeyPatch,
) -> None:
    import asyncio
    import socket

    import pytest

    async def private_addresses(*args, **kwargs):
        return [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 443))]

    monkeypatch.setattr(asyncio.get_running_loop(), "getaddrinfo", private_addresses)
    with pytest.raises(ValueError, match="no public IP"):
        await rss.pinned_targets("https://habr.com/ru/rss/articles/")
    with pytest.raises(ValueError, match="allowlist"):
        await rss.pinned_targets("https://outside.example/rss")

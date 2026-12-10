import asyncio
import ipaddress
import logging
import re
import socket
from calendar import timegm
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from html.parser import HTMLParser
from urllib.parse import parse_qsl, urlencode, urljoin, urlsplit, urlunsplit

import feedparser
import httpx
from anyio import from_thread
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database.config import settings
from app.models import NewsSource
from app.repositories import news
from app.repositories.news import FeedArticle
from app.services.catalog import CATEGORY_TAGS, SOURCES

logger = logging.getLogger(__name__)
MAX_BYTES = 2_500_000
MAX_REDIRECTS = 3
ALLOWED_HOSTS = {urlsplit(row[2]).hostname for row in SOURCES} | {"blog.github.com"}
TRACKING_PARAMS = {"ref", "source", "fbclid", "gclid", "mc_cid", "mc_eid"}


class PlainText(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.hidden = 0
        self.image: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in {"script", "style", "template"}:
            self.hidden += 1
        if tag in {"p", "br", "li", "div"}:
            self.parts.append(" ")
        if tag == "img" and not self.hidden and self.image is None:
            self.image = dict(attrs).get("src")

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style", "template"}:
            self.hidden = max(0, self.hidden - 1)
        if tag in {"p", "li", "div"}:
            self.parts.append(" ")

    def handle_data(self, data: str) -> None:
        if not self.hidden:
            self.parts.append(data)

    def value(self) -> str:
        return " ".join("".join(self.parts).split())


def safe_url(url: str, *, clean: bool = False) -> str | None:
    if len(url) > 2048 or any(ord(char) <= 32 or ord(char) == 127 for char in url) or "\\" in url:
        return None
    try:
        split = urlsplit(url)
        if split.scheme not in {"https", "http"} or split.username is not None:
            return None
        host = split.hostname
        if not host or "." not in host or split.port not in {None, 80, 443}:
            return None
        if host.endswith((".localhost", ".local", ".internal", ".test", ".invalid")):
            return None
        # Reject numeric aliases and private IPs in outgoing article links.
        try:
            if not ipaddress.ip_address(host).is_global:
                return None
        except ValueError:
            if not re.search(r"[a-z\u0080-\uffff]", host.rsplit(".", 1)[-1], re.I):
                return None
        if not clean:
            return url
        query = urlencode(
            sorted(
                (key, value)
                for key, value in parse_qsl(split.query, keep_blank_values=True)
                if not key.lower().startswith("utm_") and key.lower() not in TRACKING_PARAMS
            )
        )
        return urlunsplit((split.scheme, split.netloc.lower(), split.path or "/", query, ""))
    except ValueError:
        return None


async def pinned_targets(url: str) -> tuple[str, list[str]]:
    parts = urlsplit(url)
    host = parts.hostname
    if (
        not host
        or host not in ALLOWED_HOSTS
        or parts.scheme != "https"
        or (parts.port not in {None, 443} or parts.username is not None)
    ):
        raise ValueError("RSS host is outside the allowlist")

    addresses = await asyncio.get_running_loop().getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    public = list(
        dict.fromkeys(
            address[4][0] for address in addresses if ipaddress.ip_address(address[4][0]).is_global
        )
    )
    if not public:
        raise ValueError("RSS host has no public IP address")
    return host, public


async def fetch_bytes(url: str) -> tuple[bytes, str]:
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(4, connect=2.5),
        follow_redirects=False,
        trust_env=False,
        headers={
            "User-Agent": "DayFlow/1.0 RSS reader",
            "Accept": "application/rss+xml, */*;q=0.5",
        },
        limits=httpx.Limits(max_keepalive_connections=0),
    ) as client:
        for _ in range(MAX_REDIRECTS + 1):
            host, public = await pinned_targets(url)
            for index, address in enumerate(public):
                try:
                    pinned_url = httpx.URL(url).copy_with(host=address)
                    async with client.stream(
                        "GET", pinned_url, headers={"Host": host}, extensions={"sni_hostname": host}
                    ) as response:
                        if response.is_redirect:
                            url = urljoin(url, response.headers["location"])
                            break
                        response.raise_for_status()
                        data = bytearray()
                        async for chunk in response.aiter_bytes(chunk_size=65536):
                            data.extend(chunk)
                            if len(data) > MAX_BYTES:
                                raise ValueError("RSS body exceeds size limit")
                        return bytes(data), url
                except (httpx.ConnectError, httpx.ConnectTimeout):
                    if index == len(public) - 1:
                        raise
    raise ValueError("RSS redirect limit exceeded")


def parse(data: bytes, source: NewsSource, base_url: str) -> list[FeedArticle]:
    parsed = feedparser.parse(data, sanitize_html=True, resolve_relative_uris=False)
    if not parsed.version or (parsed.bozo and not parsed.entries):
        raise ValueError("Invalid RSS or Atom response")

    articles: list[FeedArticle] = []
    for entry in parsed.entries[:40]:
        url = (
            safe_url(urljoin(base_url, entry.get("link", "")), clean=True)
            if entry.get("link")
            else None
        )
        title_parser, summary_parser = PlainText(), PlainText()
        title_parser.feed(entry.get("title", ""))
        summary_parser.feed(entry.get("summary", ""))
        title, description = title_parser.value()[:350], summary_parser.value()[:520]
        if not url or not title:
            continue
        images = [
            item.get("url")
            for item in entry.get("media_content", [])
            if item.get("medium", "image") == "image"
            and item.get("type", "image/").startswith("image/")
        ]
        images.extend(item.get("url") for item in entry.get("media_thumbnail", []))
        images.extend(
            item.get("href")
            for item in entry.get("links", [])
            if item.get("rel") == "enclosure" and item.get("type", "").startswith("image/")
        )
        images.append(summary_parser.image)
        image_url = next(
            (
                candidate
                for image in images
                if isinstance(image, str)
                if (candidate := safe_url(urljoin(base_url, image))) is not None
                and candidate.startswith("https://")
            ),
            None,
        )
        published_raw = entry.get("published_parsed") or entry.get("updated_parsed")
        try:
            published = (
                datetime.fromtimestamp(timegm(published_raw), UTC) if published_raw else None
            )
        except (ValueError, OverflowError, OSError):
            published = None
        raw_tags = " ".join(str(item.get("term", "")) for item in entry.get("tags", []))
        search = f"{title} {description} {raw_tags}".casefold()
        related = [
            key
            for key, terms in CATEGORY_TAGS.items()
            if any(
                re.search(rf"\b{re.escape(term)}" + (r"\b" if term.isascii() else ""), search)
                for term in terms
            )
        ]
        normalized_title = " ".join(re.findall(r"\w+", title.casefold()))
        fingerprint = sha256((normalized_title or url).encode()).hexdigest()
        articles.append(
            FeedArticle(
                source_id=source.id,
                category=source.category,
                url=url,
                fingerprint=fingerprint,
                title=title,
                description=description,
                image_url=image_url,
                published_at=published,
                tags=related,
            )
        )
    if parsed.entries and not articles:
        raise ValueError("RSS entries have no valid title and link")
    return articles


async def fetch_all(sources: list[NewsSource]) -> list[tuple[str, list[FeedArticle] | None]]:
    async def fetch_one(source: NewsSource) -> tuple[str, list[FeedArticle] | None]:
        for attempt in range(2):
            try:
                async with asyncio.timeout(6):
                    data, final_url = await fetch_bytes(source.url)
                    return source.id, await asyncio.to_thread(parse, data, source, final_url)
            except (OSError, httpx.TransportError) as error:
                if attempt == 0:
                    continue
                logger.warning("RSS source %s unavailable: %r", source.id, error)
            except (ValueError, httpx.HTTPStatusError, KeyError) as error:
                logger.warning("RSS source %s rejected: %r", source.id, error)
            except Exception:
                logger.exception("Unexpected RSS failure for source %s", source.id)
            return source.id, None
        return source.id, None

    ordered = sorted(sources, key=lambda source: (source.id == "habr-tech", source.id))
    return await asyncio.gather(*(fetch_one(source) for source in ordered))


def refresh(db: Session, *, force: bool = False) -> None:
    # Serialize ingestion across API workers with a transaction-scoped lock.
    # Readers can use the existing cache while a refresh is in flight.
    lock = db.scalar(text("SELECT pg_try_advisory_xact_lock(1094927435)"))
    if not lock:
        return
    feeds = news.sources(db)
    now = datetime.now(UTC)
    ttl = timedelta(seconds=30) if force else timedelta(minutes=settings.news_cache_minutes)
    due = [
        source
        for source in feeds
        if not source.last_attempt_at or now - source.last_attempt_at >= ttl
    ]
    if due:
        results = from_thread.run(fetch_all, due)
        news.store_fetches(db, results, datetime.now(UTC))
    else:
        db.rollback()

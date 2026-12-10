from collections import Counter
from datetime import UTC, date, datetime, time
from typing import Literal, cast
from urllib.parse import urlsplit
from uuid import UUID
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import NewsArticle, NewsSource
from app.repositories import news
from app.schemas import ArticleView, Factors, NewsView, RecommendationsView

INTEREST_BONUS = 5
TAG_BONUS = 0.8
TAG_LIMIT = 4
FRESHNESS_MAX = 4
FRESHNESS_DAYS = 7
DIVERSITY_STEP = 1.4
DIVERSITY_MAX = 7
DIRECT_FEEDBACK = {None: 0, 1: 1, -1: -3}


def score(
    article: NewsArticle,
    feedback: int | None,
    preferences: RecommendationsView,
    now: datetime,
) -> Factors:
    selected = set(preferences.interests)
    matches = sorted(selected.intersection(article.tags))
    interest_score = INTEREST_BONUS if article.category in selected else 0
    feedback_score = preferences.weights.get(article.category, 0) + DIRECT_FEEDBACK[feedback]
    freshness_score = 0.0
    if article.published_at:
        age = max(0, (now - article.published_at).total_seconds() / 86400)
        freshness_score = round(FRESHNESS_MAX * max(0, 1 - age / FRESHNESS_DAYS), 2)
    tags_score = round(TAG_BONUS * min(TAG_LIMIT, len(matches)), 2)
    return Factors(
        interest_score=interest_score,
        feedback_score=feedback_score,
        freshness_score=freshness_score,
        tags_score=tags_score,
        diversity_penalty=0,
        matching_tags=matches,
        score=round(interest_score + feedback_score + freshness_score + tags_score, 2),
    )


def rank(
    rows: list[tuple[NewsArticle, NewsSource, int | None]],
    preferences: RecommendationsView,
    now: datetime,
    limit: int,
) -> list[ArticleView]:
    pool = [
        (article, source, feedback, score(article, feedback, preferences, now))
        for article, source, feedback in rows
    ]
    uses: Counter[str] = Counter()

    def publisher(source: NewsSource) -> str:
        # The catalog uses at most one domain per publisher.
        return (urlsplit(source.url).hostname or source.id).removeprefix("www.")

    def penalty(source: NewsSource) -> float:
        return min(DIVERSITY_MAX, round(uses[publisher(source)] * DIVERSITY_STEP, 2))

    output = []
    while pool and len(output) < limit:
        index = max(
            range(len(pool)), key=lambda idx: round(pool[idx][3].score - penalty(pool[idx][1]), 2)
        )
        article, source, feedback, factors = pool.pop(index)
        factors.diversity_penalty = penalty(source)
        factors.score = round(factors.score - factors.diversity_penalty, 2)
        uses[publisher(source)] += 1
        output.append(
            ArticleView(
                id=article.id,
                title=article.title,
                description=article.description,
                source=source.name,
                category=article.category,
                url=article.url,
                published_at=article.published_at,
                image_url=article.image_url,
                feedback=cast(Literal[-1, 1] | None, feedback),
                factors=factors,
            )
        )
    return output


def feed(db: Session, user_id: UUID, day: date, timezone: str, limit: int) -> NewsView:
    now = datetime.now(UTC)
    cutoff = min(now, datetime.combine(day, time.max, ZoneInfo(timezone)))
    feeds = news.sources(db)
    return NewsView(
        articles=rank(
            news.candidates(db, user_id, cutoff), news.settings_for(db, user_id), cutoff, limit
        ),
        updated_at=max(
            (source.last_success_at for source in feeds if source.last_success_at), default=None
        ),
        failed_sources=[source.name for source in feeds if source.failed],
    )

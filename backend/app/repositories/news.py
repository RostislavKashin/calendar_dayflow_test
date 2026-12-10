from dataclasses import asdict, dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import NewsArticle, NewsFeedback, NewsSource, RecommendationWeight
from app.repositories.users import interests_for, lock_user
from app.schemas import RecommendationsView


@dataclass(frozen=True)
class FeedArticle:
    source_id: str
    category: str
    url: str
    fingerprint: str
    title: str
    description: str
    image_url: str | None
    published_at: datetime | None
    tags: list[str]


def sources(db: Session) -> list[NewsSource]:
    return list(db.scalars(select(NewsSource).order_by(NewsSource.id)))


def store_fetches(
    db: Session, results: list[tuple[str, list[FeedArticle] | None]], now: datetime
) -> None:
    for source_id, articles in results:
        source = db.get_one(NewsSource, source_id)
        source.last_attempt_at = now
        source.failed = articles is None
        if articles is not None:
            source.last_success_at = now
            if articles:
                rows = [asdict(article) | {"fetched_at": now} for article in articles]
                db.execute(insert(NewsArticle).values(rows).on_conflict_do_nothing())
    db.commit()


def candidates(
    db: Session, user_id: UUID, cutoff: datetime
) -> list[tuple[NewsArticle, NewsSource, int | None]]:
    ranked_date = func.coalesce(NewsArticle.published_at, NewsArticle.fetched_at)
    rows = db.execute(
        select(NewsArticle, NewsSource, NewsFeedback.value)
        .join(NewsSource)
        .outerjoin(
            NewsFeedback,
            (NewsFeedback.article_id == NewsArticle.id) & (NewsFeedback.user_id == user_id),
        )
        .where(ranked_date <= cutoff)
        .order_by(ranked_date.desc(), NewsArticle.id)
        .limit(500)
    )
    return [(article, source, value) for article, source, value in rows]


def settings_for(db: Session, user_id: UUID) -> RecommendationsView:
    weights = dict(
        db.execute(
            select(RecommendationWeight.category, RecommendationWeight.weight).where(
                RecommendationWeight.user_id == user_id
            )
        )
        .tuples()
        .all()
    )
    counts = dict(
        db.execute(
            select(NewsFeedback.value, func.count())
            .where(NewsFeedback.user_id == user_id)
            .group_by(NewsFeedback.value)
        )
        .tuples()
        .all()
    )
    return RecommendationsView(
        interests=interests_for(db, user_id),
        weights=weights,
        positive=counts.get(1, 0),
        negative=counts.get(-1, 0),
    )


def feedback(db: Session, user_id: UUID, article: NewsArticle, value: int | None) -> None:
    lock_user(db, user_id)
    key = (user_id, article.id)
    previous = db.get(NewsFeedback, key)
    if value is None:
        if previous is not None:
            db.delete(previous)
    elif previous is None:
        db.add(NewsFeedback(user_id=user_id, article_id=article.id, value=value))
    else:
        previous.value = value
    db.flush()
    score = (
        db.scalar(
            select(func.sum(NewsFeedback.value))
            .join(NewsArticle)
            .where(NewsFeedback.user_id == user_id, NewsArticle.category == article.category)
        )
        or 0
    )
    weight = max(-6, min(6, int(score) * 2))
    statement = insert(RecommendationWeight).values(
        user_id=user_id, category=article.category, weight=weight
    )
    db.execute(
        statement.on_conflict_do_update(
            index_elements=[RecommendationWeight.user_id, RecommendationWeight.category],
            set_={"weight": weight},
        )
    )
    db.commit()


def reset(db: Session, user_id: UUID) -> None:
    lock_user(db, user_id)
    db.execute(delete(NewsFeedback).where(NewsFeedback.user_id == user_id))
    db.execute(delete(RecommendationWeight).where(RecommendationWeight.user_id == user_id))
    db.commit()

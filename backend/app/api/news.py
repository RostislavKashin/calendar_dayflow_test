from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, Query

from app.api.dependencies import CurrentUser, Db, Timezone
from app.models import NewsArticle
from app.repositories import news
from app.schemas import Day, FeedbackInput, NewsView, RecommendationsView
from app.services import recommendations, rss

router = APIRouter(prefix="/news")
FeedLimit = Annotated[int, Query(ge=1, le=60)]


@router.get("")
def get_news(day: Day, db: Db, user: CurrentUser, tz: Timezone, limit: FeedLimit = 12) -> NewsView:
    rss.refresh(db)
    return recommendations.feed(db, user.id, day, tz, limit)


@router.post("/refresh")
def refresh_news(
    day: Day, db: Db, user: CurrentUser, tz: Timezone, limit: FeedLimit = 12
) -> NewsView:
    rss.refresh(db, force=True)
    return recommendations.feed(db, user.id, day, tz, limit)


@router.get("/recommendations")
def get_settings(db: Db, user: CurrentUser) -> RecommendationsView:
    return news.settings_for(db, user.id)


@router.delete("/recommendations")
def reset_settings(db: Db, user: CurrentUser) -> RecommendationsView:
    news.reset(db, user.id)
    return news.settings_for(db, user.id)


@router.put("/{article_id}/feedback")
def feedback(
    article_id: UUID, data: FeedbackInput, db: Db, user: CurrentUser
) -> RecommendationsView:
    article = db.get(NewsArticle, article_id)
    if article is None:
        raise HTTPException(404, "Публикация не найдена")
    news.feedback(db, user.id, article, data.value)
    return news.settings_for(db, user.id)

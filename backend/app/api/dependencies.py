from typing import Annotated

from fastapi import Cookie, Depends, Header, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.database.config import settings
from app.database.session import get_db
from app.models import User
from app.repositories.users import find_session
from app.services.profile import local_today

COOKIE_NAME = "dayflow_session"
Db = Annotated[Session, Depends(get_db)]
SessionToken = Annotated[str | None, Cookie(alias=COOKIE_NAME)]


def current_user(db: Db, token: SessionToken = None) -> User:
    user = find_session(db, token)
    if user is None:
        raise HTTPException(401, "Откройте новую сессию")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def client_timezone(tz: Annotated[str, Query(max_length=100)] = "UTC") -> str:
    try:
        local_today(tz)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return tz


Timezone = Annotated[str, Depends(client_timezone)]


def check_origin(
    request: Request,
    origin: Annotated[str | None, Header()] = None,
    sec_fetch_site: Annotated[str | None, Header()] = None,
) -> None:
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    allowed = {
        item.strip().rstrip("/") for item in settings.cors_origins.split(",") if item.strip()
    }
    same_site = {f"http://{request.url.netloc}", f"https://{request.url.netloc}"}
    if origin and origin not in allowed | same_site:
        raise HTTPException(403, "Этот источник запроса не разрешён")
    if origin is None and sec_fetch_site == "cross-site":
        raise HTTPException(403, "Этот источник запроса не разрешён")

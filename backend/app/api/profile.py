from fastapi import APIRouter, HTTPException, Response

from app.api.dependencies import COOKIE_NAME, CurrentUser, Db, SessionToken, Timezone
from app.database.config import settings
from app.repositories import users
from app.schemas import ProfileInput, ProfileView, ThemeInput
from app.services.profile import birth_details, local_today, profile_view

router = APIRouter()


@router.post("/session", response_model=ProfileView)
def bootstrap(db: Db, response: Response, tz: Timezone, token: SessionToken = None) -> ProfileView:
    user = users.find_session(db, token)
    if user is None:
        user, token = users.create_session(db)
        response.set_cookie(
            COOKIE_NAME,
            token,
            max_age=365 * 86400,
            httponly=True,
            samesite="lax",
            secure=settings.cookie_secure,
            path="/api",
        )
    return profile_view(db, user, tz)


@router.get("/profile")
def read_profile(db: Db, user: CurrentUser, tz: Timezone) -> ProfileView:
    return profile_view(db, user, tz)


@router.put("/profile")
def edit_profile(data: ProfileInput, db: Db, user: CurrentUser) -> ProfileView:
    if data.birth_date:
        try:
            birth_details(data.birth_date, local_today(data.timezone))
        except ValueError as exc:
            raise HTTPException(422, str(exc)) from exc
    users.write_profile(db, user, data)
    return profile_view(db, user, data.timezone)


@router.put("/profile/theme")
def theme(data: ThemeInput, db: Db, user: CurrentUser, tz: Timezone) -> ProfileView:
    users.set_theme(db, user.id, data.theme)
    return profile_view(db, user, tz)

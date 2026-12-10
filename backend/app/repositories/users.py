from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import User, UserInterest, UserPreference
from app.schemas import ProfileInput, Theme


def find_session(db: Session, token: str | None) -> User | None:
    if not token or len(token) != 43:
        return None
    digest = sha256(token.encode()).hexdigest()
    return db.scalar(select(User).where(User.session_hash == digest))


def create_session(db: Session) -> tuple[User, str]:
    token = token_urlsafe(32)
    user = User(session_hash=sha256(token.encode()).hexdigest())
    db.add(user)
    db.flush()
    db.add(UserPreference(user_id=user.id))
    db.commit()
    return user, token


def lock_user(db: Session, user_id: UUID) -> None:
    db.execute(select(User.id).where(User.id == user_id).with_for_update())


def interests_for(db: Session, user_id: UUID) -> list[str]:
    return list(
        db.scalars(
            select(UserInterest.interest_id)
            .where(UserInterest.user_id == user_id)
            .order_by(UserInterest.interest_id)
        )
    )


def write_profile(db: Session, user: User, profile: ProfileInput) -> None:
    lock_user(db, user.id)
    user.name = profile.name
    user.birth_date = profile.birth_date
    db.execute(delete(UserInterest).where(UserInterest.user_id == user.id))
    db.add_all(UserInterest(user_id=user.id, interest_id=key) for key in profile.interests)
    db.commit()


def set_theme(db: Session, user_id: UUID, theme: Theme) -> None:
    preferences = db.get_one(UserPreference, user_id)
    preferences.theme = theme
    db.commit()

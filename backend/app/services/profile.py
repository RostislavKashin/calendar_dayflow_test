from datetime import date, datetime
from typing import cast
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import User, UserPreference
from app.repositories.users import interests_for
from app.schemas import ProfileView, Theme

ZODIAC = (
    (1, 20, "Водолей"),
    (2, 19, "Рыбы"),
    (3, 21, "Овен"),
    (4, 20, "Телец"),
    (5, 21, "Близнецы"),
    (6, 21, "Рак"),
    (7, 23, "Лев"),
    (8, 23, "Дева"),
    (9, 23, "Весы"),
    (10, 23, "Скорпион"),
    (11, 22, "Стрелец"),
    (12, 22, "Козерог"),
)


def local_today(timezone: str) -> date:
    try:
        return datetime.now(ZoneInfo(timezone)).date()
    except (ValueError, KeyError) as exc:
        raise ValueError("Неизвестный часовой пояс") from exc


def zodiac(birth: date) -> str:
    return next(
        (sign for month, day, sign in reversed(ZODIAC) if (birth.month, birth.day) >= (month, day)),
        "Козерог",
    )


def birthday_in_year(birth: date, year: int) -> date:
    try:
        return birth.replace(year=year)
    except ValueError:
        return date(year, 2, 28)


def birth_details(birth: date, today: date) -> tuple[int, str, int]:
    if not date(1900, 1, 1) <= birth <= today:
        raise ValueError("Введите дату рождения с 1900 года по сегодняшний день")
    anniversary = birthday_in_year(birth, today.year)
    age = today.year - birth.year - int(today < anniversary)
    next_birthday = anniversary if today <= anniversary else birthday_in_year(birth, today.year + 1)
    return age, zodiac(birth), (next_birthday - today).days


def profile_view(db: Session, user: User, timezone: str) -> ProfileView:
    today = local_today(timezone)
    age, sign, days = None, None, None
    if user.birth_date is not None and user.birth_date <= today:
        age, sign, days = birth_details(user.birth_date, today)
    return ProfileView(
        name=user.name,
        birth_date=user.birth_date,
        interests=interests_for(db, user.id),
        theme=cast(Theme, db.get_one(UserPreference, user.id).theme),
        age=age,
        zodiac=sign,
        days_to_birthday=days,
    )

from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.schemas import ProfileInput
from app.services.daily import AFFIRMATIONS, pick
from app.services.habits import streaks
from app.services.profile import ZODIAC, birth_details, zodiac


@pytest.mark.parametrize(
    ("birth", "today", "age", "remaining"),
    [
        ("1996-04-15", "2026-04-14", 29, 1),
        ("1996-04-15", "2026-04-15", 30, 0),
        ("1996-04-15", "2026-04-16", 30, 364),
        ("2000-02-29", "2026-02-27", 25, 1),
        ("2000-02-29", "2026-02-28", 26, 0),
        ("2000-02-29", "2028-02-28", 27, 1),
    ],
)
def test_age_and_next_birthday(birth: str, today: str, age: int, remaining: int) -> None:
    result = birth_details(date.fromisoformat(birth), date.fromisoformat(today))
    assert (result[0], result[2]) == (age, remaining)


@pytest.mark.parametrize(("month", "day", "sign"), ZODIAC)
def test_zodiac_boundary(month: int, day: int, sign: str) -> None:
    transition = date(2026, month, day)
    assert zodiac(transition) == sign
    assert zodiac(transition - timedelta(days=1)) != sign


@pytest.mark.parametrize("value", ["2026-02-30", "2025-02-29", "1899-12-31", "2026-04-00"])
def test_invalid_dates(value: str) -> None:
    with pytest.raises(ValidationError):
        ProfileInput(birth_date=value)


def test_future_birthday_and_invalid_timezone() -> None:
    with pytest.raises(ValueError):
        birth_details(date(2027, 1, 1), date(2026, 12, 31))
    with pytest.raises(ValidationError):
        ProfileInput(timezone="Unknown/Zone")


def test_streaks_and_deterministic_text() -> None:
    dates = {date(2026, 11, day) for day in [1, 2, 3, 5, 6, 8]}
    assert streaks(dates, date(2026, 11, 7)) == (2, 3)
    assert streaks(dates, date(2026, 11, 10)) == (0, 3)
    assert pick("affirmation:2026-12-10", AFFIRMATIONS) == pick(
        "affirmation:2026-12-10", AFFIRMATIONS
    )


@pytest.mark.parametrize("value", [0, "0", "1999-1-01", "1999-01-01T00:00:00"])
def test_profile_requires_iso_calendar_date(value: object) -> None:
    with pytest.raises(ValidationError):
        ProfileInput(birth_date=value)

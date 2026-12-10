import re
from datetime import date as CalendarDate
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
)

from app.services.catalog import INTERESTS


def parse_day(value: object) -> CalendarDate:
    if type(value) is CalendarDate:
        return value
    if isinstance(value, str) and re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
        return CalendarDate.fromisoformat(value)
    raise ValueError("Введите дату в формате ГГГГ-ММ-ДД")


Day = Annotated[
    CalendarDate,
    Field(ge=CalendarDate(1900, 1, 1), le=CalendarDate(2200, 12, 31)),
    BeforeValidator(parse_day),
]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
Theme = Literal["light", "dark"]
HabitColor = Literal["mint", "violet", "sky", "peach", "rose", "olive"]
HabitIcon = Literal[
    "drop", "book", "walk", "sun", "heart", "target", "moon", "leaf", "zap", "coffee"
]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ProfileInput(Input):
    name: Name | None = None
    birth_date: Day | None = None
    interests: list[str] = Field(default_factory=list, max_length=12)
    timezone: Annotated[str, StringConstraints(max_length=100)] = "UTC"

    @field_validator("interests")
    @classmethod
    def known_interests(cls, values: list[str]) -> list[str]:
        if any(value not in INTERESTS for value in values):
            raise ValueError("Неизвестный интерес")
        return list(dict.fromkeys(values))

    @field_validator("timezone")
    @classmethod
    def known_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError) as exc:
            raise ValueError("Неизвестный часовой пояс") from exc
        return value


class ProfileView(BaseModel):
    name: str | None
    birth_date: CalendarDate | None
    interests: list[str]
    theme: Theme
    age: int | None
    zodiac: str | None
    days_to_birthday: int | None


class ThemeInput(Input):
    theme: Theme


class HabitInput(Input):
    name: Name
    color: HabitColor
    icon: HabitIcon


class HabitView(HabitInput):
    id: UUID
    completed: bool
    week: int
    month: int
    current_streak: int
    best_streak: int


class CompletionInput(Input):
    completed: bool


class HabitHistory(BaseModel):
    dates: list[CalendarDate]


class DayProgress(BaseModel):
    date: CalendarDate
    completed: int
    percent: int


class HabitSummary(BaseModel):
    habits: list[HabitView]
    completed: int
    total: int
    percent: int
    calendar: dict[CalendarDate, int]
    week: list[DayProgress]


class DailyContent(BaseModel):
    affirmation: str
    horoscope: str | None
    zodiac: str | None
    tarot: int | None


class DiceInput(Input):
    request_id: UUID


class DiceView(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    value: int
    created_at: datetime


class DiceResult(BaseModel):
    roll: DiceView
    history: list[DiceView]


class FeedbackInput(Input):
    value: Literal[-1, 1] | None

    @field_validator("value", mode="before")
    @classmethod
    def integer_value(cls, value: object) -> object:
        if value is not None and type(value) is not int:
            raise ValueError("Оценка должна быть целым числом")
        return value


class Factors(BaseModel):
    interest_score: float
    feedback_score: float
    freshness_score: float
    tags_score: float
    diversity_penalty: float
    score: float
    matching_tags: list[str]


class ArticleView(BaseModel):
    id: UUID
    title: str
    description: str
    source: str
    category: str
    published_at: datetime | None
    image_url: str | None
    url: str
    feedback: Literal[-1, 1] | None
    factors: Factors


class NewsView(BaseModel):
    articles: list[ArticleView]
    updated_at: datetime | None
    failed_sources: list[str]


class RecommendationsView(BaseModel):
    interests: list[str]
    weights: dict[str, int]
    positive: int
    negative: int

from datetime import date
from hashlib import blake2b
from secrets import randbelow
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import User
from app.repositories import daily
from app.schemas import DailyContent, DiceResult, DiceView
from app.services.profile import zodiac

AFFIRMATIONS = (
    "Я могу двигаться в своём темпе и всё равно продвигаться вперёд.",
    "Маленькие решения сегодня освобождают место для больших перемен завтра.",
    "Я замечаю то, что уже получилось, и выбираю один следующий шаг.",
    "В моём дне есть место и для усилия, и для отдыха.",
    "Я обращаюсь с собой с тем же вниманием, что и с близким другом.",
    "Мне достаточно начать с того, что сейчас в моих силах.",
    "Я могу менять планы, сохраняя верность тому, что для меня важно.",
    "Даже в обычном дне я нахожу повод для любопытства.",
    "Я разрешаю себе учиться постепенно и отмечать маленькие победы.",
    "Я могу сделать паузу и вернуться к делу со свежим взглядом.",
)

HOROSCOPE_OPENERS = (
    "Сегодня стоит начать с дела, которое давно ждёт внимания.",
    "Присмотритесь к тому, что обычно остаётся на краю вашего расписания.",
    "Хороший повод отнестись к привычному маршруту с любопытством.",
    "Попробуйте оставить между планами немного свободного времени.",
    "Разговор с близким человеком может подсказать неожиданную мысль.",
    "В этот день легко заметить маленький, но важный результат.",
)
HOROSCOPE_CLOSERS = (
    "Запишите одну идею, к которой хочется вернуться вечером.",
    "Дайте новой мысли время, прежде чем принимать решение.",
    "Маленькое изменение привычки может сделать день спокойнее.",
    "Выберите то, что хочется довести до конца без спешки.",
    "Пара минут тишины поможет услышать собственные желания.",
    "Поделитесь тем, что вас сегодня порадовало.",
)


def pick(seed: str, options: tuple[str, ...]) -> str:
    digest = blake2b(seed.encode(), digest_size=8).digest()
    return options[int.from_bytes(digest, "big") % len(options)]


def content(db: Session, user: User, day: date) -> DailyContent:
    sign = zodiac(user.birth_date) if user.birth_date else None
    horoscope = None
    if sign:
        first = pick(f"{day}:{sign}:opening", HOROSCOPE_OPENERS)
        second = pick(f"{day}:{sign}:closing", HOROSCOPE_CLOSERS)
        horoscope = f"{first} {second}"
    return DailyContent(
        affirmation=pick(f"affirmation:{day}", AFFIRMATIONS),
        horoscope=horoscope,
        zodiac=sign,
        tarot=daily.tarot_for(db, user.id, day),
    )


def draw(db: Session, user_id: UUID, day: date) -> int:
    return daily.save_tarot(db, user_id, day, randbelow(22))


def roll(db: Session, user_id: UUID, day: date, request_id: UUID) -> DiceResult:
    saved = daily.save_roll(db, user_id, day, request_id, randbelow(6) + 1)
    return DiceResult(
        roll=DiceView.model_validate(saved),
        history=[DiceView.model_validate(item) for item in daily.dice_history(db, user_id, day)],
    )

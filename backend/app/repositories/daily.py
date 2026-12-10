from datetime import date
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import DiceRoll, TarotDraw


def tarot_for(db: Session, user_id: UUID, day: date) -> int | None:
    return db.scalar(
        select(TarotDraw.card).where(TarotDraw.user_id == user_id, TarotDraw.date == day)
    )


def save_tarot(db: Session, user_id: UUID, day: date, card: int) -> int:
    db.execute(
        insert(TarotDraw).values(user_id=user_id, date=day, card=card).on_conflict_do_nothing()
    )
    saved = db.scalars(
        select(TarotDraw.card).where(TarotDraw.user_id == user_id, TarotDraw.date == day)
    ).one()
    db.commit()
    return saved


def dice_history(db: Session, user_id: UUID, day: date) -> list[DiceRoll]:
    return list(
        db.scalars(
            select(DiceRoll)
            .where(DiceRoll.user_id == user_id, DiceRoll.date == day)
            .order_by(DiceRoll.id.desc())
            .limit(10)
        )
    )


def save_roll(db: Session, user_id: UUID, day: date, request_id: UUID, value: int) -> DiceRoll:
    db.execute(
        insert(DiceRoll)
        .values(user_id=user_id, date=day, request_id=request_id, value=value)
        .on_conflict_do_nothing()
    )
    roll = db.scalars(
        select(DiceRoll).where(DiceRoll.user_id == user_id, DiceRoll.request_id == request_id)
    ).one()
    if roll.date != day:
        raise ValueError("Этот идентификатор броска уже использован для другой даты")
    db.commit()
    return roll

from collections import defaultdict
from datetime import date
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import Habit, HabitCompletion
from app.schemas import HabitInput


def all_with_history(db: Session, user_id: UUID) -> tuple[list[Habit], dict[UUID, set[date]]]:
    rows = db.execute(
        select(Habit, HabitCompletion.date)
        .outerjoin(HabitCompletion)
        .where(Habit.user_id == user_id)
        .order_by(Habit.created_at, Habit.id)
    )
    habits: dict[UUID, Habit] = {}
    history: dict[UUID, set[date]] = defaultdict(set)
    for habit, day in rows:
        habits[habit.id] = habit
        if day is not None:
            history[habit.id].add(day)
    return list(habits.values()), history


def find(db: Session, user_id: UUID, habit_id: UUID, lock: bool = False) -> Habit | None:
    query = select(Habit).where(Habit.id == habit_id, Habit.user_id == user_id)
    return db.scalar(query.with_for_update() if lock else query)


def create(db: Session, user_id: UUID, data: HabitInput) -> Habit:
    habit = Habit(user_id=user_id, **data.model_dump())
    db.add(habit)
    db.commit()
    return habit


def update(db: Session, habit: Habit, data: HabitInput) -> Habit:
    habit.name, habit.color, habit.icon = data.name, data.color, data.icon
    db.commit()
    return habit


def remove(db: Session, habit: Habit) -> None:
    db.delete(habit)
    db.commit()


def set_completed(db: Session, habit: Habit, day: date, completed: bool) -> None:
    if completed:
        db.execute(
            insert(HabitCompletion).values(habit_id=habit.id, date=day).on_conflict_do_nothing()
        )
    else:
        db.execute(
            delete(HabitCompletion).where(
                HabitCompletion.habit_id == habit.id, HabitCompletion.date == day
            )
        )
    db.commit()


def history(db: Session, habit: Habit) -> list[date]:
    return list(
        db.scalars(
            select(HabitCompletion.date)
            .where(HabitCompletion.habit_id == habit.id)
            .order_by(HabitCompletion.date.desc())
        )
    )

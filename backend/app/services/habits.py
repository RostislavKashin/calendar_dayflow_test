from collections import Counter
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import Habit
from app.repositories import habits
from app.schemas import DayProgress, HabitSummary, HabitView

ONE_DAY = timedelta(days=1)


def streaks(dates: set[date], day: date) -> tuple[int, int]:
    current, best, run = 0, 0, 0
    previous = None
    for done in sorted(dates):
        if done > day:
            break
        run = run + 1 if previous and done - previous == ONE_DAY else 1
        best = max(best, run)
        previous = done
    if previous and day - previous <= ONE_DAY:
        current = run
    return current, best


def describe(habit: Habit, dates: set[date], day: date) -> HabitView:
    current, best = streaks(dates, day)
    return HabitView(
        id=habit.id,
        name=habit.name,
        color=habit.color,
        icon=habit.icon,
        completed=day in dates,
        week=sum(day - timedelta(days=6) <= done <= day for done in dates),
        month=sum(day.replace(day=1) <= done <= day for done in dates),
        current_streak=current,
        best_streak=best,
    )


def summary(db: Session, user_id: UUID, day: date, month: date) -> HabitSummary:
    records, history = habits.all_with_history(db, user_id)
    counts = Counter(done for dates in history.values() for done in dates)
    total = len(records)

    def percent(done: date) -> int:
        return round(counts[done] * 100 / total) if total else 0

    week = [day - timedelta(days=offset) for offset in range(6, -1, -1)]
    return HabitSummary(
        habits=[describe(habit, history[habit.id], day) for habit in records],
        completed=counts[day],
        total=total,
        percent=percent(day),
        calendar={
            done: percent(done)
            for done in counts
            if (done.year, done.month) == (month.year, month.month)
        },
        week=[
            DayProgress(date=done, completed=counts[done], percent=percent(done)) for done in week
        ],
    )

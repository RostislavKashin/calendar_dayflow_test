from uuid import UUID

from fastapi import APIRouter, HTTPException, Response

from app.api.dependencies import CurrentUser, Db
from app.models import Habit
from app.repositories import habits
from app.schemas import CompletionInput, Day, HabitHistory, HabitInput, HabitSummary, HabitView
from app.services.habits import describe, summary

router = APIRouter(prefix="/habits")


def owned_habit(db: Db, user: CurrentUser, habit_id: UUID, *, lock: bool = False) -> Habit:
    result = habits.find(db, user.id, habit_id, lock)
    if result is None:
        raise HTTPException(404, "Привычка не найдена")
    return result


@router.get("")
def get_habits(day: Day, month: Day, db: Db, user: CurrentUser) -> HabitSummary:
    return summary(db, user.id, day, month)


@router.post("", status_code=201)
def create_habit(data: HabitInput, day: Day, db: Db, user: CurrentUser) -> HabitView:
    return describe(habits.create(db, user.id, data), set(), day)


@router.put("/{habit_id}")
def replace_habit(
    habit_id: UUID, data: HabitInput, day: Day, db: Db, user: CurrentUser
) -> HabitView:
    habit = habits.update(db, owned_habit(db, user, habit_id, lock=True), data)
    return describe(habit, set(habits.history(db, habit)), day)


@router.delete("/{habit_id}", status_code=204)
def delete_habit(habit_id: UUID, db: Db, user: CurrentUser) -> Response:
    habits.remove(db, owned_habit(db, user, habit_id, lock=True))
    return Response(status_code=204)


@router.put("/{habit_id}/completions/{day}", status_code=204)
def set_completion(
    habit_id: UUID, day: Day, data: CompletionInput, db: Db, user: CurrentUser
) -> Response:
    habits.set_completed(db, owned_habit(db, user, habit_id, lock=True), day, data.completed)
    return Response(status_code=204)


@router.get("/{habit_id}/history")
def habit_history(habit_id: UUID, db: Db, user: CurrentUser) -> HabitHistory:
    return HabitHistory(dates=habits.history(db, owned_habit(db, user, habit_id)))

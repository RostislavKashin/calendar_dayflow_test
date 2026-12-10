from fastapi import APIRouter, HTTPException

from app.api.dependencies import CurrentUser, Db
from app.repositories import daily as daily_repo
from app.schemas import DailyContent, Day, DiceInput, DiceResult, DiceView
from app.services import daily

router = APIRouter(prefix="/days/{day}")


@router.get("")
def daily_content(day: Day, db: Db, user: CurrentUser) -> DailyContent:
    return daily.content(db, user, day)


@router.put("/tarot")
def draw_card(day: Day, db: Db, user: CurrentUser) -> dict[str, int]:
    return {"card": daily.draw(db, user.id, day)}


@router.get("/dice")
def dice(day: Day, db: Db, user: CurrentUser) -> list[DiceView]:
    return [DiceView.model_validate(roll) for roll in daily_repo.dice_history(db, user.id, day)]


@router.post("/dice")
def roll_dice(day: Day, data: DiceInput, db: Db, user: CurrentUser) -> DiceResult:
    try:
        return daily.roll(db, user.id, day, data.request_id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc

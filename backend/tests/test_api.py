from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app

DAY = "2026-12-10"
OTHER_DAY = "2026-12-09"
HABIT = {"name": "Читать", "color": "violet", "icon": "book"}
SUMMARY = f"/api/habits?day={DAY}&month=2026-12-01"


def test_session_profile_and_origin(client: TestClient) -> None:
    profile = {"name": "  Мария ", "birth_date": "1996-02-29", "interests": ["ai", "science", "ai"]}
    result = client.put("/api/profile", json=profile)
    assert result.status_code == 200
    assert result.json()["name"] == "Мария"
    assert result.json()["interests"] == ["ai", "science"]
    assert result.json()["zodiac"] == "Рыбы"
    assert result.json()["age"] >= 20
    assert (
        client.put("/api/profile", json=profile | {"birth_date": "2190-01-01"}).status_code == 422
    )
    assert (
        client.put("/api/profile", json=profile | {"birth_date": "2021-02-29"}).status_code == 422
    )
    assert client.put("/api/profile", json=profile | {"interests": ["unknown"]}).status_code == 422
    assert (
        client.post("/api/session", headers={"Origin": "https://foreign.example"}).status_code
        == 403
    )
    assert client.put("/api/profile/theme", json={"theme": "dark"}).json()["theme"] == "dark"
    again = client.post("/api/session")
    assert again.json()["name"] == "Мария"
    assert again.json()["theme"] == "dark"
    assert "set-cookie" not in again.headers


def test_habit_crud_history_and_selected_day(client: TestClient) -> None:
    response = client.post(f"/api/habits?day={DAY}", json=HABIT)
    assert response.status_code == 201
    habit = response.json()
    path = f"/api/habits/{habit['id']}"
    updated = client.put(f"{path}?day={DAY}", json=HABIT | {"name": "Книга вечером"})
    assert updated.json()["name"] == "Книга вечером"
    mark = f"{path}/completions/{DAY}"
    for _ in range(2):
        assert client.put(mark, json={"completed": True}).status_code == 204
    result = client.get(SUMMARY).json()
    assert result["total"] == 1
    assert result["percent"] == 100
    assert result["habits"][0]["week"] == 1
    assert result["habits"][0]["month"] == 1
    assert result["habits"][0]["best_streak"] == 1
    assert result["calendar"] == {DAY: 100}
    assert client.get(SUMMARY.replace(DAY, OTHER_DAY)).json()["percent"] == 0
    assert client.get(f"{path}/history").json()["dates"] == [DAY]
    for _ in range(2):
        assert client.put(mark, json={"completed": False}).status_code == 204
    assert client.get(f"{path}/history").json()["dates"] == []
    assert client.delete(path).status_code == 204
    assert client.get(SUMMARY).json()["total"] == 0


def test_session_isolation_and_persistence_across_clients(client: TestClient) -> None:
    client.put("/api/profile", json={"name": "Первый"})
    habit_id = client.post(f"/api/habits?day={DAY}", json=HABIT).json()["id"]
    client.put(f"/api/habits/{habit_id}/completions/{DAY}", json={"completed": True})
    token = client.cookies.get("dayflow_session")
    with TestClient(app) as second:
        assert second.get("/api/profile").status_code == 401
        result = second.post("/api/session")
        set_cookie = result.headers["set-cookie"]
        assert "HttpOnly" in set_cookie and "SameSite=lax" in set_cookie
        assert result.json()["name"] is None
        assert second.get(SUMMARY).json()["total"] == 0
        assert second.get(f"/api/habits/{habit_id}/history").status_code == 404
        assert (
            second.put(
                f"/api/habits/{habit_id}/completions/{DAY}", json={"completed": True}
            ).status_code
            == 404
        )
        assert second.delete(f"/api/habits/{habit_id}").status_code == 404
    with TestClient(app, cookies={"dayflow_session": token}) as reopened:
        assert reopened.get("/api/profile").json()["name"] == "Первый"
        assert reopened.get(SUMMARY).json()["percent"] == 100


def test_tarot_concurrent_draws_and_dice_history(client: TestClient) -> None:
    path = f"/api/days/{DAY}"
    assert client.get(path).json()["tarot"] is None
    assert client.get(f"{path}/dice").json() == []
    token = client.cookies.get("dayflow_session")

    def draw(_: int) -> int:
        with TestClient(app, cookies={"dayflow_session": token}) as same_user:
            return same_user.put(f"{path}/tarot").json()["card"]

    with ThreadPoolExecutor(max_workers=4) as threads:
        cards = list(threads.map(draw, range(4)))
    assert len(set(cards)) == 1
    assert 0 <= cards[0] <= 21
    assert client.get(path).json()["tarot"] == cards[0]
    assert client.get(f"/api/days/{OTHER_DAY}").json()["tarot"] is None

    ids = []
    for _ in range(12):
        req = {"request_id": str(uuid4())}
        result = client.post(f"{path}/dice", json=req).json()
        assert 1 <= result["roll"]["value"] <= 6
        assert client.post(f"{path}/dice", json=req).json()["roll"] == result["roll"]
        ids.append(result["roll"]["id"])
    history = client.get(f"{path}/dice").json()
    assert [item["id"] for item in history] == ids[-10:][::-1]
    assert client.get(f"/api/days/{OTHER_DAY}/dice").json() == []

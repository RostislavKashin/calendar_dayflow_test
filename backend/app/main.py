from collections.abc import Awaitable, Callable

from fastapi import Depends, FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api import daily, habits, news, profile
from app.api.dependencies import Db, check_origin
from app.database.config import settings

app = FastAPI(
    title="DayFlow API", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json"
)


@app.middleware("http")
async def response_headers(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip().rstrip("/") for origin in settings.cors_origins.split(",") if origin.strip()
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)

for module in (profile, habits, daily, news):
    app.include_router(module.router, prefix="/api", dependencies=[Depends(check_origin)])


@app.get("/api/health")
def health(db: Db) -> dict[str, str]:
    db.execute(text("SELECT 1 FROM alembic_version"))
    return {"status": "ok"}

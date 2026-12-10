import os
from collections.abc import Iterator
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import Session

from alembic import command
from alembic.config import Config
from app.database.config import settings
from app.database.session import get_db
from app.main import app

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def integration_engine() -> Iterator[Engine]:
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.fail("Set TEST_DATABASE_URL to run the PostgreSQL integration tests.")
    schema = f"dayflow_test_{uuid4().hex}"
    admin = create_engine(url)
    with admin.begin() as conn:
        conn.execute(text(f"CREATE SCHEMA {schema}"))
    isolated = make_url(url).update_query_dict({"options": f"-csearch_path={schema}"})
    target = create_engine(isolated)
    previous = settings.database_url
    try:
        settings.database_url = isolated.render_as_string(hide_password=False)
        command.upgrade(Config(str(ROOT / "alembic.ini")), "head")
        yield target
    finally:
        settings.database_url = previous
        target.dispose()
        with admin.begin() as conn:
            conn.execute(text(f"DROP SCHEMA {schema} CASCADE"))
        admin.dispose()


@pytest.fixture
def database(integration_engine: Engine) -> Iterator[Session]:
    with integration_engine.begin() as conn:
        conn.execute(text("TRUNCATE users, news_articles RESTART IDENTITY CASCADE"))
        conn.execute(
            text(
                "UPDATE news_sources SET failed = false, last_attempt_at = NULL, last_success_at = NULL"
            )
        )

    def db_dependency() -> Iterator[Session]:
        with Session(integration_engine, expire_on_commit=False) as db:
            yield db

    app.dependency_overrides[get_db] = db_dependency
    try:
        with Session(integration_engine, expire_on_commit=False) as session:
            yield session
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture
def client(database: Session) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        assert test_client.post("/api/session?tz=Europe/Moscow").status_code == 200
        yield test_client

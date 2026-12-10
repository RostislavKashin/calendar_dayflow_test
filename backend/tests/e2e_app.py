"""Expose the regular API with a scoped RSS transport mock for Playwright."""

from sqlalchemy.engine import make_url

from app.database.config import settings
from app.main import app as app
from app.services import rss
from tests.mock_rss import fetch_bytes

if not (make_url(settings.database_url).database or "").endswith(("_test", "_e2e")):
    raise RuntimeError("The E2E app needs a dedicated database ending in _test or _e2e")

rss.fetch_bytes = fetch_bytes

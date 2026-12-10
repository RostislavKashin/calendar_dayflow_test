FROM ghcr.io/astral-sh/uv:0.9.21 AS uv
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 UV_PYTHON_DOWNLOADS=never UV_LINK_MODE=copy
WORKDIR /app
COPY --from=uv /uv /usr/local/bin/uv
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --locked --no-dev && useradd --system --uid 10001 dayflow
COPY backend/alembic.ini ./
COPY backend/alembic ./alembic
COPY backend/app ./app
ENV PATH="/app/.venv/bin:$PATH"
USER dayflow
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000"]

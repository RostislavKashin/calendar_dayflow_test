#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
for dependency in docker node npm uv; do
  command -v "$dependency" >/dev/null || { echo "Для запуска нужен $dependency"; exit 1; }
done
if ! docker info >/dev/null 2>&1; then
  open -a Docker
  for attempt in {1..45}; do
    if docker info >/dev/null 2>&1; then break; fi
    sleep 2
  done
  docker info >/dev/null
fi
if [[ -f .env ]]; then
  set -a
  source .env
  set +a
fi
export POSTGRES_USER="${POSTGRES_USER:-dayflow}"
export POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-dayflow_dev}"
export POSTGRES_DB="${POSTGRES_DB:-dayflow}"
export DATABASE_URL="${DATABASE_URL:-postgresql+psycopg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}}"
export API_PROXY_TARGET="${API_PROXY_TARGET:-http://127.0.0.1:8000}"

container=dayflow-local-postgres
if docker container inspect "$container" >/dev/null 2>&1; then
  docker start "$container" >/dev/null
else
  docker run -d --name "$container" --publish 127.0.0.1:5432:5432 \
    -e POSTGRES_USER -e POSTGRES_PASSWORD -e POSTGRES_DB \
    --volume dayflow-local-pgdata:/var/lib/postgresql/data postgres:16-alpine >/dev/null
fi
for attempt in {1..30}; do
  if docker exec "$container" pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null; then break; fi
  sleep 1
done
docker exec "$container" pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"

uv sync --project backend --locked --python 3.12
npm --prefix frontend ci
(cd backend && uv run --locked alembic upgrade head)
(cd backend && exec uv run --locked uvicorn app.main:app --host 127.0.0.1 --port 8000) &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
npm --prefix frontend run dev -- --strictPort

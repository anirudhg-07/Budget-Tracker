#!/usr/bin/env bash
# Starts everything: database, website and API. First run also installs what's needed.
set -euo pipefail
cd "$(dirname "$0")"
PORT="${PORT:-8000}"

./scripts/db.sh start
if [ ! -x .venv/bin/python ]; then python3 -m venv .venv; fi
if [ backend/requirements.txt -nt .venv/.installed ] || [ backend/requirements-dev.txt -nt .venv/.installed ]; then
  echo "Installing Python packages..."
  .venv/bin/pip install -q --disable-pip-version-check -r backend/requirements-dev.txt && touch .venv/.installed
fi
if [ ! -d frontend/node_modules ]; then echo "Installing website packages..."; npm --prefix frontend ci --silent; fi
if [ ! -f frontend/dist/index.html ] || [ -n "$(find frontend/src frontend/index.html frontend/public -newer frontend/dist/index.html -type f | head -1)" ]; then
  echo "Building the website..."; npm --prefix frontend run build --silent
fi
cd backend
../.venv/bin/alembic upgrade head
echo "Student Budget Planner is at http://localhost:$PORT  (Ctrl+C to stop)"
exec ../.venv/bin/uvicorn app.main:app --host "${HOST:-127.0.0.1}" --port "$PORT"

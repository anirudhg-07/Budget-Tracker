#!/usr/bin/env bash
# Creates or updates the tables in your online database. Run it once before the first
# deploy, and again whenever a new file appears in backend/migrations/versions.
set -euo pipefail
cd "$(dirname "$0")/../backend"
[ -x ../.venv/bin/alembic ] || { echo "Run ./start.sh once first."; exit 1; }
echo "Paste the connection string from your database host (it starts with mysql://)."
echo "It stays hidden while you paste. Press Return when done."
read -rs DATABASE_URL; echo
case "$DATABASE_URL" in mysql*://*:*@*) ;; *) echo "That doesn't look like a full connection string."; exit 1 ;; esac
export DATABASE_URL
echo "Connecting. This can take a minute..."
LOG="$(mktemp)"; trap 'rm -f "$LOG"' EXIT
if { ../.venv/bin/python -m app.create_database && ../.venv/bin/alembic upgrade head; } 2>"$LOG"; then
  echo "Done. Your online database is ready."
else
  if grep -q "Access denied" "$LOG"; then
    echo "The username or password was refused. Generate a new password, copy the whole string again and retry."
  elif grep -qE "Can't connect|timed out|Lost connection" "$LOG"; then
    echo "Couldn't reach the database. Check your internet connection and that you copied the whole string, then run this again."
  else
    echo "That didn't work:"; grep -E "Error|error" "$LOG" | tail -2 | cut -c1-300
  fi
  exit 1
fi

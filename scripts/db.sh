#!/usr/bin/env bash
# Runs a private MySQL server for this project only (own data folder, own port).
# It never touches any other MySQL installation or its data.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA="$ROOT/.mysql/data"; RUN="$ROOT/.mysql"
# Unix socket paths are limited to ~100 characters, so keep this one short.
SOCK="/tmp/student-budget-$(id -u).sock"

if [ ! -f "$ROOT/.env" ]; then
  rnd() { openssl rand -hex "$1"; }
  APP_PW="$(rnd 16)"
  umask 077
  cat > "$ROOT/.env" <<ENV
DATABASE_URL=mysql+pymysql://budget_app:${APP_PW}@127.0.0.1:3307/student_budget?charset=utf8mb4
SECRET_KEY=$(rnd 32)
APP_TIMEZONE=Asia/Kolkata
COOKIE_SECURE=false
MYSQL_PORT=3307
MYSQL_ROOT_PASSWORD=$(rnd 16)
MYSQL_APP_PASSWORD=${APP_PW}
ENV
  echo "Created .env with fresh random passwords."
fi
get() { grep -E "^$1=" "$ROOT/.env" | head -1 | cut -d= -f2-; }
PORT="$(get MYSQL_PORT)"; ROOT_PW="$(get MYSQL_ROOT_PASSWORD)"; APP_PW="$(get MYSQL_APP_PASSWORD)"

for d in "" /usr/local/mysql/bin/ /opt/homebrew/bin/; do
  if command -v "${d}mysqld" >/dev/null 2>&1; then BIN="$d"; break; fi
done
[ -n "${BIN+x}" ] || { echo "MySQL is not installed. Get it from https://dev.mysql.com/downloads/mysql/"; exit 1; }

alive() { MYSQL_PWD="$ROOT_PW" "${BIN}mysqladmin" --no-defaults -uroot -S "$SOCK" ping >/dev/null 2>&1; }

case "${1:-start}" in
  start)
    if alive; then echo "MySQL already running on port $PORT."; exit 0; fi
    FRESH=0
    if [ ! -d "$DATA/mysql" ]; then
      FRESH=1; mkdir -p "$DATA"; chmod 700 "$RUN"
      echo "Preparing a new database (first run only)..."
      "${BIN}mysqld" --no-defaults --initialize-insecure --datadir="$DATA" --log-error="$RUN/mysql.log"
    fi
    nohup "${BIN}mysqld" --no-defaults --datadir="$DATA" --port="$PORT" --bind-address=127.0.0.1 \
      --socket="$SOCK" --mysqlx=OFF --pid-file="$RUN/mysql.pid" --log-error="$RUN/mysql.log" >/dev/null 2>&1 &
    if [ "$FRESH" = 1 ]; then
      for _ in $(seq 60); do "${BIN}mysqladmin" --no-defaults -uroot -S "$SOCK" ping >/dev/null 2>&1 && break; sleep 0.5; done
      "${BIN}mysql" --no-defaults -uroot -S "$SOCK" <<SQL
CREATE DATABASE student_budget CHARACTER SET utf8mb4;
CREATE DATABASE student_budget_test CHARACTER SET utf8mb4;
CREATE USER 'budget_app'@'%' IDENTIFIED BY '${APP_PW}';
GRANT ALL ON student_budget.* TO 'budget_app'@'%';
GRANT ALL ON student_budget_test.* TO 'budget_app'@'%';
ALTER USER 'root'@'localhost' IDENTIFIED BY '${ROOT_PW}';
SQL
    fi
    for _ in $(seq 60); do alive && { echo "MySQL is running on port $PORT."; exit 0; }; sleep 0.5; done
    echo "MySQL did not start. See .mysql/mysql.log"; exit 1 ;;
  stop)
    MYSQL_PWD="$ROOT_PW" "${BIN}mysqladmin" --no-defaults -uroot -S "$SOCK" shutdown && echo "MySQL stopped." ;;
  shell)
    MYSQL_PWD="$APP_PW" exec "${BIN}mysql" --no-defaults -ubudget_app -h127.0.0.1 -P"$PORT" student_budget ;;
  *) echo "Usage: scripts/db.sh start|stop|shell"; exit 1 ;;
esac

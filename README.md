# Student Budget Planner

Track income, expenses, monthly budgets and savings goals. FastAPI + MySQL behind a React + Three.js website.

## Run it

You need Python 3.12+, Node 20+ and MySQL 8+ installed.

```bash
./start.sh
```

Open http://localhost:8000. The first run installs packages, creates the database and builds the site.

- **Your data** lives in `.mysql/`, in a private MySQL server for this project on port 3307. Back that folder up (with MySQL stopped) and don't delete it.
- **Secrets** are generated into `.env` on first run. Never share or commit that file.
- Stop the database: `./scripts/db.sh stop`. Look inside it: `./scripts/db.sh shell`.
- API documentation: http://localhost:8000/api/docs

### Open it on your phone

With both devices on the same trusted Wi-Fi, run `HOST=0.0.0.0 ./start.sh` and open `http://<your computer's IP address>:8000`.

## Work on it

```bash
./start.sh                       # API on port 8000
npm --prefix frontend run dev    # website with live reload on port 5173
cd backend && ../.venv/bin/pytest   # tests, on a separate MySQL database
```

After changing `backend/app/models.py`:

```bash
cd backend && ../.venv/bin/alembic revision --autogenerate -m "what changed"
```

`start.sh` applies new migrations. Restart it after backend changes.

## Where things are

| Path | What it holds |
|---|---|
| `backend/app/models.py` | Database tables |
| `backend/app/schemas.py` | Validation of everything the API accepts |
| `backend/app/routers/` | One file per API area |
| `backend/app/services/` | Totals, alerts, recommendations, recurring expenses, PDF |
| `frontend/src/pages/` | One file per page |
| `frontend/src/three/` | The 3D scenes |
| `frontend/src/lib/categories.ts` | Category icons and colours |

## Tables

`users`, `income`, `expenses`, `monthly_budgets`, `category_budgets`, `savings_goals`, `savings_contributions`, `recurring_expenses`, `login_attempts`

Available balance = income - expenses - money in savings goals.

## Put it online with Vercel

The website and API run on Vercel. The database runs on TiDB Cloud, which works like MySQL.

1. Create a free **Starter** instance in Singapore at https://tidbcloud.com. Click **Connect**, generate a password and copy the connection string (`mysql://...`).
2. Create the tables, pasting the connection string when asked:
   ```bash
   ./scripts/setup-online-db.sh
   ```
3. Make a secret key:
   ```bash
   openssl rand -hex 32
   ```
4. In Vercel, import this GitHub repo. Leave the build settings as they are and add two environment variables:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the same connection string |
   | `SECRET_KEY` | the key from step 3 |

5. Click **Deploy**.

Never commit either value or share it. If one leaks, replace it in Vercel and redeploy. Changing `SECRET_KEY` logs everyone out.

Run step 2 again before deploying whenever `backend/migrations/versions` has a new file.

There is no "forgot password" yet, because that needs an email service.

The PDF font is DejaVu Sans, which is free to redistribute (https://dejavu-fonts.github.io/License.html).

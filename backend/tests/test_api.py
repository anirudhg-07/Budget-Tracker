import datetime as dt
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.config import today
from app.database import connection_settings, engine
from app.main import app
from app.services.dates import add_months
from app.services.recurring import next_on_or_after, occurrence

NOW = today()
MONTH = NOW.strftime("%Y-%m")
LAST = add_months(NOW.replace(day=1), -1)


def income(client, amount=10000, date=NOW, source="Pocket Money", title="Allowance"):
    r = client.post("/api/income", json={"title": title, "source": source, "amount": amount, "date": str(date)})
    assert r.status_code == 201, r.text
    return r.json()


def expense(client, amount=500, date=NOW, category="Food & Dining", title="Lunch", notes=""):
    r = client.post("/api/expenses", json={"title": title, "category": category, "amount": amount, "date": str(date), "notes": notes})
    assert r.status_code == 201, r.text
    return r.json()


# --- accounts ---
def test_register_hashes_password_and_signs_in(client):
    assert client.get("/api/auth/me").json()["currency"] == "INR"
    with engine.connect() as db:
        stored = db.scalar(text("SELECT password_hash FROM users WHERE email='asha@example.com'"))
    assert stored.startswith("$argon2id$") and "sunny" not in stored
    assert "password_hash" not in client.get("/api/auth/me").json()


def test_login_logout(client):
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": "asha@example.com", "password": "wrong"}).status_code == 400
    r = client.post("/api/auth/login", json={"email": "ASHA@example.com", "password": "sunny-day-42"})
    assert r.status_code == 200 and "HttpOnly" in r.headers["set-cookie"]
    assert client.get("/api/auth/me").status_code == 200


@pytest.mark.parametrize("data,field", [
    ({"name": "A", "email": "a@example.com", "password": "sunny-day-42"}, "name"),
    ({"name": "Asha", "email": "nope", "password": "sunny-day-42"}, "email"),
    ({"name": "Asha", "email": "a@example.com", "password": "short1"}, "password"),
    ({"name": "Asha", "email": "a@example.com", "password": "lettersonly"}, "password"),
])
def test_register_validation(data, field):
    r = TestClient(app).post("/api/auth/register", json=data)
    assert r.status_code == 422 and field in r.json()["fields"]


def test_duplicate_email(client):
    r = TestClient(app).post("/api/auth/register", json={"name": "Copy", "email": "Asha@example.com", "password": "sunny-day-42"})
    assert r.status_code == 409


def test_login_is_rate_limited(client):
    bad = {"email": "asha@example.com", "password": "wrong"}
    codes = [client.post("/api/auth/login", json=bad).status_code for _ in range(9)]
    assert codes == [400] * 8 + [429]


def test_forged_session_is_rejected():
    c = TestClient(app, cookies={"session": "eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidmVyIjowfQ."})
    assert c.get("/api/auth/me").status_code == 401


def test_password_change_signs_out_other_devices(client):
    phone = TestClient(app)
    phone.post("/api/auth/login", json={"email": "asha@example.com", "password": "sunny-day-42"})
    assert client.post("/api/users/me/password", json={"current_password": "bad", "new_password": "rainy-day-43"}).status_code == 400
    assert client.post("/api/users/me/password", json={"current_password": "sunny-day-42", "new_password": "rainy-day-43"}).status_code == 204
    assert client.get("/api/auth/me").status_code == 200
    assert phone.get("/api/auth/me").status_code == 401


def test_profile(client, other):
    r = client.patch("/api/users/me", json={"name": "Asha R", "currency": "USD", "phone": "+91 98765 43210", "notify_goals": False})
    assert r.status_code == 200 and client.get("/api/auth/me").json()["currency"] == "USD"
    assert client.patch("/api/users/me", json={"currency": "XYZ"}).status_code == 422
    assert client.patch("/api/users/me", json={"phone": "abc"}).status_code == 422
    assert client.patch("/api/users/me", json={"email": "other@example.com"}).status_code == 409


def test_delete_account_removes_everything(client):
    income(client), expense(client)
    assert client.post("/api/users/me/delete", json={"password": "bad"}).status_code == 400
    assert client.post("/api/users/me/delete", json={"password": "sunny-day-42"}).status_code == 204
    with engine.connect() as db:
        assert db.scalar(text("SELECT (SELECT COUNT(*) FROM income) + (SELECT COUNT(*) FROM expenses)")) == 0


@pytest.mark.parametrize("path", ["income", "expenses", "recurring", "goals", "dashboard", "alerts", "reports", "reports/csv", "reports/pdf", f"budgets/{MONTH}", "expenses/daily"])
def test_login_required(path):
    assert TestClient(app).get(f"/api/{path}").status_code == 401


# --- income & expenses ---
def test_income_crud(client):
    item = income(client, 2500.50)
    income(client, 1000, source="Scholarship", title="Merit award")
    page = client.get("/api/income").json()
    assert page["total"] == 3500.5 and page["by_source"] == {"Pocket Money": 2500.5, "Scholarship": 1000}
    assert client.get("/api/income", params={"source": "Scholarship"}).json()["count"] == 1
    r = client.put(f"/api/income/{item['id']}", json={**item, "amount": 3000})
    assert r.json()["amount"] == 3000
    assert client.delete(f"/api/income/{item['id']}").status_code == 204
    assert client.get("/api/income").json()["total"] == 1000


def test_expense_crud_and_filters(client):
    item = expense(client, 120.25)
    expense(client, 80, category="Transportation", title="Metro 100% pass", notes="blue line")
    expense(client, 40, date=LAST, title="Old snack")
    get = lambda **p: client.get("/api/expenses", params=p).json()  # noqa: E731
    assert get()["total"] == 240.25
    assert get(q="100%")["count"] == 1 and get(q="BLUE")["count"] == 1 and get(q="_")["count"] == 0
    assert get(category="Transportation")["total"] == 80
    assert get(date_from=str(NOW.replace(day=1)))["count"] == 2
    assert get(date_to=str(LAST))["count"] == 1
    page = get(limit=1, offset=1)
    assert page["count"] == 3 and len(page["items"]) == 1
    assert client.put(f"/api/expenses/{item['id']}", json={**item, "category": "Shopping"}).json()["category"] == "Shopping"
    assert client.delete(f"/api/expenses/{item['id']}").status_code == 204
    daily = client.get("/api/expenses/daily").json()
    assert sum(d["amount"] for d in daily) == 80


@pytest.mark.parametrize("change,field", [
    ({"amount": 0}, "amount"), ({"amount": -5}, "amount"), ({"amount": 1.234}, "amount"), ({"title": "   "}, "title"),
    ({"category": "Rockets"}, "category"), ({"date": str(NOW + dt.timedelta(days=5))}, "date"),
])
def test_expense_validation(client, change, field):
    r = client.post("/api/expenses", json={"title": "x", "category": "Shopping", "amount": 5, "date": str(NOW), **change})
    assert r.status_code == 422 and field in r.json()["fields"]


def test_students_cannot_touch_each_others_data(client, other):
    i, e = income(client), expense(client)
    g = client.post("/api/goals", json={"name": "Trip", "target_amount": 100}).json()
    r = client.post("/api/recurring", json={"title": "Gym", "category": "Personal Care", "amount": 5, "frequency": "monthly", "start_date": str(NOW)}).json()
    for path, item in (("income", i), ("expenses", e), ("goals", g), ("recurring", r)):
        assert other.get(f"/api/{path}").json() in ([], {"items": [], "count": 0, "total": 0, "by_source": {}}, {"items": [], "count": 0, "total": 0})
        assert other.put(f"/api/{path}/{item['id']}", json=item).status_code == 404
        assert other.delete(f"/api/{path}/{item['id']}").status_code == 404
    assert other.post(f"/api/goals/{g['id']}/contributions", json={"amount": 1}).status_code == 404
    assert other.get(f"/api/goals/{g['id']}/contributions").status_code == 404


# --- recurring ---
def test_recurring_dates():
    d = dt.date(2026, 1, 31)
    assert [occurrence(d, "monthly", n).day for n in range(4)] == [31, 28, 31, 30]
    assert next_on_or_after(d, "weekly", dt.date(2026, 2, 8)) == dt.date(2026, 2, 14)
    assert occurrence(dt.date(2024, 2, 29), "yearly", 1) == dt.date(2025, 2, 28)


def test_recurring_posts_once_even_with_parallel_requests(client):
    start = NOW - dt.timedelta(days=15)
    rule = client.post("/api/recurring", json={"title": "Tiffin", "category": "Food & Dining", "amount": 100, "frequency": "weekly", "start_date": str(start)}).json()
    assert client.get("/api/expenses").json()["count"] == 3
    assert rule["next_date"] > str(NOW)
    # Rewind the rule and hit the API from many threads at once.
    with engine.begin() as db:
        db.execute(text("UPDATE recurring_expenses SET next_date = :d"), {"d": NOW})
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda _: client.get("/api/dashboard").status_code, range(8)))
    assert client.get("/api/expenses").json()["count"] == 4


def test_recurring_pause_resume_and_delete(client):
    rule = client.post("/api/recurring", json={"title": "Gym", "category": "Personal Care", "amount": 100, "frequency": "weekly", "start_date": str(NOW)}).json()
    url = f"/api/recurring/{rule['id']}"
    assert client.put(url, json={**rule, "active": False}).json()["active"] is False
    resumed = client.put(url, json={**rule, "active": True}).json()
    assert resumed["next_date"] == str(NOW + dt.timedelta(days=7))
    assert client.get("/api/expenses").json()["count"] == 1
    client.delete(url)
    kept = client.get("/api/expenses").json()
    assert kept["count"] == 1 and kept["items"][0]["recurring_id"] is None


# --- budgets ---
def test_budget_lifecycle_and_alerts(client):
    url = f"/api/budgets/{MONTH}"
    assert client.get(url).json()["budget"] is None
    assert client.put(url, json={"amount": 100, "categories": {"Shopping": 150}}).status_code == 422
    client.put(url, json={"amount": 1000, "categories": {"Food & Dining": 500, "Shopping": 300}})
    expense(client, 450), expense(client, 400, category="Shopping")
    b = client.get(url).json()["budget"]
    assert (b["spent"], b["remaining"], b["percent"], b["status"]) == (850, 150, 85, "warning")
    assert {c["category"]: c["status"] for c in b["categories"]} == {"Food & Dining": "warning", "Shopping": "over"}
    alerts = client.get("/api/alerts").json()
    assert alerts[0]["level"] == "danger" and "₹100 past" in alerts[0]["message"]
    client.put(url, json={"amount": 2000, "categories": {"Food & Dining": 900}})
    b = client.get(url).json()["budget"]
    assert len(b["categories"]) == 1 and b["unbudgeted"] == [{"category": "Shopping", "spent": 400}]
    client.patch("/api/users/me", json={"notify_budget": False})
    assert client.get("/api/alerts").json() == []
    assert client.delete(url).status_code == 204 and client.get(url).json()["budget"] is None
    assert client.get("/api/budgets/2026-13").status_code == 422


def test_recommendations(client):
    url = f"/api/budgets/{MONTH}"
    assert client.get(url).json()["recommendation"] is None
    income(client, 10000)
    assert client.get(url).json()["recommendation"]["amount"] == pytest.approx(8000, abs=350)
    expense(client, 1210, date=LAST)
    rec = client.get(url).json()["recommendation"]
    assert rec["categories"] == {"Food & Dining": 1250} and "last 1 month" in rec["basis"]


# --- goals ---
def test_goals(client):
    goal = client.post("/api/goals", json={"name": "Laptop", "target_amount": 1000, "target_date": str(add_months(NOW, 4))}).json()
    url = f"/api/goals/{goal['id']}"
    assert client.post(f"{url}/contributions", json={"amount": 100}).status_code == 400  # nothing to save yet
    income(client, 700)
    r = client.post(f"{url}/contributions", json={"amount": 400}).json()
    assert (r["saved"], r["percent"], r["remaining"], r["monthly_needed"]) == (400, 40, 600, 150)
    assert client.post(f"{url}/contributions", json={"amount": 301}).status_code == 400
    assert client.post(f"{url}/contributions", json={"amount": 401, "kind": "withdraw"}).status_code == 400
    assert client.post(f"{url}/contributions", json={"amount": 100, "kind": "withdraw"}).json()["saved"] == 300
    assert client.get("/api/dashboard").json()["totals"] == {"income": 700, "expenses": 0, "savings": 300, "balance": 400}
    assert [c["amount"] for c in client.get(f"{url}/contributions").json()] == [-100, 400]
    assert client.put(url, json={"name": "Phone", "target_amount": 300}).json()["percent"] == 100
    client.delete(url)
    assert client.get("/api/dashboard").json()["totals"]["balance"] == 700


def test_parallel_savings_cannot_overspend(client):
    income(client, 100)
    goal = client.post("/api/goals", json={"name": "Trip", "target_amount": 1000}).json()
    with ThreadPoolExecutor(6) as pool:
        codes = list(pool.map(lambda _: client.post(f"/api/goals/{goal['id']}/contributions", json={"amount": 100}).status_code, range(6)))
    assert sorted(codes) == [201] + [400] * 5


# --- dashboard & reports ---
def test_dashboard_numbers(client):
    income(client, 5000), income(client, 2000, date=LAST)
    expense(client, 1200.10), expense(client, 0.20, category="Education"), expense(client, 300, date=LAST)
    d = client.get("/api/dashboard").json()
    assert d["totals"] == {"income": 7000, "expenses": 1500.3, "savings": 0, "balance": 5499.7}
    assert d["month_totals"]["expenses"] == 1200.3
    assert len(d["series"]) == 6 and d["series"][-2] == {"month": LAST.strftime("%Y-%m"), "income": 2000, "expenses": 300, "savings": 0}
    assert sum(x["amount"] for x in d["daily"]) == pytest.approx(1200.3)
    assert len(d["recent"]) == 3 and "₹5,000" in d["summary"][0]


def test_reports_and_exports(client):
    income(client, 150000)
    expense(client, 99, title="=HYPERLINK(1)", notes="<b>50% & more</b>")
    expense(client, 42, title="Chai <i>& samosa", notes="चाय")
    r = client.get("/api/reports", params={"months": 12}).json()
    assert len(r["series"]) == 12 and r["income_by_source"][0]["amount"] == 150000
    sheet = client.get("/api/reports/csv")
    assert sheet.content.startswith(b"\xef\xbb\xbf") and "'=HYPERLINK(1)" in sheet.text and "चाय" in sheet.text
    pdf = client.get("/api/reports/pdf")
    assert pdf.content.startswith(b"%PDF") and MONTH in pdf.headers["content-disposition"]


def test_empty_reports(client):
    assert client.get("/api/reports/pdf").status_code == 200
    assert client.get("/api/reports/csv").text.count("\n") == 1
    assert client.get("/api/dashboard").json()["summary"] == []


def test_unknown_api_path_is_json_404():
    assert TestClient(app).get("/api/nope").json() == {"detail": "Not found"}
    assert TestClient(app).get("/../.env").text.find("SECRET_KEY") == -1
    assert TestClient(app).get("/%2e%2e/%2e%2e/.env").text.find("SECRET_KEY") == -1


def test_parallel_password_guesses_are_limited(client):
    bad = {"email": "asha@example.com", "password": "wrong"}
    with ThreadPoolExecutor(12) as pool:
        codes = list(pool.map(lambda _: TestClient(app).post("/api/auth/login", json=bad).status_code, range(20)))
    assert set(codes) == {400, 429} and codes.count(400) <= 8


def test_successful_login_clears_failed_attempts(client):
    good, bad = ({"email": "asha@example.com", "password": p} for p in ("sunny-day-42", "wrong"))
    for _ in range(2):
        assert [client.post("/api/auth/login", json=bad).status_code for _ in range(7)] == [400] * 7
        assert client.post("/api/auth/login", json=good).status_code == 200


def test_online_databases_are_always_encrypted():
    url, args = connection_settings("mysql://abc.root:p%40ss@gateway.example.com:4000/test?ssl=x")
    assert url.drivername == "mysql+pymysql" and url.username == "abc.root" and url.password == "p@ss"
    assert args["ssl"].check_hostname and args["ssl"].verify_mode.name == "CERT_REQUIRED"
    assert args["read_timeout"] and "ssl" not in connection_settings("mysql://u:p@127.0.0.1:3307/x")[1]
    assert url.database == "test"
    assert connection_settings("mysql://u:p@gateway.example.com:4000/sys")[0].database == "student_budget"

from pathlib import Path

from fastapi import APIRouter, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.exc import OperationalError

from .config import PROJECT_ROOT
from .routers import auth, budgets, dashboard, expenses, goals, income, recurring, reports, users

app = FastAPI(title="Student Budget Planner API", docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None)

api = APIRouter(prefix="/api")
for module in (auth, users, income, expenses, recurring, budgets, goals, dashboard, reports):
    api.include_router(module.router)


@api.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"], include_in_schema=False)
def unknown_endpoint(path: str):
    raise HTTPException(404, "Not found")


app.include_router(api)


@app.exception_handler(RequestValidationError)
def validation_error(_: Request, error: RequestValidationError):
    """Turn validation errors into one readable message per form field."""
    fields: dict[str, str] = {}
    for item in error.errors():
        location = [str(p) for p in item["loc"] if p not in ("body", "query", "path")]
        message = item["msg"].removeprefix("Value error, ")
        if item["type"] == "string_pattern_mismatch":
            message = "This doesn't look right"
        fields.setdefault(".".join(location) or "form", message)
    return JSONResponse({"detail": next(iter(fields.values()), "Please check the form"), "fields": fields}, 422)


@app.exception_handler(OperationalError)
def database_error(_: Request, error: OperationalError):
    print(f"Database error: {error.orig}")
    return JSONResponse({"detail": "The database isn't responding. Please try again in a moment."}, 503)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "same-origin"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    elif request.url.path.startswith("/assets/"):
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    else:
        response.headers["Cache-Control"] = "no-cache"
    return response


DIST: Path = PROJECT_ROOT / "frontend" / "dist"


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str):
    """Serve the built website. Any address the browser app owns gets index.html."""
    file = (DIST / path).resolve()
    if path and file.is_relative_to(DIST) and file.is_file():
        return FileResponse(file)
    if path.startswith("assets/"):
        raise HTTPException(404)
    if not (DIST / "index.html").is_file():
        raise HTTPException(503, "The website isn't built yet. Run ./start.sh")
    return FileResponse(DIST / "index.html")

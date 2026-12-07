import os
import math
import tomllib
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from .routers import cases, catalog, diagnose, ingest, sandbox, stream

MAX_HTTP_REQUEST_BODY_BYTES = 16 * 1024 * 1024


class RequestBodyTooLarge(Exception):
    pass


class RequestBodyLimitMiddleware:
    """Reject oversized HTTP request bodies before JSON parsing buffers them."""

    def __init__(self, app, max_bytes=MAX_HTTP_REQUEST_BODY_BYTES):
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope.get("method") not in {"POST", "PUT", "PATCH"}:
            await self.app(scope, receive, send)
            return

        headers = {key.lower(): value for key, value in scope.get("headers", [])}
        content_length = headers.get(b"content-length")
        if content_length is not None:
            try:
                declared_length = int(content_length)
            except ValueError:
                declared_length = 0
            if declared_length > self.max_bytes:
                response = JSONResponse(
                    status_code=413,
                    content={"detail": f"Request body exceeds the {self.max_bytes // (1024 * 1024)} MiB limit."},
                )
                await response(scope, receive, send)
                return

        received = 0

        async def limited_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    raise RequestBodyTooLarge
            return message

        try:
            await self.app(scope, limited_receive, send)
        except RequestBodyTooLarge:
            response = JSONResponse(
                status_code=413,
                content={"detail": f"Request body exceeds the {self.max_bytes // (1024 * 1024)} MiB limit."},
            )
            await response(scope, receive, send)

with (Path(__file__).resolve().parents[1] / "pyproject.toml").open("rb") as project_file:
    backend_version = tomllib.load(project_file)["project"]["version"]

app = FastAPI(title="Control OS Studio", version=backend_version)
build_revision = os.getenv("CONTROL_OS_BUILD_REVISION", "unreleased")


@app.middleware("http")
async def identify_engine(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Control-OS-Version"] = app.version
    response.headers["X-Control-OS-Revision"] = build_revision
    return response


def _json_safe(value):
    """Keep validation responses serializable even when input contains NaN/Infinity."""
    if isinstance(value, float) and not math.isfinite(value):
        return repr(value)
    if isinstance(value, dict):
        return {key: _json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(item) for item in value]
    return value


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"detail": _json_safe(jsonable_encoder(exc.errors()))},
    )
allowed_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
test_frontend_origin = os.getenv("CONTROL_OS_FRONTEND_ORIGIN")
if test_frontend_origin:
    allowed_origins.append(test_frontend_origin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
    expose_headers=["X-Control-OS-Version", "X-Control-OS-Revision"],
)
app.add_middleware(RequestBodyLimitMiddleware)
for routes in (catalog, diagnose, sandbox, cases, ingest):
    app.include_router(routes.router, prefix="/api/v1")
app.include_router(stream.router)


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}


@app.get("/api/v1/ready")
def ready():
    from .vault.auth import validate_auth_config
    from .routers.cases import get_vault
    from .routers.ingest import get_connector

    auth_status = validate_auth_config()
    vault_status = get_vault().health_check()
    conn = get_connector()
    return {
        "status": "ready",
        "authority_boundary": "read-only",
        "auth": auth_status,
        "vault": vault_status,
        "connector": {"name": conn.name, "read_only": conn.read_only, "tags": len(conn.list_tags())},
    }

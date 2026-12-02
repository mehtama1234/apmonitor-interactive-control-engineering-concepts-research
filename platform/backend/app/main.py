from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routers import catalog, diagnose, sandbox, stream

app = FastAPI(title="Control OS Studio")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
for routes in (catalog, diagnose, sandbox):
    app.include_router(routes.router, prefix="/api/v1")
app.include_router(stream.router)


@app.get("/api/v1/health")
def health():
    return {"status": "ok"}

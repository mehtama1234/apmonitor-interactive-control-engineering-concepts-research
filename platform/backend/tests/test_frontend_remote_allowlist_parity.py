"""Keep the browser's remote-send allowlist inside the FastAPI request contract."""
import json
import subprocess
from pathlib import Path

from app.main import app


FRONTEND_ROOT = Path(__file__).resolve().parents[2] / "frontend"
ROUTE_PATHS = {
    "rga": "/api/v1/diagnose/rga",
    "lpm": "/api/v1/diagnose/lpm",
    "excitation": "/api/v1/diagnose/excitation",
    "cross-loop": "/api/v1/diagnose/cross-loop",
    "counterfactual": "/api/v1/diagnose/counterfactual",
    "drift": "/api/v1/diagnose/drift",
    "safety-shield": "/api/v1/diagnose/safety-shield",
    "economic-dispatch": "/api/v1/diagnose/economic-dispatch",
}


def _frontend_allowlist():
    script = (
        'import { DIAGNOSIS_REQUEST_FIELD_CONTRACT } from '
        f'"{(FRONTEND_ROOT / "src/lib/api.ts").as_uri()}"; '
        'console.log(JSON.stringify(DIAGNOSIS_REQUEST_FIELD_CONTRACT));'
    )
    result = subprocess.run(
        ["node", "--experimental-strip-types", "--input-type=module", "-e", script],
        check=True,
        capture_output=True,
        text=True,
        cwd=FRONTEND_ROOT,
    )
    return json.loads(result.stdout)


def test_remote_send_allowlist_is_explicit_and_accepted_by_fastapi():
    allowlist = _frontend_allowlist()
    assert set(allowlist) == set(ROUTE_PATHS)
    openapi = app.openapi()

    for route, path in ROUTE_PATHS.items():
        operation = openapi["paths"][path]["post"]
        request_schema = operation["requestBody"]["content"]["application/json"]["schema"]
        model_name = request_schema["$ref"].rsplit("/", 1)[-1]
        model = openapi["components"]["schemas"][model_name]
        props = set(model["properties"])
        allowed = set(allowlist[route]["required"]) | set(allowlist[route].get("optional", []))

        assert allowed <= props, f"{route}: frontend allowlist fields missing from FastAPI: {allowed - props}"
        assert set(allowlist[route]["required"]) <= props
        assert model.get("additionalProperties") is False, f"{route}: FastAPI must reject unknown request fields"

"""Request-schema and kernel-validation contract matrix for diagnosis APIs."""
from copy import deepcopy
import json
import math
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app  # noqa: E402


client = TestClient(app)


def _valid_requests():
    n = 24
    wave = [math.sin(t * 0.31) for t in range(n)]
    baseline = [50.0 + x for x in wave]
    setpoint = [50.0] * n
    target = [60.0 + 0.4 * x for x in wave]
    return {
        "rga": ("/api/v1/diagnose/rga", {"G": [[1.0]], "conversion": 0.5, "next_conversion": 0.4, "feed_step_pct": 5.0}),
        "excitation": ("/api/v1/diagnose/excitation", {"u_series": wave[:8], "y_series": baseline[:8]}),
        "lpm": ("/api/v1/diagnose/lpm", {"u": wave[:8], "y": baseline[:8], "u_min": -1.0, "u_max": 1.0, "disturbance": [0.0] * 8}),
        "cross-loop": (
            "/api/v1/diagnose/cross-loop",
            {"loops": {"A": {"pv": baseline, "sp": setpoint}, "B": {"pv": target, "sp": [60.0] * n}}, "max_lag": 60},
        ),
        "counterfactual": (
            "/api/v1/diagnose/counterfactual",
            {"upstream_pv": baseline, "downstream_pv": target, "downstream_sp": [60.0] * n, "lead_samples": 11, "safety_hi": 95.0, "u_min": 0.0, "u_max": 100.0},
        ),
        "drift": (
            "/api/v1/diagnose/drift",
            {"baseline_pv": baseline[:16], "baseline_sp": setpoint[:16], "current_pv": baseline[:16], "current_sp": setpoint[:16], "baseline_op": [20.0] * 16, "current_op": [22.0] * 16},
        ),
        "economic-dispatch": (
            "/api/v1/diagnose/economic-dispatch",
            {"prices": [18, 24, 75, 40], "soc": 0.5, "reserve": 0.5, "max_move": 0.1, "ramp": 0.05, "contingency_hour": 0, "contingency_draw": 0.2},
        ),
        "safety-shield": (
            "/api/v1/diagnose/safety-shield",
            {"pv": [70.0 + (5.0 if t == 10 else 0.0) for t in range(20)], "sp": [70.0] * 20, "safety_hi": 80.0, "tau": 4.0, "alpha": 0.5, "u_min": 0.0, "u_max": 100.0},
        ),
    }


@pytest.mark.parametrize("name,contract", list(_valid_requests().items()))
def test_each_diagnosis_route_accepts_its_minimum_supported_request(name, contract):
    path, body = contract
    response = client.post(path, json=body)
    assert response.status_code == 200, f"{name}: {response.text}"


@pytest.mark.parametrize("name,contract", list(_valid_requests().items()))
def test_each_diagnosis_route_requires_its_declared_fields(name, contract):
    path, _body = contract
    response = client.post(path, json={})
    assert response.status_code == 422, f"{name}: {response.text}"
    assert any(issue["type"] == "missing" for issue in response.json()["detail"])


@pytest.mark.parametrize("name,contract", list(_valid_requests().items()))
def test_each_diagnosis_route_rejects_unknown_top_level_fields(name, contract):
    path, body = contract
    body = deepcopy(body)
    body["unexpected_field"] = 1
    response = client.post(path, json=body)
    assert response.status_code == 422, f"{name}: {response.text}"
    assert any(issue["type"] == "extra_forbidden" for issue in response.json()["detail"])


def _numeric_leaves(value, path=()):
    if isinstance(value, bool):
        return
    if isinstance(value, (int, float)):
        if path[-1:] not in {("max_lag",), ("lead_samples",), ("contingency_hour",)}:
            yield path
        return
    if isinstance(value, dict):
        for key, child in value.items():
            yield from _numeric_leaves(child, (*path, key))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            yield from _numeric_leaves(child, (*path, index))


def _set_path(value, path, replacement):
    for part in path[:-1]:
        value = value[part]
    value[path[-1]] = replacement


def _finite_field_cases():
    cases = []
    for name, (endpoint, body) in _valid_requests().items():
        for field_path in _numeric_leaves(body):
            cases.append((name, endpoint, body, field_path))
    return cases


@pytest.mark.parametrize("name,endpoint,source,field_path", _finite_field_cases())
def test_every_numeric_request_leaf_rejects_nonfinite_numbers(name, endpoint, source, field_path):
    body = deepcopy(source)
    _set_path(body, field_path, float("nan"))
    response = client.post(endpoint, content=json.dumps(body, allow_nan=True), headers={"Content-Type": "application/json"})
    assert response.status_code == 422, f"{name} {field_path}: {response.text}"
    assert any(issue["type"] == "finite_number" for issue in response.json()["detail"])


@pytest.mark.parametrize(
    "path,body",
    [
        ("/api/v1/diagnose/rga", {"G": [[1, 1], [1, 1]],}),
        ("/api/v1/diagnose/rga", {"G": [[1, 0], [0, 1]], "conversion": 0.5}),
        ("/api/v1/diagnose/excitation", {"u_series": [0] * 8, "y_series": [0] * 7}),
        ("/api/v1/diagnose/lpm", {"u": [0] * 8, "y": [0] * 8, "u_min": 4, "u_max": 4}),
        ("/api/v1/diagnose/lpm", {"u": [40 + t for t in range(8)], "y": [40 + 0.5 * t for t in range(8)], "disturbance": [0] * 7}),
        ("/api/v1/diagnose/cross-loop", {"loops": {"A": {"pv": [0] * 24, "sp": [0] * 24}}, "max_lag": 12}),
        ("/api/v1/diagnose/cross-loop", {"loops": {"A": {"pv": [0] * 24, "sp": [0] * 24}, "B": {"pv": [0] * 24, "sp": [0] * 24}}, "max_lag": 0}),
        ("/api/v1/diagnose/counterfactual", {"upstream_pv": [50] * 24, "downstream_pv": [60] * 24, "downstream_sp": [60] * 24, "lead_samples": 12}),
        ("/api/v1/diagnose/drift", {"baseline_pv": [50] * 16, "baseline_sp": [50] * 16, "current_pv": [50] * 16, "current_sp": [50] * 16}),
        ("/api/v1/diagnose/drift", {"baseline_pv": [40 + math.sin(t) for t in range(16)], "baseline_sp": [40] * 16, "current_pv": [40 + math.sin(t) for t in range(16)], "current_sp": [40] * 16, "baseline_op": [1] * 15, "current_op": [1] * 16}),
        ("/api/v1/diagnose/economic-dispatch", {"prices": [20] * 3}),
        ("/api/v1/diagnose/economic-dispatch", {"prices": [20] * 4, "soc": 0.3, "reserve": 0.5}),
        ("/api/v1/diagnose/economic-dispatch", {"prices": [20] * 4, "contingency_hour": 4}),
        ("/api/v1/diagnose/safety-shield", {"pv": [70] * 20, "sp": [70] * 20, "safety_hi": 80, "alpha": 0}),
        ("/api/v1/diagnose/safety-shield", {"pv": [70] * 19, "sp": [70] * 19, "safety_hi": 80}),
    ],
)
def test_kernel_and_schema_rejections_are_reported_as_http_422(path, body):
    response = client.post(path, json=body)
    assert response.status_code == 422, response.text
    assert response.json()["detail"]


@pytest.mark.parametrize(
    "path,body",
    [
        ("/api/v1/diagnose/rga", {"G": [[1.0, 0.0], [0.0]],}),
        ("/api/v1/diagnose/rga", {"G": [[1.0]], "conversion": 0.5}),
        ("/api/v1/diagnose/excitation", {"u_series": [0.0] * 8, "y_series": [0.0] * 9}),
        # manual_mode must not short-circuit malformed paired evidence.
        ("/api/v1/diagnose/lpm", {"u": [0.0] * 8, "y": [0.0] * 8, "manual": True, "disturbance": [0.0] * 7}),
        ("/api/v1/diagnose/lpm", {"u": [0.0] * 8, "y": [0.0] * 8, "manual": True, "u_min": 10, "u_max": 10}),
        ("/api/v1/diagnose/cross-loop", {"loops": {"A": {"pv": [0.0] * 24, "sp": [0.0] * 23}, "B": {"pv": [0.0] * 24, "sp": [0.0] * 24}}}),
        ("/api/v1/diagnose/cross-loop", {"loops": {"A": {"pv": [0.0] * 24, "sp": [0.0] * 24}, "B": {"pv": [0.0] * 25, "sp": [0.0] * 25}}}),
        ("/api/v1/diagnose/counterfactual", {"upstream_pv": [50.0] * 24, "downstream_pv": [60.0] * 24, "downstream_sp": [60.0] * 23}),
        ("/api/v1/diagnose/counterfactual", {"upstream_pv": [50.0] * 24, "downstream_pv": [60.0] * 24, "downstream_sp": [60.0] * 24, "u_min": 100, "u_max": 0}),
        ("/api/v1/diagnose/drift", {"baseline_pv": [50.0] * 16, "baseline_sp": [50.0] * 15, "current_pv": [50.0] * 16, "current_sp": [50.0] * 16}),
        ("/api/v1/diagnose/drift", {"baseline_pv": [50.0] * 16, "baseline_sp": [50.0] * 16, "current_pv": [50.0] * 16, "current_sp": [50.0] * 16, "baseline_op": [1.0] * 15}),
        ("/api/v1/diagnose/economic-dispatch", {"prices": [20.0] * 4, "contingency_hour": 4}),
        ("/api/v1/diagnose/safety-shield", {"pv": [70.0] * 20, "sp": [70.0] * 19, "safety_hi": 80}),
        ("/api/v1/diagnose/safety-shield", {"pv": [70.0] * 20, "sp": [70.0] * 20, "safety_hi": 80, "u_min": 100, "u_max": 0}),
    ],
)
def test_cross_field_contract_rejections_happen_before_kernel_shortcuts(path, body):
    response = client.post(path, json=body)
    assert response.status_code == 422, response.text
    assert response.json()["detail"]


def test_economic_dispatch_accepts_maximum_72_hour_horizon():
    response = client.post(
        "/api/v1/diagnose/economic-dispatch",
        json={"prices": [20 + (t % 12) for t in range(72)], "soc": 0.5, "reserve": 0.5, "max_move": 0, "ramp": 0, "contingency_hour": 71},
    )
    assert response.status_code == 200, response.text
    assert response.json()["horizon_hours"] == 72


def _sample_array_paths():
    paths = {
        "excitation": [("u_series",), ("y_series",)],
        "lpm": [("u",), ("y",), ("disturbance",)],
        "cross-loop": [("loops", "A", "pv"), ("loops", "A", "sp")],
        "counterfactual": [("upstream_pv",), ("downstream_pv",), ("downstream_sp",)],
        "drift": [("baseline_pv",), ("baseline_sp",), ("current_pv",), ("current_sp",), ("baseline_op",), ("current_op",)],
        "safety-shield": [("pv",), ("sp",)],
        "economic-dispatch": [("prices",)],
    }
    return [
        (name, _valid_requests()[name][0], _valid_requests()[name][1], field_path)
        for name, field_paths in paths.items()
        for field_path in field_paths
    ]


@pytest.mark.parametrize("name,endpoint,source,field_path", _sample_array_paths())
def test_diagnosis_routes_reject_arrays_above_the_shared_sample_bound(name, endpoint, source, field_path):
    body = deepcopy(source)
    _set_path(body, field_path, [0.0] * 30_001)
    response = client.post(endpoint, json=body)
    assert response.status_code == 422, f"{name} {field_path}: {response.text}"
    assert any(issue["type"] == "too_long" for issue in response.json()["detail"])


def test_cross_loop_route_enforces_loop_count_and_compute_budget():
    too_many_loops = {
        "loops": {f"L{index}": {"pv": [float(index)] * 24, "sp": [0.0] * 24} for index in range(17)},
        "max_lag": 12,
    }
    response = client.post("/api/v1/diagnose/cross-loop", json=too_many_loops)
    assert response.status_code == 422
    assert any(issue["type"] == "too_long" for issue in response.json()["detail"])

    compute_heavy = {
        "loops": {
            f"L{index}": {"pv": [float(index)] * 30_000, "sp": [0.0] * 30_000}
            for index in range(5)
        },
        "max_lag": 60,
    }
    response = client.post("/api/v1/diagnose/cross-loop", json=compute_heavy)
    assert response.status_code == 422, response.text
    assert "bounded compute budget" in str(response.json()["detail"])

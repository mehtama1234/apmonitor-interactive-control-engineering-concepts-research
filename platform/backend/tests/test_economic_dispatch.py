import sys
from pathlib import Path
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.main import app


def test_economic_dispatch_prevents_contingency_trip_and_prices_reserve():
    # 24h industrial TOU tariff: cheap overnight, expensive afternoon peak
    prices = [
        25, 22, 20, 18, 18, 20, 28, 35,
        42, 48, 55, 62, 70, 85, 95, 110,
        120, 115, 90, 68, 50, 40, 32, 28,
    ]
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/economic-dispatch", json={
        "prices": prices,
        "soc": 0.5,
        "reserve": 0.25,
        "max_move": 0.1,
        "ramp": 0.05,
        "contingency_draw": 0.20,
    })
    assert resp.status_code == 200
    body = resp.json()
    assert body["unshielded_trip"] is True
    assert body["shielded_trip"] is False
    assert body["shielded_shortfall"] == 0.0
    assert body["unshielded_shortfall"] > 0.0
    assert body["shielded_min_soc"] >= 0.25
    assert body["reserve_insurance_cost"] >= 0.0
    assert len(body["soc_shielded"]) == 24


def test_economic_dispatch_rejects_infeasible_reserve():
    client = TestClient(app)
    resp = client.post("/api/v1/diagnose/economic-dispatch", json={
        "prices": [20, 30, 80, 90, 40, 25],
        "soc": 0.3,
        "reserve": 0.5,
    })
    assert resp.status_code == 422

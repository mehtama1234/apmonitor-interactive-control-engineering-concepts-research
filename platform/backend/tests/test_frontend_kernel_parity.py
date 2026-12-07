import json
import math
import csv
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "platform" / "backend"))

from app.kernel.drift_audit import audit_regime_drift  # noqa: E402
from app.kernel.economic_dispatch import plan_economic_dispatch  # noqa: E402
from app.kernel.layer_a_diagnose import (  # noqa: E402
    analyze_cross_loop_lead_lag,
    compute_rga,
    diagnose_lpm,
    screen_excitation,
)
from app.kernel.remediation import counterfactual_feedforward_replay  # noqa: E402
from app.kernel.safety_audit import audit_safety_shield  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)


def _camel(value):
    if isinstance(value, list):
        return [_camel(item) for item in value]
    if isinstance(value, dict):
        return {
            "".join(part.title() if i else part for i, part in enumerate(key.split("_"))): _camel(item)
            for key, item in value.items()
        }
    return value


def _assert_equivalent(python_value, ts_value, path="result"):
    """Parity rule: exact categorical values; numeric rel_tol=1e-7 or abs_tol=0.003.

    Plain explanation prose is intentionally excluded because punctuation and arrow glyphs differ.
    """
    if isinstance(python_value, dict):
        for key, value in python_value.items():
            if key in {"plain_explanation"}:
                continue  # prose punctuation differs across runtimes; metrics and gate codes are checked.
            camel = _camel({key: value})
            ts_key = next(iter(camel))
            assert ts_key in ts_value, f"{path}.{ts_key} missing from TypeScript output"
            _assert_equivalent(value, ts_value[ts_key], f"{path}.{ts_key}")
    elif isinstance(python_value, list):
        assert len(python_value) == len(ts_value), f"{path} length differs"
        for i, (left, right) in enumerate(zip(python_value, ts_value)):
            _assert_equivalent(left, right, f"{path}[{i}]")
    elif isinstance(python_value, bool) or isinstance(python_value, str) or python_value is None:
        assert python_value == ts_value, f"{path}: {python_value!r} != {ts_value!r}"
    elif isinstance(python_value, (int, float)):
        assert math.isclose(python_value, ts_value, rel_tol=1e-7, abs_tol=0.003), (
            f"{path}: {python_value!r} != {ts_value!r}"
        )


def test_drift_safety_and_dispatch_match_typescript_kernels():
    pv = [70 + (26 * math.sin(math.pi * (t - 10) / 28) if 10 <= t <= 38 else 0) for t in range(60)]
    sp = [70.0] * 60
    prices = [25, 22, 20, 18, 18, 20, 28, 35, 42, 48, 55, 62, 70, 85, 95, 110, 120, 115, 90, 68, 50, 40, 32, 28]
    fixture = {"safety": {"pv": pv, "sp": sp, "safetyHi": 80}, "prices": prices}
    runner = ROOT / "platform" / "frontend" / "tests" / "diagnosis_parity_runner.mjs"
    completed = subprocess.run(
        ["node", "--experimental-strip-types", str(runner)],
        input=json.dumps(fixture),
        capture_output=True,
        check=True,
        text=True,
        cwd=ROOT,
    )
    ts = json.loads(completed.stdout)
    _assert_equivalent({"rga": compute_rga([[1, 2], [2, 1]])["rga"]}, {"rga": ts["rga"]}, "rga")

    _assert_equivalent(
        audit_safety_shield(pv, sp, 80, 4, 0.5),
        {key: value for key, value in ts["safety"].items() if key != "sp"},
        "safety",
    )
    _assert_equivalent(
        plan_economic_dispatch(prices, 0.5, 0.25, 0.1, 0.05, None, 0.2),
        ts["economic"],
        "economic",
    )

    baseline_pv = [50 + 1.1 * math.sin(0.3 * t) for t in range(48)]
    current_pv = [57.5 + 2.4 * math.sin(0.3 * t) for t in range(48)]
    baseline_op = [45 + 2 * math.cos(0.3 * t) for t in range(48)]
    current_op = [64 + 4.5 * math.cos(0.3 * t) for t in range(48)]
    drift = audit_regime_drift(
        baseline_pv, [50] * 48, current_pv, [50] * 48, baseline_op, current_op
    )
    _assert_equivalent(drift, ts["drift"], "drift")

    unit_path = ROOT / "platform" / "frontend" / "public" / "examples" / "loop-doctor" / "unit-multi-loop.csv"
    with unit_path.open(newline="", encoding="utf-8") as source:
        rows = list(csv.DictReader(source))
    by_loop = {}
    order = []
    for row in rows:
        loop, timestamp = row["loop"], row["time"]
        if timestamp not in order:
            order.append(timestamp)
        by_loop.setdefault(loop, {})[timestamp] = {"pv": float(row["pv"]), "sp": float(row["sp"])}
    loop_ids = sorted(by_loop)
    aligned = [time for time in order if all(time in by_loop[loop] for loop in loop_ids)]
    loops = {
        loop: {
            "pv": [by_loop[loop][time]["pv"] for time in aligned],
            "sp": [by_loop[loop][time]["sp"] for time in aligned],
        }
        for loop in loop_ids
    }
    cross = analyze_cross_loop_lead_lag(loops, 12)
    _assert_equivalent({"links": cross["links"]}, {"links": ts["crossLoop"]["links"]}, "crossLoop")

    upstream = loops["PT-101"]["pv"]
    downstream = loops["LC-102"]["pv"]
    downstream_sp = loops["LC-102"]["sp"]
    counterfactual = counterfactual_feedforward_replay(upstream, downstream, downstream_sp, 3)
    _assert_equivalent(
        {
            "lead_samples": counterfactual["lead_samples"],
            "iae_naive": counterfactual["iae_naive"],
            "iae_control_os": counterfactual["iae_control_os"],
            "iae_reduction_pct": counterfactual["iae_reduction_pct"],
            "peak_error_naive": counterfactual["peak_error_naive"],
            "peak_error_control_os": counterfactual["peak_error_control_os"],
            "cbf_interventions": counterfactual["cbf_interventions"],
            "naive_y": counterfactual["naive_y"],
            "control_os_y": counterfactual["control_os_y"],
            "u_nom": counterfactual["u_nom"],
            "u_safe": counterfactual["u_safe"],
        },
        {
            "leadSamples": ts["counterfactual"]["leadSamples"],
            "iaeNaive": ts["counterfactual"]["iaeNaive"],
            "iaeControlOs": ts["counterfactual"]["iaeControlOs"],
            "iaeReductionPct": ts["counterfactual"]["iaeReductionPct"],
            "peakErrorNaive": ts["counterfactual"]["peakNaive"],
            "peakErrorControlOs": ts["counterfactual"]["peakControlOs"],
            "cbfInterventions": ts["counterfactual"]["cbfInterventions"],
            "naiveY": ts["counterfactual"]["naiveY"],
            "controlOsY": ts["counterfactual"]["controlOsY"],
            "uNom": ts["counterfactual"]["uNom"],
            "uSafe": ts["counterfactual"]["uSafe"],
        },
        "counterfactual",
    )

    char_u = [40 + math.sin(i * 0.63) * 8 + (4 if i % 7 == 0 else 0) for i in range(32)]
    char_y = [55 + math.sin((i - 2) * 0.63) * 5 for i in range(32)]
    _assert_equivalent(
        {"classification": diagnose_lpm({"u": char_u, "y": char_y, "manual": False, "u_min": 0, "u_max": 100})},
        ts["lpm"],
        "lpm",
    )
    _assert_equivalent(screen_excitation(char_u, char_y), ts["excitation"], "excitation")


def test_kernel_boundaries_abstentions_and_invalid_inputs_match_typescript():
    """Exercise declared min/max horizons, an abstention, and fail-closed invalid inputs."""
    min_safety_pv = [70 + (5 if t == 10 else 0) for t in range(20)]
    min_safety_sp = [70.0] * 20
    baseline_pv = [50 + 1.1 * math.sin(0.3 * t) for t in range(48)]
    baseline_op = [45 + 2 * math.cos(0.3 * t) for t in range(48)]
    baseline_csv = ["time,pv,sp,op"]
    flat_csv = ["time,pv,sp,op"]
    for t in range(48):
        baseline_csv.append(f"{t},{baseline_pv[t]:.4f},50,{baseline_op[t]:.4f}")
        flat_csv.append(f"{t},50,50,45")
    baseline_csv = "\n".join(baseline_csv)
    flat_csv = "\n".join(flat_csv)

    ambiguous_loops = {"A1": {"pv": [], "sp": []}, "B1": {"pv": [], "sp": []}}
    constant_source_rows = ["time,loop,pv,sp"]
    for t in range(120):
        wave = math.sin(2 * math.pi * t / 30)
        ambiguous_loops["A1"]["pv"].append(50 + wave)
        ambiguous_loops["A1"]["sp"].append(50.0)
        ambiguous_loops["B1"]["pv"].append(80 - 2 * wave)
        ambiguous_loops["B1"]["sp"].append(80.0)
    for t in range(48):
        constant_source_rows.extend((f"{t},A1,50,50", f"{t},B1,{60 + math.sin(t * 0.2):.4f},60"))
    constant_source_csv = "\n".join(constant_source_rows)

    fixture = {"safety": {"pv": [70.0] * 60, "sp": [70.0] * 60, "safetyHi": 80}, "prices": [18, 24, 75, 40]}
    runner = ROOT / "platform" / "frontend" / "tests" / "diagnosis_parity_runner.mjs"
    completed = subprocess.run(
        ["node", "--experimental-strip-types", str(runner)],
        input=json.dumps(fixture), capture_output=True, check=True, text=True, cwd=ROOT,
    )
    ts = json.loads(completed.stdout)["boundary"]

    _assert_equivalent(
        audit_safety_shield(min_safety_pv, min_safety_sp, 80, 4, 0.5),
        {key: value for key, value in ts["safetyAtMinimumSamples"].items() if key != "sp"},
        "safetyAtMinimumSamples",
    )
    with pytest.raises(ValueError):
        audit_safety_shield(min_safety_pv, min_safety_sp, 70, 4, 0.5)
    assert ts["safetyInvalidCeiling"]["ok"] is False

    four_hour = [18, 24, 75, 40]
    seventy_two_hour = [20 + (t % 12) for t in range(72)]
    _assert_equivalent(
        plan_economic_dispatch(four_hour, 0.5, 0.5, 0, 0, 0, 0.2),
        ts["economicMinimumHorizon"],
        "economicMinimumHorizon",
    )
    _assert_equivalent(
        plan_economic_dispatch(seventy_two_hour, 0.5, 0.5, 0, 0, 71, 0.2),
        ts["economicMaximumHorizon"],
        "economicMaximumHorizon",
    )
    with pytest.raises(ValueError):
        plan_economic_dispatch(four_hour, 0.3, 0.5, 0.1, 0.05, None, 0.2)
    assert ts["economicInvalidReserve"]["ok"] is False

    comparable = audit_regime_drift(baseline_pv, [50] * 48, baseline_pv, [50] * 48, baseline_op, baseline_op)
    low_excitation = audit_regime_drift(baseline_pv, [50] * 48, [50.0] * 48, [50] * 48)
    _assert_equivalent(comparable, ts["driftComparable"], "driftComparable")
    _assert_equivalent(low_excitation, ts["driftLowExcitation"], "driftLowExcitation")
    assert ts["driftComparable"]["regimeStatus"] == "healthy_comparable"
    assert ts["driftLowExcitation"]["regimeStatus"] == "low_excitation_unidentifiable"
    assert ts["driftLowExcitation"]["comparable"] is False

    ambiguous = analyze_cross_loop_lead_lag(ambiguous_loops)
    project = lambda links: [{key: link[key] for key in ("source", "target", "relation", "lead_samples", "correlation", "zero_lag_correlation")} for link in links]
    _assert_equivalent({"links": project(ambiguous["links"])}, {"links": ts["crossLoopAmbiguous"]}, "crossLoopAmbiguous")
    assert any(link["relation"] == "ambiguous_common_cycle" and link["lead_samples"] == 0 for link in ambiguous["links"])

    with pytest.raises(ValueError, match="sample_support"):
        counterfactual_feedforward_replay([50.0] * 48, [60 + math.sin(t * 0.2) for t in range(48)], [60.0] * 48, 3)
    assert ts["counterfactualNoSupport"]["ok"] is False
    assert "sample_support" in ts["counterfactualNoSupport"]["reason"].lower()

    _assert_equivalent({"rga": compute_rga([[1, 0], [0, 1]])["rga"]}, {"rga": ts["rgaIdentity"]}, "rgaIdentity")
    with pytest.raises(ValueError, match="ill-conditioned"):
        compute_rga([[1, 1], [1, 1 + 1e-12]])
    assert ts["rgaIllConditioned"]["ok"] is False

    char_u = [40 + math.sin(i * 0.63) * 8 + (4 if i % 7 == 0 else 0) for i in range(32)]
    char_y = [55 + math.sin((i - 2) * 0.63) * 5 for i in range(32)]
    _assert_equivalent(
        {"classification": diagnose_lpm({"u": [100 if i < 8 else 50 for i in range(16)], "y": [50 + i * 0.1 for i in range(16)]})},
        ts["lpmSaturated"],
        "lpmSaturated",
    )
    _assert_equivalent(
        {"classification": diagnose_lpm({"u": [40 + i for i in range(16)], "y": [50 if i < 12 else 55 for i in range(16)]})},
        ts["lpmStiction"],
        "lpmStiction",
    )
    with pytest.raises(ValueError):
        diagnose_lpm({"u": char_u, "y": char_y, "u_min": 100, "u_max": 0})
    assert ts["lpmInvalidBounds"]["ok"] is False

    _assert_equivalent(
        screen_excitation(char_u, [10 + 2 * v for v in char_u]),
        ts["excitationConfounded"],
        "excitationConfounded",
    )
    assert ts["excitationConfounded"]["sampleSupport"] is False
    with pytest.raises(ValueError):
        screen_excitation([1, 2, 3], [1, 2, 3])
    assert ts["excitationTooShort"]["ok"] is False


def test_deterministic_multi_scenario_cohort_matches_typescript_kernels():
    """Exercise the same six diagnosis kernels over a varied, repeatable cohort."""
    cases = []
    expected = []
    for case_index, (count, offset, amplitude, phase) in enumerate(
        ((48, 0.0, 1.0, 0.0), (64, 4.0, 2.5, 0.4), (32, -1.5, 0.6, 1.1))
    ):
        baseline_pv = [50 + 1.1 * math.sin(0.3 * t + phase) for t in range(count)]
        baseline_sp = [50.0] * count
        current_pv = [50 + offset + amplitude * math.sin(0.3 * t + phase) for t in range(count)]
        current_sp = [50.0] * count
        baseline_op = [45 + 2 * math.cos(0.3 * t + phase) for t in range(count)]
        current_op = [45 + (2 + case_index) * math.cos(0.3 * t + phase) + offset for t in range(count)]
        safety_pv = [70 + 2 * math.sin(0.5 * t + phase) + (8 if t == count // 2 and case_index == 1 else 0)
                     for t in range(max(20, count))]
        safety_sp = [70.0] * len(safety_pv)
        prices = [18 + ((t * (case_index + 3)) % 47) for t in range(4 + case_index * 12)]
        loops = {}
        for loop_index, loop_id in enumerate(("A", "B", "C")):
            loops[loop_id] = {
                "pv": [50 + 5 * loop_index + (1 + loop_index * 0.4) * math.sin(0.18 * t + phase - loop_index * 0.35)
                       for t in range(count)],
                "sp": [50 + 5 * loop_index] * count,
            }
        cf_upstream = [40 + 3 * math.sin(0.2 * t + phase) for t in range(count)]
        cf_downstream = [60 + 1.5 * math.sin(0.2 * (t - 3) + phase) for t in range(count)]
        cf_sp = [60.0] * count
        case = {
            "safety": {"pv": safety_pv, "sp": safety_sp, "safetyHi": 78, "tau": 4,
                       "alpha": 0.5, "uMin": 0, "uMax": 100},
            "economic": {"prices": prices, "soc": 0.45 + case_index * 0.1, "reserve": 0.2,
                         "maxMove": 0.12, "ramp": 0.06, "contingencyHour": None, "contingencyDraw": 0.1},
            "drift": {"baselinePv": baseline_pv, "baselineSp": baseline_sp,
                      "currentPv": current_pv, "currentSp": current_sp,
                      "baselineOp": baseline_op, "currentOp": current_op},
            "crossLoop": {"loops": loops, "maxLag": 8},
            "counterfactual": {"source": "A", "target": "B", "upstreamPv": cf_upstream,
                               "upstreamSp": [40.0] * count, "downstreamPv": cf_downstream,
                               "downstreamSp": cf_sp, "leadSamples": 3, "safetyHi": 75},
            "rga": [[1.2 + case_index * 0.1, 0.2], [0.1, 1.1 + case_index * 0.2]],
        }
        cases.append(case)
        expected.append({
            "safety": audit_safety_shield(safety_pv, safety_sp, 78, 4, 0.5, 0, 100),
            "economic": plan_economic_dispatch(prices, case["economic"]["soc"], 0.2, 0.12, 0.06, None, 0.1),
            "drift": audit_regime_drift(baseline_pv, baseline_sp, current_pv, current_sp, baseline_op, current_op),
            "crossLoop": {"links": analyze_cross_loop_lead_lag(loops, 8)["links"]},
            "counterfactual": counterfactual_feedforward_replay(cf_upstream, cf_downstream, cf_sp, 3),
            "rga": compute_rga(case["rga"])["rga"],
        })

    runner = ROOT / "platform" / "frontend" / "tests" / "diagnosis_parity_batch_runner.mjs"
    completed = subprocess.run(
        ["node", "--experimental-strip-types", str(runner)],
        input=json.dumps({"cases": cases}), capture_output=True, check=True, text=True, cwd=ROOT,
    )
    actual = json.loads(completed.stdout)
    assert len(actual) == len(expected)
    for index, (python_result, ts_result) in enumerate(zip(expected, actual)):
        _assert_equivalent({"safety": {key: value for key, value in python_result["safety"].items() if key != "sp"}},
                           {"safety": {key: value for key, value in ts_result["safety"].items() if key != "sp"}},
                           f"scenario[{index}]")
        _assert_equivalent({"economic": python_result["economic"]}, {"economic": ts_result["economic"]}, f"scenario[{index}]")
        _assert_equivalent({"drift": python_result["drift"]}, {"drift": ts_result["drift"]}, f"scenario[{index}]")
        _assert_equivalent({"crossLoop": python_result["crossLoop"]}, {"crossLoop": ts_result["crossLoop"]}, f"scenario[{index}]")
        cf = python_result["counterfactual"]
        ts_cf = ts_result["counterfactual"]
        _assert_equivalent({"counterfactual": {
            "lead_samples": cf["lead_samples"], "iae_naive": cf["iae_naive"],
            "iae_control_os": cf["iae_control_os"], "iae_reduction_pct": cf["iae_reduction_pct"],
            "peak_error_naive": cf["peak_error_naive"], "peak_error_control_os": cf["peak_error_control_os"],
            "cbf_interventions": cf["cbf_interventions"], "naive_y": cf["naive_y"],
            "control_os_y": cf["control_os_y"], "u_nom": cf["u_nom"], "u_safe": cf["u_safe"],
        }}, {"counterfactual": {
            "leadSamples": ts_cf["leadSamples"], "iaeNaive": ts_cf["iaeNaive"],
            "iaeControlOs": ts_cf["iaeControlOs"], "iaeReductionPct": ts_cf["iaeReductionPct"],
            "peakErrorNaive": ts_cf["peakNaive"], "peakErrorControlOs": ts_cf["peakControlOs"],
            "cbfInterventions": ts_cf["cbfInterventions"], "naiveY": ts_cf["naiveY"],
            "controlOsY": ts_cf["controlOsY"], "uNom": ts_cf["uNom"], "uSafe": ts_cf["uSafe"],
        }}, f"scenario[{index}]")
        _assert_equivalent(python_result["rga"], ts_result["rga"], f"scenario[{index}].rga")

        # Exercise the actual FastAPI request models, route adapters, response encoding,
        # and response models against the same offline result for each kernel.
        payloads = {
            "safety": ("safety-shield", {
                "pv": cases[index]["safety"]["pv"], "sp": cases[index]["safety"]["sp"],
                "safety_hi": 78, "tau": 4, "alpha": 0.5, "u_min": 0, "u_max": 100,
            }),
            "economic": ("economic-dispatch", {
                "prices": cases[index]["economic"]["prices"], "soc": cases[index]["economic"]["soc"],
                "reserve": 0.2, "max_move": 0.12, "ramp": 0.06,
                "contingency_hour": None, "contingency_draw": 0.1,
            }),
            "drift": ("drift", {
                "baseline_pv": cases[index]["drift"]["baselinePv"],
                "baseline_sp": cases[index]["drift"]["baselineSp"],
                "current_pv": cases[index]["drift"]["currentPv"],
                "current_sp": cases[index]["drift"]["currentSp"],
                "baseline_op": cases[index]["drift"]["baselineOp"],
                "current_op": cases[index]["drift"]["currentOp"],
            }),
            "crossLoop": ("cross-loop", {
                "loops": cases[index]["crossLoop"]["loops"], "max_lag": 8,
            }),
            "counterfactual": ("counterfactual", {
                "upstream_pv": cases[index]["counterfactual"]["upstreamPv"],
                "downstream_pv": cases[index]["counterfactual"]["downstreamPv"],
                "downstream_sp": cases[index]["counterfactual"]["downstreamSp"],
                "lead_samples": 3, "safety_hi": 75,
            }),
            "rga": ("rga", {"G": cases[index]["rga"]}),
        }
        for kernel, (route, payload) in payloads.items():
            response = client.post(f"/api/v1/diagnose/{route}", json=payload)
            assert response.status_code == 200, f"scenario[{index}].{kernel}: {response.text}"
            api_result = _camel(response.json())
            if kernel == "safety":
                api_result = {key: value for key, value in api_result.items() if key != "sp"}
            elif kernel == "rga":
                _assert_equivalent({"rga": ts_result["rga"]}, {"rga": api_result["rga"]},
                    f"scenario[{index}].api.rga")
                api_expected = compute_rga(cases[index]["rga"])
                _assert_equivalent(api_expected, api_result, f"scenario[{index}].api.rga-response")
                continue
            elif kernel == "counterfactual":
                # Keep only the trace fields consumed by the browser workspace.
                api_fields = {
                    "leadSamples": "leadSamples", "iaeNaive": "iaeNaive",
                    "iaeControlOs": "iaeControlOs", "iaeReductionPct": "iaeReductionPct",
                    "peakNaive": "peakErrorNaive", "peakControlOs": "peakErrorControlOs",
                    "cbfInterventions": "cbfInterventions", "naiveY": "naiveY",
                    "controlOsY": "controlOsY", "uNom": "uNom", "uSafe": "uSafe",
                }
                ts_cf = ts_result["counterfactual"]
                api_result = {"counterfactual": {key: api_result[source] for key, source in api_fields.items()}}
                ts_projection = {"counterfactual": {key: ts_cf[key] for key in api_fields}}
                _assert_equivalent(ts_projection, api_result, f"scenario[{index}].api.counterfactual")
                continue
            expected_api = python_result[kernel]
            if kernel == "safety":
                expected_api = {key: value for key, value in expected_api.items() if key != "sp"}
            _assert_equivalent({kernel: expected_api}, {kernel: api_result},
                f"scenario[{index}].api.{kernel}")

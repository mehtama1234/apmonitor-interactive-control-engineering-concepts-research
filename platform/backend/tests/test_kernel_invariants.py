import pytest
from app.adapters.lab_sandbox_adapter import run
from app.kernel.layer_a_diagnose import compute_rga, screen_pole_delay
from app.kernel.layer_b_optimize import (
    allocate_actuators,
    empc_tariff_plan,
    simc_tune,
    double_ewma_step,
    stanley_steer,
)
from app.kernel.layer_c_shield import (
    cbf_safety_filter,
    external_reset_override,
    split_range_scale,
    iob_asymmetric_guard,
)


@pytest.mark.parametrize(
    ("lab", "check"),
    [
        (
            "lab01",
            lambda m: (
                m["naive_closed_loop_passive_gain"] < 0 < m["step_identified_kp_at_h1"]
            ),
        ),
        ("lab02", lambda m: m["overshoot_reduction_fraction"] > 0.7),
        ("lab03", lambda m: m["iae_reduction_fraction"] > 0.9),
        ("lab04", lambda m: m["with_reset_violation_seconds"] == 0),
        ("lab06", lambda m: m["rga_lambda_11_diagonal"] < 0),
        ("lab10", lambda m: m["throughput_gain_pct"] > 30),
        ("lab12", lambda m: abs(m["double_ewma_mean_bias"]) < 0.02),
        ("lab13", lambda m: m["buffered_shortfall_mwh"] == 0),
        ("lab15", lambda m: m["iob_safe_hypoglycemia_minutes"] == 0),
        (
            "lab16",
            lambda m: (
                not m["stanley_25ms_diverged"]
                and m["stanley_25ms_final_offset_m"] < 0.01
            ),
        ),
    ],
)
def test_verified_invariant(lab, check):
    assert check(run(lab, {})["metrics"])


def test_shield():
    args = (lambda x: 1 - x, lambda _: -1, 1, -1, 1)
    assert cbf_safety_filter(1, 0.5, *args) == (0, True)
    assert cbf_safety_filter(0.5, 0.2, *args) == (0.2, False)
    assert external_reset_override(8, 5, True) == (5, (-3, 0))
    assert split_range_scale(-0.9) == pytest.approx(-0.1)
    assert iob_asymmetric_guard(130, 12, 110) == 0


def test_dispatch_and_allocation():
    plan = empc_tariff_plan([20, 20, 90, 100, 110, 110, 110])
    soc, last = 0.5, 0.0
    for move in plan:
        soc += move
        assert soc >= 0.25 - 1e-8 and abs(move - last) <= 0.05 + 1e-8
        last = move
    assert allocate_actuators([[1, 1]], [1], [0, 0], [0.2, 1]) == pytest.approx(
        [0.2, 0.8]
    )


def test_diagnosis_and_tuning():
    assert compute_rga([[1, 2], [2, 1]])["negative_pairs"] == [[0, 0], [1, 1]]
    assert screen_pole_delay(0.5, 2)["delay_wall"]
    assert simc_tune(2, 10, 1, 1)["kc"] == 2.5
    assert double_ewma_step(0, 0, 1) == (0.3, 0.15)
    assert abs(stanley_steer(1, 0, 25)) < abs(stanley_steer(1, 0, 5))

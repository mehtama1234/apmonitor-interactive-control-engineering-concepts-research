import pytest
from app.kernel.runtime import Runtime


def test_storage_releases_reserve_then_recovers():
    runtime = Runtime("lab13")
    runtime.soc = 0.25
    runtime.inject("generator_trip")
    frames = [runtime.step() for _ in range(20)]
    assert frames[5].state["soc"] == pytest.approx(0.05)
    assert frames[5].os_mode == "SAFE_HOLD"
    assert frames[-1].state["soc"] >= 0.25
    assert all(0 <= f.state["soc"] <= 1 for f in frames)


def test_repeatable_stream_and_command_bounds():
    first, second = Runtime("lab13"), Runtime("lab13")
    for _ in range(100):
        a, b = first.step(), second.step()
        assert a == b
        assert 0.25 - 1e-9 <= a.state["soc"] + 0.1 * a.u_safe <= 1 + 1e-9

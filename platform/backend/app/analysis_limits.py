"""Shared request bounds for diagnosis kernels and their HTTP contracts."""

MAX_DIAGNOSIS_SAMPLES = 30_000
MAX_CROSS_LOOP_COUNT = 16
MAX_CROSS_LOOP_WORK = 50_000_000


def cross_loop_work(loop_count: int, samples: int, max_lag: int) -> int:
    if loop_count < 2 or samples < 1 or max_lag < 1:
        return 0
    lag_count = min(max_lag, samples // 4)
    return loop_count * (loop_count - 1) * samples * (2 * lag_count + 1)


def assert_cross_loop_work(loop_count: int, samples: int, max_lag: int) -> None:
    if cross_loop_work(loop_count, samples, max_lag) > MAX_CROSS_LOOP_WORK:
        raise ValueError(
            "Cross-loop analysis exceeds the bounded compute budget; reduce loops, aligned samples, or maximum lag."
        )

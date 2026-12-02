import importlib.util
import json
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
LABS = {p.stem[:5]: p for p in sorted((ROOT / "labs").glob("lab[0-9][0-9]_*.py"))}
EXPERIMENTS = json.loads(Path(__file__).with_name("experiments.json").read_text())


@cache
def module(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    lab = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(lab)
    return lab


def run(lab_id, params):
    path = LABS.get(lab_id[:5])
    if path is None or lab_id not in (path.stem, path.stem[:5]):
        raise KeyError(lab_id)
    config = EXPERIMENTS[path.stem[:5]]
    key = config["parameter"]
    value = params.get(key, config["default"])
    extra = {}
    if path.stem.startswith("lab04"):
        extra = {
            k: params[k] for k in ("external_reset", "safety_limit") if k in params
        }
        if not 70 <= extra.get("safety_limit", 80) <= 100 or extra.get(
            "external_reset", True
        ) not in (0, 1):
            raise ValueError(
                "Expected safety_limit in [70,100] and a boolean external_reset"
            )
    if (
        params.keys() - {key} - extra.keys()
        or not config["min"] <= value <= config["max"]
    ):
        raise ValueError(f"Expected {key} from {config['min']} through {config['max']}")
    traces = {"naive": [], "control_os": []}
    result = module(path).run_experiment(**{key: value}, **extra, traces=traces)
    baseline, policy = traces.pop("naive"), traces.pop("control_os")
    n = max(len(baseline), len(policy))
    reference = (
        value
        if lab_id[:5] in ("lab10", "lab13")
        else extra.get("safety_limit", config["reference"])
    )
    card = json.loads(
        (ROOT / "mml" / (path.stem[6:].replace("_", "-") + ".json")).read_text(
            encoding="utf-8"
        )
    )
    response = dict(
        lab_id=path.stem,
        topic=result["topic"],
        metrics=result["metrics"],
        fundamental_limit=result["fundamental_limit"],
        plain_explanation=card["layer_1_plain_answer"],
        t=[
            round(
                (j + (1 if config["axis"] not in ("Hour", "Run", "Wafer") else 0))
                * config["dt"],
                6,
            )
            for j in range(n)
        ],
        naive_series=baseline + [None] * (n - len(baseline)),
        control_os_series=policy + [None] * (n - len(policy)),
        limit_line=[reference] * n,
        channels=traces,
        experiment={**config, "value": value},
    )
    response["series"] = {
        "t": response["t"],
        "naive_y": response["naive_series"],
        "os_y": response["control_os_series"],
    }
    response["os_mode"] = "OPTIMIZE"
    return response

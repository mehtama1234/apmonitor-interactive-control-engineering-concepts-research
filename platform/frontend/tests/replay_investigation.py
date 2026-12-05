"""Freeze or verify the first-check comparison without reading contributor diagnoses."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

import numpy as np
from scipy.io import loadmat
from replay_public_cases import HERE, ISDB_SHA, ISDB_URL, fetch

BASELINE = "5b2e16b2f9b0821577a62ccbfd94a6c7f9f6fa87"
REVISED_FREEZE = "e30cb7f"
CHECKLIST = ["Confirm operating mode.", "Compare selected output with measured travel.", "Check upstream onset."]
FROZEN = HERE / "benchmarks/investigation-predictions.json"


def replay(raw, revised_engine=None):
    if hashlib.sha256(raw).hexdigest() != ISDB_SHA:
        raise ValueError("Source archive has changed")
    with ZipFile(io.BytesIO(raw)) as z:
        loops = loadmat(io.BytesIO(z.read("isdb10.mat")), simplify_cells=True)["cdata"]["chemicals"]
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for i in range(16, 26):
            case = loops[f"loop{i}"]
            fields = [k for k in ("t", "SP", "PV", "OP") if k in case]
            with (root / f"F{i:03}.csv").open("w", newline="") as out:
                writer = csv.writer(out)
                writer.writerow(["Time" if k == "t" else k for k in fields])
                writer.writerows(zip(*(np.atleast_1d(case[k]).reshape(-1) for k in fields), strict=True))
        engine_path = "platform/frontend/src/lib/historian.ts"
        old = root / "release.ts"
        old.write_bytes(subprocess.check_output(["git", "show", BASELINE + ":" + engine_path], cwd=HERE))
        revised = revised_engine
        if revised is None:
            revised = root / "revised-freeze.ts"
            revised.write_bytes(subprocess.check_output(["git", "show", REVISED_FREEZE + ":" + engine_path], cwd=HERE))
        def run(engine):
            result = subprocess.check_output(["node", "--experimental-strip-types",
                str(HERE / "replay-event-windows.mjs"), str(engine), str(root), "--first-check"])
            return [r for r in json.loads(result) if r["scope"] == "whole"]
        baseline = run(old)
        current = run(revised)
    comparison = []
    for a, b in zip(baseline, current, strict=True):
        assert (a["id"], a["sha256"]) == (b["id"], b["sha256"])
        comparison.append(dict(id=b["id"], sha256=b["sha256"], baseline=a, revised=b,
                               checklist=CHECKLIST))
    assert len(comparison) == 10
    return comparison


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--freeze", action="store_true")
    args = parser.parse_args()
    results = replay(args.archive.read_bytes() if args.archive else fetch(ISDB_URL, ISDB_SHA))
    if args.freeze:
        with FROZEN.open("x", encoding="utf8") as stream:
            stream.write(json.dumps(results, indent=2) + "\n")
    elif results != json.loads(FROZEN.read_text()):
        raise SystemExit("Predictions differ from the frozen comparison")
    print(f"{len(results)} paired whole-export comparisons")

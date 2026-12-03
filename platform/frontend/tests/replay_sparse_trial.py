"""Reproduce the frozen sparse first-check experiment using the public ISDB ZIP."""
import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

import numpy as np
from scipy.io import loadmat
from replay_public_cases import HERE, ISDB_SHA, ISDB_URL, fetch

BASE = "d785d382eb098419900f42c74770e32b6916032d"
OUTPUT = HERE / "benchmarks/sparse-trial-predictions.json"


def replay(raw):
    if hashlib.sha256(raw).hexdigest() != ISDB_SHA:
        raise ValueError("ISDB archive hash mismatch")
    with ZipFile(io.BytesIO(raw)) as z:
        db = loadmat(io.BytesIO(z.read("isdb10.mat")), simplify_cells=True)["cdata"]
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        engine = root / "baseline.ts"
        engine.write_bytes(subprocess.check_output(["git", "show", BASE + ":platform/frontend/src/lib/historian.ts"], cwd=HERE))
        def write(name, headers, rows):
            with (root / (name + ".csv")).open("w", newline="") as f:
                writer = csv.writer(f)
                writer.writerow(headers)
                writer.writerows(rows)
        errors = []
        for family, indices in [("chemicals", sorted(int(k[4:]) for k in db["chemicals"] if int(k[4:]) >= 26)),
                                ("pulpPapers", range(1, 11))]:
            for i in indices:
                case = db[family]["loop" + str(i)]
                fields = [k for k in ("t", "SP", "PV", "OP") if k in case]
                arrays = [np.atleast_1d(case[k]).reshape(-1) for k in fields]
                lengths = {k: len(v) for k, v in zip(fields, arrays, strict=True)}
                if not lengths or len(set(lengths.values())) != 1:
                    errors.append(dict(id=f"{family}-{i:03}", error="Source channel lengths cannot be aligned", lengths=lengths))
                    continue
                write(f"{family}-{i:03}", ["Time" if k == "t" else k for k in fields],
                      zip(*arrays, strict=True))
        for name in ("external-cycling", "tracking-step", "flat-pv", "gapped-clock"):
            rows = []
            for i in range(480):
                wave = math.sin(2 * math.pi * i / 40)
                sp = 50 + (5 if name == "tracking-step" and i >= 200 else 0)
                t = i + (100 if name == "gapped-clock" and i >= 200 else 0)
                pv = 50 if name == "flat-pv" else sp + wave
                rows.append([t, sp, pv, 45 - 2 * wave])
            write(name, ["Time","SP","PV","OP"], rows)
        predictions = json.loads(subprocess.check_output(["node","--experimental-strip-types",
            str(HERE / "sparse-trial.mjs"),str(engine),str(root)]))
        return sorted(predictions + errors, key=lambda r: r["id"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--freeze", action="store_true")
    args = parser.parse_args()
    results = replay(args.archive.read_bytes() if args.archive else fetch(ISDB_URL, ISDB_SHA))
    if args.freeze:
        with OUTPUT.open("x", encoding="utf8") as out:
            out.write(json.dumps(results, indent=2) + "\n")
    elif results != json.loads(OUTPUT.read_text()):
        raise SystemExit("Predictions differ from freeze")
    print(len(results), "file results")

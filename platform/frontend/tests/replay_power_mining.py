"""Replay the frozen whole-export first checks from the public ISDB power and mining sectors."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

from scipy.io import loadmat
from replay_public_cases import HERE, ISDB_SHA, ISDB_URL, fetch


def predict(raw):
    if hashlib.sha256(raw).hexdigest() != ISDB_SHA:
        raise ValueError("ISDB archive hash mismatch")
    with ZipFile(io.BytesIO(raw)) as archive:
        sectors = loadmat(io.BytesIO(archive.read("isdb10.mat")), simplify_cells=True)["cdata"]
    results = []
    for sector in ("power", "mining"):
        with tempfile.TemporaryDirectory() as tmp:
            for key, record in sectors[sector].items():
                name = f"F{int(key.removeprefix('loop')):03}"
                fields = [k for k in ("t", "SP", "PV", "OP") if k in record]
                with (Path(tmp) / (name + ".csv")).open("w", newline="") as output:
                    writer = csv.writer(output)
                    writer.writerow(["Time" if k == "t" else k for k in fields])
                    writer.writerows(zip(*(record[k].reshape(-1) for k in fields), strict=True))
            data = subprocess.check_output([
                "node", "--experimental-strip-types", str(HERE / "replay-event-windows.mjs"),
                str(HERE.parent / "src/lib/historian.ts"), tmp, "--first-check",
            ])
            results.extend(dict(sector=sector, **r) for r in json.loads(data) if r["scope"] == "whole")
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, help="Use a local copy of the pinned public ZIP")
    parser.add_argument("--freeze", type=Path, help="Create a new prediction file before label review")
    args = parser.parse_args()
    results = predict(args.archive.read_bytes() if args.archive else fetch(ISDB_URL, ISDB_SHA))
    if args.freeze:
        with args.freeze.open("x", encoding="utf-8") as output:
            output.write(json.dumps(results, indent=2) + "\n")
    elif results != json.loads((HERE / "benchmarks/power-mining-predictions.json").read_text()):
        raise SystemExit("Results differ from the frozen predictions")
    print(f"{len(results)} whole-export results")

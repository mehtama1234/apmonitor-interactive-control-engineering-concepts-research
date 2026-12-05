"""Replay the published SACAC and ISDB scorecard using only public inputs."""
import csv
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tempfile
from urllib.request import urlopen
from zipfile import ZipFile

from scipy.io import loadmat


HERE = Path(__file__).resolve().parent
ISDB_URL = "https://sites.ualberta.ca/~bhuang/ISDB.zip"
ISDB_SHA = "3d79af7bc51d4597173771697d85412f658acac95df4c6139ca39eeb6a4a662b"
SCORECARD_SHA256 = {
    "event-window-scorecard.csv": "a4ee066e49faca864821c46cb69b9bdda8f957ddb5175b4d1705f149f8530c0b",
    "metals-scorecard.csv": "94d90a30410ba9f0c04bd279be56da98d0874de19987288d226ccc85c1715cc8",
}
EVENT_RULE_COMMIT = "918c8d3"


def fetch(url, digest):
    with urlopen(url, timeout=90) as response:
        raw = response.read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Published source has changed: {url}")
    return raw


def read_scorecard(path):
    raw = path.read_bytes()
    expected = SCORECARD_SHA256.get(path.name)
    if expected is None or hashlib.sha256(raw).hexdigest() != expected:
        raise ValueError(f"Frozen scorecard changed: {path.name}")
    return list(csv.DictReader(io.StringIO(raw.decode("utf-8"))))


def index_by_identity(rows, identity, cohort, label):
    indexed = {}
    for row in rows:
        key = identity(row)
        if key in indexed:
            raise ValueError(f"Duplicate {cohort} identity in {label}: {key}")
        indexed[key] = row
    return indexed


def main():
    repository = HERE.parents[2]
    current_engine = HERE.parent / "src/lib/historian.ts"
    current_engine_sha = hashlib.sha256(current_engine.read_bytes()).hexdigest()
    scorecard = read_scorecard(HERE / "benchmarks/event-window-scorecard.csv")
    scorecard.extend(read_scorecard(HERE / "benchmarks/metals-scorecard.csv"))
    post_freeze_changes = []
    compared = 0
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        frozen_engine = root / "historian-frozen.ts"
        frozen_engine.write_bytes(subprocess.check_output(
            ["git", "show", f"{EVENT_RULE_COMMIT}:platform/frontend/src/lib/historian.ts"],
            cwd=repository,
        ))
        sacac = root / "SACAC"
        sacac.mkdir()

        def download_export(row):
            raw = fetch(row["source"], row["sha256"])
            (sacac / (row["id"] + ".csv")).write_bytes(raw)

        with ThreadPoolExecutor(max_workers=5) as pool:
            list(pool.map(download_export, (row for row in scorecard
                          if row["cohort"] == "SACAC" and row["scope"] == "whole")))
        with ZipFile(io.BytesIO(fetch(ISDB_URL, ISDB_SHA))) as archive:
            loops = loadmat(io.BytesIO(archive.read("isdb10.mat")), simplify_cells=True)["cdata"]
        for group, family, prefix, ids in [
            ("BAS", "buildings", "H", range(1, 9)),
            ("fresh", "chemicals", "F", range(4, 7)),
            ("paper", "pulpPapers", "F", range(11, 14)),
            ("metals", "metals", "F", range(1, 6)),
        ]:
            folder = root / group
            folder.mkdir()
            for i in ids:
                case = loops[family][f"loop{i}"]
                with (folder / f"{prefix}{i:03}.csv").open("w", newline="") as f:
                    writer = csv.writer(f)
                    writer.writerow(["Time", "SP", "PV", "OP"])
                    writer.writerows(zip(*(case[k].reshape(-1) for k in
                                         ("t", "SP", "PV", "OP")), strict=True))
        for group in ("SACAC", "BAS", "fresh", "paper", "metals"):
            output = subprocess.check_output([
                "node", "--experimental-strip-types", str(HERE / "replay-event-windows.mjs"),
                str(frozen_engine), str(root / group),
            ])
            actual_rows = json.loads(output)
            expected_rows = [r for r in scorecard if r["cohort"] == group]
            identity = lambda row: (row["id"], row["scope"])
            actual = index_by_identity(actual_rows, identity, group, "replay")
            expected = index_by_identity(expected_rows, identity, group, "frozen scorecard")
            if actual.keys() != expected.keys() or not expected:
                raise ValueError(f"Replay differs from frozen {group} results")
            current_output = subprocess.check_output([
                "node", "--experimental-strip-types", str(HERE / "replay-event-windows.mjs"),
                str(current_engine), str(root / group),
            ])
            current_rows = json.loads(current_output)
            current = index_by_identity(current_rows, identity, group, "current-rule replay")
            if current.keys() != expected.keys():
                raise ValueError(f"Current-rule denominator differs from frozen {group} results")
            for key in expected:
                got = actual[key]
                frozen = expected[key]
                if (got["sha256"], got.get("action") or got.get("error")) != (frozen["sha256"], frozen["final_build"]):
                    raise ValueError(f"Replay differs from frozen {group} case {key}")
                latest = current[key]
                if latest["sha256"] != frozen["sha256"]:
                    raise ValueError(f"Current-rule source digest differs from frozen {group} case {key}")
                compared += 1
                current_result = latest.get("action") or latest.get("error") or ""
                if current_result != frozen["final_build"]:
                    post_freeze_changes.append({
                        "cohort": group,
                        "id": key[0],
                        "scope": key[1],
                        "frozen": frozen["final_build"],
                        "current": current_result,
                    })
            print(f"{group}: {len(expected)} matching file/window results at freeze {EVENT_RULE_COMMIT}", flush=True)
    print(json.dumps({
        "classification": "post-freeze current-rule comparison; retrospective, not blind validation",
        "freeze_commit": EVENT_RULE_COMMIT,
        "current_historian_sha256": current_engine_sha,
        "denominator": compared,
        "changed_results": len(post_freeze_changes),
        "changes": post_freeze_changes,
        "interpretation": "Changed checks or import outcomes are disclosed against the frozen outputs; this comparison does not establish first-check usefulness, field benefit, or safety.",
    }, indent=2), flush=True)


if __name__ == "__main__":
    main()

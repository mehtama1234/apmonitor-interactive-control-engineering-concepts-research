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


def fetch(url, digest):
    with urlopen(url, timeout=90) as response:
        raw = response.read()
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Published source has changed: {url}")
    return raw


def main():
    with (HERE / "benchmarks/event-window-scorecard.csv").open(encoding="utf-8") as f:
        scorecard = list(csv.DictReader(f))
    with (HERE / "benchmarks/metals-scorecard.csv").open(encoding="utf-8") as f:
        scorecard.extend(csv.DictReader(f))
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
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
                str(HERE.parent / "src/lib/historian.ts"), str(root / group),
            ])
            actual = {(r["id"], r["scope"]): (r["sha256"], r.get("action") or r.get("error"))
                      for r in json.loads(output)}
            expected = {(r["id"], r["scope"]): (r["sha256"], r["final_build"])
                        for r in scorecard if r["cohort"] == group}
            if actual != expected or not expected:
                raise ValueError(f"Replay differs from frozen {group} results")
            print(f"{group}: {len(expected)} matching file/window results", flush=True)


if __name__ == "__main__":
    main()

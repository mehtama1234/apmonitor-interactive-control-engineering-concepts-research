"""Reveal contributor annotations and audit complete-PV overlap after predictions are committed."""
import argparse
import csv
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile
import hashlib
import numpy as np
from scipy.io import loadmat
from replay_public_cases import HERE, ISDB_SHA, ISDB_URL, fetch

def read_pv(raw):
    text = raw.decode("utf-8-sig")
    header = text.splitlines()[0]
    delimiter = max((";", ",", "\t"), key=header.count)
    reader = csv.DictReader(io.StringIO(text, newline=""), delimiter=delimiter)
    field = next((h for h in reader.fieldnames if h.strip().lower() == "pv"), None)
    if field is None:
        return None
    try:
        return np.array([float(row[field].strip().replace(",", ".")) for row in reader])
    except (TypeError, ValueError, AttributeError):
        return None

def reveal(raw, cached):
    if hashlib.sha256(raw).hexdigest() != ISDB_SHA:
        raise ValueError("ISDB archive hash mismatch")
    with ZipFile(io.BytesIO(raw)) as z:
        db = loadmat(io.BytesIO(z.read("isdb10.mat")), simplify_cells=True)["cdata"]
    known = {}
    with (HERE/"benchmarks/event-window-scorecard.csv").open(encoding="utf8") as f:
        sacac = [r for r in csv.DictReader(f) if r["cohort"] == "SACAC" and r["scope"] == "whole"]
    def extract(r):
        data = (cached/(r["id"]+".csv")).read_bytes() if cached else fetch(r["source"],r["sha256"])
        if hashlib.sha256(data).hexdigest() != r["sha256"]:
            raise ValueError(r["id"] + " hash mismatch")
        return r["id"],read_pv(data)
    with ThreadPoolExecutor(max_workers=5) as pool:
        known.update(pool.map(extract,sacac))
    unavailable = [k for k,v in known.items() if v is None]
    for family in ("buildings","chemicals","pulpPapers","metals","power","mining"):
        for key,case in db[family].items():
            i = int(key[4:])
            if family=="chemicals" and i>=26 or family=="pulpPapers" and i<=10: continue
            if "PV" in case: known[f"{family}-{i:03}"] = np.atleast_1d(case["PV"]).reshape(-1)
    result=[]
    for r in json.loads((HERE/"benchmarks/sparse-trial-predictions.json").read_text()):
        family,_,number=r["id"].partition("-")
        if family not in ("chemicals","pulpPapers"): continue
        case=db[family]["loop"+str(int(number))]
        pv=np.atleast_1d(case["PV"]).reshape(-1) if "PV" in case else None
        matches=[k for k,v in known.items() if pv is not None and v is not None and len(pv)==len(v)
                 and np.allclose(pv,v,equal_nan=True)]
        known[r["id"]]=pv
        result.append(dict(id=r["id"], matches=matches, brief=str(case.get("BriefComments","")),
                       comments=[str(v).strip() for v in np.atleast_1d(case.get("Comments",[])).flat]))
    return dict(sacac_pv_unavailable=unavailable,rows=result)

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive",type=Path)
    parser.add_argument("--sacac-directory",type=Path)
    args=parser.parse_args()
    print(json.dumps(reveal(args.archive.read_bytes() if args.archive else fetch(ISDB_URL,ISDB_SHA),
                            args.sacac_directory)))

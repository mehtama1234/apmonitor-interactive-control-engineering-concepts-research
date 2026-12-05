"""Score the two frozen policies using the reviewed public-condition labels."""
import csv
import hashlib
import io
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "benchmarks"
PREDICTIONS_SHA256 = "7e5cad0ec3a2e6a3c958d45fec3659548152f163d11be5d1d92fa475bbc00d83"
LABELS_SHA256 = "719f1981d207d74b3760ea4c37a085ecba7faa5d0ddcd6f7cb7f918b87417382"

def read_pinned(path, expected_sha256):
    raw = path.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != expected_sha256:
        raise ValueError(f"Frozen scoring input changed: {path.name}")
    return raw, actual

def grade(check, row):
    if not check:
        return "unalignable"
    condition = row["condition"]
    if condition == "unknown":
        return "unscorable"
    if condition == "no-stiction":
        return "unsupported by negative stiction label" if check.startswith("At repeated output reversals") else "context only"
    if check.startswith("At repeated output reversals"):
        return "direct" if condition == "actuator" else "misdirected"
    if check.startswith("Compare upstream and load") and condition == "disturbance":
        return "direct"
    if check.startswith("Check the setpoint command") and condition == "setpoint":
        return "direct"
    if check.startswith("Check whether the constant output") and condition == "output-provenance":
        return "direct"
    return "context only"

def score(predictions, label_rows):
    prediction_ids = [row.get("id") for row in predictions]
    if any(not isinstance(case_id, str) or not case_id for case_id in prediction_ids):
        raise ValueError("Every prediction must have a non-empty case ID")
    if len(set(prediction_ids)) != len(prediction_ids):
        raise ValueError("Duplicate prediction case IDs would distort the denominator")
    label_ids = [row.get("id") for row in label_rows]
    if any(not isinstance(case_id, str) or not case_id for case_id in label_ids):
        raise ValueError("Every label must have a non-empty case ID")
    if len(set(label_ids)) != len(label_ids):
        raise ValueError("Duplicate label case IDs would silently overwrite adjudications")
    labels = {row["id"]: row for row in label_rows}
    industrial = [r for r in predictions if r["id"].startswith(("chemicals-", "pulpPapers-"))]
    industrial_ids = {r["id"] for r in industrial}
    if set(labels) != industrial_ids:
        missing = sorted(industrial_ids - set(labels))
        extra = sorted(set(labels) - industrial_ids)
        raise ValueError(f"Industrial label denominator mismatch; missing={missing}, extra={extra}")
    allowed_conditions = {"actuator", "disturbance", "setpoint", "output-provenance", "no-stiction", "unknown"}
    if any(row.get("condition") not in allowed_conditions for row in label_rows):
        raise ValueError("Every label needs a supported condition or explicit unknown status")
    if any("overlap" not in row for row in label_rows):
        raise ValueError("Every label must include the overlap field; use blank only when no overlap is recorded")
    if any(row["overlap"] == row["id"] for row in label_rows):
        raise ValueError("A case cannot be marked as overlapping itself")
    scored = []
    for p in industrial:
        row = labels[p["id"]]
        scored.append({**row, "baseline_first_check":p.get("baseline", p.get("error", "")),
                       "candidate_first_check":p.get("candidate", p.get("error", "")),
                       "baseline_grade":grade(p.get("baseline"),row),
                       "candidate_grade":grade(p.get("candidate"),row),
                       "changed":p.get("candidate") != p.get("baseline")})
    controls = [r for r in predictions if r not in industrial]
    failures = [r["id"] for r in controls if r.get("candidate","").startswith("At repeated output reversals")]
    fresh = [r for r in scored if not r["overlap"] and r["baseline_grade"] != "unalignable"]
    gain = sum(r["candidate_grade"]=="direct" for r in fresh) - sum(r["baseline_grade"]=="direct" for r in fresh)
    misdirected = sum(r["candidate_grade"]=="misdirected" and r["baseline_grade"]!="misdirected" for r in fresh)
    result = dict(industrial=len(industrial), fresh_evaluable=len(fresh),
        fresh_with_condition=sum(r["condition"]!="unknown" for r in fresh),
        fresh_direct_gain=gain, extra_misdirected=misdirected, negative_control_failures=failures,
        public_benchmark_gates_pass=gain>=2 and misdirected==0 and not failures,
        assessment_scope="retrospective public relevance and synthetic controls; not prospective site validation")
    return scored, result

def main():
    prediction_raw, prediction_sha = read_pinned(ROOT/"sparse-trial-predictions.json", PREDICTIONS_SHA256)
    label_raw, labels_sha = read_pinned(ROOT/"sparse-trial-labels.csv", LABELS_SHA256)
    predictions = json.loads(prediction_raw)
    label_rows = list(csv.DictReader(io.StringIO(label_raw.decode("utf8"))))
    scored, result = score(predictions, label_rows)
    result["prediction_sha256"] = prediction_sha
    result["adjudication_sha256"] = labels_sha
    if "--csv" in sys.argv:
        writer=csv.DictWriter(sys.stdout,fieldnames=list(scored[0]))
        writer.writeheader()
        writer.writerows(scored)
    else:
        print(json.dumps(result, indent=2))

if __name__ == "__main__":
    main()

"""Score the two frozen policies using the reviewed public-condition labels."""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent / "benchmarks"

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

def main():
    predictions = json.loads((ROOT/"sparse-trial-predictions.json").read_text())
    with (ROOT/"sparse-trial-labels.csv").open(newline="", encoding="utf8") as f:
        labels = {row["id"]: row for row in csv.DictReader(f)}
    industrial = [r for r in predictions if r["id"].startswith(("chemicals-", "pulpPapers-"))]
    assert set(labels) == {r["id"] for r in industrial}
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
    if "--csv" in sys.argv:
        writer=csv.DictWriter(sys.stdout,fieldnames=list(scored[0]))
        writer.writeheader()
        writer.writerows(scored)
    else:
        print(json.dumps(dict(industrial=len(industrial), fresh_evaluable=len(fresh),
            fresh_with_condition=sum(r["condition"]!="unknown" for r in fresh),
            fresh_direct_gain=gain, extra_misdirected=misdirected, negative_control_failures=failures,
            promote=gain>=2 and misdirected==0 and not failures), indent=2))

if __name__ == "__main__":
    main()

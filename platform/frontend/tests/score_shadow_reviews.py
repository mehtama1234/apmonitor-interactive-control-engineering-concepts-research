"""Validate and summarize blinded, independently timed shadow-review pairs."""
import argparse
import csv
import datetime as dt
import statistics
import sys

FIELDS = ["case", "reviewer", "arm", "started_at", "submitted_at", "active_seconds",
          "judgment", "evidence_ref", "adjudicator"]
JUDGMENTS = {"useful", "unnecessary", "unsupported", "appropriate abstention", "unresolved"}


def parse_time(value, label):
    try:
        return dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"{label} must be an ISO-8601 timestamp") from exc


def score(rows):
    cases = {}
    exposures = set()
    for line, row in enumerate(rows, 2):
        case, reviewer, arm, started, submitted, seconds, judgment, source, adjudicator = (
            (row.get(k) or "").strip() for k in FIELDS
        )
        if not case or not reviewer or not source or not adjudicator or arm not in {"unaided", "assisted"}:
            raise ValueError(f"Line {line} needs case, reviewer, arm, source and adjudicator")
        start, end = parse_time(started, "started_at"), parse_time(submitted, "submitted_at")
        if end <= start or not seconds.isdecimal() or int(seconds) <= 0:
            raise ValueError(f"Line {line} needs positive elapsed review time")
        if abs((end - start).total_seconds() - int(seconds)) > 2:
            raise ValueError(f"Line {line} active_seconds does not match the timestamps")
        if judgment not in JUDGMENTS:
            raise ValueError(f"Line {line} needs an adjudicated judgment")
        if (case, reviewer) in exposures or arm in cases.setdefault(case, {}):
            raise ValueError(f"Line {line} repeats a reviewer/case exposure or a case/arm")
        exposures.add((case, reviewer))
        if arm in cases.setdefault(case, {}):
            raise ValueError(f"Line {line} repeats an arm for a case")
        cases[case][arm] = (int(seconds), judgment, reviewer)
    incomplete = [case for case, arms in cases.items() if set(arms) != {"unaided", "assisted"}]
    if incomplete:
        raise ValueError("Unpaired cases: " + ", ".join(sorted(incomplete)))
    paired = list(cases.values())
    defensible = {"useful", "appropriate abstention"}
    timed = [c["unaided"][0] - c["assisted"][0] for c in paired
             if all(item[1] in defensible for item in c.values())]
    print(f"Enrolled cases: {len(cases)}; paired: {len(paired)}; pairs with two defensible checks: {len(timed)}")
    for arm in ("unaided", "assisted"):
        print(arm, {j: sum(c[arm][1] == j for c in cases.values())
                    for j in sorted(JUDGMENTS)})
    print("Median paired seconds saved among pairs with two defensible checks:",
        statistics.median(timed) if timed else "unavailable")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_file", nargs="?")
    parser.add_argument("--template", action="store_true")
    args = parser.parse_args()
    if args.template:
        csv.writer(sys.stdout).writerow(FIELDS)
    elif args.csv_file:
        with open(args.csv_file, newline="", encoding="utf-8-sig") as source:
            rows = csv.DictReader(source)
            if rows.fieldnames != FIELDS:
                parser.error("Use the columns produced by --template")
            score(rows)
    else:
        parser.error("Supply a CSV or --template")

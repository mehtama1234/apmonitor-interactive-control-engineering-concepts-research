"""Summarize independently timed, adjudicated pairs from an offline shadow pilot."""
import argparse
import csv
import statistics
import sys

FIELDS = ["case", "reviewer", "arm", "active_seconds", "judgment", "evidence_ref"]
JUDGMENTS = {"useful", "unnecessary", "unsupported", "appropriate abstention", "unresolved"}


def score(rows):
    cases = {}
    exposures = set()
    for line, row in enumerate(rows, 2):
        case, reviewer, arm, seconds, judgment, source = (row[k].strip() for k in FIELDS)
        if not case or not reviewer or not source or arm not in {"unaided", "assisted"}:
            raise ValueError(f"Line {line} needs case, reviewer, arm and source")
        if judgment not in JUDGMENTS or not seconds.isdecimal() or int(seconds) <= 0:
            raise ValueError(f"Line {line} needs an adjudicated judgment and positive active seconds")
        if (case, reviewer) in exposures or arm in cases.setdefault(case, {}):
            raise ValueError(f"Line {line} repeats a reviewer/case exposure or a case/arm")
        exposures.add((case, reviewer))
        cases[case][arm] = (int(seconds), judgment)
    paired = [c for c in cases.values() if len(c) == 2]
    defensible = {"useful", "appropriate abstention"}
    timed = [c["unaided"][0] - c["assisted"][0] for c in paired
             if all(j in defensible for _, j in c.values())]
    print(f"Enrolled cases: {len(cases)}; paired: {len(paired)}; pairs with two defensible checks: {len(timed)}")
    for arm in ("unaided", "assisted"):
        print(arm, {j: sum(c.get(arm, (0, ""))[1] == j for c in cases.values())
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

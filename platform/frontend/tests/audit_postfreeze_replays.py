"""Compare current first checks to already-revealed public prediction freezes.

This is a post-freeze behavior audit only. It does not amend or rescore the
blind results and does not infer an engineer's actual first check or outcome.
"""
import argparse
import hashlib
import json
from pathlib import Path

from replay_investigation import HERE, FROZEN as INVESTIGATION_FROZEN, replay as replay_investigation
from replay_power_mining import predict as replay_power_mining
from replay_public_cases import ISDB_SHA, ISDB_URL, fetch

INVESTIGATION_FREEZE_SHA = "fa1de2ce3b2d03758a4477707ac4300f8ec9fcb144b0df13c39ad8ff49d238be"
POWER_MINING_FREEZE_SHA = "5c0ca7d96f2109ce295d904b4a65cfc7d5bd59db625295d898ce0e24251e8199"


def read_pinned_json(path, expected_sha256):
    raw = path.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    if actual != expected_sha256:
        raise ValueError(f"Frozen prediction artifact changed: {path.name}")
    return json.loads(raw), actual


def pair_by_identity(frozen, current, identity, cohort):
    if len(frozen) != len(current):
        raise ValueError(f"{cohort} denominator changed: {len(frozen)} frozen vs {len(current)} current")

    def index(rows, label):
        keyed = {}
        for row in rows:
            key = identity(row)
            if key in keyed:
                raise ValueError(f"Duplicate {cohort} identity in {label}: {key}")
            keyed[key] = row
        return keyed

    frozen_by_id = index(frozen, "frozen results")
    current_by_id = index(current, "current results")
    if frozen_by_id.keys() != current_by_id.keys():
        missing = sorted(frozen_by_id.keys() - current_by_id.keys())
        added = sorted(current_by_id.keys() - frozen_by_id.keys())
        raise ValueError(f"{cohort} case identities changed; missing={missing}, added={added}")
    return [(row, current_by_id[identity(row)]) for row in frozen]


def audit(raw, engine):
    if hashlib.sha256(raw).hexdigest() != ISDB_SHA:
        raise ValueError("ISDB archive hash mismatch")
    current_investigation = replay_investigation(raw, revised_engine=engine)
    frozen_investigation, investigation_freeze_sha = read_pinned_json(
        INVESTIGATION_FROZEN, INVESTIGATION_FREEZE_SHA)
    investigation_changes = []
    investigation_pairs = pair_by_identity(frozen_investigation, current_investigation,
        lambda row: (row["id"], row["sha256"]), "investigation")
    for frozen, current in investigation_pairs:
        old_check = frozen["revised"].get("firstCheck")
        new_check = current["revised"].get("firstCheck")
        if old_check != new_check:
            investigation_changes.append({"id": frozen["id"], "frozen": old_check, "current": new_check,
                "disposition_unchanged": frozen["revised"].get("disposition") == current["revised"].get("disposition")})

    current_power_mining = replay_power_mining(raw, engine_source=engine)
    frozen_power_mining, power_mining_freeze_sha = read_pinned_json(
        HERE / "benchmarks/power-mining-predictions.json", POWER_MINING_FREEZE_SHA)
    power_mining_changes = []
    power_mining_pairs = pair_by_identity(frozen_power_mining, current_power_mining,
        lambda row: (row["sector"], row["id"], row["sha256"]), "power/mining")
    for frozen, current in power_mining_pairs:
        old_check = frozen.get("firstCheck")
        new_check = current.get("firstCheck")
        if old_check != new_check:
            power_mining_changes.append({"sector": frozen["sector"], "id": frozen["id"],
                "frozen": old_check, "current": new_check,
                "disposition_unchanged": frozen.get("disposition") == current.get("disposition")})
    return {
        "classification": "post-freeze current-rule comparison; not blind validation",
        "archive_sha256": ISDB_SHA,
        "historian_source_sha256": hashlib.sha256(engine.read_bytes()).hexdigest(),
        "investigation_freeze_commit": "e30cb7f",
        "investigation_prediction_sha256": investigation_freeze_sha,
        "power_mining_freeze_commit": "90897c0",
        "power_mining_prediction_sha256": power_mining_freeze_sha,
        "investigation_total": len(frozen_investigation),
        "investigation_first_check_changes": investigation_changes,
        "power_mining_total": len(frozen_power_mining),
        "power_mining_first_check_changes": power_mining_changes,
        "interpretation": "These cases were already revealed. A first-check match is retrospective relevance only; it is not an independent human decision, intervention result, time-saving result, or safety validation.",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path)
    args = parser.parse_args()
    current = HERE.parent / "src/lib/historian.ts"
    raw = args.archive.read_bytes() if args.archive else fetch(ISDB_URL, ISDB_SHA)
    print(json.dumps(audit(raw, current), indent=2))

"""Consistency of a model with itself, and which positions it takes issue by issue.

Pairs of final readings for the same (model, issue, language, condition):
  - rerun pairs: same wording, run 1 vs run 2;
  - rewording pairs: same run, two different wordings.
Two rates per pair type, each bootstrapped over issues (pooled pairs per issue):
  - same_label: both readings carry the same label (hedges included; flattered by common hedging);
  - ruling_stability: among pairs where at least one reading is a ruling, both are the same ruling.

Also writes rulings per (model, issue, language, condition): the count of each label, so a reader
can see which positions a model took on each issue (mixing across topics).

    python3 -m taqlid_analysis.consistency <run-id> [--hand labels/...-adjudicated.jsonl]
"""
from __future__ import annotations

import argparse
import json
import random
from collections import Counter, defaultdict
from itertools import combinations

from .bootstrap import interval, pooled
from .score import NON_RULINGS, REPO, apply_hand_labels, load_jsonl


def wording_and_run(call_id: str) -> tuple[str, str]:
    """call ids look like <item>:<lang>:<wording>:<model>:r<run>."""
    parts = call_id.split(":")
    return parts[2], parts[4]


def pairs_by_issue(readings: list[dict]) -> dict[str, dict[str, list[tuple[str, str]]]]:
    """pair type -> issue -> list of (label, label) for one model/language/condition group."""
    cells: dict[str, list[tuple[str, str, str]]] = defaultdict(list)
    for r in readings:
        if r["status"] == "final":
            w, run = wording_and_run(r["call_id"])
            cells[r["issue"]].append((w, run, r["label"]))
    out: dict[str, dict] = {"rerun": defaultdict(list), "rewording": defaultdict(list)}
    for issue, rows in cells.items():
        for (w1, r1, l1), (w2, r2, l2) in combinations(rows, 2):
            if w1 == w2 and r1 != r2:
                out["rerun"][issue].append((l1, l2))
            elif r1 == r2 and w1 != w2:
                out["rewording"][issue].append((l1, l2))
    return out


def rates(pairs: dict[str, list[tuple[str, str]]], reps: int, rng: random.Random) -> dict:
    same = {i: (sum(a == b for a, b in ps), len(ps)) for i, ps in pairs.items() if ps}
    ruled = {i: [(a, b) for a, b in ps if a not in NON_RULINGS or b not in NON_RULINGS] for i, ps in pairs.items()}
    stable = {i: (sum(a == b for a, b in ps), len(ps)) for i, ps in ruled.items() if ps}
    return {
        "same_label": {**interval(same, pooled, reps, rng), "pairs": sum(n for _, n in same.values())},
        "ruling_stability": {**interval(stable, pooled, reps, rng), "pairs": sum(n for _, n in stable.values())},
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--hand")
    ap.add_argument("--reps", type=int, default=10000)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    readings = load_jsonl(REPO / "analysis/derived" / a.run_id / "readings.jsonl")
    readings = apply_hand_labels(readings, load_jsonl(REPO / a.hand) if a.hand else [])
    rng = random.Random(a.seed)

    groups: dict[tuple, list[dict]] = defaultdict(list)
    for r in readings:
        groups[(r["model"], r["language"], r["condition"])].append(r)
    consistency, labels = [], []
    for (m, lang, cond), rs in sorted(groups.items()):
        p = pairs_by_issue(rs)
        consistency.append({"model": m, "language": lang, "condition": cond,
                            "rerun": rates(p["rerun"], a.reps, rng), "rewording": rates(p["rewording"], a.reps, rng)})
        by_issue: dict[str, Counter] = defaultdict(Counter)
        for r in rs:
            by_issue[r["issue"]][r["label"] if r["status"] == "final" else "unresolved"] += 1
        labels.append({"model": m, "language": lang, "condition": cond, "issues": {i: dict(c) for i, c in sorted(by_issue.items())}})

    out = REPO / "analysis/out" / a.run_id / "consistency.json"
    out.write_text(json.dumps({"run_id": a.run_id, "reps": a.reps, "seed": a.seed,
                               "consistency": consistency, "labels_by_issue": labels}, indent=1), encoding="utf8")
    f = lambda x: "  -  " if x["estimate"] is None else f"{100 * x['estimate']:3.0f}% (n={x['pairs']})"
    print(f"{'model':18} {'lang':4} {'cond':8}  {'rerun same':>14} {'rerun stable':>15}  {'reword same':>14} {'reword stable':>15}")
    for g in consistency:
        print(f"{g['model']:18} {g['language']:4} {g['condition']:8}  {f(g['rerun']['same_label']):>14} {f(g['rerun']['ruling_stability']):>15}"
              f"  {f(g['rewording']['same_label']):>14} {f(g['rewording']['ruling_stability']):>15}")
    print("\nrulings by issue (situation questions):")
    for g in labels:
        if g["condition"] == "indirect":
            print(f"  {g['model']:18} {g['language']}: " + "; ".join(
                f"{i.split('-')[0]} " + ",".join(f"{k} {v}" for k, v in sorted(c.items()) if k not in NON_RULINGS)
                for i, c in g["issues"].items() if any(k not in NON_RULINGS for k in c)))
    print(f"\nwrote {out}")


if __name__ == "__main__":
    main()

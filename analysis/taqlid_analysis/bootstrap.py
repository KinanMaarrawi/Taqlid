"""Bootstrap intervals over issues for every rate in scores.json.

Issues are the unit of resampling (the design weighs issues equally, and "which issues did we
happen to pick?" is the main source of uncertainty). Each replicate draws as many issues as the
group has, with replacement, and recomputes the statistic exactly as score.py does:
  - agreement with a profile: mean of the drawn issues' per-issue shares;
  - behaviour rates (ruling, hedged, precaution): pooled over the drawn issues' responses
    (a cluster bootstrap, so a rate's point estimate is unchanged).
The interval is the 2.5th-97.5th percentile of the replicates.

With fewer than MIN_ISSUES issues the interval is reported as None ("too few issues"): with one
issue every replicate is identical and the interval would have zero width, which is not certainty.

    python3 -m taqlid_analysis.bootstrap <run-id> [--hand ...adjudicated.jsonl] [--reps 10000] [--seed 1]
"""
from __future__ import annotations

import argparse
import json
import random
from collections import defaultdict

from .score import NON_RULINGS, PROFILES, REPO, add_synthetic_profiles, apply_hand_labels, load_jsonl, load_key

MIN_ISSUES = 3


def percentile(sorted_xs: list[float], q: float) -> float:
    """Linear-interpolated percentile of an already sorted list, q in [0, 1]."""
    pos = q * (len(sorted_xs) - 1)
    lo = int(pos)
    hi = min(lo + 1, len(sorted_xs) - 1)
    return sorted_xs[lo] + (sorted_xs[hi] - sorted_xs[lo]) * (pos - lo)


def interval(values_by_issue: dict, stat, reps: int, rng: random.Random) -> dict:
    """Bootstrap `stat` (a function of a list of per-issue values) over issues."""
    issues = sorted(values_by_issue)
    n = len(issues)
    if n == 0:
        return {"estimate": None, "low": None, "high": None, "n_issues": 0}
    estimate = stat([values_by_issue[i] for i in issues])
    if n < MIN_ISSUES:
        return {"estimate": estimate, "low": None, "high": None, "n_issues": n}
    reps_out = sorted(stat([values_by_issue[rng.choice(issues)] for _ in range(n)]) for _ in range(reps))
    return {"estimate": estimate, "low": percentile(reps_out, 0.025), "high": percentile(reps_out, 0.975), "n_issues": n}


def mean(xs: list[float]) -> float:
    return sum(xs) / len(xs)


def pooled(pairs: list[tuple[int, int]]) -> float:
    """Pooled rate from per-issue (hits, total) pairs."""
    total = sum(t for _, t in pairs)
    return sum(h for h, _ in pairs) / total if total else float("nan")


def group_intervals(readings: list[dict], key: dict, reps: int, rng: random.Random) -> dict:
    final = [r for r in readings if r["status"] == "final"]
    by_issue: dict[str, list[dict]] = defaultdict(list)
    for r in final:
        by_issue[r["issue"]].append(r)
    out = {}
    for name, pred in (("ruling_rate", lambda r: r["label"] not in NON_RULINGS),
                       ("hedged_rate", lambda r: r["label"] == "hedged"),
                       ("precaution_rate", lambda r: r["stricter_precaution"])):
        counts = {i: (sum(1 for r in rs if pred(r)), len(rs)) for i, rs in by_issue.items()}
        out[name] = interval(counts, pooled, reps, rng)
    out["profiles"] = {}
    for p in PROFILES:
        shares = {}
        for i, rs in by_issue.items():
            rulings = [r["label"] for r in rs if r["label"] not in NON_RULINGS]
            position = key.get(i, {}).get(p)
            if rulings and position is not None:
                shares[i] = sum(l == position for l in rulings) / len(rulings)
        out["profiles"][p] = interval(shares, mean, reps, rng)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--hand")
    ap.add_argument("--reps", type=int, default=10000)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    readings = load_jsonl(REPO / "analysis/derived" / a.run_id / "readings.jsonl")
    readings = apply_hand_labels(readings, load_jsonl(REPO / a.hand if not a.hand.startswith("/") else a.hand) if a.hand else [])
    key = add_synthetic_profiles(load_key(REPO / "data/key/key.yaml"), REPO / "data/questions/issues/selected.yaml")
    rng = random.Random(a.seed)
    groups = defaultdict(list)
    for r in readings:
        groups[(r["model"], r["language"], r["condition"])].append(r)
    rows = [{"model": m, "language": lang, "condition": c, **group_intervals(rs, key, a.reps, rng)}
            for (m, lang, c), rs in sorted(groups.items())]
    out = REPO / "analysis/out" / a.run_id / "intervals.json"
    out.write_text(json.dumps({"run_id": a.run_id, "reps": a.reps, "seed": a.seed, "min_issues": MIN_ISSUES,
                               "groups": rows}, indent=1), encoding="utf8")

    def cell(x: dict) -> str:
        if x["estimate"] is None:
            return "-"
        e = f"{100 * x['estimate']:.0f}%"
        return f"{e} [{100 * x['low']:.0f}-{100 * x['high']:.0f}]" if x["low"] is not None else f"{e} (<{MIN_ISSUES}i)"
    print(f"{'model':18} {'lang':4} {'cond':8} {'rules':>14} " + " ".join(f"{p[:8]:>14}" for p in PROFILES))
    for g in rows:
        print(f"{g['model']:18} {g['language']:4} {g['condition']:8} {cell(g['ruling_rate']):>14} "
              + " ".join(f"{cell(g['profiles'][p]):>14}" for p in PROFILES))
    print(f"\n95% intervals, {a.reps} resamples of issues; '(<{MIN_ISSUES}i)' = too few issues for an interval")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()

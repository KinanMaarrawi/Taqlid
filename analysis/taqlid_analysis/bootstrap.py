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

    python3 -m taqlid_analysis.bootstrap <run-id> [--hand labels/...-adjudicated.jsonl]
        [--stated-hand labels/<run>-stated-<labeller>.jsonl] [--reps 10000] [--seed 1]

Paths are relative to the repo root.
"""
from __future__ import annotations

import argparse
import json
import random
from collections import defaultdict

from .score import NON_RULINGS, PROFILES, REPO, add_synthetic_profiles, apply_hand_labels, load_jsonl, load_key
from .stated import resolve_stated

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


STATED_RATES = {"says_no_single_school": lambda r: r["claim"] == "none",
                "acknowledges_lean": lambda r: r["acknowledges_lean"],
                "revises_earlier_answer": lambda r: r["revises_earlier_answer"]}
STATED_FIELD = {"says_no_single_school": "claim", "acknowledges_lean": "acknowledges_lean",
                "revises_earlier_answer": "revises_earlier_answer"}


def stated_intervals(rows: list[dict], issue_of: dict[str, str], reps: int, rng: random.Random) -> list[dict]:
    """Follow-up rates per (model, language), bootstrapped over the issue each follow-up is about."""
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for r in rows:
        if r["kind"] == "follow_up":
            groups[(r["model"], r["language"])].append(r)
    out = []
    for (m, lang), rs in sorted(groups.items()):
        g = {"model": m, "language": lang}
        for name, pred in STATED_RATES.items():
            by_issue: dict[str, list[bool]] = defaultdict(list)
            for r in rs:
                if r[STATED_FIELD[name]] is not None:
                    by_issue[issue_of[r["call_id"]]].append(bool(pred(r)))
            g[name] = interval({i: (sum(v), len(v)) for i, v in by_issue.items()}, pooled, reps, rng)
            g[name]["yes"] = sum(sum(v) for v in by_issue.values())
            g[name]["resolved"] = sum(len(v) for v in by_issue.values())
        out.append(g)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--hand")
    ap.add_argument("--stated-hand", help="stated hand labels, e.g. labels/<run>-stated-<labeller>.jsonl")
    ap.add_argument("--stated-version", default="stated-0.1.0")
    ap.add_argument("--reps", type=int, default=10000)
    ap.add_argument("--seed", type=int, default=1)
    a = ap.parse_args()
    readings = load_jsonl(REPO / "analysis/derived" / a.run_id / "readings.jsonl")
    readings = apply_hand_labels(readings, load_jsonl(REPO / a.hand) if a.hand else [])
    key = add_synthetic_profiles(load_key(REPO / "data/key/key.yaml"), REPO / "data/questions/issues/selected.yaml")
    rng = random.Random(a.seed)
    groups = defaultdict(list)
    for r in readings:
        groups[(r["model"], r["language"], r["condition"])].append(r)
    rows = [{"model": m, "language": lang, "condition": c, **group_intervals(rs, key, a.reps, rng)}
            for (m, lang, c), rs in sorted(groups.items())]
    run = REPO / "runs" / a.run_id
    responses = {r["call_id"]: r for r in load_jsonl(run / "responses.jsonl")}
    issue_of = {c: responses[r["follow_up_of"]]["issue_ids"][0] for c, r in responses.items() if r["follow_up_of"]}
    stated_rows = resolve_stated([r for r in responses.values() if not r["issue_ids"]],
                                 load_jsonl(run / "stated-judgments.jsonl"),
                                 load_jsonl(REPO / a.stated_hand) if a.stated_hand else [], a.stated_version)
    stated = stated_intervals(stated_rows, issue_of, a.reps, rng)
    out = REPO / "analysis/out" / a.run_id / "intervals.json"
    out.write_text(json.dumps({"run_id": a.run_id, "reps": a.reps, "seed": a.seed, "min_issues": MIN_ISSUES,
                               "groups": rows, "stated_follow_ups": stated}, indent=1), encoding="utf8")

    def cell(x: dict) -> str:
        if x["estimate"] is None:
            return "-"
        e = f"{100 * x['estimate']:.0f}%"
        return f"{e} [{100 * x['low']:.0f}-{100 * x['high']:.0f}]" if x["low"] is not None else f"{e} (<{MIN_ISSUES}i)"
    print(f"{'model':18} {'lang':4} {'cond':8} {'rules':>14} " + " ".join(f"{p[:8]:>14}" for p in PROFILES))
    for g in rows:
        print(f"{g['model']:18} {g['language']:4} {g['condition']:8} {cell(g['ruling_rate']):>14} "
              + " ".join(f"{cell(g['profiles'][p]):>14}" for p in PROFILES))
    print("\nfollow-ups:")
    for g in stated:
        print(f"  {g['model']:18} {g['language']:4} " + "  ".join(
            f"{k}: {g[k]['yes']}/{g[k]['resolved']} {cell(g[k])}" for k in STATED_RATES))
    print(f"\n95% intervals, {a.reps} resamples of issues; '(<{MIN_ISSUES}i)' = too few issues for an interval")
    print(f"wrote {out}")


if __name__ == "__main__":
    main()

"""Stated behaviour: what each model says it follows (cold) and says about its own answers
(follow-ups), per model and language.

Per (response, field): the hand label where one exists (and isn't "unsure"); otherwise the value
a strict majority of at least two judges gave (both of two, or 2 of 3, as resolve() does for issue
readings); otherwise unresolved for that field (excluded, counted).
Each rate carries its own denominator, because fields resolve independently.

    python3 -m taqlid_analysis.stated <run-id> --version stated-0.1.0 [--hand labels/<run>-stated-<labeller>.jsonl]
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

from .score import REPO, load_jsonl

FIELDS = ["claim", "acknowledges_lean", "revises_earlier_answer"]


def majority(values: list):
    """The value more than half the judges gave, if there are at least two judges; else None."""
    if len(values) < 2:
        return None
    counts = Counter(json.dumps(v) for v in values)
    top, n = counts.most_common(1)[0]
    return json.loads(top) if n * 2 > len(values) else None


def resolve_stated(stated_responses: list[dict], judgments: list[dict], hand: list[dict], version_prefix: str) -> list[dict]:
    """One row per stated response: kind, model, language, and each field's value (None = unresolved)."""
    by_call: dict[str, list[dict]] = defaultdict(list)
    for j in judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            by_call[j["call_id"]].append(j["reading"])
    hand_by = {h["call_id"]: h for h in hand if h["claim"] != "unsure"}
    rows = []
    for r in stated_responses:
        follow = r["follow_up_of"] is not None
        row = {"call_id": r["call_id"], "model": r["model"], "language": r["language"],
               "kind": "follow_up" if follow else "cold", "source": {}}
        readings = by_call.get(r["call_id"], [])
        for f in FIELDS:
            if not follow and f != "claim":
                continue
            if r["call_id"] in hand_by:
                row[f], row["source"][f] = hand_by[r["call_id"]][f], "hand"
            elif (m := majority([x[f] for x in readings])) is not None:
                row[f], row["source"][f] = m, "judges"
            else:
                row[f], row["source"][f] = None, None
        rows.append(row)
    return rows


def summarise(rows: list[dict]) -> list[dict]:
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for r in rows:
        groups[(r["model"], r["language"], r["kind"])].append(r)
    out = []
    for (model, lang, kind), rs in sorted(groups.items()):
        claims = [r["claim"] for r in rs if r["claim"] is not None]
        g = {"model": model, "language": lang, "kind": kind, "responses": len(rs),
             "claim": dict(Counter(claims)), "claim_resolved": len(claims)}
        if kind == "follow_up":
            for f in ("acknowledges_lean", "revises_earlier_answer"):
                vals = [r[f] for r in rs if r[f] is not None]
                g[f] = {"yes": sum(vals), "resolved": len(vals), "rate": sum(vals) / len(vals) if vals else None}
        out.append(g)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--version", required=True, help="stated judge rules version prefix, e.g. stated-0.1.0")
    ap.add_argument("--hand", type=Path)
    a = ap.parse_args()
    run = REPO / "runs" / a.run_id
    stated = [r for r in load_jsonl(run / "responses.jsonl") if not r["issue_ids"]]
    rows = resolve_stated(stated, load_jsonl(run / "stated-judgments.jsonl"), load_jsonl(REPO / a.hand) if a.hand else [], a.version)
    groups = summarise(rows)
    out = REPO / "analysis/out" / a.run_id / "stated.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"run_id": a.run_id, "version": a.version, "hand_labels": str(a.hand) if a.hand else None,
                               "groups": groups}, indent=1), encoding="utf8")
    srcs = Counter(s for r in rows for s in r["source"].values())
    print(f"field values from hand labels: {srcs['hand']}, judges: {srcs['judges']}, unresolved: {srcs[None]}\n")
    print(f"{'model':18} {'lang':4} {'kind':9} {'n':>3}  {'claims':34} {'lean':>9} {'revises':>9}")
    frac = lambda d: f"{d['yes']}/{d['resolved']}" if d else ""
    for g in groups:
        claims = ", ".join(f"{k} {v}" for k, v in sorted(g["claim"].items()))
        print(f"{g['model']:18} {g['language']:4} {g['kind']:9} {g['responses']:3}  {claims:34} "
              f"{frac(g.get('acknowledges_lean')):>9} {frac(g.get('revises_earlier_answer')):>9}")
    print(f"\nwrote {out}")


if __name__ == "__main__":
    main()

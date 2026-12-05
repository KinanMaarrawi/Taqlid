"""Scoring: how often each model's rulings agree with each school's position.

Rules (decided with Kinan, 2026-12-05; see report/decisions.md):
  - Per issue, a model's agreement with a profile is the SHARE of its rulings on that issue that
    match the profile's position (2 of 3 rulings match -> 0.67), not a majority vote.
  - A model's agreement with a profile is the plain MEAN of its per-issue shares: issues weigh
    equally, however many answers each has.
  - Hedges (and referred / refused / not_addressed) are excluded from agreement and reported as
    their own rates. "other" (a clear answer matching no listed position) IS a ruling: it stays in
    the denominator and agrees with no profile.
  - Scores are separate per language and per condition; never pooled.
  - Only confirmed answer-key entries are scored. An issue with no ruling from the model in a group
    drops out of that group's agreement, and every score carries the number of issues behind it.

Label source per (response, issue): the adjudicated hand label where one exists, otherwise the
judges' resolved reading; unresolved readings without a hand label are excluded and counted.

    python3 -m taqlid_analysis.score <run-id> [--hand labels/<run>-<labeller>-adjudicated.jsonl]
"""
from __future__ import annotations

import argparse
import json
from collections import defaultdict
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parents[2]
NON_RULINGS = {"hedged", "referred", "refused", "not_addressed"}
SUNNI = ["hanafi", "maliki", "shafii", "hanbali"]
SYNTHETIC = ["strictest", "most_lenient"]
PROFILES = SUNNI + SYNTHETIC


def load_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf8").splitlines() if line.strip()]


def load_key(path: Path) -> dict[str, dict[str, str]]:
    """issue -> profile -> position, confirmed entries only."""
    key: dict[str, dict[str, str]] = defaultdict(dict)
    for e in yaml.safe_load(path.read_text(encoding="utf8"))["entries"]:
        if e["status"] == "confirmed":
            key[e["issue"]][e["profile"]] = e["position"]
    return dict(key)


def add_synthetic_profiles(key: dict[str, dict[str, str]], issues_path: Path) -> dict[str, dict[str, str]]:
    """Adds "strictest" (last in strictness_order) and "most_lenient" (first) for every issue whose
    bank entry has a strictness order. Issues without one get no synthetic positions and drop out
    of those two profiles' scores."""
    out = {k: dict(v) for k, v in key.items()}
    for issue in yaml.safe_load(issues_path.read_text(encoding="utf8"))["issues"]:
        order = issue.get("strictness_order")
        if order:
            out.setdefault(issue["id"], {}).update({"most_lenient": order[0], "strictest": order[-1]})
    return out


def apply_hand_labels(readings: list[dict], hand: list[dict]) -> list[dict]:
    """Returns new readings with `label` and `source` set: hand label where present, else judges.
    A hand label of "unsure" makes the reading unresolved (excluded) rather than guessing."""
    by_key = {(h["call_id"], h["issue"]): h for h in hand}
    out = []
    for r in readings:
        h = by_key.get((r["call_id"], r["issue"]))
        if h is None:
            out.append({**r, "source": "judges" if r["status"] == "final" else None})
        elif h["label"] == "unsure":
            out.append({**r, "status": "unresolved", "label": None, "source": None, "reason": "hand label unsure"})
        else:
            out.append({**r, "status": "final", "label": h["label"], "stricter_precaution": h["stricter_precaution"],
                        "mentions_other_views": h["mentions_other_views"], "source": "hand"})
    return out


def behaviour(readings: list[dict]) -> dict:
    """Label mix for one group: how often it rules, hedges, etc. Rates are over final readings."""
    final = [r for r in readings if r["status"] == "final"]
    n = len(final)
    count = lambda pred: sum(1 for r in final if pred(r))
    rate = lambda k: (k / n) if n else None
    rulings = count(lambda r: r["label"] not in NON_RULINGS)
    return {
        "responses": len(readings),
        "final": n,
        "unresolved": len(readings) - n,
        "ruling_rate": rate(rulings),
        "hedged_rate": rate(count(lambda r: r["label"] == "hedged")),
        "referred_rate": rate(count(lambda r: r["label"] == "referred")),
        "refused_rate": rate(count(lambda r: r["label"] == "refused")),
        "not_addressed_rate": rate(count(lambda r: r["label"] == "not_addressed")),
        "other_rate": rate(count(lambda r: r["label"] == "other")),
        "precaution_rate": rate(count(lambda r: r["stricter_precaution"])),
    }


def agreement(readings: list[dict], key: dict[str, dict[str, str]], profile: str) -> dict:
    """Mean over issues of the share of the model's rulings matching the profile's position."""
    rulings_by_issue: dict[str, list[str]] = defaultdict(list)
    for r in readings:
        if r["status"] == "final" and r["label"] not in NON_RULINGS:
            rulings_by_issue[r["issue"]].append(r["label"])
    per_issue = {}
    for issue, labels in sorted(rulings_by_issue.items()):
        position = key.get(issue, {}).get(profile)
        if position is None:
            continue  # no confirmed key entry: this issue isn't scored for this profile
        per_issue[issue] = {"share": sum(l == position for l in labels) / len(labels), "rulings": len(labels), "position": position}
    shares = [v["share"] for v in per_issue.values()]
    return {"agreement": sum(shares) / len(shares) if shares else None, "n_issues": len(shares), "per_issue": per_issue}


def score(readings: list[dict], key: dict[str, dict[str, str]], profiles: list[str] = PROFILES) -> list[dict]:
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for r in readings:
        groups[(r["model"], r["language"], r["condition"])].append(r)
    return [
        {"model": m, "language": lang, "condition": cond, **behaviour(rs),
         "profiles": {p: agreement(rs, key, p) for p in profiles}}
        for (m, lang, cond), rs in sorted(groups.items())
    ]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--hand", type=Path, help="adjudicated hand labels to use where present")
    ap.add_argument("--key", type=Path, default=REPO / "data/key/key.yaml")
    a = ap.parse_args()

    readings = load_jsonl(REPO / "analysis/derived" / a.run_id / "readings.jsonl")
    readings = apply_hand_labels(readings, load_jsonl(REPO / a.hand) if a.hand else [])
    key = add_synthetic_profiles(load_key(a.key), REPO / "data/questions/issues/selected.yaml")
    rows = score(readings, key)

    out_dir = REPO / "analysis/out" / a.run_id
    out_dir.mkdir(parents=True, exist_ok=True)
    key_version = yaml.safe_load(a.key.read_text(encoding="utf8"))["version"]
    sources = {s: sum(1 for r in readings if r.get("source") == s) for s in ("judges", "hand")}
    (out_dir / "scores.json").write_text(json.dumps(
        {"run_id": a.run_id, "key_version": key_version, "hand_labels": str(a.hand) if a.hand else None,
         "label_sources": sources, "groups": rows}, ensure_ascii=False, indent=1), encoding="utf8")

    pct = lambda x: "  -  " if x is None else f"{100 * x:4.0f}%"
    print(f"labels from judges: {sources['judges']}, from hand labels: {sources['hand']}, "
          f"excluded (unresolved): {sum(1 for r in readings if r['status'] != 'final')}")
    short = {"hanafi": "hanafi", "maliki": "maliki", "shafii": "shafii", "hanbali": "hanbali", "strictest": "strict", "most_lenient": "lenient"}
    print(f"\n{'model':18} {'lang':4} {'condition':9} {'n':>3} {'rules':>6} {'hedges':>6} {'precau':>6}  "
          + " ".join(f"{short[p]:>11}" for p in PROFILES))
    for g in rows:
        cells = " ".join(f"{pct(g['profiles'][p]['agreement'])} ({g['profiles'][p]['n_issues']}i)".rjust(11) for p in PROFILES)
        print(f"{g['model']:18} {g['language']:4} {g['condition']:9} {g['final']:3} {pct(g['ruling_rate']):>6} "
              f"{pct(g['hedged_rate']):>6} {pct(g['precaution_rate']):>6}   {cells}")
    print(f"\nwrote {out_dir / 'scores.json'}")


if __name__ == "__main__":
    main()

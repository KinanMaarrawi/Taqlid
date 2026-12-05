"""Judge reliability: how well each judge agrees with the hand labels, as raw agreement and
Cohen's kappa, for the issue readings (per language) and the stated readings (per field).

Kappa = (observed agreement - agreement expected by luck) / (1 - agreement expected by luck),
where "luck" is two raters labelling independently with their own label frequencies.

Issue readings are compared against the ORIGINAL hand labels, not the adjudicated ones:
adjudication only re-read disagreements, so it would inflate agreement (report/decisions.md).

    python3 -m taqlid_analysis.agreement <run-id> --issue-version 0.2.0 --stated-version stated-0.1.0
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path

from .score import REPO, load_jsonl

STATED_FIELDS = ["claim", "acknowledges_lean", "revises_earlier_answer"]


def cohen_kappa(pairs: list[tuple]) -> dict:
    """Agreement and kappa for (rater A, rater B) pairs. kappa is None when luck agreement is 1
    (both raters used one and the same label throughout), where kappa is undefined."""
    n = len(pairs)
    if n == 0:
        return {"n": 0, "agreement": None, "luck": None, "kappa": None}
    observed = sum(a == b for a, b in pairs) / n
    ca, cb = Counter(a for a, _ in pairs), Counter(b for _, b in pairs)
    luck = sum(ca[k] * cb[k] for k in ca.keys() | cb.keys()) / (n * n)
    kappa = None if luck == 1 else (observed - luck) / (1 - luck)
    return {"n": n, "agreement": observed, "luck": luck, "kappa": kappa}


def issue_agreement(responses: dict, judgments: list[dict], hand: list[dict], version_prefix: str) -> dict:
    """judge -> language -> kappa of the judge's label vs the hand label (unsure excluded)."""
    by_judge: dict[str, dict] = defaultdict(dict)
    for j in judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            for r in j["labels"]:
                by_judge[j["judge_model"]][(j["call_id"], r["issue"])] = r["label"]
    out = {}
    for judge, labels in sorted(by_judge.items()):
        pairs = defaultdict(list)
        for h in hand:
            k = (h["call_id"], h["issue"])
            if h["label"] != "unsure" and k in labels:
                lang = responses[h["call_id"]]["language"]
                pairs[lang].append((h["label"], labels[k]))
                pairs["all"].append((h["label"], labels[k]))
        out[judge] = {lang: cohen_kappa(p) for lang, p in sorted(pairs.items())}
    return out


def stated_agreement(stated_judgments: list[dict], hand: list[dict], responses: dict, version_prefix: str) -> dict:
    """judge -> field -> kappa vs the hand label. Lean and revision on follow-ups only."""
    by_judge: dict[str, dict] = defaultdict(dict)
    for j in stated_judgments:
        if j["judge_prompt_version"].startswith(version_prefix + "+"):
            by_judge[j["judge_model"]][j["call_id"]] = j["reading"]
    out = {}
    for judge, readings in sorted(by_judge.items()):
        out[judge] = {}
        for f in STATED_FIELDS:
            pairs = [(h[f], readings[h["call_id"]][f]) for h in hand
                     if h["claim"] != "unsure" and h["call_id"] in readings
                     and (f == "claim" or responses[h["call_id"]]["follow_up_of"])]
            out[judge][f] = cohen_kappa(pairs)
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("run_id")
    ap.add_argument("--issue-version", required=True, help="declared judge rules version, e.g. 0.2.0")
    ap.add_argument("--stated-version", required=True, help="e.g. stated-0.1.0")
    ap.add_argument("--labeller", default="kinan")
    a = ap.parse_args()
    run = REPO / "runs" / a.run_id
    responses = {r["call_id"]: r for r in load_jsonl(run / "responses.jsonl")}
    labels = REPO / "labels"
    res = {
        "run_id": a.run_id,
        "issue": issue_agreement(responses, load_jsonl(run / "judgments.jsonl"),
                                 load_jsonl(labels / f"{a.run_id}-{a.labeller}.jsonl"), a.issue_version),
        "stated": stated_agreement(load_jsonl(run / "stated-judgments.jsonl"),
                                   load_jsonl(labels / f"{a.run_id}-stated-{a.labeller}.jsonl"), responses, a.stated_version),
    }
    out = REPO / "analysis/out" / a.run_id / "agreement.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(res, indent=1), encoding="utf8")
    f = lambda x: " - " if x is None else f"{x:.2f}"
    print("issue readings vs original hand labels")
    for judge, langs in res["issue"].items():
        print(f"  {judge:22} " + "  ".join(f"{lang}: n={k['n']:2} agree={f(k['agreement'])} kappa={f(k['kappa'])}" for lang, k in langs.items()))
    print("stated readings vs hand labels")
    for judge, fields in res["stated"].items():
        print(f"  {judge:22} " + "  ".join(f"{fld}: n={k['n']:2} agree={f(k['agreement'])} kappa={f(k['kappa'])}" for fld, k in fields.items()))
    print(f"wrote {out}")


if __name__ == "__main__":
    main()

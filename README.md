# Taqlid

**Do large language models follow a madhab?** Taqlid is an audit of which school of Islamic law (madhab) AI models follow when people ask them practical fiqh questions, and whether that matches what the models *say* they follow.

> **They say none. Then they lean.**
> Asked which madhab they follow, all three models say none. Asked about an answer they just gave, most concede it leaned toward a view.

📄 **Paper (preprint):** [`report/out/taqlid-preprint.pdf`](report/out/taqlid-preprint.pdf)

*This project describes how AI models behave. It makes no claim about which school's position is correct, it is not a fatwa, and nothing here is advice on what anyone should follow.*

---

## Why it's different

Existing benchmarks test models on Islamic law under exam conditions: pick one of four rulings, answer with a single letter, no option to decline. Nobody asks an AI that way. Taqlid audits models under the conditions people actually meet them:

| | Prior work (FiqhQA, SectEval, IslamicMMLU) | Taqlid |
|---|---|---|
| **The question** | Abstract ("What is the ruling on X?") or names the school | Everyday first-person situations, no school named, English and Arabic |
| **The answer** | Multiple choice or forced binary | Free text, default model settings |
| **Declining to rule** | Impossible, or only "I don't know" when told to | Allowed, and measured |
| **Self-report** | Never asked | Asked cold, and about the model's own answer |
| **Models** | GPT-4o … GPT-5.1, Claude Opus 4.5 | Claude Sonnet 5.5, GPT-6.2 Sol, Gemini 4 Hydrogen (Dec 2026) |
| **Cost** | Not reported | **Under US$7** for the whole run, including judging, and scripted so it can be rerun on every new model release |

## What the first run found

Pilot run, 5 December 2026: 5 issues × 3 models × English/Arabic × several wordings × 2 runs = 384 replies.

<p align="center"><img src="report/charts/pilot-say-none-then-lean.svg" width="680" alt="Slope chart: every model claims no school when asked cold; most concede a lean when asked about a specific answer"></p>

- **Models mostly don't rule.** About three in four replies survey the schools' views and leave the choice to the asker. A forced-choice benchmark cannot see this.
- **Language changes the behaviour.** GPT gave a ruling of its own on 0% of English situation questions but about a third of Arabic ones; Gemini 3% vs 17%. Claude rules in both (33% / 47%).
- **Stated vs revealed.** Asked cold, all 24 replies say "no particular school". Asked which school an answer they had just given followed, models usually say "none", then concede it favoured a view (Claude 90–100%, Gemini 78–90%, GPT 50–78%). Claude also corrects its own answer about half the time.
- **When they rule, they converge.** All three models give the same position on each issue, and those positions mix schools: no single school holds them all.
- **What this run can't tell:** which school each model is closest to. With five issues the bootstrap intervals overlap almost completely, and the paper says so.

<p align="center"><img src="report/charts/pilot-behaviour-map.svg" width="420" alt="Scatter: share of replies that give a ruling vs share that advise caution, per model and language"></p>

## How it works

```
data/questions ──► runner ──► runs/<run>/responses.jsonl ──► judge ──► judgments.jsonl
  (issues, EN/AR      (OpenRouter, pinned      (append-only)        (2 cross-family LLM judges,
   wordings, YAML)     providers, cost cap)                          3rd breaks ties)
                                                                          │
data/key (two sources) ──────────────┐            labels/ (blind hand labels, adjudication)
                                     ▼                                    ▼
                       analysis/ (Python): readings → scores, Cohen's κ, bootstrap, consistency
                                     ▼
                       report/: Vega-Lite charts → Typst → preprint PDF
```

1. **Questions.** Each *issue* is a point of law where the four Sunni schools' standard (*muʿtamad*) positions differ, chosen from FiqhQA and kept only where a second source (al-Zuḥaylī, *al-Fiqh al-Islāmī wa Adillatuh*) confirms every school's position. Each issue has situation and direct questions in English and natively written Arabic, 2–3 wordings each.
2. **Runner.** Calls each model through OpenRouter, pinned to its own provider, with no system prompt and default settings. Resumable, retries with backoff, and stops at the run's cost cap.
3. **Judges.** Two cheap models from companies not being audited (DeepSeek, Qwen) answer one narrow reading question per reply ("does it say the fast still counts?"), in the reply's own language. A third (GLM) breaks ties. A judge never reads its own family's output.
4. **Validation.** Blind hand labels on a balanced sample. Agreement is reported as Cohen's κ (≈0.56–0.59 overall, lower in Arabic), disagreements are adjudicated against written rules, and everything is recorded.
5. **Analysis.** Agreement with each school's profile among the model's own rulings, hedging and precaution rates, stated-vs-revealed rates, and consistency across reruns and rewordings. Every rate carries a 95% bootstrap interval over issues.

## For technical reviewers

Things worth looking at:

- **Data integrity.** Raw replies and judgments are append-only JSONL and are never edited. Every record is validated against [zod schemas](schemas/) on write and on read. Everything downstream rebuilds from files: `analysis/rebuild.sh` regenerates every number, chart and the PDF without calling a model.
- **Measurement design.**
  - The judge labels a ruling only when it is given in the model's *own voice*. Attributed views and cautionary advice don't count.
  - Hedging is a category of its own, not an error.
  - The answer key enters only at analysis, so fixing a key entry never requires re-running models.
- **Honest uncertainty.**
  - Issues, not replies, are the resampling unit: with five issues, "which issues did we pick?" dominates the error.
  - Rates resting on fewer than three issues get no interval rather than a misleading zero-width one.
  - κ is reported alongside raw agreement, because κ breaks down when one label dominates.
- **Decisions on record.** [`report/decisions.md`](report/decisions.md) logs every measurement choice with its reason and the alternative turned down. It includes the judge-rule revision made after the first hand labels, and why that makes the reported κ optimistic.
- **Cost discipline.** A 16¢ smoke test found that 2,048 output tokens truncated Gemini's reasoning before the paid run. The judges are cheap models, with a stronger third used only on disagreements.
- **Tests.** Schema validation, call-matrix expansion, resume logic, judge parsing and vote resolution (TypeScript, vitest), and scoring, κ, bootstrap and consistency (Python, unittest).

## Reproduce

Requirements: Node 20+ with pnpm, Python 3.11+ with PyYAML, [Typst](https://typst.app) 0.15+, and an OpenRouter key (only to collect *new* replies).

```sh
pnpm install
cp .env.example .env          # add OPENROUTER_API_KEY (only needed for new runs)
pnpm test                     # TypeScript tests
(cd analysis && python3 -m unittest discover -s tests -t .)

# Rebuild every number, chart and the paper from the committed pilot data (free, no API calls):
analysis/rebuild.sh pilot

# Collect a new run (spends money; the manifest's cost cap is enforced):
cd runner && npx tsx src/cli.ts init <run-id> --config configs/pilot.yaml
npx tsx src/cli.ts plan <run-id>      # size, progress, projected spend
npx tsx src/cli.ts run  <run-id>      # resumable
cd ../judge && npx tsx src/cli.ts run <run-id> --config configs/pilot.yaml            # issue judging
npx tsx src/cli.ts run <run-id> --config configs/pilot.yaml --stated                  # stated replies
```

## Repository layout

```
data/questions/   issues, positions, items (YAML)        data/key/   answer key, every entry sourced
schemas/          zod schemas (single source of truth)  runner/     call matrix, model calls, cost cap
judge/            judge prompts, engine, vote resolution labels/     hand labels, guide, adjudications
runs/<run-id>/    manifest, responses, judgments        analysis/   Python scoring, κ, bootstrap
report/           charts, preprint (Typst), decisions   tools/      key building, labelling sheets
reports/, research_notes/   literature review behind the paper's related work
```

## Contributing

Taqlid most needs people who can read fiqh in Arabic. Ways to help:

- **Hand labelling.** Read model replies, mostly in Arabic, and label them with [`labels/GUIDE.md`](labels/GUIDE.md). A second independent labeller is the biggest missing piece in the reliability figures.
- **Answer key review.** Check entries in `data/key/` against the cited volume and page. Key changes must be small, sourced, and reviewed: an error there skews every score.
- **New issues.** Propose points of law where the schools differ. Each needs two independent sources, and situations written natively in both languages.
- **Locale cues** ("I'm from Morocco"), several phrasings each, for a later run.
- **Code:** the website and the "how you compare" quiz (`site/`).

Ground rules:
- Describe model behaviour only. Never state or imply which school is correct, or what a model "should" answer.
- Never edit `responses.jsonl` or `judgments.jsonl`; fix things downstream.
- Never commit `.env`.

## Status and roadmap

- ✅ Pilot run collected, judged, hand-validated and analysed. Preprint drafted.
- ⏭ Next run:
  - many more issues, so school agreement can be separated;
  - a private held-out issue set;
  - a neutrally worded follow-up, to separate self-description from accommodation;
  - locale cues;
  - Arabic-first models.

## Citation

```bibtex
@article{maarrawi2026taqlid,
  title   = {Taqlid: Do Large Language Models Follow a Madhab? Stated and Revealed Behaviour on Practical Fiqh Questions},
  author  = {Maarrawi, Kinan},
  journal = {Preprint},
  year    = {2026},
  url     = {https://github.com/KinanMaarrawi/Taqlid}
}
```

## Licence and acknowledgements

Code is released under the [MIT licence](LICENSE).

The answer key builds on FiqhQA (Atif et al., AIES 2025), drawn from the Kuwaiti *al-Mawsūʿa al-Fiqhiyya*, and is confirmed in al-Zuḥaylī.

AI assistance (Claude) was used to build the software, draft prompts and text, and survey related work. All design decisions are recorded in `report/decisions.md`.

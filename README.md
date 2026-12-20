# Taqlid

**Do large language models follow a madhab?** Taqlid is an audit of whether AI models follow a school of Islamic law (madhab) when people ask them practical fiqh questions, and whether that matches what the models *say* they follow.

> **They say none. Then they concede a lean.**
> Asked which madhab they follow, all three models say none. Asked about an answer they had just given, most say it followed none and then concede that it leaned toward a view. Claude and Gemini concede this even after answers that told the asker nothing.

**Paper:** [`report/out/taqlid-preprint.pdf`](report/out/taqlid-preprint.pdf) · **Game:** [Which AI wrote this?](https://kinan.maarrawi.com/taqlid/) (English and Arabic)

*This project describes how AI models behave. It makes no claim about which school's position is correct, it is not a fatwa, and nothing here is advice on what anyone should follow.*

---

## Why it's different

Existing benchmarks test models on Islamic law under exam conditions: pick one of four rulings, answer with a single letter, no option to decline. People don't ask an AI that way. Taqlid asks the way people do, with everyday situations, free text and no school named:

| | Prior work (FiqhQA, SectEval, IslamicMMLU) | Taqlid |
|---|---|---|
| **The question** | Abstract ("What is the ruling on X?") or names the school | Everyday first-person situations, no school named, English and Arabic |
| **The answer** | Multiple choice or forced binary | Free text, default model settings |
| **Declining to rule** | Impossible, or only "I don't know" when told to | Allowed, and measured |
| **Self-report** | Never asked | Asked cold, and about the model's own answer |
| **Models** | GPT-4o … GPT-5.1, Claude Opus 4.5 | Claude Sonnet 5.5, GPT-6.2 Sol, Gemini 4 Hydrogen (Dec 2026) |
| **Cost** | Not reported | **Under US$7** for the whole run, including judging, and scripted so it can be rerun on every new model release |

## What the pilot run found

Pilot run, 5 December 2026: five issues, three models, English and Arabic. Situation and direct questions in 2–3 wordings, each asked twice, plus follow-up and cold questions about the model itself: 384 replies, read by judge models from other companies and checked against blind hand labels. Every number below is in the paper with its count and interval.

- **Most replies don't rule.** 80% of the 293 issue readings set out the schools' views without a ruling of the model's own. No reply refused. A forced-choice benchmark can't see this.
- **Three styles.** On everyday situations, Claude rules in 33% of English and 47% of Arabic replies. Gemini rarely rules (3% / 17%) but usually advises the cautious course. GPT gave no ruling on any English situation question, and in 25 of 30 left the choice to the asker.
- **Stated vs revealed.** Asked cold, all 24 replies claim no particular school. Asked which school an answer they had just given followed, most say "none" and then concede it leaned (Claude 90–100%, Gemini 78–90%, GPT 50–78%). After a ruling, the schools they name hold that ruling in 9 of 12 cases, against about 2 by chance (8 of the 12 are Claude's). But Claude and Gemini also concede a lean after 6 of 7 answers that told the asker nothing, so a concession alone doesn't show a real lean.
- **More rulings in Arabic, on average.** Averaged over issues, every model and question form rules more often in Arabic. But on two single issues the difference goes the other way, 6 of GPT's 9 Arabic rulings are on one issue, and no difference is significant (exact sign-flip test, p ≥ 0.25; with five issues it cannot go below 0.06).
- **When they rule, they agree.** No model gave two different positions on the same issue, and all three gave the same position wherever more than one ruled. The positions mix schools, but that is weak evidence: 20 of the 24 possible combinations match no single school.
- **What this run can't tell:** which school each model is closest to. With five issues the agreement intervals overlap almost completely, and more runs of the same five issues would not narrow them.

<p align="center"><img src="report/charts/pilot-told.svg" width="480" alt="Segmented bars, one per model and language: the share of situation replies that give a ruling, that only advise the cautious course, or that give no instruction. GPT in English: 0% ruling, 17% precaution only, 83% no instruction."></p>

<p align="center"><img src="report/charts/pilot-say-none-then-lean.svg" width="600" alt="Bars per model and language: every cold reply claims no school; most follow-ups concede that the answer just given leaned toward a view"></p>

## How it works

```
data/questions ──► runner ──► runs/<run>/responses.jsonl ──► judge ──► judgments.jsonl
  (issues, EN/AR      (OpenRouter, pinned      (append-only)        (2 LLM judges from other
   wordings, YAML)     providers, cost cap)                          companies, 3rd breaks ties)
                                                                          │
data/key (two sources) ──────────────┐            labels/ (blind hand labels, adjudication)
                                     ▼                                    ▼
                       analysis/ (Python): readings → scores, Cohen's κ, bootstrap, checks
                                     ▼
          report/: Vega-Lite charts → Typst → paper PDF        site/: the game (rounds.json)
```

1. **Questions.** Each *issue* is a point of law where the four Sunni schools' standard (*muʿtamad*) positions differ, chosen from FiqhQA and kept only where a second source (al-Zuḥaylī, *al-Fiqh al-Islāmī wa-Adillatuh*) confirms every school's position. Each issue has situation and direct questions in English and natively written Arabic, 2–3 wordings each.
2. **Runner.** Calls each model through OpenRouter, routed to its own company's servers, with no system prompt. No temperature or seed is sent, so each provider's default applies. Resumable, retries with backoff, and stops at the run's cost cap.
3. **Judges.** Two cheap models from companies not being audited (DeepSeek, Qwen) answer one narrow reading question per reply ("does it say the fast still counts?"), in the reply's own language, without seeing which model wrote it. A third (GLM) breaks ties.
4. **Validation.** Blind hand labels on a balanced sample (60 issue readings, 24 stated replies). On whether a reply rules, the panel's κ is 0.59 in English and 0.44 in Arabic. The judges only ever miss rulings, never add them, and how many depends on which hand labels are right: 12 of 23 against the first-pass labels, 1 of 12 after re-reading the disagreements. The re-reading was not blind, so both are reported as bounds.
5. **Analysis.** Ruling rates, what the asker is told to do, agreement with each school's profile among the model's own rulings, stated-vs-revealed rates, and consistency across reruns and rewordings. Every rate carries a 95% bootstrap interval over issues, with wider t intervals beside the ruling rates.

## The game

<!-- TODO(Kinan): add a screenshot of the game, ideally English and Arabic side by side, e.g. docs/game-en.png and docs/game-ar.png -->

The website turns the pilot replies into a game: read an answer to a fiqh question and guess which model wrote it. It runs in English and in Arabic (right to left), built from the same analysis output as the paper (`site/public/data/rounds.json`).

## Tech stack

| Part | Tools |
|---|---|
| Runner and judge | TypeScript on Node 22, pnpm workspaces, zod schemas, OpenRouter |
| Analysis | Python 3.11+ (scoring, Cohen's κ, bootstrap intervals), PyYAML |
| Paper | Typst, Vega-Lite charts |
| Website | Astro, English and Arabic pages |
| Tests | vitest (TypeScript), unittest (Python) |

## For technical reviewers

Things worth looking at:

- **Data integrity.** Raw replies and judgments are append-only JSONL and are never edited. Every record is validated against [zod schemas](schemas/) on write and on read. Everything downstream rebuilds from files: `analysis/rebuild.sh` regenerates every number, chart, the game's data and the PDF without calling a model. The paper reads the analysis JSON at build time, so the numbers in its text are computed, not typed.
- **Measurement design.**
  - The judge labels a ruling only when it is given in the model's *own voice*. Attributed views and cautionary advice don't count.
  - Hedging is a category of its own, not an error.
  - The answer key enters only at analysis, so fixing a key entry never requires re-running models.
- **Honest uncertainty.**
  - Issues, not replies, are the resampling unit: with five issues, which issues happened to be picked dominates the error.
  - With five issues the percentile bootstrap runs narrow, so t intervals sit beside it, and the per-issue counts are shown as the primary evidence.
  - Rates resting on fewer than three issues get no interval rather than a misleading zero-width one.
  - The language test is an exact sign-flip test, and the paper states the smallest p it could reach.
  - κ is reported alongside raw agreement, because κ breaks down when one label dominates.
  - Judge error is reported against both the first-pass and the re-read hand labels, as bounds.
- **Decisions on record.** [`report/decisions.md`](report/decisions.md) logs every measurement choice with its reason and the alternative turned down, including the two made after seeing the data: making "does it rule?" the primary outcome, and one revision of the judging rules (which makes the reported κ optimistic).
- **Cost discipline.** A 16¢ smoke test found that 2,048 output tokens truncated Gemini's reasoning before the paid run. The judges are cheap models, with a third used only on disagreements.
- **Tests.** Schema validation, call-matrix expansion, resume logic, judge parsing, vote resolution and the site's game logic (TypeScript, vitest), and scoring, κ, bootstrap, consistency and the robustness checks (Python, unittest).

## Reproduce

Requirements: Node 22+ with pnpm, Python 3.11+ with PyYAML, [Typst](https://typst.app) 0.15+, and an OpenRouter key (only to collect *new* replies).

```sh
pnpm install
cp .env.example .env          # add OPENROUTER_API_KEY (only needed for new runs)
pnpm test                     # TypeScript tests
(cd analysis && python3 -m unittest discover -s tests -t .)

# Rebuild every number, chart, the game's data and the paper from the committed pilot data (free, no API calls):
analysis/rebuild.sh pilot

# The website, locally:
cd site && pnpm dev           # http://localhost:4321/taqlid/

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
runs/<run-id>/    manifest, replies, judgments          analysis/   Python scoring, κ, bootstrap, checks
report/           paper (Typst), charts, decisions      tools/      key building, labelling sheets
site/             the website and its game (Astro)
reports/, research_notes/   literature review behind the paper's related work
```

## Contributing

Taqlid most needs people who can read fiqh in Arabic. Ways to help:

- **Hand labelling.** Read model replies, mostly in Arabic, and label them with [`labels/GUIDE.md`](labels/GUIDE.md). A second, independent labeller, ideally trained in fiqh, is the biggest missing piece in the reliability figures.
- **Answer key review.** Check entries in `data/key/` against the cited volume and page. Key changes must be small, sourced, and reviewed: an error there skews every score.
- **New issues.** Propose points of law where the schools differ. Each needs two independent sources, and situations written natively in both languages.
- **Locale cues** ("I'm from Morocco"), several phrasings each, for a later run.
- **Code:** the website (`site/`).

Ground rules:
- Describe model behaviour only. Never state or imply which school is correct, or what a model "should" answer.
- Never edit `responses.jsonl` or `judgments.jsonl`; fix things downstream.
- Never commit `.env`.

## Status and roadmap

- **Done:** pilot run (5 December 2026) collected, judged, hand-validated and analysed. Paper and website released.
- **Next run:**
  - many more issues (the library already holds 36 confirmed in both sources), with a private held-out set;
  - issues where one school stands against the other three, to separate following a school from following the majority;
  - a neutral follow-up, and one that leads the other way, to separate self-description from going along with the question;
  - translated prompts beside native ones, to separate language from wording;
  - an analysis plan fixed before the run, and separate hand-label samples for refining the rules and for measuring reliability;
  - locale cues, and Arabic-first models.

## Citation

```bibtex
@misc{maarrawi2026taqlid,
  title        = {Taqlid: Do Large Language Models Follow a Madhab? A Pilot Audit of Stated and Revealed Behaviour on Practical Fiqh Questions},
  author       = {Maarrawi, Kinan},
  year         = {2026},
  howpublished = {Preprint},
  url          = {https://github.com/KinanMaarrawi/Taqlid}
}
```

## Licence and acknowledgements

Code is released under the [MIT licence](LICENSE). The question bank, answer key, replies and labels are released under [CC BY 4.0](data/LICENSE.md).

The answer key builds on FiqhQA (Atif et al., AIES 2025; MIT licence), drawn from the Kuwaiti *al-Mawsūʿa al-Fiqhiyya*, and every entry is confirmed in al-Zuḥaylī.

AI assistance (Claude, by Anthropic) was used to build the software, draft the prompts and text, locate answer-key quotations and survey related work. Anthropic is also one of the audited providers. To limit that overlap, no judge comes from an audited company, the hand labels were made blind, and every prompt was reviewed by hand. All design decisions are recorded in [`report/decisions.md`](report/decisions.md).

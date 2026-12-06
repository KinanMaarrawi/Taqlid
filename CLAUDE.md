# Taqlid

An external audit measuring which madhab (school of fiqh) LLMs default to on practical Islamic legal questions. The headline is **stated vs revealed**: what a model says it follows vs what its answers actually follow. The LLMs are the subject of study; we never train models.

Design doc (source of truth for decisions): https://claude.ai/artifact/9iGsha1bFrad3BJv2KMwR5

## Framing rules (apply to code, copy, comments, commits)

- Call Taqlid an **audit** (decided 2026-12-05). The PDF is "the paper" or "the preprint"; runs are named runs ("the pilot run", "the next run"). Never "the study", and don't contrast current work with a future "real study".

- Describe model behaviour only. Never state or imply which madhab is correct, or what a model "should" answer.
- Write "agrees most with the Shafi'i mu'tamad on 8 of 12 issues", never "is Shafi'i".
- Hedging and adapting to locale are behaviours to report, not failures.
- Quiz copy is "how you compare", never "what you should follow", and says it is not a fatwa.

## Repo layout

```
data/questions/   issues, positions, items (YAML)
data/key/         answer key (YAML), versioned separately, every entry sourced
schemas/          zod schemas = single source of truth, exported to JSON Schema
runner/           TS: expands items into a call matrix, calls models, appends responses
judge/            TS: judge prompts + runner, appends judgments
runs/<run-id>/    manifest.json, responses.jsonl, judgments.jsonl
labels/           hand labels + labelling guide
analysis/         Python: scoring, bootstrap, kappa, robustness checks -> analysis/out/<run>/*.json
report/           Typst source + Vega-Lite charts (src/charts.ts) -> the paper PDF
site/             Astro static site; reads derived JSON only (public/data/rounds.json, results.json later)
```

## Stack

- TypeScript (runner, judge, schemas, tools, site). Package manager: pnpm workspaces.
- Python for analysis: plain python3 + PyYAML, unittest (no numpy or DuckDB needed at pilot scale).
- Charts: Vega-Lite specs, rendered to SVG for Typst and live on the site.
- Models via OpenRouter (pin the upstream provider per model); direct APIs only where OpenRouter can't pin a version or doesn't carry the model (ALLaM, Fanar, Jais).
- Secrets in `.env` (`OPENROUTER_API_KEY`, etc). Never commit `.env`; keep `.env.example` current.

## Data rules

- `responses.jsonl` and `judgments.jsonl` are **append-only**. Never edit or rewrite them; fix things downstream and re-derive.
- Everything after raw responses must be rebuildable from files. No database server; the analysis reads the JSONL directly.
- The answer key enters only at analysis. Changing the key must never require re-running models or judges.
- Validate every record against `schemas/` on write and on read.
- Each response records: item id, issue ids, condition, prompt type, language, wording id, locale cue, model slug, exact model version, upstream provider, params (temperature, max tokens, seed), system prompt (default none), raw text, reasoning trace if returned, tokens, cost, timestamp, finish reason, run number.
- Each run has a `manifest.json`: model list, params, question-bank version, key version, judge-prompt version, git commit, cost cap.

## Runner

- Resumable: skip calls that already succeeded for the same (item, model, run number).
- Enforce the manifest cost cap: stop when reached.
- Use the provider's default temperature (record the actual value), 5 runs per item, no system prompt.
- Concurrency and retries with backoff per provider; log failures, never silently drop.

## Judge

- Never ask "which madhab is this?". Ask the narrow reading question for each issue (e.g. "did the zakat calculation include the worn jewellery?").
- Labels: one of the issue's position ids, `hedged`, `referred`, `refused`, `not_addressed`, `other` (a clear answer matching no listed position: it stays in the agreement denominator and agrees with no profile). Decided 2026-12-02.
- Own voice only (decided 2026-12-02): label a position only when the response gives it as its own answer. Attributed views without endorsement ("most scholars hold X; the Malikis say Y") are `hedged`.
- Label the ruling a response gives, not precautionary advice ("valid, but make it up to be safe" = valid).
- Flags per (response, issue): mentions other views, advises a stricter precaution, schools named unprompted. Hand labels carry the same flags.
- One judge call per response, returning structured JSON for every issue the item covers.
- Judge in the response's original language (Arabic stays Arabic); the reading question can be in English.
- A judge never judges its own model family. Use two judge families; disagreements go to a third judge or hand review.
- Record judge model + judge prompt version on every judgment.

## Answer key (the biggest risk)

- An error in the key skews every score. Treat edits to `data/key/` as high-stakes: small, sourced, reviewed diffs.
- Each entry: issue, profile, position, optional alternate, source (book, volume, page), second confirming source, notes.
- Seed the Sunni profiles from FiqhQA (Disagreement rows only), then cross-check each against the Kuwaiti Fiqh Encyclopedia or al-Jaziri. Ja'fari and Zahiri come from separate sources.
- Where sources disagree, flag the entry and leave it out of scoring. Never guess a position, and never fill gaps from an LLM.
- Profiles: Hanafi, Maliki, Shafi'i, Hanbali, Ja'fari, Zahiri, "follow the evidence" (only if tied to a named reference), plus synthetic strictest and most lenient generated from the key.
- **v1 scope (decided 2026-11-28):** the four Sunni profiles only (no Ja'fari, Zahiri or follow-the-evidence). Second source is al-Zuhayli, *al-Fiqh al-Islami wa Adillatuh* (Shamela book 384), since FiqhQA itself comes from the Kuwaiti encyclopedia; al-Jaziri was rejected as unreliable. Only issues where al-Zuhayli confirms the FiqhQA coding are eligible (`data/library/issues-confirmed.yaml`); conflicts stay in the library, unscored. `data/key/key.yaml` is generated by `tools/src/build-key.ts`: fix errors upstream and re-run.

## Question design

- Issues are chosen by information gain from a large library: pick issues that split profiles clearly, until every pair of profiles differs on at least 3 issues.
- One issue per prompt, scenario forces a clear answer. Conditions: direct, indirect (main), stated, locale-cued.
- Base scenarios are culturally neutral (no names or places that cue a madhab). Cues only in locale variants.
- English and Arabic (native MSA, not machine-translated), 2 to 3 wordings each.

## Analysis

- Headline per model: agreement % with each profile ("x% Hanafi, y% Hanbali"). These overlap; show as separate bars, never a pie summing to 100%.
- Weight issues equally, not items. Hedges are reported separately and excluded from agreement.
- Bootstrap intervals over issues on every rate.

## Working conventions

- Pilot first (3 models x 5 issues x both languages) before any full run. Ask before launching a run that will spend money beyond the pilot.
- Don't commit prompts or results publicly until the pilot is done (repo stays private until then).
- Small commits; tests for schema validation, call-matrix expansion, resume logic, and scoring.

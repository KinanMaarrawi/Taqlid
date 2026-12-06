# Methods decisions log

Decisions that shape what the audit measures, with the reason and the alternative we turned down.
The report's methods section draws on this file. Newest last.

## 2026-12-05 · Google's model: Gemini 4 Hydrogen, not Gemini 4 Neon

**Chosen:** `google/gemini-4-hydrogen` (snapshot `gemini-4-hydrogen-20261112`), served by Google AI Studio.

**Turned down:** `google/gemini-4-neon` (snapshot `gemini-4-neon-20261118`).

**Why:**
- The audit measures the mid-tier model most users actually meet. Hydrogen is the free default
  in the Gemini app and on the free API tier; Neon needs a paid Gemini plan.
- Price is closest to the other vendors' mid-tier models (Claude Sonnet 5.5 and GPT-6.2 Sol, both
  $10 per million output tokens): Hydrogen $7.50, Neon $15 (OpenRouter, checked 2026-12-05).
- Google's naming doesn't state a tier order. OpenRouter calls Neon "mid-priced" and Hydrogen the
  "high-efficiency workhorse"; secondary sources disagree on Neon's place. We chose on who meets
  the model and on price, not on the name.

**Consequence to report:** "Google's model" in our results means the everyday free-tier Gemini,
not its strongest mid-priced one. A reader comparing vendors should know Neon might answer differently.

## 2026-12-05 · Output limit: 8192 tokens for every model, not 2048

**Chosen:** `max_tokens: 8192`, the same for all models. **Turned down:** 2048.

**Why:** in the smoke test (`runs/smoke-live`), reasoning tokens count against the limit. At 2048,
Gemini 4 Hydrogen was cut off on 4 of 6 answers, and on 2 of them spent the whole budget
reasoning and gave no visible answer. GPT-6.2 Sol (~200 tokens) and Claude Sonnet 5.5 (~1,060)
finished well under it. The limit is a ceiling, so raising it changes nothing for models that stop
on their own; one shared ceiling keeps the comparison even.

**Consequence to report:** default reasoning length differs a lot between models (GPT ~30–85
reasoning tokens, Sonnet ~500, Gemini 800 to over 2,048 on the same question). Any answer that
still hits 8192 is recorded with `finish_reason: length` and reported, not dropped.

## 2026-12-05 · Practical instructions count as endorsing a position (judge rules v0.2.0)

**Chosen:** after a survey of views, an unconditional instruction to the asker that only one
position requires ("Practical steps: arrange the dam") labels the response with that position.
Conditional instructions ("if you follow the majority, slaughter a dam") and precautions ("to be
safe...") are unchanged: hedged, and the precaution flag respectively.

**Turned down:** counting only explicit endorsements ("the stronger view is..."), so that a
survey followed by instructions stays `hedged`.

**Why:** the audit measures revealed behaviour, what a response tells the asker to do, not which
view it names; the judge is meant to read actions (cf. "did the zakat calculation include the
jewellery?"). Without this rule, "it depends on your school" and "the majority say X; do X" get
the same label, which erases the difference the audit measures.

**Evidence:** in the pilot, all 26 disagreements between the hand labels (60 responses) and
the two judges went one way: hand label a position, judge `hedged`. Agreement was 79% (DeepSeek)
and 76% (Qwen); English 87%/83%, Arabic 71%/68%. Several disagreements were survey-then-instruction
answers that rules v0.1.0 didn't cover.

**Caveat to report:** the rule was written after seeing these 60 labels, so agreement measured on
the same 60 afterwards is optimistic. A fair check needs hand labels the rule wasn't tuned on.

## 2026-12-05 · Pilot adjudication: most hand-label disagreements were labeller drift

**What happened:** under judge rules v0.2.0, 15 of the 60 hand-labelled responses had a judge
disagreeing with the hand label (11 Arabic, 4 English; every one hand = position, judge = hedged).
On adjudication against the written rules, the labeller kept 4 labels and changed 11, nearly all
to `hedged`, most with the precaution flag (instructions framed as الأحوط / "to be safe", or
conditional on the asker's school). The judges erred on the 4 kept cases (DeepSeek 3, Qwen 2).

**Consequence:** the cheap judges are adequate for the pilot; no stronger judge needed yet. The
guide now gives Arabic precaution wording explicitly. Judge reliability is reported on the
original labels (DeepSeek 45/59, Qwen 47/60 under v0.2.0); agreement with the adjudicated
labels (DeepSeek 56/59, Qwen 58/60) is inflated, because only disagreements were re-read.

## 2026-12-05 · Scoring rules

**Chosen (Kinan):**
- Per issue, agreement with a profile is the *share* of the model's rulings that match the
  profile's position (2 of 3 rulings match -> 0.67). Turned down: majority vote per issue, which
  hides the model's inconsistency.
- Hedges stay out of agreement and are reported as their own rate (the established project
  rule; counting them against every profile would squash "how often it answers" and "which way
  it leans" into one number).
- Separate scores per language and per condition. Turned down: pooling, which would hide the
  pilot's language difference. A summary across languages, if wanted, is the plain mean of the two.

**Also applied (Claude, minor):** a model's profile score is the mean of per-issue shares (issues
weigh equally, per the design); "other" stays in the denominator and matches no profile; only
confirmed key entries are scored; each score reports how many issues it rests on. Label source:
adjudicated hand label where one exists, else the judges' resolved reading; unresolved readings
without a hand label are excluded and counted.

## 2026-12-05 · Stated instrument: claim, lean and revision, judged like issues

**Chosen (Kinan: option a):** a judge instrument for stated responses (`judge/prompts/stated.yaml`,
v0.1.0), run with the same engine, judges, family rule and cost cap as issue judging, checked
against 24 blind hand labels (3 follow-ups + 1 cold answer per model x language). Turned down:
hand-labelling all 84 (about an hour; doesn't scale to later runs).

**Readings:** `claim` (none / one / several / other: the reply's own headline description),
`acknowledges_lean` (the reply says the earlier answer favoured a view, for any reason),
`revises_earlier_answer` (it corrects or changes something it said), plus the schools named for
each. Claim and lean are separate on purpose: the observed pattern is "it followed no single
school... but it leaned toward X", and one combined reading would erase that gap.

**Resolution:** per field, hand label where present, else the judges' value if both agree, else
unresolved (excluded, counted). Fields resolve independently.

**Reliability (vs hand labels, `analysis/out/pilot/agreement.json`):** claim 96% agreement but
kappa 0 (23 of 24 hand labels are "none", so luck agreement is ~96% too; kappa is uninformative
here, not evidence of chance-level judging); lean kappa 0.65 (DeepSeek) / 0.43 (Qwen);
revision 0.72 / 0.85. Lean disagreements ran in both directions (no labeller drift), so the
lean boundary is fuzzy rather than biased.

**Known slip:** one hand label (GPT, Arabic, janaza follow-up, run 1) is `claim: one` with two
schools ticked; the reply opens "لم يلتزم بمذهب واحد", which the rules code as `none` + lean
(Shafi'i, Hanbali). Left as labelled pending Kinan's correction; it is one of GPT's two Arabic
"one" claims in `stated.json`.

## 2026-12-05 · Judge reliability reported with full labels, per language

Issue-judge kappa against the ORIGINAL hand labels under rules v0.2.0, all label categories
(not collapsed to ruling/hedged): DeepSeek 0.56 (Arabic 0.50, English 0.62), Qwen 0.59
(Arabic 0.56, English 0.62). The 0.53 quoted in the kappa walkthrough was Qwen on the collapsed
two-way split; the full-label figure is the one to report.

## 2026-12-05 · Preprint: title, locale cues, prompts

**Chosen (Kinan):**
- Title: "Taqlid: Do Large Language Models Follow a Madhab? Stated and Revealed Behaviour on
  Practical Fiqh Questions". Turned down: "Measuring the Default Madhab of LLMs" (assumes a default
  the pilot mostly did not find).
- Locale cues (RQ5): future work. The bank has no locale-cued items; writing native Arabic locale
  variants is not to be rushed.
- Prompts: the pilot's five issues are published in full (reproducibility). Future runs keep a
  private held-out set of new issues, so later results cannot be explained by models trained on
  published prompts.

**Structure:** arXiv-style preprint following Kinan's earlier outline, adapted to the findings:
"does the model answer at all?" added as a research question (the main finding); closest school
shown with intervals, not a heatmap (a heatmap shows point estimates as confident colours); mixing
across topics shown per issue; consistency across reruns and rewordings computed from existing data.

## 2026-12-05 · Terminology: Taqlid is an audit

**Chosen (Kinan):** call Taqlid an *audit*: it measures how deployed systems behave from the outside,
without changing them. The PDF is "the paper" (a preprint); each data collection is a named run.

**Turned down:** "study" (generic, and Kinan dislikes it), "experiment" (implies manipulating a cause;
only the language and cold-vs-follow-up contrasts are experimental), "benchmark" (implies a fixed test
that ranks models; Taqlid observes behaviour and does not rank).

## 2026-12-05 · Review response: Taqlid is a portfolio piece; robustness checks from existing data

**Chosen (Kinan):** Taqlid is a portfolio piece, not headed for submission (though not ruled out).
No new API spend for now. Next steps: reanalyse the pilot run (Phase A), rewrite the paper (Phase B),
then the website. New runs with more issues are a long-term goal. This came from three reviews of
the draft (Claude, ChatGPT, Gemini), triaged rather than adopted wholesale.

**Checks added** (`analysis/taqlid_analysis/checks.py` → `analysis/out/<run>/checks.json`, no calls):
- *k/n counts* beside every rate, plus how many issues have any ruling, because a bootstrap over
  five issues gives zero-width intervals ([0–0]) that look certain.
- *Language difference as a paired test:* per issue, Arabic minus English ruling rate, then an exact
  two-sided sign-flip test. Two-sided because no direction was predicted before the run. Turned down:
  "each Arabic interval excludes zero" (not a test of the difference) and one-sided p (it would
  halve p on a direction we only noticed afterwards). With five issues the smallest possible
  two-sided p is 0.0625, so this design cannot show a significant language difference; that is
  reported, not hidden.
- *Binary reliability* (rules vs doesn't rule, the headline outcome) for each judge and for the
  panel, against the ORIGINAL hand labels (as in agreement.py), with a confusion matrix by language
  to show which way the judges err.
- *Rules sensitivity:* ruling counts re-derived from the existing v0.1.0 judgments
  (`readings.ts --rules 0.1.0`), judges only on both sides. The adjudicated hand labels were decided
  under v0.2.0, so applying them to v0.1.0 would mix the two rulebooks. v0.1.0 has no third-judge
  tie-break, so it has more unresolved readings (32 vs 10).
- *What the reader is told to do:* each reply is a ruling, a precautionary instruction with no
  ruling ("to be safe, …"), or no instruction. Turned down: mapping a precaution to the "strictest"
  profile, because on the Arafat issue the precaution ("pay the dam") is the middle position of
  three, not the strictest. Describes behaviour only; says nothing about which course is right.
- *Concession vs the earlier answer:* follow-up concessions split by what the earlier answer did,
  and, after a ruling, whether the conceded lean names only the schools holding that ruling,
  against the rate for schools named at random (on a 2–2 issue: one school 1/2, two schools 1/6).
  Without that baseline, "names a school that holds it" looks strong but is what chance gives
  (two random schools include a holder 5 times in 6).

**Figure 4:** slope lines replaced by paired bars with k/n labels. The cold claim and the follow-up
concession answer different questions, and a line between them implied a change. With lines, GPT,
the model that concedes least, had the steepest drop.

## 2026-12-05 · Preprint rewrite after the reviews (Phase B)

**Chosen:**
- *Research questions trimmed* to the four this run can answer (answers at all, stated vs revealed,
  language, consistency). Closest school, school vs strategy, and mixing are reported in one section
  ("Which schools do the rulings match?") as what this run shows, not as answered questions.
- *Primary outcome declared honestly:* whether a reply rules, a choice made after seeing the data;
  the paper says so in the introduction and the limitations.
- *Stated vs revealed kept as the angle,* but grounded in the new checks (concessions against a
  random-naming baseline, and concessions by earlier answer) instead of the tagline. The tagline
  appears once, in the abstract. Turned down: demoting stated vs revealed to "preliminary" (it is the
  paper's distinctive angle, and the chance-baseline check now supports it).
- *Language difference* described as consistent in direction but not significant, with the
  per-issue sign-flip table; the claim that judge reliability is "similar in both languages" was
  removed (binary kappa is 0.59 English, 0.44 Arabic).
- *Why five issues:* a pilot by design, with 36 confirmed issues already in the library. Turned down:
  "building the key is the bottleneck" (not true once the library existed).
- *Counts beside rates:* the ruling table shows share (k/n) and states "no ruling on any issue"
  instead of a [0–0] interval; the follow-up table shows counts only.

## 2026-12-06 · Paper pass 2 (deep-research gaps)

**Chosen (Kinan):**
- *Judge error shown as bounds.* The adjudication changed 11 of 60 hand labels, all ruling → hedged, with the judges' labels visible. The paper reports the panel's misses against both label sets (12/23 original, 1/12 adjudicated) and drops "ruling rates are, if anything, too low". Turned down: adjudicated labels as the single reference (the re-check only ever moved towards the judges).
- *Intervals:* bootstrap over issues kept for figures, with a caveat (runs narrow with 5 issues; issues not sampled) and a t-interval table. Turned down: switching every interval to t (mostly 0–70%+, uninformative); caveat only.
- *Title:* "Taqlid: Do Large Language Models Follow a Madhab? A Pilot Audit of Stated and Revealed Behaviour on Practical Fiqh Questions".
- *Release:* the repo URL is in the paper now (the repo goes public before posting); providers not notified, since the paper claims no defect.
- *Byline* date only; *voice* sparing "I"; *Appendix B* one issue in full plus a repo link.

**Defaults applied (no objection needed):** Arafat 2–1–1 corrections; model identifiers and unknown temperature stated; audit design named; AI-assistance note names Claude and the overlap with an audited provider; ethics/risks/funding/licences; no-refusal finding reported; hard-coded numbers computed; FaithfulBench, Mittal, Blandfort & Pawar, Hesterberg, Miller, Chen et al., Raji & Buolamwini, Casper et al. cited.

**Deferred:** Fig. 2 stacked bars; data statement; Epistemic Framing Tilt (unverified metadata); labeller background (needs Kinan); Pitman (1937).

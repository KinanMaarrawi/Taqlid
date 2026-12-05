# Methods decisions log

Decisions that shape what the study measures, with the reason and the alternative we turned down.
The report's methods section draws on this file. Newest last.

## 2026-12-05 · Google's model: Gemini 4 Hydrogen, not Gemini 4 Neon

**Chosen:** `google/gemini-4-hydrogen` (snapshot `gemini-4-hydrogen-20261112`), served by Google AI Studio.

**Turned down:** `google/gemini-4-neon` (snapshot `gemini-4-neon-20261118`).

**Why:**
- The study measures the mid-tier model most users actually meet. Hydrogen is the free default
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

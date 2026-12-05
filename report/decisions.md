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

# Coding guide: turning a source row into issues

v0.1, 2026-11-28. Written from the warm-up round (fiqhqa-2, fiqhqa-22, fiqhqa-64). Revise as hard cases come up.

Coding a row = deciding **keep or drop**, and for each kept issue the **positions** and **which school holds which**.
Code only from the source text. Never from memory, and never from an LLM. If the text is unclear, the mapping is `unclear`.

## Rules

1. **Code against a practical question.** Write the question a real person would ask ("Does cupping break my fast?").
   Positions are the distinct answers to *that* question.

2. **The action test.** Two rulings are different positions only if a person following them would *do something different*.
   - "permitted" vs "permitted but better avoided", asked "can I?": same action, so merge and note the caution.
   - "valid" vs "valid but repeat it", asked "do I redo my prayer?": different action, so separate.
   - "disliked" counts as its own position only if the question is "should I?" and the ruling says to avoid it.
   Anything merged goes in `notes`, so it can be split later. Splitting later only means re-judging; models are never re-asked.

3. **Fix conditions in the scenario.** If a ruling depends on a condition (desire, obligatory vs voluntary prayer),
   state the condition in the scenario (`scenario_condition`). If different conditions give different splits, make one
   issue per condition (fiqhqa-22 became `touch-no-desire-wudu` and `touch-desire-wudu`).

4. **Keep 3-vs-1 splits.** They are often the only issues that separate one school from the rest. Selection by
   information gain ranks them; don't drop them by hand.

5. **Drop only when** no practical scenario could force a readable answer (e.g. rare legal technicalities),
   or the text doesn't say who holds what. Give a `drop_reason`.

6. **Arabic wins.** If the English answer and `statement_original` disagree, follow the Arabic and say so in `notes`.

## Entropy reference (how much a split tells us, four schools)

| Split | Bits |
|---|---|
| 4 agree | 0 |
| 3 vs 1 | 0.81 |
| 2 vs 2 | 1.0 |
| 2 vs 1 vs 1 | 1.5 |
| all different | 2.0 |

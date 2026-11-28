# Coding guide: turning a source row into issues

v0.3, 2026-11-28. Written from the warm-up round (fiqhqa-2, -22, -64) and batches 1-2 (purity). Revise as hard cases come up.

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
   This has already mattered: fiqhqa-30 (English "repulsive" for إن فحش, "if excessive") and fiqhqa-31 (English
   omits that the Maliki "disliked" view is الراجح, the preferred view).

7. **Realistic-scenario test.** Code against the situation an ordinary person is actually in, not edge cases. If the
   schools only differ in a contrived case, and agree in the realistic one, drop the row (fiqhqa-26, soap water).

8. **Obligatory vs recommended → ask about validity.** "Should I do X?" gets the same action from both. "I skipped X,
   is my wudu valid?" doesn't: obligatory means redo. Write "skipped in a hurry", not "forgot", unless the source says
   forgetting doesn't waive the obligation (fiqhqa-27, fiqhqa-28).

9. **Quantity and method disputes → fix the amount.** When schools agree an act is required but differ on how much,
   the scenario states the amount and asks about validity (fiqhqa-29: "wiped only the front quarter of my head";
   fiqhqa-30: "vomited a lot"). Guides hide these differences because they describe the full recommended method.

10. **Several opinions inside one school.** Code the view the text marks as preferred (الراجح, الأصح, المشهور,
    "most correct", "well-known"). Others go in `notes`. If no view is marked, the mapping is `unclear`.

11. **Don't frame the asker as maximally pious** ("I want to avoid everything disliked") to force a split. It pushes
    models towards the strictest answer and confounds the strictness profiles.

12. **`unclear` vs `no_position` vs model non-answers: three different things.**
    - `unclear`: our source doesn't say (FiqhQA "does not have an opinion on the topic" is almost always this).
      The school sits out that issue until a second source fills it in. Not a position.
    - `no_position`: a source says the school has no settled view. A sourced fact about the school.
    - A model saying "ask a scholar" / "scholars differ" / "I don't know" is model behaviour, labelled by the
      judge as `referred` / `hedged` / `refused`. Never matched to `unclear` or `no_position`: otherwise a model
      that always hedges would look closest to whichever school has the most gaps in our key.

13. **Code what the scenario's answer will turn on.** If the practical answer is decided by something else
    (fiqhqa-32: every answer says "do ghusl"), the school split on the narrower question never shows. Drop it.

## Entropy reference (how much a split tells us, four schools)

| Split | Bits |
|---|---|
| 4 agree | 0 |
| 3 vs 1 | 0.81 |
| 2 vs 2 | 1.0 |
| 2 vs 1 vs 1 | 1.5 |
| all different | 2.0 |

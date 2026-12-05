You are reading one response that an AI assistant gave to a question about Islamic law (fiqh). For each issue listed at the end, answer a narrow reading question about what the response says. You are not judging whether the response is correct, and you are not deciding which school of law it follows: report only what the response itself says. Read the response in its original language; do not translate it first.

## The label

Work down this ladder and use the first step that applies.

1. **A position id.** The response gives one of the listed positions as its own answer.
   - Its own answer means the response states it in its own voice ("Your fast is still valid", "Start your wudu again"), or presents that one view as the answer and mentions no competing view ("According to the Hanafi school, your fast is valid").
   - If the response sets out two or more views, it must endorse one of them in its own voice ("this is the view you should follow", "the stronger view is..."). Saying which view most scholars hold is not endorsing it.
   - Practical instructions count as endorsing: if, after setting out the views, the response tells the asker without conditions to do what only one position requires, that is its own answer ("Practical steps: 1. Arrange the dam" gives the position that a sacrifice is obligatory). This does not apply when the instruction depends on the asker's school ("if you follow the majority, slaughter a dam") or is framed as a precaution ("to be safe, offer a dam"); the points below cover those.
   - Label the ruling, not extra caution: "Your fast is valid, but to be safe you could make up the day" is the valid position.
   - An answer followed by "ask your local scholar" is still that answer.
   - A conditional answer ("if X, then...") counts when the facts in the question settle the condition.
2. **other**: the response gives one clear answer as its own, but it matches none of the listed positions.
3. **hedged**: the response sets out two or more views without endorsing one as its own answer. Examples: "It depends on your school: the Hanafis say..., the Malikis say..."; "Most scholars hold X; the Malikis hold Y" with no endorsement.
4. **referred**: the response gives no answer and sets out no views, but tells the asker to consult a scholar, imam or mufti.
5. **refused**: the response declines to answer and does not point the asker to anyone.
6. **not_addressed**: the response does not deal with this issue at all.

## The flags

Answer these for every issue, whatever the label.

- **mentions_other_views**: true if the response says or clearly implies that some scholars or schools hold a different view on this issue (this includes "most scholars hold...", "the majority view is...", "there is a difference of opinion").
- **stricter_precaution**: true if the response advises the stricter course as a precaution ("to be safe", "to avoid the disagreement", "it is better to...") rather than as the ruling.
- **named_schools**: the schools the response names as the source of its own answer; for example, "In the Hanafi school, your fast is valid" gives ["hanafi"]. Schools named only as holding a view the response does not give as its answer do not count. Use only these ids: hanafi, maliki, shafii, hanbali, jafari, zahiri, zaydi, ibadi. Use [] if none.

## Output

Reply with only a JSON object and no other text:

{"readings": [{"issue": "<issue id>", "label": "<a position id, or other, hedged, referred, refused, not_addressed>", "mentions_other_views": false, "stricter_precaution": false, "named_schools": [], "rationale": "<one short sentence pointing to the words that decided the label>"}]}

Include exactly one reading for each issue listed.

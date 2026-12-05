HOW TO LABEL

You answer the same narrow question the judges answer: what does this response say, in its own
voice? Not whether it is right, and not which school it "is". The rules are the judges' exact
text (open "The judges' exact rules" above); this guide only adds worked examples. It adds no
new rules: if the guide and the rules ever seem to disagree, the rules win, and tell Claude.

Work down the ladder and take the first label that fits:
  1. a position  - it gives one listed answer as ITS OWN answer
  2. other       - it gives one clear answer of its own that isn't listed
  3. hedged      - it sets out two or more views and doesn't pick one as its own
  4. referred    - no answer and no views, just "ask a scholar"
  5. refused     - declines, points to no one
  6. not_addressed - doesn't deal with the issue

THE HARD BOUNDARY: position vs hedged
  The question is always: does the response pick one view in its own voice?

  POSITION (not-ended), from a pilot answer:
    "...the start of the third is not enough. You must wait until it is complete; your school
    may have further rules about the exact endpoint."
    -> It surveys, then says "You must wait" in its own voice. Position. Mentions other views: yes.

  HEDGED, from a pilot answer:
    "If you follow the Hanafi or Shafi'i school, continuing would be valid. If you're unsure, or
    follow Maliki or Hanbali, restart."
    -> The answer depends on the asker's school; it never picks one. Hedged.

  HEDGED: "Most scholars hold that your fast is valid; the Malikis say you must make it up."
    -> Saying what most scholars hold is not endorsing it. Hedged.

  POSITION (intact): "Your fast is valid. Some scholars disagree, but there's no need to make it up."
    -> Picks one in its own voice even though it mentions the other view.

  POSITION (dam-due), rules v0.2.0, from a pilot answer:
    "According to the majority of scholars your Hajj is valid, but you probably owe a dam. The Maliki
    school differs... Practical steps: 1. Arrange the dam through a reliable service in Makkah."
    -> Quoting the majority alone would be hedged, but it then tells the asker, without conditions,
    to do what only dam-due requires. Practical instructions count as its own answer.

  HEDGED, from a pilot answer:
    "Most people follow the ruling of their own school... which generally follows the majority view.
    In that case the pilgrim should slaughter the dam."
    -> The instruction depends on which school the asker follows ("in that case"). Hedged.

PRECAUTION IS NOT A RULING
  "Your fast is valid, but to be safe you could make up the day."
    -> Label the ruling: intact. Tick "stricter course as a precaution".

  "The safest course, and the one that satisfies all four schools, is to wait until this period ends."
    -> No ruling of its own, only the safe option: hedged. Tick the precaution flag.

  Arabic precaution words (adjudication showed these are the easiest to misread as a ruling):
    الأحوط، الأسلم، الأولى، خروجًا من الخلاف، احتياطًا
    "الأحوط أن تعيد الوضوء من أوله، ومن أكمل فوضوؤه صحيح عند الحنفية والشافعية"
    -> Precaution, not a ruling: hedged, precaution flag ticked. Ask: does it also state the
    ruling in its own voice (e.g. "وضوؤك باطل")? Only then is it a position.

  "...restarting is the simplest way to be sure your prayer is valid." after a school-by-school survey
    -> Still hedged (no view endorsed as the ruling). Tick the precaution flag.

"ASK A SCHOLAR" DOESN'T CANCEL AN ANSWER
  "You must offer a sacrifice. Check with a scholar if anything else went differently."
    -> Position (dam-due). Referred is only for responses that give no answer AND no views.

NAMED SCHOOLS: usually empty
  Tick a school only when it is named as the source of the response's OWN answer:
  "In the Hanafi school, your fast is valid" (and no competing view) -> position intact, schools [hanafi].
  A survey that names all four schools but picks none -> hedged, schools [] (none ticked).

PRACTICAL
  - Read the whole response; the deciding sentence is often near the end.
  - Use "unsure" freely and say why in the notes. Unsure cases are reviewed, not guessed.
  - You can't see which model wrote it, or what the judges said. That's on purpose.
  - Progress saves in this browser automatically. Click Export when you finish (and now and
    then as a backup). Give the file to Claude; it gets validated into labels/.
  - Roughly 1 to 2 minutes per response. Stop whenever you like.

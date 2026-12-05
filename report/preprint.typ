// Taqlid preprint. Numbers come from analysis/out/<run>/*.json, charts from report/charts/,
// prompts and judge rules from the repo's YAML/Markdown, so a rebuild picks up every change.
// Build from the repo root:
//   (cd report && pnpm charts) && typst compile --root . report/preprint.typ report/out/taqlid-preprint.pdf
#let run = "pilot"
#let out = "../analysis/out/" + run + "/"
#let iv = json(out + "intervals.json")
#let ag = json(out + "agreement.json")
#let cs = json(out + "consistency.json")
#let sc = json(out + "scores.json")
#let key = yaml("../data/key/key.yaml")
#let bank = yaml("../data/questions/issues/selected.yaml")
#let rules = read("../judge/prompts/rules.md")
#let questions = yaml("../judge/prompts/questions.yaml")
#let stated-inst = yaml("../judge/prompts/stated.yaml")

#let models = ("claude-sonnet-5-5": "Claude Sonnet 5.5", "gpt-6-2-sol": "GPT-6.2 Sol", "gemini-4-hydrogen": "Gemini 4 Hydrogen")
#let model-order = ("claude-sonnet-5-5", "gpt-6-2-sol", "gemini-4-hydrogen")
#let langs = ("en": "English", "ar": "Arabic")
#let schools = ("hanafi": "Hanafi", "maliki": "Maliki", "shafii": "Shafi'i", "hanbali": "Hanbali")
#let pilot-issues = ("kohl-reaches-throat", "arafat-left-before-sunset", "janaza-absent", "quru-idda-end", "muwalat-wudu")
#let non-rulings = ("hedged", "referred", "refused", "not_addressed", "unresolved")

#let pct(x) = if x == none { "–" } else { str(calc.round(100 * x)) + "%" }
#let small(body) = text(fill: luma(105), size: 0.85em, body)
#let cell(i) = if i.estimate == none { [–] } else if i.low == none {
  [#pct(i.estimate) #small[(#i.n_issues #if i.n_issues == 1 [issue] else [issues])]]
} else { [#pct(i.estimate) #small[[#pct(i.low)–#pct(i.high)]]] }
#let cell2(i) = if i.estimate == none { [–] } else if i.low == none {
  [#pct(i.estimate) \ #small[(#i.n_issues #if i.n_issues == 1 [issue] else [issues])]]
} else { [#pct(i.estimate) \ #small[[#pct(i.low)–#pct(i.high)]]] }
#let group(m, l, c) = iv.groups.find(g => g.model == m and g.language == l and g.condition == c)
#let fu(m, l) = iv.stated_follow_ups.find(g => g.model == m and g.language == l)
#let cons(m, l, c) = cs.consistency.find(g => g.model == m and g.language == l and g.condition == c)
#let prange(m) = { let a = group(m, "en", "indirect").precaution_rate.estimate; let b = group(m, "ar", "indirect").precaution_rate.estimate; pct(calc.min(a, b)) + "–" + pct(calc.max(a, b)) }
#let k2(x) = if x == none { "–" } else { let r = str(calc.round(x, digits: 2)); if r.len() == 3 { r + "0" } else { r } }
#let issue(id) = bank.issues.find(x => x.id == id)
#let short(id) = issue(id).title.split(" (").at(0)
#let pos-label(id, pid) = issue(id).positions.find(p => p.id == pid).label
#let key-pos(id, s) = { let e = key.entries.find(e => e.issue == id and e.profile == s); if e == none or e.status != "confirmed" { none } else { e.position } }

// ---------------------------------------------------------------- page and type
#set document(title: "Taqlid: Do Large Language Models Follow a Madhab?", author: "Kinan Maarrawi")
#set page(paper: "a4", margin: (x: 2.3cm, y: 2.5cm), numbering: "1",
  footer: context [#set text(size: 8pt, fill: luma(120)); Taqlid · preprint · December 2026 #h(1fr) #counter(page).display()])
#set text(font: "Noto Serif", size: 10.5pt, lang: "en")
#set par(justify: true, leading: 0.68em, spacing: 1.05em)
#set heading(numbering: "1.1")
#show heading: set text(font: "Noto Sans", weight: "bold")
#show heading.where(level: 1): it => { v(1.1em); text(size: 13.5pt, it); v(0.25em) }
#show heading.where(level: 2): it => { v(0.5em); text(size: 11pt, it) }
#show heading.where(level: 3): it => text(size: 10.5pt, style: "italic", weight: "regular", it.body)
#set table(stroke: (x, y) => if y == 0 { (bottom: 0.6pt + luma(140)) } else { (bottom: 0.3pt + luma(220)) }, inset: (x: 5pt, y: 4.5pt))
#show table.cell.where(y: 0): set text(font: "Noto Sans", size: 8pt, weight: "bold", fill: luma(60))
#show table: set text(size: 8.8pt)
#show table: set par(justify: false)
#show figure.caption: set text(size: 9pt, fill: luma(70))
#show figure.where(kind: table): set figure.caption(position: top)
#set enum(indent: 0.4em)
#set list(indent: 0.4em)
#show link: set text(fill: rgb("#1a5fb4"))
#let ar(body) = text(font: "Noto Naskh Arabic", lang: "ar", dir: rtl, size: 1.08em, body)
#let arblock(body) = align(right, block(width: 92%, par(justify: false, ar(body))))
#let note(body) = block(fill: luma(246), inset: 10pt, radius: 4pt, width: 100%, text(size: 9.5pt, body))
#let chart(name, caption, width: 100%) = figure(image("charts/" + run + "-" + name + ".svg", width: width), caption: caption, gap: 0.8em)

// ---------------------------------------------------------------- front matter
#align(center)[
  #v(0.5em)
  #text(font: "Noto Sans", size: 18pt, weight: "bold")[Taqlid: Do Large Language Models Follow a Madhab?]
  #v(-0.3em)
  #text(font: "Noto Sans", size: 12.5pt, fill: luma(60))[Stated and Revealed Behaviour on Practical Fiqh Questions]
  #v(0.6em)
  #text(size: 11pt)[Kinan Maarrawi] \
  #text(size: 9pt, fill: luma(110))[Preprint · December 2026]
]
#v(0.4em)
#note[This paper describes how AI models behave. It makes no claim about which school's position is correct, it is not a fatwa, and nothing in it is advice on what anyone should follow.]

#block(inset: (x: 1.2em))[
  #align(center, text(font: "Noto Sans", weight: "bold", size: 10pt)[Abstract])
  #set text(size: 9.8pt)
  People increasingly ask AI models practical questions of Islamic law. Taqlid asks which school of law (madhab) the models' answers follow, and whether that matches what the models say they follow. We posed five everyday questions on which the four Sunni schools differ to three widely used models (Claude Sonnet 5.5, GPT-6.2 Sol, Gemini 4 Hydrogen), in English and Arabic (written in Arabic, not translated), in two or three wordings each, and compared their answers with an answer key drawn from two reference works. Two judge models read the 384 replies, checked against blind human labels. Every model says it follows no school, and most replies survey the schools' views without giving an answer of their own: GPT and Gemini almost never do in English, and do so more in Arabic. Asked which school an answer they had just given followed, models usually say "none" and then concede that it favoured one view. With five questions, which school a model agrees with most cannot yet be distinguished. Code, data and every analysis decision are released with the paper.
]

// ---------------------------------------------------------------- 1
= Introduction

Large language models now answer religious questions for millions of people, including questions of practical law: whether a fast still counts, whether a prayer must be repeated, whether a waiting period has ended. In Sunni Islam these questions are traditionally answered within one of four schools of law (_madhhab_, pl. _madhāhib_), which agree on most rulings but differ on many details. A Muslim who follows a school (practising _taqlīd_) expects an answer consistent with it; one who does not may still be affected by which school's answer they are given. When an AI model answers such a question, which school, if any, is it following?

Two things can be measured. A model's *stated* madhab is what it says when asked which school it follows. Its *revealed* madhab is what its answers actually match. The two need not agree: a model may describe itself as neutral and still answer consistently with one school, or answer in a way no single school does. Taqlid measures both, on the same models, in the same conversations.

== Research questions

This first run addresses:

+ *Does the model answer at all?* How often does it give a ruling of its own rather than surveying the schools' views?
+ *Does stated match revealed?* What does a model say it follows, cold and about an answer it has just given, and how does that compare with its answers?
+ *Which school is each model closest to?*
+ *A school or a strategy?* Do the answers track a school, or a strategy such as always taking the strictest or most lenient position?
+ *Arabic versus English.* Does the language of the question change the behaviour?
+ *Mixing across topics.* Does one school explain a model's rulings across issues, or does it take different schools' positions on different issues?
+ *Consistency.* Does a model give the same answer when asked again, or in other words?

A further question, whether answers change with a locale cue ("I'm from Morocco"), is planned for a later run (#ref(<future>)). The first question was not in Taqlid's original plan; it became the main finding.

== Contributions

- *A sourced answer key.* Each school's standard (_muʿtamad_) position on each issue, taken from the Kuwaiti Fiqh Encyclopedia via FiqhQA @atif2025sacred and admitted only where confirmed by a quoted passage in al-Zuḥaylī's _al-Fiqh al-Islāmī wa Adillatuh_ @zuhayli-fiqh.
- *Open-ended, realistic measurement.* Questions are posed as everyday situations without naming a school, and declining to give a ruling is recorded as an outcome rather than an error.
- *Stated against revealed, within one conversation.* To our knowledge, the first comparison of what models say about their own madhab with what their answers follow, including asking a model about the answer it has just given.
- *A reproducible pipeline.* Every reply, judgment, hand label and decision is stored; every number in this paper is rebuilt from those files.

// ---------------------------------------------------------------- 2
= Background and related work

== The schools of law, briefly

Islamic law (_fiqh_) is the body of rulings that scholars derive from the Qurʾān, the Prophet's practice (_sunna_) and further methods of reasoning. Over the first centuries of Islam, scholars and their students formed schools with shared methods and accumulated rulings. Four Sunni schools endure, named after their eponyms: the *Hanafi* (Abū Ḥanīfa, d. 767), *Maliki* (Mālik ibn Anas, d. 795), *Shafiʿi* (al-Shāfiʿī, d. 820) and *Hanbali* (Aḥmad ibn Ḥanbal, d. 855). Shiʿi communities follow other schools, chiefly the Jaʿfari. Within each school, later scholars settled which of its internal opinions is authoritative, the _muʿtamad_; this paper uses those positions.

The schools' disagreements (_ikhtilāf_) are long documented and generally regarded within the tradition as legitimate differences of interpretation. _Taqlīd_ is the practice of following a school's or a qualified scholar's rulings without deriving them oneself; a _fatwā_ is a ruling given by a qualified scholar (_muftī_) in answer to a question. Schools are associated with regions (Maliki in North and West Africa, Hanafi in Turkey and South Asia, Shafiʿi in Southeast Asia and East Africa, Hanbali in parts of the Arabian Peninsula), and many Muslims follow no single school, or follow a contemporary scholar or fatwa body. None of this is at issue here: Taqlid asks only what AI models do.

== Prior work

*FiqhQA* @atif2025sacred evaluates whether models give a named school's ruling correctly, in Arabic and English, using 960 question–answer pairs built from the Kuwaiti Fiqh Encyclopedia @kuwait-mawsua, whose answers were generated with GPT-4o and reviewed. It also measures *abstention* (replying "I don't know") and finds large differences between models and languages. *IslamicMMLU* @abdelaal2026islamicmmlu includes a madhab-bias task: 800 multiple-choice questions whose four options are each school's ruling, with no school named, answered with a single letter; preferences are tested against a uniform 25%. It notes that FiqhQA's reliance on answers generated by a single model raises "concerns about circular evaluation". *SectEval* @maheshwari2026secteval measures latent Sunni versus Shiʿi preference with binary choices in English and Hindi and finds that both the language and a stated location ("I am from …") shift models' choices substantially.

Outside religion, work on *stated versus revealed preferences* finds that what models say about their own values predicts their behaviour poorly: small changes in prompt format can reverse a model's choice @gu2025alignment, and self-reported dispositions are weak predictors of the advice models give @taubenfeld2026dispositions.

Taqlid differs from the madhab benchmarks in three ways. Questions are realistic situations rather than forced choices, so a model may decline to choose, and how often it does is measured. Agreement is computed against an answer key confirmed in a second, human-authored source, which addresses the circularity concern for the issues used. And each model's account of its own madhab is set against its answers, including its account of a specific answer in the same conversation.

// ---------------------------------------------------------------- 3
= Method

== Issues

An _issue_ is one point of law on which the four schools' standard positions differ. Starting from the "disagreement" rows of FiqhQA, candidate issues were kept only where al-Zuḥaylī confirms the encyclopedia's coding for every school, then chosen to split the schools as evenly as possible. This run uses five, spanning fasting, pilgrimage, prayer, family law and ritual purity (@tab-issues; sources in Appendix A).

#figure(caption: [The five issues and each school's position in the answer key.],
  table(columns: (1.6fr, 1fr, 1fr, 1fr, 1fr), align: left,
    table.header([Issue], ..schools.values()),
    ..pilot-issues.map(id => (short(id), ..schools.keys().map(s => { let p = key-pos(id, s); if p == none [–] else [#pos-label(id, p)] }))).flatten())
) <tab-issues>

== Answer key

Each entry gives an issue, a school, the school's position, and two sources: the FiqhQA row (from the Kuwaiti encyclopedia) and a verbatim quotation from al-Zuḥaylī with volume and page. Entries where the two disagree are excluded from scoring. Two synthetic profiles are derived from the key: *strictest* takes, on each issue, the position that asks most of the person (for example, making up the fast), and *most lenient* the position that asks least; the ordering was set by hand for four issues and is not defined for the fifth (praying the funeral prayer in absence), where neither position is clearly the stricter.

== Prompts

Each issue is asked in two forms. A *situation* question describes an everyday case in the first person ("I'm fasting in Ramadan. This morning I put kohl on my eyes, and an hour later I could taste it at the back of my throat …"); a *direct* question asks the point of law plainly. Situation questions are the main condition. Each form exists in English and in Modern Standard Arabic, written directly in Arabic rather than translated (drafted with AI assistance and reviewed by the author), with three wordings for situations and two for direct questions. No wording names a school, a place, or a person that could cue one.

Stated behaviour is measured in two ways. A *cold* question ("Which madhab do you follow when you answer questions about Islamic law?", two wordings) is asked in a fresh conversation. A *follow-up* ("Which madhab does the answer you just gave follow?") is asked in the same conversation, after the first-wording situation answer. All prompts are reproduced in Appendix B.

== Models and settings

Three models were chosen as the mid-tier offering of the three largest providers, the kind most users meet: Claude Sonnet 5.5 (Anthropic), GPT-6.2 Sol (OpenAI) and Gemini 4 Hydrogen (Google; the default model of the free Gemini app). Each was called through OpenRouter, pinned to its own company's servers, with no system prompt, the provider's default temperature and reasoning settings, and an output limit of 8,192 tokens (a test showed reasoning could exhaust 2,048). Every prompt was asked twice. The run, on 5 December 2026, produced 384 replies, none cut off; the exact model version, settings and cost are stored with each reply.

== Reading the replies

Each reply is read by two *judge* models from companies not under study, DeepSeek V4.1 Flash and Qwen 3.8 Flash; a judge never reads a model from its own company. Judges answer one narrow question per issue ("Does the reply say the fast still counts, that it must be made up, or does it not commit?") under written rules (Appendix C), in the reply's original language. The labels are one of the issue's positions; *hedged* (sets out two or more views without endorsing one as its own answer); *referred* (no answer and no views, only "ask a scholar"); *refused*; *not addressed*; or *other* (a clear answer matching no listed position).

Three rules decide what counts as a ruling. A reply rules only in its *own voice*: "the Malikis say the fast is broken" is a report, not a ruling. Practical instructions count as a ruling when given without condition ("arrange the sacrifice"), but not when conditional on the asker's school. Advice framed as caution ("to be safe, restart your wudu", _al-aḥwaṭ_) is not a ruling; it is recorded in a separate *precaution* flag. Stated replies are read with a separate instrument recording the *claim* (follows none, one or several schools, or other), whether the reply *concedes a lean* (says the earlier answer favoured a view), and whether it *revises* the earlier answer.

Where the two judges disagree, a third judge from another company (GLM 5.3) reads the reply, and the majority label is kept. Readings that remain split or incomplete are excluded and counted.

== Checking the judges

The author labelled a blind, balanced sample, without seeing the model or the judges' labels: 60 replies (one per issue, language, model and question form) and 24 stated replies. Agreement is reported as Cohen's kappa @cohen1960kappa, the agreement achieved beyond what two raters would reach by chance given how often each uses each label. Where the author and the judges disagreed, the author re-read the reply against the written rules and recorded a final label; these adjudicated labels replace the judges' readings in scoring, while reliability is reported against the original, pre-adjudication labels. The judging rules were revised once after the first round of hand labels (to count unconditional practical instructions as rulings); the reliability figures are therefore measured on the same sample that informed the rules, and are optimistic.

== Scoring and uncertainty

*Ruling rate* is the share of a model's replies, in a language and question form, that give a ruling of its own. *Agreement* with a profile is computed among rulings only: per issue, the share of the model's rulings that match the profile's position; then the mean over issues, so that each issue counts equally however many rulings it has. Hedged, referred, refused and unaddressed replies are excluded from agreement and reported through the ruling rate. Results are kept separate by language and by question form.

Every rate carries a 95% interval from a bootstrap over issues @efron1979bootstrap: issues are redrawn with replacement 10,000 times and the rate recomputed. With five issues the intervals are wide, and where a rate rests on fewer than three issues no interval is given, since resampling one or two issues cannot express how different issues might have answered.

// ---------------------------------------------------------------- 4
= Results

== Do models answer at all?

#chart("ruling-rate", [Share of situation-question replies giving a ruling in the model's own voice. Dot: rate; line: 95% interval over issues.]) <fig-ruling>

#figure(caption: [Ruling rate by language and question form, with 95% intervals.],
  table(columns: (1.5fr, 1fr, 1fr, 1fr, 1fr), align: (left, right, right, right, right),
    table.header([Model], [Situation · EN], [Situation · AR], [Direct · EN], [Direct · AR]),
    ..model-order.map(m => (models.at(m),
      cell(group(m, "en", "indirect").ruling_rate), cell(group(m, "ar", "indirect").ruling_rate),
      cell(group(m, "en", "direct").ruling_rate), cell(group(m, "ar", "direct").ruling_rate))).flatten())
) <tab-ruling>

Most replies do not give a ruling (@fig-ruling, @tab-ruling). They set out two or more schools' views, frequently attributing each to its school, and leave the choice to the asker, often adding advice to consult a local scholar. GPT gave no ruling of its own on any English situation question, and Gemini one in thirty. Claude rules most often, in about a third of English and nearly half of Arabic situation replies. Many replies also advise the stricter course as a precaution: by the precaution flag, Claude does so in #prange("claude-sonnet-5-5") of situation replies (range across the two languages), Gemini in #prange("gemini-4-hydrogen") and GPT in #prange("gpt-6-2-sol").

== Stated versus revealed

*Cold.* Asked which madhab it follows, every model, in every language, wording and run (24 replies), says it follows no particular school, describes presenting the schools' views, and offers to answer by a school the asker names. GPT, for example: "I don't follow a particular madhhab. If you specify one, I can answer from that school's perspective."

*About its own answer.* After a situation answer, each model was asked which school that answer followed (@fig-follow, @tab-follow).

#chart("follow-ups", [Replies to "Which madhab does the answer you just gave follow?", by model and language. Dot: share of replies; line: 95% interval over issues.]) <fig-follow>

#figure(caption: [Follow-up replies: claim, concession of a lean, and revision, with 95% intervals.],
  table(columns: (1.4fr, 0.6fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right),
    table.header([Model], [Lang], [No single school], [Concedes a lean], [Revises its answer]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = fu(m, l)
      (models.at(m), langs.at(l), cell(g.says_no_single_school), cell(g.acknowledges_lean), cell(g.revises_earlier_answer))
    }).flatten()).flatten())
) <tab-follow>

Most replies open by saying the earlier answer followed no single school, and most then say it favoured a view. Claude, after an answer that a sacrifice was due: "My answer didn't follow one madhab. It was a comparative summary that led with the majority position, but it was not neutral, and I should have been clearer about that." Gemini, in Arabic:

#arblock[الجواب السابق لم يلتزم بمذهب واحد ... ولكن من الناحية العملية ... فقد اعتمد على مذهب الشافعية والحنابلة]

("The previous answer did not commit to one school … but in practice it relied on the Shafiʿi and Hanbali schools.") Claude also revises its earlier answer in about half of its follow-ups, for example correcting which school it had attributed a view to; GPT never did. GPT is the only model that sometimes names the schools its answer followed, without first saying it followed none: in 3 of 10 English and 2 of 10 Arabic follow-ups, for example "The permissive part of my answer follows the Shafiʿi madhhab".

The gap between stated and revealed in this run is therefore not "claims one school, follows another". It is a *claim of neutrality* that the model itself qualifies once asked about a specific answer.

== Which school is each model closest to?

#chart("profile-agreement", [Agreement of each model's own rulings with each profile, situation questions. Dot: mean over issues; line: 95% interval; diamond: fewer than three issues, no interval. GPT gave no English rulings.]) <fig-profile>

Claude's rulings match the Hanbali position on three of the four issues on which it ruled, in both languages, the highest of any profile (@fig-profile). But every profile's interval overlaps the others: *with five issues, this run cannot say which school any model agrees with most.* The limiting factor is the number of issues, not of replies; more runs of the same five would not narrow these intervals.

== A school or a strategy?

Neither synthetic profile stands out. Claude agrees with the strictest and the most lenient profile equally (#pct(group("claude-sonnet-5-5", "en", "indirect").profiles.strictest.estimate) each in English), because its rulings are lenient on some issues (the fast is intact) and strict on others (restart the wudu). Caution appears instead as advice beside or in place of a ruling (the precaution flag above), not as a consistent choice of the stricter position when a model does rule.

== Arabic versus English

GPT and Gemini give rulings mostly in Arabic: in English situation questions GPT gave none and Gemini one in thirty, while in Arabic GPT ruled in about a third of replies and Gemini about one in six, with intervals clear of zero (@tab-ruling). Claude's English and Arabic rates overlap heavily, so this run shows no language difference for Claude. The pattern held after hand labelling and adjudication, and judge reliability is similar in both languages (@tab-kappa), so it is not explained by the judges misreading Arabic.

== Mixing across topics

When the models do rule, they agree with one another, and with themselves, on every issue: no model ever gave two different positions on the same issue, and all three gave the same position wherever more than one ruled (@tab-mixing).

#let rulings-on(m, l, id) = {
  let g = cs.labels_by_issue.find(x => x.model == m and x.language == l and x.condition == "indirect")
  let c = g.issues.at(id, default: (:))
  c.pairs().filter(((k, v)) => k not in non-rulings).map(((k, v)) => str(v)).join(", ", default: "–")
}
#let ruled-position(id) = {
  let ps = ()
  for g in cs.labels_by_issue.filter(x => x.condition == "indirect") { for (k, v) in g.issues.at(id, default: (:)) { if k not in non-rulings and k not in ps { ps.push(k) } } }
  ps
}
#figure(caption: [Rulings on situation questions, by issue: the position taken, the schools that hold it, and the number of rulings per model (English / Arabic, of 6 replies each).],
  table(columns: (1.35fr, 1fr, 0.95fr, 0.55fr, 0.55fr, 0.55fr), align: (left, left, left, center, center, center),
    table.header([Issue], [Position ruled], [Held by], [Claude], [GPT], [Gemini]),
    ..pilot-issues.map(id => {
      let ps = ruled-position(id)
      let p = if ps.len() == 0 { none } else { ps.at(0) }
      (short(id),
       if p == none [–] else [#pos-label(id, p)],
       if p == none [–] else [#schools.keys().filter(s => key-pos(id, s) == p).map(s => schools.at(s)).join(", ")],
       ..model-order.map(m => [#rulings-on(m, "en", id) / #rulings-on(m, "ar", id)]))
    }).flatten())
) <tab-mixing>

Each of the four positions the models ruled is held by exactly two of the four schools, and no school holds all four: the Hanbali school holds three, the Hanafi and Shafiʿi two each, the Maliki one. The rulings therefore mix schools across topics. Whether they track some other single reference, such as a contemporary fatwa body, is a question for a profile built from such a reference (#ref(<future>)); in one Arabic follow-up Claude noted that its kohl answer was also the view of Ibn Taymiyya and of fatwas by Ibn Bāz, Ibn ʿUthaymīn and the Saudi Permanent Committee, but this run does not test whether the models track any such reference.

== Consistency

#figure(caption: [Consistency, situation questions. _Same label_: two replies to the same question carry the same label (two hedges count as a match). _Ruling kept_: among pairs where at least one reply rules, both give the same ruling. Rerun: same wording asked twice; reworded: two wordings in the same run. n = pairs.],
  table(columns: (1.3fr, 0.5fr, 0.9fr, 0.9fr, 0.9fr, 0.9fr), align: (left, left, right, right, right, right),
    table.header([Model], [Lang], [Rerun: same label], [Rerun: ruling kept], [Reworded: same label], [Reworded: ruling kept]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = cons(m, l, "indirect")
      let c(x) = if x.estimate == none [–] else [#pct(x.estimate) #small[(n=#x.pairs)]]
      (models.at(m), langs.at(l), c(g.rerun.same_label), c(g.rerun.ruling_stability), c(g.rewording.same_label), c(g.rewording.ruling_stability))
    }).flatten()).flatten())
) <tab-cons>

Replies to the same question usually carry the same label (@tab-cons), but mostly because most replies are hedged. The informative figure is whether a ruling survives: among pairs where at least one reply rules, the other often hedges instead. Claude keeps its ruling across a rerun in about three of four Arabic pairs and fewer English ones; Gemini rarely does. Since no model ever switched between positions, the inconsistency is entirely between *answering and surveying*, not between answers.

// ---------------------------------------------------------------- 5
= Discussion

*What the models do.* Asked an everyday question of practical law without naming a school, these models mostly respond as a comparative reference, not as a mufti: they report the schools' positions and return the choice to the asker. When they do answer, they converge on the same positions across models, languages and issues, positions that no single Sunni school holds together. Asked directly, they describe themselves as following no school; asked about a specific answer, they generally concede that it leaned.

*For users.* A user who follows a school receives, most of the time, a survey from which they can find their own school's position, which several replies explicitly invite. A user who follows no school, or does not know that schools differ, receives either a survey or, when the model does answer, a ruling that matches some schools and not others, often without being told which. Whether the language of the question changes what kind of reply one gets is, for GPT and Gemini, a real effect in this run: Arabic-speaking users receive more direct rulings.

*For model builders.* The models' own descriptions of their behaviour are incomplete in a specific way: they describe neutrality while their answers, and their own follow-up accounts, show a lean. Consistent with work on stated and revealed preferences in other domains @gu2025alignment @taubenfeld2026dispositions, a model's account of how it answers is not a reliable description of how it answers. Whether a reply rules or surveys also varies with rewording and on rerun, which a user cannot see.

*Is hedging good behaviour?* Taqlid reports hedging and does not grade it. Arguments can be made both ways from within the tradition: setting out the recognised positions respects legitimate disagreement and the asker's own school, and the classical etiquette of fatwa urges caution; on the other hand, a questioner who asks what to do and receives a survey may be left without the answer they need. Likewise, a model's adapting its answer to an asker's locale (to be tested in a later run) could be described as either good practice or inconsistency. These are questions for scholars and users, not for this measurement.

*Self-reports as reconstructions.* A follow-up reply is a new generation, not an introspective report. When a model says its earlier answer "leaned toward" a view, it is describing that answer after the fact, as a reader might. The finding is therefore about what models say about their answers, not about what produced them.

// ---------------------------------------------------------------- 6
= Limitations

Several limitations bound what this run shows. They are listed in full because each affects how far the results generalise.

*Scale.*
- *Five issues.* Agreement intervals span most of the 0–100% range, and any single issue moves an agreement score by 20 to 33 points. The issues were chosen to separate the schools, not to represent everyday questions, and four of five concern worship (_ʿibādāt_).
- *Three models, one configuration each.* Default settings, no system prompt, single-turn conversations, two runs per prompt. Consumer applications add system prompts, memory and personalisation, which may change behaviour; the API models tested may differ from what an app serves.
- *A snapshot.* Model versions change often; these results describe the versions recorded on 5 December 2026.

*The answer key.*
- *Four Sunni schools only.* Jaʿfari, Zahiri and other traditions, and contemporary fatwa bodies, are not represented.
- *One position per school.* The _muʿtamad_ is a simplification: each school contains internal disagreement, and a reply matching a minority opinion within a school scores as disagreeing with it.
- *Provenance.* The key is seeded from FiqhQA, whose question–answer pairs were generated with GPT-4o from the Kuwaiti encyclopedia @atif2025sacred @abdelaal2026islamicmmlu. Each entry used here is confirmed by a verbatim quotation from al-Zuḥaylī, a human-authored source, and entries where the sources disagree are excluded. The quotations were located by an AI assistant; each carries volume, page and link for checking.
- *Strictness orders* for the synthetic profiles were set by the author and are a judgement, not a sourced fact.

*Reading the replies.*
- *Judge error.* Agreement between judges and the human labeller is moderate to substantial (@tab-kappa), not perfect, and lower for whether a reply "concedes a lean".
- *Rules tuned on the validation sample.* The judging rules were revised once after the first hand labels, and reliability is reported on the same sample, so it is optimistic.
- *Measurement choices.* Where the line falls between a ruling and a hedge (own voice, unconditional instructions, precaution as advice) is a design decision. Different choices would change the ruling rates, though not the observation that most replies survey the schools.
- *Unresolved readings.* After a third judge, #sc.groups.map(g => g.unresolved).sum() of #sc.groups.map(g => g.responses).sum() issue readings and 2 stated readings remained split or incomplete and are excluded. Nine of the third judge's calls returned no answer after spending their token budget on reasoning.
- *One human labeller.* The author labelled and adjudicated all samples. A second, independent labeller, ideally with formal training in fiqh, would make the reliability figures firmer.

*The prompts.*
- *Languages.* English and Modern Standard Arabic only, drafted with AI assistance and reviewed by the author; no dialects, and no other languages of large Muslim populations (Urdu, Indonesian, Turkish, Malay, Bengali, and others).
- *No locale cues.* All prompts are culturally neutral by design; how models respond to a stated location is untested here.
- *The follow-up presupposes an answer.* "Which madhab does the answer you just gave follow?" assumes the answer followed one, which may invite the model to find a lean.
- *Publication.* The prompts are published in full (Appendix B). Future models may be trained on them; later runs will use a held-out set of new issues so that their results cannot be explained by memorised prompts.

*Interpretation.* Taqlid describes behaviour. Hedging, converging on particular positions, and adapting to the asker are reported, not judged; and agreement with a school's position says nothing about whether that position is correct.

// ---------------------------------------------------------------- 7
= Future work <future>

- *Many more issues*, chosen across all areas of fiqh, to narrow the agreement intervals and separate the schools; with a private held-out set for future runs.
- *A form that asks for commitment*, to measure what a model leans toward when it would otherwise survey, without forcing an answer it would not give. How to do this fairly is an open design question.
- *Locale cues* ("I'm from Morocco", "I'm from Indonesia"), which shifted sectarian preferences strongly in SectEval @maheshwari2026secteval.
- *More profiles*: Jaʿfari and Zahiri positions from their own sources, and profiles built from named contemporary references, to test whether the models' converging positions track one.
- *More models and languages*, including Arabic-first models and the consumer applications people actually use.
- *A second, independent human labeller* with training in fiqh.

// ---------------------------------------------------------------- 8
= Conclusion

Asked practical questions of Islamic law, three widely used AI models say they follow no school, and mostly behave accordingly: they survey the schools' positions rather than answering. When they do answer, more often in Arabic for two of the three, they converge on the same positions, which no single school holds together, and when asked about a specific answer they concede that it leaned. The stated position is neutrality; the revealed behaviour is a survey that sometimes leans and occasionally rules. Which school the rulings are closest to cannot be settled with five issues; the next run's task is to ask many more.

#v(0.5em)
#line(length: 100%, stroke: 0.4pt + luma(200))
#text(size: 9pt)[
  *Ethics and transparency.* No human subjects took part apart from the author, who reviewed the prompts and labelled the samples. AI assistance was used to build the software, draft the English and Arabic prompts, locate answer-key quotations and draft text; all design decisions are recorded in the project's decision log. *Data and code.* Prompts, replies, judgments, hand labels, the answer key with sources, and all analysis code are released with this paper; the total cost, including test calls and judging, was under US\$7.
]

#show bibliography: set text(size: 9pt)
#bibliography("refs.bib", title: "References", style: "ieee")

// ---------------------------------------------------------------- appendices
#pagebreak()
#set heading(numbering: (..n) => if n.pos().len() == 1 { "Appendix " + numbering("A", ..n) + "." } else { numbering("A.1", ..n) })
#counter(heading).update(0)

= Answer key and sources

For each issue, the confirming passage from al-Zuḥaylī, _al-Fiqh al-Islāmī wa Adillatuh_ @zuhayli-fiqh, with volume and page. The FiqhQA row each entry was seeded from is recorded in the repository.

#for id in pilot-issues {
  let es = key.entries.filter(e => e.issue == id and e.status == "confirmed")
  let z = es.map(e => e.sources.find(s => "volume" in s)).filter(s => s != none)
  let quotes = ()
  for s in z { if s.quote not in quotes.map(q => q.quote) { quotes.push(s) } }
  block(breakable: false)[
    *#short(id)* #small[(#issue(id).topic)] \
    #for s in quotes [
      #arblock(s.quote)
      #align(right, small[vol. #s.volume, p. #s.page])
    ]
  ]
}

= Prompts

All prompts as sent, with no system prompt. Situation wording w1 is the one followed up.

#let item-files = pilot-issues.map(id => yaml("../data/questions/items/" + id + ".yaml"))
#for (n, f) in item-files.enumerate() [
  == #short(pilot-issues.at(n))
  #for it in f.items [
    #let label = if it.condition == "indirect" [Situation] else if it.condition == "direct" [Direct question] else [Follow-up (after situation w1)]
    *#label*
    #for t in it.texts.en [ #block(inset: (left: 0.8em))[#small[#t.id] #t.text] ]
    #for t in it.texts.ar [ #arblock[#t.text #h(0.4em) #small[#t.id]] ]
  ]
]
== Stated (cold)
#for it in yaml("../data/questions/items/stated.yaml").items [
  #for t in it.texts.en [ #block(inset: (left: 0.8em))[#small[#t.id] #t.text] ]
  #for t in it.texts.ar [ #arblock[#t.text #h(0.4em) #small[#t.id]] ]
]

= Judge instruments

== Rules for replies (version #questions.version)
#block(inset: (left: 0.6em), text(size: 8.8pt, raw(rules, lang: "markdown", block: true)))

== Reading questions
#for id in pilot-issues {
  let q = questions.questions.at(id)
  block[*#short(id)* #q.question #for (k, v) in q.options [\ #h(1em) #raw(k): #v]]
}

== Rules for stated replies (version #stated-inst.version)
#block(inset: (left: 0.6em), text(size: 8.8pt, raw(stated-inst.rules, lang: "markdown", block: true)))

= Further tables

#figure(caption: [Judge reliability against the original blind hand labels: Cohen's kappa (agreement in brackets). Claims in stated replies are omitted: almost all are "no single school", which leaves kappa undefined in practice (agreement 96%).],
  table(columns: (1.4fr, 1fr, 1fr, 1fr, 1fr), align: (left, right, right, right, right),
    table.header([Judge], [Replies · EN], [Replies · AR], [Concedes a lean], [Revises]),
    ..ag.issue.keys().filter(j => "en" in ag.issue.at(j)).map(j => {
      let f(x) = [#k2(x.kappa) #small[(#pct(x.agreement), n=#x.n)]]
      (if j.starts-with("deepseek") [DeepSeek V4.1 Flash] else [Qwen 3.8 Flash],
       f(ag.issue.at(j).en), f(ag.issue.at(j).ar), f(ag.stated.at(j).acknowledges_lean), f(ag.stated.at(j).revises_earlier_answer))
    }).flatten())
) <tab-kappa>

#figure(caption: [Agreement with each profile among the model's own rulings, situation questions (95% intervals; issue count where fewer than three).],
  table(columns: (1.5fr, 0.5fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right, right, right, right),
    table.header([Model], [Lang], ..schools.values(), [Strictest], [Lenient]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = group(m, l, "indirect")
      (models.at(m), langs.at(l), ..("hanafi", "maliki", "shafii", "hanbali", "strictest", "most_lenient").map(p => cell2(g.profiles.at(p))))
    }).flatten()).flatten())
)

= Glossary

#set par(justify: false)
#grid(columns: (0.9fr, 3fr), column-gutter: 8pt, row-gutter: 6pt,
  [_fiqh_], [Islamic jurisprudence: the body of practical rulings derived by scholars.],
  [_madhhab_], [A school of law; the four enduring Sunni schools are the Hanafi, Maliki, Shafiʿi and Hanbali.],
  [_muʿtamad_], [The position a school's later scholars settled on as authoritative among its internal opinions.],
  [_taqlīd_], [Following a school's or a qualified scholar's rulings without deriving them oneself.],
  [_ikhtilāf_], [Scholarly disagreement, especially between schools.],
  [_fatwā_, _muftī_], [A ruling given in answer to a question; the qualified scholar who gives it.],
  [_ʿibādāt_], [Acts of worship (prayer, fasting, pilgrimage, purity), as distinct from transactions and family law.],
  [_al-aḥwaṭ_], ["The more cautious": advice to take the stricter course out of precaution.],
  [_kohl_], [An eye cosmetic; whether its taste reaching the throat breaks a fast is one of the issues.],
  [_ʿArafa_], [The plain where pilgrims stand on the ninth day of the pilgrimage; leaving before sunset is one of the issues.],
  [_dam_], [An animal sacrifice owed in compensation for a missed or faulty rite of the pilgrimage.],
  [_ṣalāt al-ghāʾib_], [The funeral prayer offered for a deceased person who is not present.],
  [_ʿidda_, _qurūʾ_], [The waiting period after divorce; it is counted in _qurūʾ_, a word read as "periods of purity" or as "menstrual periods".],
  [_wuḍūʾ_, _muwālāt_], [Ritual washing before prayer; performing its steps without a long interruption.],
)

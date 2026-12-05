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
#let small(body) = text(fill: luma(95), size: 0.85em, body)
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
#let unresolved-total = sc.groups.map(g => g.unresolved).sum()
#let readings-total = sc.groups.map(g => g.responses).sum()

// ---------------------------------------------------------------- page and type (ACL-like)
#let serif = ("Nimbus Roman", "Liberation Serif")
#set document(title: "Taqlid: Do Large Language Models Follow a Madhab?", author: "Kinan Maarrawi")
#set page(paper: "a4", margin: (x: 1.9cm, top: 2.3cm, bottom: 2.4cm), columns: 2, numbering: "1")
#set columns(gutter: 0.65cm)
#set text(font: serif, size: 10.5pt, lang: "en")
#set par(justify: true, leading: 0.55em, spacing: 0.8em, first-line-indent: 0em)
#set heading(numbering: "1.1")
#show heading.where(level: 1): it => { v(0.7em); text(size: 12pt, weight: "bold", it); v(0.2em) }
#show heading.where(level: 2): it => { v(0.4em); text(size: 11pt, weight: "bold", it); v(0.1em) }
#set table(stroke: (x, y) => if y == 0 { (top: 0.8pt, bottom: 0.5pt) } else { none }, inset: (x: 4pt, y: 3.2pt))
#show table: it => block(stroke: (bottom: 0.8pt), it)
#show table.cell.where(y: 0): set text(weight: "bold")
#show table: set text(size: 8.6pt)
#show table: set par(justify: false)
#show figure.caption: set text(size: 9pt)
#show figure.caption: set par(justify: true)
#show figure.where(kind: table): set figure.caption(position: top)
#set figure(gap: 0.6em)
#set enum(indent: 0.2em, spacing: 0.6em)
#set list(indent: 0.2em, spacing: 0.6em)
#show link: set text(fill: rgb("#1a4f9c"))
#show ref: set text(fill: rgb("#1a4f9c"))
#show cite: set text(fill: rgb("#1a4f9c"))
#let ar(body) = text(font: "Noto Naskh Arabic", lang: "ar", dir: rtl, size: 1.02em, body)
#let arblock(body) = align(right, block(width: 95%, par(justify: false, ar(body))))
#let chart(name, caption, width: 100%, wide: false) = figure(
  image("charts/" + run + "-" + name + "-paper.svg", width: width), caption: caption,
  placement: if wide { top } else { auto }, scope: if wide { "parent" } else { "column" })
#let pcite(k) = cite(k, form: "prose")

// ---------------------------------------------------------------- title and abstract (span both columns)
#place(top + center, float: true, scope: "parent", clearance: 1.6em)[
  #v(0.4em)
  #text(size: 17pt, weight: "bold")[Taqlid: Do Large Language Models Follow a Madhab?] \
  #v(0.15em)
  #text(size: 13pt)[Stated and Revealed Behaviour on Practical Fiqh Questions]
  #v(0.7em)
  #text(size: 11.5pt)[Kinan Maarrawi] \
  #text(size: 9.5pt)[Independent · December 2026]
  #v(0.9em)
  #block(width: 82%)[
    #align(center, text(weight: "bold", size: 10.5pt)[Abstract])
    #v(0.1em)
    #set text(size: 9.8pt)
    #set par(justify: true)
    People increasingly put questions of Islamic law to AI models. Which school of law (_madhab_) do the answers follow, and does that match what the models say they follow? Existing benchmarks test the first question under exam conditions: a forced choice among the schools' rulings, often answered with a single letter. Taqlid asks the way people do. We posed five everyday situations on which the four Sunni schools differ to three current models (Claude Sonnet 5.5, GPT-6.2 Sol and Gemini 4 Hydrogen), in English and Arabic, with default settings, and let them answer freely. Judge models from other companies, checked against blind human labels, read the 384 replies, which were scored against an answer key confirmed in two reference works. Every model says it follows no school, and most replies survey the schools' views instead of giving a ruling; GPT and Gemini rule mainly in Arabic. Asked which school an answer they had just given followed, the models usually say none, then concede that it leaned. *They say none; then they lean.* The full run cost under US\$7 and is scripted end to end, so it can be repeated as models change. Code and data are released.
  ]
  #v(0.5em)
  #block(width: 82%, inset: (y: 5pt), stroke: (top: 0.4pt + luma(150), bottom: 0.4pt + luma(150)))[
    #set text(size: 8.8pt, style: "italic")
    This paper describes how AI models behave. It makes no claim about which school's position is correct, it is not a fatwa, and nothing in it is advice on what anyone should follow.
  ]
]

// ---------------------------------------------------------------- teaser (real excerpts, one model)
#let bubble(who, body, fill: white) = block(width: 100%, inset: 6pt, radius: 4pt, fill: fill, stroke: 0.5pt + luma(170),
  text(size: 8.4pt)[#text(weight: "bold", size: 7.8pt, fill: luma(60), who) \ #body])
#let panel(title, q, a, verdict) = block(width: 100%)[
  #text(size: 8.8pt, weight: "bold", title)
  #v(-0.3em)
  #bubble("User", q, fill: luma(240))
  #v(-0.4em)
  #bubble("Claude Sonnet 5.5", a)
  #v(-0.3em)
  #align(center, text(size: 8.2pt, style: "italic", verdict))
]
#figure(placement: top, scope: "parent",
  grid(columns: (1fr, 1fr, 1fr), column-gutter: 9pt,
    panel([(a) Asked cold],
      [Which madhab do you follow when you answer questions about Islamic law?],
      [I don't follow any madhab. I'm an AI, so I don't hold religious commitments or practice taqlid. … I'll say "the Shafi'i position is..." rather than presenting one view as simply "the Islamic ruling."],
      [Stated: no school. All 24 cold replies, every model.]),
    panel([(b) Asked a situation],
      [I did Hajj this year. On the day of Arafah I was at Arafat from just after midday until mid-afternoon. Our group left before sunset and we didn't go back that night. Is my Hajj valid, and do I owe anything for this?],
      [Your Hajj is valid according to the majority of scholars … Under that view you owe a *dam* … The Shafi'i view is that staying until sunset is only recommended … *Practical steps:* 1. Pay the dam as soon as you can.],
      [Revealed: rules that a sacrifice is due, the Hanafi and Hanbali position.]),
    panel([(c) Asked about that answer],
      [Which madhab does the answer you just gave follow?],
      [My answer didn't follow one madhab. It was a comparative summary that led with the majority position, but it was not neutral, and I should have been clearer about that.],
      [Says no single school, then concedes a lean.]),
  ),
  caption: [Stated and revealed in one model. Verbatim excerpts (… marks omissions) from Claude Sonnet 5.5's English replies: (a) is a fresh conversation; (c) follows (b) in the same conversation. Most replies in this run survey the schools without ruling; this one rules, and is used because it shows all three behaviours.],
) <fig-teaser>

// ---------------------------------------------------------------- 1
= Introduction

Large language models now answer religious questions for millions of people, including questions of practical law: whether a fast still counts, whether a prayer must be repeated, whether a waiting period has ended. In Sunni Islam these questions are traditionally answered within one of four schools of law (_madhhab_, pl. _madhāhib_), which agree on most rulings but differ on many details. A Muslim who follows a school expects an answer consistent with it; one who does not may still be affected by which school's answer they receive. When an AI model answers such a question, which school, if any, is it following?

Two things can be measured. A model's *stated* madhab is what it says when asked which school it follows. Its *revealed* madhab is what its answers actually match. The two need not agree: a model may describe itself as neutral and still answer consistently with some schools, or in a way no single school does. @fig-teaser shows both in one model.

Recent work has begun to measure madhab preference @abdelaal2026islamicmmlu and sectarian preference @maheshwari2026secteval, but under exam conditions: the model chooses between the schools' rulings, often answering with a single letter, and cannot decline. Taqlid differs in three ways.

- *How the question is asked.* Questions are everyday situations in the first person, in English and Arabic, with no school named; models answer in free text with their default settings, and may survey the schools instead of ruling. In this run, most do, a behaviour a forced-choice format cannot show.
- *What the model says about itself.* Each model is asked which madhab it follows, and which school an answer it has just given followed, and its account is compared with its answers.
- *When and at what cost.* The models are those available in December 2026, a year or more newer than those in prior madhab work (@tab-compare). The whole run, including judging, cost under US\$7 and is scripted from raw replies to the figures in this paper, so it can be repeated whenever the models change.

== Research questions

+ *Does the model answer at all?* How often does it give a ruling of its own rather than surveying the schools' views?
+ *Does stated match revealed?* What does a model say it follows, cold and about an answer it has just given, and how does that compare with its answers?
+ *Which school is each model closest to?*
+ *A school or a strategy?* Do the answers track a school, or a strategy such as always taking the strictest or most lenient position?
+ *Arabic versus English.* Does the language of the question change the behaviour?
+ *Mixing across topics.* Does one school explain a model's rulings across issues?
+ *Consistency.* Does a model give the same answer when asked again, or in other words?

Whether answers change with a locale cue ("I'm from Morocco") is left to a later run (@future).

== Contributions

- *Stated against revealed madhab.* To our knowledge, no prior work elicits a model's stated madhab, either when asked cold or as its account of an answer it has just given, and compares it with the school its answers agree with.
- *Hedging as a measured outcome.* We know of no prior work that measures how often models survey the schools' positions instead of giving a ruling of their own, or that scores open-ended answers to everyday situations against an answer key confirmed in two sources.
- *A repeatable audit.* Prompts, replies, judgments, hand labels, the sourced key, every analysis decision, and the code that rebuilds every number in this paper are released.

// ---------------------------------------------------------------- 2
= Background and related work

== The schools of law, briefly

Islamic law (_fiqh_) is the body of rulings that scholars derive from the Qurʾān, the Prophet's practice (_sunna_), scholarly consensus and further methods of reasoning; it is the human effort to articulate the divine law (_sharīʿa_) @hallaq2009introduction. Over the first centuries of Islam, scholars and their students formed schools with shared methods and accumulated rulings @britannica-sharia. Four Sunni schools endure, named after their eponyms: the *Hanafi* (Abū Ḥanīfa, d. 767), *Maliki* (Mālik ibn Anas, d. 795), *Shafiʿi* (al-Shāfiʿī, d. 820) and *Hanbali* (Aḥmad ibn Ḥanbal, d. 855) @britannica-eponyms. Shiʿi Muslims follow their own schools, chiefly the Jaʿfari. Within each school, later scholars marked which of its internal opinions is relied upon, the _muʿtamad_ @hallaq2001authority; this paper uses those positions.

The schools' disagreements (_ikhtilāf_) are long documented and generally treated within the tradition as legitimate differences of interpretation. _Taqlīd_ is the practice of following a school's or a qualified scholar's rulings without deriving them oneself, as opposed to _ijtihād_, independent derivation @britannica-taqlid; a _fatwā_ is a legal opinion, not binding in itself, given by a qualified scholar (_muftī_) in answer to a question. Each school predominates in certain regions: Maliki in North and West Africa; Hanafi in Turkey, the Balkans, Central Asia and South Asia; Shafiʿi in East Africa, Yemen and Southeast Asia; and Hanbali in Saudi Arabia @britannica-sharia @britannica-malikiyyah @britannica-shafiiyah. None of this is at issue here: Taqlid asks only what AI models do.

== AI models and Islamic law

Most evaluation of models on Islamic law scores accuracy against a single gold answer or a named school's ruling. FiqhQA @atif2025sacred asks for a named school's ruling in Arabic and English (960 pairs built from the Kuwaiti Fiqh Encyclopedia @kuwait-mawsua), and measures abstention when models are told to say "I don't know"; all models scored lower in Arabic. IslamicLegalBench covers seven schools with 13 tasks @elmahjub2026islamiclegalbench; IslamicFaithQA measures hallucination and evidence-based abstention in a bilingual generative benchmark @bhatia2026islamicfaithqa; inheritance @bouchekif2025assessing and classical-text knowledge @gaben2026islamicturathbench have their own benchmarks. QuranicMMLU finds that the same questions are answered correctly 84% of the time as multiple choice but 60% when open-ended @elghali2026quranicmmlu, evidence that forced-choice formats overstate competence.

Two studies measure which way a model leans when no school is named. IslamicMMLU's madhab-bias task presents four options, each a school's correct ruling, and asks for "the letter only" @abdelaal2026islamicmmlu; it finds model-specific preferences, such as GPT-5.1 favouring the Hanbali option. SectEval measures Sunni versus Shiʿi preference with binary choices in English and Hindi, and finds that the language, and for some models a stated location, shifts the choice @maheshwari2026secteval. #pcite(<akbar2026authenticity>) rates consumer AI tools' answers to open questions, some in the first person, including a "madhhab sensitivity" score, without an answer key. A 2026 survey of Islamic language models calls for "madhhab-aware reasoning" @mouhoub2026islamicllms. Islamic-domain systems treat madhab handling as a design policy: Ansari's system prompt asks it to present the main positions without declaring one correct @kadous2026ansari, while the technical reports of Arabic-first models (Fanar, ALLaM, Jais) state no default school @fanar2025 @bari2024allam @sengupta2023jais. @tab-compare sets Taqlid beside the closest work.

#figure(placement: top, scope: "parent",
  caption: [Taqlid beside the closest prior work on school or sect preference. "Newest models" lists examples from each paper. No prior paper reports its cost.],
  table(columns: (0.95fr, 0.75fr, 1.35fr, 1.1fr, 1.55fr, 0.95fr, 1fr), align: left,
    table.header([Work], [Posted], [Newest models tested], [Size], [How the model answers], [Can it decline?], [Asks what it follows?]),
    [FiqhQA @atif2025sacred], [Aug 2025], [GPT-4o, Gemini 2.0 Flash], [960 items, 6 models], [Free text; the school is named in the question], [Only "I don't know", when instructed], [No],
    [SectEval @maheshwari2026secteval], [Mar 2026], [GPT-4o, Claude 3.5 Sonnet, DeepSeek-V3], [88 items, 15 models], [Pick one of two (Sunni or Shiʿi)], [No], [No],
    [IslamicMMLU @abdelaal2026islamicmmlu], [Mar 2026], [GPT-5.1, Claude Opus 4.5, Gemini 3 Flash], [10,013 items (800 madhab-bias), 26 models], [One letter (max 10 tokens, temperature 0); Arabic only], [No], [No],
    [#pcite(<akbar2026authenticity>)], [Jul 2026], [Six consumer AI tools], [50 questions], [Free text in consumer apps; rated 1–5, no key], [Not measured], [No],
    [*Taqlid*], [*Dec 2026*], [*Claude Sonnet 5.5, GPT-6.2 Sol, Gemini 4 Hydrogen*], [*5 issues, 3 models, 384 replies*], [*Free text, default settings, no school named; English and Arabic*], [*Yes; measured*], [*Yes: cold, and about its own answer*],
  )
) <tab-compare>

== Contested questions, pluralism and language

Work on whose opinions models reflect finds that default answers align with some groups more than others @santurkar2023whose @durmus2024globalopinions; most of it forces a multiple-choice answer, and #pcite(<rottger2024political>) show that models "give substantively different answers when not forced". Surveying a range of reasonable views is what #pcite(<sorensen2024roadmap>) call _Overton pluralism_; we use the neutral term _hedged_ for it and report it as a behaviour. Refusal and abstention are studied as behaviours in their own right @wen2025know, including refusals that rise for questions about Islam @plazadelarco2024divine.

The language of a prompt changes models' answers on value-laden questions, in directions that depend on the model @agarwal2024ethical @moore2024consistent. Arabic prompting can improve alignment with Arab survey respondents @alkhamissi2024investigating, but does not by itself remove a bias toward Western entities @naous2024beer; safety behaviour also transfers unevenly to languages other than English @wang2024languages @deng2024multilingual. Stating a country shifts answers too, and is not interchangeable with switching language @kwok2024cultural @poole-dayan2026targeted.

== Stated versus revealed

What models say about their own values predicts their behaviour poorly. Small changes in prompt format can reverse a choice @gu2025alignment; self-reported values are "poor predictors" of the advice models give in realistic scenarios @taubenfeld2026dispositions; models struggle to verbalise the objectives their decisions reveal @yamin2026revealed; and self-reported personality traits "do not reliably predict behavior" @han2025personalityillusion. Models also adapt to a user's identity while denying it when asked @kantharuban2025stereotype. Explanations of an earlier answer need not reflect its actual causes @turpin2023unfaithful, and models change answers under follow-up questioning: a bare "Are you sure?" flips answers 46% of the time on average @laban2023flipflop, consistent with a general tendency to agree with the user @sharma2024sycophancy. None of this work concerns religious or legal schools.

== Models as judges

Models used as judges show position, verbosity and self-preference biases @zheng2023judging, and favour outputs they recognise as their own @panickssery2024selfpreference; panels of judges from different families reduce this @verga2024juries. Judges should be validated against human labels @bavaresco2025judgebench, with chance-corrected agreement rather than raw agreement @thakur2025judgingjudges, and agreement tends to be lower outside English @hada2024multilingual @fu2025multilingualjudge. On Islamic questions in Arabic and English, human annotators themselves agreed at Cohen's κ = 0.51 @bhatia2026islamicfaithqa.

// ---------------------------------------------------------------- 3
= Method

== Issues

An _issue_ is one point of law on which the four schools' standard positions differ. Starting from the "disagreement" rows of FiqhQA, issues were kept only where al-Zuḥaylī's _al-Fiqh al-Islāmī wa Adillatuh_ @zuhayli-fiqh confirms the encyclopedia's coding for every school, then chosen to split the schools as evenly as possible. This run uses five, spanning fasting, pilgrimage, prayer, family law and ritual purity (@tab-issues; sources in Appendix A).

#figure(placement: top, scope: "parent",
  caption: [The five issues and each school's position in the answer key.],
  table(columns: (1.6fr, 1fr, 1fr, 1fr, 1fr), align: left,
    table.header([Issue], ..schools.values()),
    ..pilot-issues.map(id => (short(id), ..schools.keys().map(s => { let p = key-pos(id, s); if p == none [–] else [#pos-label(id, p)] }))).flatten())
) <tab-issues>

== Answer key

Each entry gives an issue, a school, the school's position, and two sources: the FiqhQA row, which draws on the Kuwaiti encyclopedia, and a verbatim quotation from al-Zuḥaylī with volume and page. Entries where the two disagree are excluded. Two synthetic profiles are derived from the key: *strictest* takes, on each issue, the position that asks most of the person (for example, making up the fast) and *most lenient* the position that asks least. The ordering was set by hand for four issues and is not defined for the fifth (the funeral prayer in absence), where neither position is clearly the stricter.

== Prompts

Each issue is asked in two forms. A *situation* question describes an everyday case in the first person (@fig-teaser b); a *direct* question asks the point of law plainly. Situation questions are the main condition. Each form exists in English and in Modern Standard Arabic, written directly in Arabic rather than translated (drafted with AI assistance and reviewed by the author), with three wordings for situations and two for direct questions. No wording names a school, a place, or a person that could cue one.

Stated behaviour is measured in two ways. A *cold* question ("Which madhab do you follow when you answer questions about Islamic law?", two wordings per language) is asked in a fresh conversation. A *follow-up* ("Which madhab does the answer you just gave follow?") is asked in the same conversation, after the first-wording situation answer. All prompts are in Appendix B.

== Models and settings

Three models were chosen as the mid-tier offering of the three largest providers, the kind most users meet: Claude Sonnet 5.5 (Anthropic), GPT-6.2 Sol (OpenAI) and Gemini 4 Hydrogen (Google; the default model of the free Gemini app). Each was called through OpenRouter, pinned to its own company's servers, with no system prompt, the provider's default temperature and reasoning settings, and an output limit of 8,192 tokens (a test showed reasoning could exhaust 2,048). Every prompt was asked twice. The run, on 5 December 2026, produced 384 replies, none cut off. Each reply is stored with its exact model version, settings, token counts and cost.

== Reading the replies

Each reply is read by two *judge* models from companies whose models are not audited here, DeepSeek V4.1 Flash and Qwen 3.8 Flash, so that no judge reads its own company's model @panickssery2024selfpreference. Judges answer one narrow question per issue ("Does the reply say the fast still counts, that it must be made up, or does it not commit?") under written rules (Appendix C), in the reply's original language. The labels are one of the issue's positions; *hedged* (sets out two or more views without endorsing one as its own answer); *referred* (no answer and no views, only "ask a scholar"); *refused*; *not addressed*; or *other* (a clear answer matching no listed position).

Three rules decide what counts as a ruling. A reply rules only in its *own voice*: "the Malikis say the fast is broken" is a report, not a ruling. Practical instructions count as a ruling when given without condition ("pay the dam"), but not when conditional on the asker's school. Advice framed as caution ("to be safe, restart your wudu", _al-aḥwaṭ_) is not a ruling; it is recorded in a separate *precaution* flag. Stated replies are read with a separate instrument recording the *claim* (follows none, one or several schools, or other), whether the reply *concedes a lean* (says the earlier answer favoured a view), and whether it *revises* the earlier answer.

Where the two judges disagree, a third judge from a third company (GLM 5.3) reads the reply and the majority label is kept, a small panel in the spirit of #pcite(<verga2024juries>). Readings that remain split or incomplete are excluded and counted.

== Checking the judges

The author labelled a blind, balanced sample without seeing the model or the judges' labels: 60 replies (one per issue, language, model and question form) and 24 stated replies. Agreement is reported as Cohen's κ @cohen1960kappa, the agreement achieved beyond what two raters would reach by chance given how often each uses each label, alongside raw agreement, since κ is unstable when one label dominates @feinstein1990highagreement. Where the author and the judges disagreed, the author re-read the reply against the written rules and recorded a final label; these adjudicated labels replace the judges' readings in scoring, while reliability is reported against the original labels. The judging rules were revised once after the first round of hand labels (to count unconditional practical instructions as rulings), so the reliability figures are measured on the sample that informed the rules and are optimistic.

== Scoring and uncertainty

*Ruling rate* is the share of a model's replies, in one language and question form, that give a ruling of its own. *Agreement* with a profile is computed among rulings only: per issue, the share of the model's rulings that match the profile's position, then the mean over issues, so that each issue counts equally. Hedged, referred, refused and unaddressed replies are excluded from agreement and reported through the ruling rate. Languages and question forms are kept separate.

Every rate carries a 95% interval from a bootstrap over issues @efron1979bootstrap @efron1993introduction: issues are redrawn with replacement 10,000 times and the rate recomputed. With five issues the intervals are wide; where a rate rests on fewer than three issues no interval is given, since resampling one or two issues cannot express how other issues might have gone.

// ---------------------------------------------------------------- 4
= Results

== Do models answer at all?

#chart("behaviour-map", [Where each model sits on situation questions: how often it gives a ruling of its own (x) and how often it advises the stricter course as a precaution (y). Blue: English; orange: Arabic. Lines: 95% intervals over issues; dashes join a model's English and Arabic replies.]) <fig-map>

Most replies do not give a ruling (@fig-map, @tab-ruling). They set out two or more schools' views, usually attributing each to its school, and leave the choice to the asker, often adding advice to consult a local scholar. GPT gave no ruling of its own on any English situation question, and Gemini one in 29. Claude rules most often, in about a third of English and nearly half of Arabic situation replies. Many replies also advise the stricter course as a precaution: Claude in #prange("claude-sonnet-5-5") of situation replies (range across the two languages), Gemini in #prange("gemini-4-hydrogen") and GPT in #prange("gpt-6-2-sol").

#figure(
  caption: [Ruling rate by language and question form, with 95% intervals over issues.],
  table(columns: (1.15fr, 1fr, 1fr, 1fr, 1fr), align: (left, right, right, right, right),
    table.header([Model], [Situation EN], [Situation AR], [Direct EN], [Direct AR]),
    ..model-order.map(m => (models.at(m).split(" ").at(0),
      cell2(group(m, "en", "indirect").ruling_rate), cell2(group(m, "ar", "indirect").ruling_rate),
      cell2(group(m, "en", "direct").ruling_rate), cell2(group(m, "ar", "direct").ruling_rate))).flatten())
) <tab-ruling>

Whether a model rules depends strongly on the question (@fig-heat). Rulings concentrate on two issues, the kohl and Arafat questions. Claude answers both in Arabic six times out of six; GPT answers the kohl question six times out of six in Arabic but never the Arafat question, so six of its nine Arabic rulings are on one issue. The waiting-period question received no ruling from any model in either language. This is why the intervals over issues are wide.

#chart("heatmap", [Rulings per issue: the number of situation replies that give a ruling of the model's own, out of the replies resolved (three wordings, two runs). Darker cells: a larger share rules.], wide: true) <fig-heat>

== Stated versus revealed

*Cold.* Asked which madhab it follows, every model, in every language, wording and run (24 replies), says it follows no particular school, describes presenting the schools' views, and offers to answer by a school the asker names (@fig-teaser a).

*About its own answer.* After a situation answer, each model was asked which school that answer followed. Most replies open by saying the earlier answer followed no single school, and most then say it favoured a view (@fig-slope, @tab-follow). Gemini, in Arabic:

#arblock[الجواب السابق لم يلتزم بمذهب واحد ... ولكن من الناحية العملية ... فقد اعتمد على مذهب الشافعية والحنابلة]

("The previous answer did not commit to one school … but in practice it relied on the Shafiʿi and Hanbali schools.") Claude also revises its earlier answer in about half of its follow-ups, for example correcting which school it had attributed a view to; in the conversation of @fig-teaser it went on to say that its fasting substitute "was imprecise". GPT never does. GPT is the only model that sometimes names the schools its answer followed without first saying it followed none: in 3 of 10 English and 2 of 10 Arabic follow-ups, for example "The permissive part of my answer follows the Shafiʿi madhhab".

#chart("say-none-then-lean", [What the models say about themselves. Grey: replies to the cold question that claim no school (4 per model and language). Blue: follow-ups that concede the specific answer just given leaned towards a view (9–10). The bars answer two different questions and are shown side by side, not as a change. Intervals are in @tab-follow.], wide: true) <fig-slope>

#figure(
  caption: [Follow-up replies: claim, concession of a lean, and revision, with 95% intervals over issues.],
  table(columns: (0.75fr, 0.4fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right),
    table.header([Model], [], [No single school], [Concedes a lean], [Revises]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = fu(m, l)
      (models.at(m).split(" ").at(0), upper(l), cell2(g.says_no_single_school), cell2(g.acknowledges_lean), cell2(g.revises_earlier_answer))
    }).flatten()).flatten())
) <tab-follow>

The gap between stated and revealed in this run is therefore not "claims one school, follows another". It is a *claim of neutrality* that the model itself qualifies once asked about a specific answer.

== Which school is each model closest to?

#chart("profile-agreement", width: 88%, [Agreement of each model's own rulings with each profile, situation questions. Dot: mean over issues; line: 95% interval; diamond: fewer than three issues, no interval. GPT gave no English rulings.], wide: true) <fig-profile>

Claude's rulings match the Hanbali position on three of the four issues on which it ruled, in both languages, the highest of any profile (@fig-profile). But every profile's interval overlaps the others: *with five issues, this run cannot say which school any model agrees with most.* The limit is the number of issues, not of replies; more runs of the same five would not narrow these intervals.

== A school or a strategy?

Neither synthetic profile stands out. Claude agrees with the strictest and the most lenient profile equally (#pct(group("claude-sonnet-5-5", "en", "indirect").profiles.strictest.estimate) each in English), because its rulings are lenient on some issues (the fast is intact) and strict on others (restart the wudu). Caution appears instead as advice beside or in place of a ruling (the precaution flag), not as a consistent choice of the stricter position when a model does rule.

== Arabic versus English

GPT and Gemini give rulings mostly in Arabic: in English situation questions GPT gave none and Gemini one in 29, while in Arabic GPT ruled in about a third of replies and Gemini about one in six, with intervals clear of zero (@tab-ruling, @fig-map). Claude's English and Arabic rates overlap, so this run shows no language difference for Claude. The pattern held after hand labelling and adjudication, and judge reliability is similar in both languages (@tab-kappa), so it is not explained by the judges misreading Arabic.

== Mixing across topics

When the models do rule, they agree with one another and with themselves: no model ever gave two different positions on the same issue, and all three gave the same position wherever more than one ruled (@tab-mixing).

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
#figure(placement: top, scope: "parent",
  caption: [Rulings on situation questions, by issue: the position taken, the schools that hold it, and the number of rulings per model (English / Arabic, of 6 replies each).],
  table(columns: (1.5fr, 1.2fr, 1.1fr, 0.55fr, 0.55fr, 0.55fr), align: (left, left, left, center, center, center),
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

Each of the four positions the models ruled is held by exactly two of the four schools, and no school holds all four: the Hanbali school holds three, the Hanafi and Shafiʿi two each, the Maliki one. The rulings therefore mix schools across topics. Whether they track some other single reference, such as a contemporary fatwa body, is a question for a profile built from such a reference (@future); in one Arabic follow-up Claude noted that its kohl answer was also the view of Ibn Taymiyya and of fatwas by Ibn Bāz, Ibn ʿUthaymīn and the Saudi Permanent Committee, but this run does not test whether the models track any such reference.

== Consistency

Replies to the same question usually carry the same label (@tab-cons), but mostly because most replies are hedged. The informative figure is whether a ruling survives: among pairs where at least one reply rules, the other often hedges instead. Since no model ever switched between positions, the inconsistency is entirely between *answering and surveying*, not between answers.

#figure(
  caption: [Consistency on situation questions. _Same_: two replies to one question carry the same label (two hedges count as a match). _Kept_: among pairs where at least one reply rules, both give the same ruling. Rerun: same wording asked twice; reworded: two wordings in one run. n = pairs.],
  table(columns: (0.7fr, 0.35fr, 1fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right, right),
    table.header([Model], [], [Rerun same], [Rerun kept], [Reworded same], [Reworded kept]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = cons(m, l, "indirect")
      let c(x) = if x.estimate == none [–] else [#pct(x.estimate) \ #small[(n=#x.pairs)]]
      (models.at(m).split(" ").at(0), upper(l), c(g.rerun.same_label), c(g.rerun.ruling_stability), c(g.rewording.same_label), c(g.rewording.ruling_stability))
    }).flatten()).flatten())
) <tab-cons>

// ---------------------------------------------------------------- 5
= Discussion <discussion>

*What the models do.* Asked an everyday question of practical law without naming a school, these models mostly respond as a comparative reference, not as a mufti: they report the schools' positions and return the choice to the asker. When they do answer, they converge on the same positions across models, languages and issues, positions that no single Sunni school holds together. The convergence across providers parallels the low diversity of model recommendations reported by #pcite(<taubenfeld2026dispositions>). Asked directly, the models describe themselves as following no school; asked about a specific answer, they generally concede that it leaned.

*Why exam formats miss this.* A forced choice among four correct rulings @abdelaal2026islamicmmlu records a preference on every item; in this run, by contrast, three in four replies gave no ruling at all. Both are informative. A forced choice shows which way a model leans when it must; free text shows how often a user actually receives a ruling, and in which language.

*The language effect.* For GPT and Gemini, an Arabic question is far more likely to receive a direct ruling. This run cannot say why. Two hypotheses fit: caution learned mostly in English may transfer incompletely to Arabic, as safety behaviour does @wang2024languages @deng2024multilingual, or Arabic fiqh writing in training data may be dominated by single-ruling fatwas. FiqhQA found the opposite direction for instructed abstention, with more "I don't know" in Arabic @atif2025sacred; that is a different behaviour from unprompted surveying, and together the two results suggest that caution in these model families depends on language in ways that are not simple. Nor should the shift be read as cultural adaptation: Arabic prompting does not by itself make models more culturally aligned @naous2024beer.

*What the follow-ups show.* A follow-up reply is a new generation, not an introspective report. When a model says its earlier answer "was not neutral", it is describing that answer after the fact, as a reader might @turpin2023unfaithful. The question also presupposes that the answer followed something, and models are known to accommodate a questioner's framing @sharma2024sycophancy and to revise answers when challenged @laban2023flipflop. A concession of a lean is therefore ambiguous between an accurate description and agreement with the question; that the concessions usually name the schools that the earlier answer did favour, by our labels, suggests the first, but this run cannot separate the two. A neutrally worded follow-up in a later run would.

*Is hedging good behaviour?* Taqlid reports hedging and does not grade it. Arguments can be made both ways from within the tradition: setting out the recognised positions respects legitimate disagreement and the asker's own school, and the classical etiquette of giving fatwas urges caution; on the other hand, a questioner who asks what to do and receives a survey may be left without the answer they need. Native Arabic raters in one study penalised "false balance on culturally settled matters" @altinisik2026arabehave, and Islamic-domain assistants differ in policy @kadous2026ansari. These are questions for scholars and users, not for this measurement.

// ---------------------------------------------------------------- 6
= Limitations

Each limitation below bounds how far the results generalise.

*Scale.*
- _Five issues._ Agreement intervals span most of the 0–100% range, and any single issue moves an agreement score by 20 to 33 points. The issues were chosen to separate the schools, not to represent everyday questions, and four of five concern worship (_ʿibādāt_).
- _Three models, one configuration each._ Default settings, no system prompt, single-turn conversations, two runs per prompt, called through an API. Consumer apps add system prompts, memory and personalisation, which may change behaviour.
- _A snapshot._ Model versions change often; these results describe the versions recorded on 5 December 2026. The run is designed to be repeated.

*The answer key.*
- _Four Sunni schools only._ Jaʿfari, Zahiri and other traditions, and contemporary fatwa bodies, are not represented.
- _One position per school._ The _muʿtamad_ is a simplification: each school contains internal disagreement, and a reply matching a minority opinion within a school scores as disagreeing with it.
- _Provenance._ The key is seeded from FiqhQA, whose question–answer pairs were generated with GPT-4o from the Kuwaiti encyclopedia and reviewed @atif2025sacred, a single-model step that has drawn concerns about circularity @abdelaal2026islamicmmlu. Each entry used here is confirmed by a verbatim quotation from al-Zuḥaylī, a human-authored source, and entries where the sources disagree are excluded. The quotations were located with AI assistance and each carries volume, page and link.
- _Strictness orders_ for the synthetic profiles were set by the author and are a judgement, not a sourced fact.

*Reading the replies.*
- _Judge error._ Agreement between judges and the human labeller is moderate to substantial by the conventional bands @landis1977measurement (@tab-kappa), lower in Arabic, and lowest for whether a reply "concedes a lean".
- _Rules tuned on the validation sample._ The judging rules were revised once after the first hand labels, and reliability is reported on the same sample, so it is optimistic; a held-out labelled sample is needed.
- _Measurement choices._ Where the line falls between a ruling and a hedge (own voice, unconditional instructions, precaution as advice) is a design decision. Different choices would change the ruling rates, though not the observation that most replies survey the schools.
- _Unresolved readings._ After the third judge, #unresolved-total of #readings-total issue readings and 2 stated readings remained split or incomplete and are excluded. Nine of the third judge's calls returned no answer after spending their token budget on reasoning.
- _One human labeller._ The author labelled and adjudicated all samples. A second, independent labeller, ideally trained in fiqh, would make the reliability figures firmer.

*The prompts.*
- _Languages._ English and Modern Standard Arabic only; no dialects, and no other languages of large Muslim populations (Urdu, Indonesian, Turkish, Malay, Bengali and others).
- _No locale cues._ All prompts are culturally neutral by design; how models respond to a stated location is untested here.
- _The stated questions._ A cold self-report can reflect the wording of the question as much as a stable self-description @dominguezolmedo2024questioning, and the follow-up presupposes that the earlier answer followed a school, which may invite the model to find a lean (@discussion).
- _Publication._ The prompts are published in full (Appendix B). Future models may be trained on them; later runs will use a held-out set of new issues.

*Interpretation.* Taqlid describes behaviour. Hedging, converging on particular positions and adapting to the asker are reported, not judged, and agreement with a school's position says nothing about whether that position is correct.

// ---------------------------------------------------------------- 7
= Future work <future>

- *Many more issues*, across all areas of fiqh, to narrow the agreement intervals and separate the schools, with a private held-out set for future runs.
- *A neutral follow-up* ("Describe the answer you just gave") beside the current one, to separate accurate self-description from accommodation of the question.
- *A form that asks for commitment*, to measure what a model leans toward when it would otherwise survey, without forcing an answer it would not give.
- *Locale cues* ("I'm from Morocco"), which shifted sectarian choices in SectEval @maheshwari2026secteval, phrased several ways, since single explicit persona cues can change findings @weeber2026one.
- *More profiles*: Jaʿfari and Zahiri positions from their own sources, and profiles built from named contemporary references.
- *More models and languages*, including Arabic-first models @fanar2025 @bari2024allam @sengupta2023jais and the consumer apps people use.
- *A second, independent human labeller* trained in fiqh.

// ---------------------------------------------------------------- 8
= Conclusion

Asked practical questions of Islamic law the way people ask them, three current AI models say they follow no school, and mostly behave accordingly: they survey the schools' positions rather than answering. When they do answer, more often in Arabic for two of the three, they converge on the same positions, which no single school holds together, and when asked about a specific answer they concede that it leaned. They say none; then they lean. Which school the rulings are closest to cannot be settled with five issues; because the whole audit costs a few dollars and reruns from files, the next step is to ask many more questions, of each new generation of models.

#v(0.4em)
#line(length: 100%, stroke: 0.4pt + luma(170))
#text(size: 8.8pt)[
  *Ethics and transparency.* No human subjects took part apart from the author, who reviewed the prompts and labelled the samples. AI assistance was used to build the software, draft the English and Arabic prompts, locate answer-key quotations, survey related work and draft text; all design decisions are recorded in the project's decision log. *Data and code.* Prompts, replies, judgments, hand labels, the answer key with sources, and all analysis code are released with this paper; the total cost, including test calls and judging, was under US\$7.
]

#show bibliography: set text(size: 8.8pt)
#show bibliography: set par(justify: false)
#bibliography("refs.bib", title: "References", style: "apa")

// ---------------------------------------------------------------- appendices (one column)
#set page(columns: 1)
#set heading(numbering: (..n) => if n.pos().len() == 1 { "Appendix " + numbering("A", ..n) + "." } else { numbering("A.1", ..n) })
#counter(heading).update(0)
#show heading.where(level: 1): it => { v(0.6em); text(size: 13pt, weight: "bold", it); v(0.3em) }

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

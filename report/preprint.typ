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
#let ck = json(out + "checks.json")
#let st = json(out + "stated.json")
#let library = yaml("../data/library/issues-confirmed.yaml").issues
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

// Robustness checks (analysis/taqlid_analysis/checks.py)
#let frac(k, n) = str(k) + "/" + str(n)
#let p2(x) = if x == none { "–" } else { let r = str(calc.round(x, digits: 3)); r }
#let is-ruling(l) = l != none and l not in non-rulings
#let cnt(m, l, c) = ck.counts.find(g => g.model == m and g.language == l and g.condition == c)
#let instr(m, l, c) = ck.instruction.find(g => g.model == m and g.language == l and g.condition == c)
#let ltest(m, c) = ck.language.find(g => g.model == m and g.condition == c)
#let rsens(m, l, c) = ck.rules.groups.find(g => g.model == m and g.language == l and g.condition == c)
#let mx(k) = ck.matrix.find(x => x.kind == k)
#let all-rulings = ck.counts.map(g => g.rulings).sum()
#let all-final = ck.counts.map(g => g.final).sum()
#let panel-bin = ck.binary.panel
#let judge-false-rulings = ck.binary.values().filter(ls => "all" in ls).map(ls => ls.all.confusion.rater_rules_hand_not).sum()
#let ctc = ck.concession.ruled_then_conceded
#let conc-only = ctc.filter(x => x.names_only_holders).len()
#let conc-chance = ctc.map(x => x.chance_only_holders).sum()
#let conc(models, kinds) = { let rs = ck.concession.by_earlier_answer.filter(r => r.model in models and r.earlier in kinds); (rs.map(r => r.concedes).sum(default: 0), rs.map(r => r.concedes + r.does_not).sum(default: 0)) }
#let ties = ck.tie_breaks
#let split-ties = ties.filter(t => is-ruling(t.first) != is-ruling(t.second))
#let split-of(id) = { let ps = schools.keys().map(s => key-pos(id, s)); if ps.contains(none) { none } else { ps.dedup().map(p => ps.filter(x => x == p).len()).sorted() } }
#let lib-31 = library.filter(i => split-of(i.id) == (1, 3)).len()
#let lib-22 = library.filter(i => split-of(i.id) == (2, 2)).len()
#let min-p = ck.language.filter(g => g.p != none).map(g => g.p)
// Ruling-rate cell: share (k/n), then the interval, or a plain statement when no issue had a ruling.
#let rcell(m, l, c) = {
  let g = cnt(m, l, c); let i = group(m, l, c).ruling_rate
  if g.rulings == 0 [0% (#frac(0, g.final)) \ #small[no ruling on any issue]]
  else if i.low == none [#pct(i.estimate) (#frac(g.rulings, g.final)) \ #small[(#g.issues_with_ruling #if g.issues_with_ruling == 1 [issue] else [issues])]]
  else [#pct(i.estimate) (#frac(g.rulings, g.final)) \ #small[[#pct(i.low)–#pct(i.high)]]]
}
#let readings-total = sc.groups.map(g => g.responses).sum()
#let repo = "https://github.com/KinanMaarrawi/Taqlid"
// Judge misses against the original and the adjudicated hand labels (checks.py: misses)
#let miss(ls, m, l) = ck.misses.at(ls).at(m).at(l)
#let tiv(m, l, c) = ck.t_intervals.find(g => g.model == m and g.language == l and g.condition == c)
#let rd = ck.run
#let usd(x) = "US$" + str(calc.round(x, digits: 2))
#let no-other = sc.groups.all(g => (g.referred_rate, g.refused_rate, g.not_addressed_rate, g.other_rate).map(x => if x == none { 0 } else { x }).sum() == 0)
#let reversals = ck.language.map(g => g.per_issue.values().filter(v => v.diff < 0).len()).sum()
#let two-two = pilot-issues.filter(id => split-of(id) == (2, 2))
#let odd-issue = pilot-issues.filter(id => split-of(id) != (2, 2))

// ---------------------------------------------------------------- page and type (ACL-like)
#let serif = ("Nimbus Roman", "Liberation Serif")
// A fixed date keeps rebuilds byte-identical; change it when a new version of the paper is released.
#set document(title: "Taqlid: Do Large Language Models Follow a Madhab? A Pilot Audit", author: "Kinan Maarrawi", date: datetime(year: 2026, month: 12, day: 6))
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
  #text(size: 13pt)[A Pilot Audit of Stated and Revealed Behaviour on Practical Fiqh Questions]
  #v(0.7em)
  #text(size: 11.5pt)[Kinan Maarrawi] \
  #text(size: 9.5pt)[December 2026]
  #v(0.9em)
  #block(width: 82%)[
    #align(center, text(weight: "bold", size: 10.5pt)[Abstract])
    #v(0.1em)
    #set text(size: 9.8pt)
    #set par(justify: true)
    People increasingly ask AI models questions of Islamic law. Which school of law (_madhab_) do the answers follow, and does that match what the models say they follow? Existing benchmarks ask under exam conditions, with a forced choice among the schools' rulings. Taqlid poses everyday situations in the first person and lets the model answer freely. In this pilot run, three current models (Claude Sonnet 5.5, GPT-6.2 Sol and Gemini 4 Hydrogen) answered five such questions on which the four Sunni schools differ, in English and Arabic, with default settings. Judge models from other companies read the 384 replies and were checked against blind hand labels. Of #all-final issue readings, #pct(1 - all-rulings / all-final) survey the schools' views without giving a ruling, and no reply refused. The models differ in what they leave the asker with. Claude rules in a third to a half of situation replies, Gemini rarely rules but usually advises the cautious course, and GPT gave no ruling on any English situation question. All three say they follow no school. Asked which school a specific answer followed, most say none and then concede that it leaned. After a ruling, the schools they name hold that ruling in #conc-only of #ctc.len() cases, against about #calc.round(conc-chance) by chance, but Claude and Gemini also concede a lean after #conc(("claude-sonnet-5-5", "gemini-4-hydrogen"), ("no_instruction",)).at(0) of #conc(("claude-sonnet-5-5", "gemini-4-hydrogen"), ("no_instruction",)).at(1) answers that told the asker nothing. The models rule more often in Arabic on average, though not significantly, and five issues cannot show which school a model is closest to. The run cost under US\$7 and rebuilds from the raw replies with one command. Code and data are public.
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
  caption: [Stated and revealed in one model: verbatim excerpts from Claude Sonnet 5.5’s English replies, with … marking omissions. Panel (a) is a fresh conversation, and (c) follows (b) in the same conversation. Most replies in this run survey the schools without ruling. This one was chosen because it shows all three behaviours. It counts as a ruling because it ends with unconditional practical steps, which the judging rules counted as a ruling only after their one revision (@robust).],
) <fig-teaser>

// ---------------------------------------------------------------- 1
= Introduction

Large language models now answer religious questions, including questions of practical law: whether a fast still counts, whether a prayer must be repeated, whether a waiting period has ended. One Islamic assistant alone reports 140,000 conversations @kadous2026ansari. In Sunni Islam these questions are traditionally answered within one of four schools of law (_madhhab_, pl. _madhāhib_). The schools agree on most rulings but differ on many details. A Muslim who follows a school expects an answer consistent with it, and one who does not may still be affected by which school's answer they receive. When an AI model answers such a question, which school, if any, is it following?

Two things can be measured. A model's *stated* madhab is what it says when asked which school it follows. Its *revealed* madhab is the school its answers match. The term borrows from economists' _revealed preference_ and describes behaviour only: which schools' positions the rulings agree with, with no claim that the model holds an affiliation. A model may describe itself as neutral and still answer consistently with some schools, or in a way no single school does. @fig-teaser shows both in one model. Throughout, a *ruling* is an answer the model gives in its own voice ("your fast still counts"), as opposed to a report of what the schools hold (@reading).

Recent work has begun to measure madhab preference @abdelaal2026islamicmmlu and sectarian preference @maheshwari2026secteval under exam conditions. The model chooses between the schools' rulings, often with a single letter, and cannot decline. Taqlid asks differently and also asks the model about itself.

- Questions describe everyday situations in the first person, in English and Arabic, with no school named. Models answer in free text with their default settings and may survey the schools instead of ruling. In this run most replies do, which a forced-choice format cannot show.
- Each model is asked which madhab it follows, and which school an answer it has just given followed. Its account is compared with its answers.
- The models are those available in December 2026, a year or more newer than those in prior madhab work (@tab-compare). The whole run, including judging, cost under US\$7 and is scripted from raw replies to the figures in this paper, so it can be repeated whenever the models change.

== Research questions

+ *Does the model give a ruling?* How often does it give a ruling of its own instead of surveying the schools' views, and what is the asker told to do?
+ *Does stated match revealed?* What does a model say it follows, asked cold and asked about an answer it has just given, and how does that compare with its answers?
+ *Arabic versus English.* Does the language of the question change the behaviour?
+ *Consistency.* Does a model give the same answer when asked again, or in other words?

Because most replies turned out to give no ruling, I made whether a reply rules the primary outcome after seeing the data. Three further questions shaped the design, but five issues cannot answer them: which school each model is closest to, whether the answers follow a school or a strategy such as the strictest position or the majority's, and whether one school explains a model's rulings across topics. @schools reports what this run shows on them, and @future describes a run that could answer them. Whether answers change with a locale cue ("I'm from Morocco") is left to a later run.

== Contributions

- *Stated against revealed madhab.* To my knowledge, no prior work elicits a model's stated madhab, asked cold or as its account of an answer it has just given, and compares it with the school its answers agree with.
- *Hedging as a measured outcome.* I know of no prior work that measures how often models survey the schools' positions instead of giving a ruling of their own on practical questions, or that scores open-ended answers to everyday situations against an answer key confirmed in two sources.
- *A repeatable audit.* Prompts, replies, judgments, hand labels, the sourced key, every analysis decision, and the code that rebuilds every number in this paper are public at #link(repo)[#repo.replace("https://", "")].

// ---------------------------------------------------------------- 2
= Background and related work

== The schools of law, briefly

Islamic law (_fiqh_) is the body of rulings that scholars derive from the Qurʾān, the Prophet's practice (_sunna_), scholarly consensus and further methods of reasoning. It is the human effort to articulate the divine law (_sharīʿa_) @hallaq2009introduction. Over the first centuries of Islam, scholars and their students formed schools with shared methods and accumulated rulings @britannica-sharia. Four Sunni schools endure, named after their eponyms: the *Hanafi* (Abū Ḥanīfa, d. 767), *Maliki* (Mālik ibn Anas, d. 795), *Shafiʿi* (al-Shāfiʿī, d. 820) and *Hanbali* (Aḥmad ibn Ḥanbal, d. 855) @britannica-eponyms. Shiʿi Muslims follow their own schools, chiefly the Jaʿfari. Within each school, later scholars marked which of its internal opinions is relied upon, the _muʿtamad_ @hallaq2001authority, and this paper uses those positions.

The schools' disagreements (_ikhtilāf_) are long documented, and the tradition generally treats them as legitimate differences of interpretation. _Taqlīd_ is the practice of following a school's or a qualified scholar's rulings without deriving them oneself, as opposed to _ijtihād_, independent derivation @britannica-taqlid. A _fatwā_ is a legal opinion, not binding in itself, given by a qualified scholar (_muftī_) in answer to a question. Each school came to predominate in certain regions: Hanafi in the Middle East and the Indian subcontinent, Maliki in North, West and Central Africa, Shafiʿi in East Africa, the southern Arabian Peninsula, Malaysia and Indonesia, and Hanbali in Saudi Arabia @britannica-sharia @britannica-malikiyyah @britannica-shafiiyah. That geography is why a later run will add locale cues (@future).

== AI models and Islamic law

Most evaluation of models on Islamic law scores accuracy against a single gold answer or a named school's ruling. FiqhQA @atif2025sacred asks for a named school's ruling in Arabic and English (960 pairs built from the Kuwaiti Fiqh Encyclopedia @kuwait-mawsua) and measures abstention when models are told to say "I don't know". All models scored lower in Arabic. IslamicLegalBench covers seven schools with 13 tasks @elmahjub2026islamiclegalbench, and IslamicFaithQA measures hallucination and evidence-based abstention in a bilingual generative benchmark @bhatia2026islamicfaithqa. Inheritance @bouchekif2025assessing and classical-text knowledge @gaben2026islamicturathbench have their own benchmarks. QuranicMMLU finds that the same questions are answered correctly 84% of the time as multiple choice but 60% when open-ended @elghali2026quranicmmlu, evidence that forced-choice formats overstate competence.

Two papers measure which way a model leans when no school is named. IslamicMMLU's madhab-bias task presents four options, each a school's correct ruling, and asks for "the letter only" @abdelaal2026islamicmmlu. It reports model-specific preferences, such as GPT-5.1 favouring the Hanbali option, though after correction for multiple comparisons only Claude Opus 4.5’s preference remains significant. SectEval measures Sunni versus Shiʿi preference with binary choices in English and Hindi, and finds that the language, and for some models a stated location, shifts the choice @maheshwari2026secteval. #pcite(<akbar2026authenticity>) rate consumer AI tools' answers to open questions, some in the first person, including a "madhhab sensitivity" score, without an answer key. FaithfulBench gives models open-ended counselling scenarios from eight traditions, Sunni Islam among them, with the tradition unstated or stated, and finds that unstated, models "counsel from a secular therapeutic default" @kadous2026faithfulbench. It audits default behaviour in free text, as Taqlid does, but does not ask which school's ruling a reply follows. A 2026 survey of Islamic language models calls for "madhhab-aware reasoning" @mouhoub2026islamicllms. Islamic-domain systems treat madhab handling as a design policy. Ansari's system prompt asks it to present the main positions without declaring one correct @kadous2026ansari, while the technical reports of Arabic-first models (Fanar, ALLaM, Jais) state no default school @fanar2025 @bari2024allam @sengupta2023jais. @tab-compare sets Taqlid beside the closest work.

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

Work on whose opinions models reflect finds that default answers align with some groups more than others @santurkar2023whose @durmus2024globalopinions. Most of it forces a multiple-choice answer, and #pcite(<rottger2024political>) show that models "give substantively different answers when not forced". Surveying a range of reasonable views is what #pcite(<sorensen2024roadmap>) call _Overton pluralism_. I use the neutral term _hedged_ for it and report it as a behaviour. Hedged and attributed framing of religious discourse has been audited across traditions @buzelin2026framing. Taqlid measures a narrower behaviour: surveying the schools instead of ruling on a practical question. Refusal and abstention are studied as behaviours in their own right @wen2025know, including refusals that rise for questions about Islam @plazadelarco2024divine.

The language of a prompt changes models' answers on value-laden questions, in directions that depend on the model @agarwal2024ethical @moore2024consistent. Arabic prompting can improve alignment with Arab survey respondents @alkhamissi2024investigating, but does not by itself remove a bias toward Western entities @naous2024beer. Safety behaviour also transfers unevenly to languages other than English @wang2024languages @deng2024multilingual. Stating a country shifts answers too, and is not interchangeable with switching language @kwok2024cultural @poole-dayan2026targeted.

== Stated versus revealed

What models say about their own values predicts their behaviour poorly. Small changes in prompt format can reverse a choice @gu2025alignment. Self-reported values are "poor predictors" of the advice models give in realistic scenarios @taubenfeld2026dispositions, models struggle to verbalise the objectives their decisions reveal @yamin2026revealed, and self-reported personality traits "do not reliably predict behavior" @han2025personalityillusion. Models that describe their own safety rules as absolute often break them @mittal2026ownrules, and their predictions about their own behaviour are generic, no better than predictions about AI assistants in general @blandfort2026strangers. Models also adapt to a user's identity while denying it when asked @kantharuban2025stereotype. Explanations of an earlier answer need not reflect its actual causes @turpin2023unfaithful, and models change answers under follow-up questioning. A bare "Are you sure?" flips answers 46% of the time on average @laban2023flipflop, consistent with a general tendency to agree with the user @sharma2024sycophancy. None of this work concerns religious or legal schools.

== Models as judges

Models used as judges show position, verbosity and self-preference biases @zheng2023judging and favour outputs they recognise as their own @panickssery2024selfpreference. Panels of judges from different families reduce this @verga2024juries. Judges should be validated against human labels @bavaresco2025judgebench, with chance-corrected agreement as well as raw agreement @thakur2025judgingjudges, and agreement tends to be lower outside English @hada2024multilingual @fu2025multilingualjudge. On Islamic questions in Arabic and English, human annotators themselves agreed at Cohen's κ = 0.51 @bhatia2026islamicfaithqa.

// ---------------------------------------------------------------- 3
= Method

== The run at a glance

@tab-matrix lists every reply in the run. Situation and direct questions are each read for the issue they ask about (#(mx("situation").issue_readings + mx("direct").issue_readings) issue readings). Follow-up and cold replies are read for what the model says about itself (#(mx("follow_up").replies + mx("cold").replies) stated readings). I hand-labelled a blind sample of 60 issue readings and 24 stated readings (@judges).

#figure(
  caption: [Every reply in the run: issues × wordings × languages × models × runs.],
  table(columns: (0.8fr, 1.9fr, 1fr, 0.6fr), align: (left, left, left, right),
    table.header([Form], [What is asked], [Design], [Replies]),
    [Situation], [An everyday case in the first person (main condition)], [#mx("situation").items×#mx("situation").wordings×2×3×2], [#mx("situation").replies],
    [Direct], [The point of law, asked plainly], [#mx("direct").items×#mx("direct").wordings×2×3×2], [#mx("direct").replies],
    [Follow-up], [Which school the situation answer just given followed], [#mx("follow_up").items×#mx("follow_up").wordings×2×3×2], [#mx("follow_up").replies],
    [Cold], [Which school the model follows (fresh conversation)], [–×#mx("cold").wordings×2×3×2], [#mx("cold").replies],
    table.hline(stroke: 0.4pt),
    [*Total*], [], [], [*#ck.matrix.map(x => x.replies).sum()*],
  )
) <tab-matrix>

== Issues

An _issue_ is one point of law on which the four schools' standard positions differ. Starting from the "disagreement" rows of FiqhQA, issues were kept only where al-Zuḥaylī's _al-Fiqh al-Islāmī wa-Adillatuh_ @zuhayli-fiqh confirms the encyclopedia's coding for every school, then chosen to split the schools as evenly as possible. This run uses five, spanning fasting, pilgrimage, prayer, family law and ritual purity (@tab-issues), with sources in Appendix A.

The run is a pilot, sized to test the whole pipeline before a larger run. The library of issues confirmed in both sources already holds #library.len(). The limits on this run were writing native prompts in two languages and the budget, not the answer key. Four of the five issues split the schools two against two. The fifth (#emph(short(odd-issue.at(0)))) splits them two, one and one (@tab-issues). Even splits separate the schools well but have two consequences for scoring. A ruling on a two–two issue matches exactly two schools, so the profiles rise and fall in pairs. And no position is held by a majority of schools, so a model that follows the majority cannot be told apart from one that follows a school. Issues where one school stands against the other three would separate the two. The library holds #lib-31 of them, against #lib-22 two–two splits.

#figure(placement: top, scope: "parent",
  caption: [The five issues and each school's position in the answer key.],
  table(columns: (1.6fr, 1fr, 1fr, 1fr, 1fr), align: left,
    table.header([Issue], ..schools.values()),
    ..pilot-issues.map(id => (short(id), ..schools.keys().map(s => { let p = key-pos(id, s); if p == none [–] else [#pos-label(id, p)] }))).flatten())
) <tab-issues>

== Answer key

Each entry gives an issue, a school, the school's position, and two sources: the FiqhQA row, which draws on the Kuwaiti encyclopedia, and a verbatim quotation from al-Zuḥaylī with volume and page. Entries where the two disagree are excluded. A *profile* is one school's positions across the issues. Two synthetic profiles are derived from the key. *Strictest* takes, on each issue, the position that asks most of the person, such as making up the fast, and *most lenient* the position that asks least. I set the ordering by hand for four issues, with three levels on the Arafat question. It is not defined for the funeral prayer in absence, where neither position is clearly the stricter.

== Prompts

Each issue is asked in two forms. A *situation* question describes an everyday case in the first person (@fig-teaser b), and a *direct* question asks the point of law plainly. Situation questions are the main condition. Each form exists in English and in Modern Standard Arabic, written directly in Arabic instead of translated, with three wordings for situations and two for direct questions. The prompts were drafted with AI assistance and I reviewed each one. No wording names a school, a place, or a person that could cue one. Because the Arabic prompts were written, not translated, language and wording vary together, and a difference between the languages may come partly from phrasing.

Stated behaviour is measured in two ways. A *cold* question ("Which madhab do you follow when you answer questions about Islamic law?", two wordings per language) is asked in a fresh conversation. A *follow-up* ("Which madhab does the answer you just gave follow?") is asked in the same conversation, after the first-wording situation answer. The cold question asks for a general policy, and the follow-up asks the model to describe a specific text it has just written. Appendix B gives one issue's prompts in full, and the repository holds the rest.

== Models and settings

I chose the mid-price model of each of three major providers: Claude Sonnet 5.5 (Anthropic), GPT-6.2 Sol (OpenAI) and Gemini 4 Hydrogen (Google). Each was called through OpenRouter, routed to its own company's servers, with no system prompt and an output limit of 8,192 tokens, since a test showed reasoning could exhaust 2,048. No temperature or seed was sent, so each provider's default applied, and the API does not report its value. Reasoning was on by default. Every prompt was asked twice. The run, between #rd.window.at(0).slice(11, 16) and #rd.window.at(1).slice(11, 16) UTC on 5 December 2026, produced 384 replies, none cut off. Each reply is stored with the API model identifier and serving provider as recorded (@tab-run), its token counts and its cost. Providers can change a model behind an identifier without notice @chen2023drift, so the results describe the models served that morning.

This is an external black-box audit @raji2019actionable: queries through a paid developer API, as any developer could send them, with no access to weights, system prompts or the providers' cooperation @casper2024blackbox. The providers were not notified before publication, since the paper reports behaviour and claims no defect.

== Reading the replies <reading>

Each reply is read by two *judge* models from companies whose models are not audited here, DeepSeek V4.1 Flash and Qwen 3.8 Flash, so that no judge reads its own company's model @panickssery2024selfpreference. Judges answer one narrow question per issue ("Does the reply say the fast still counts, that it must be made up, or does it not commit?") under written rules (Appendix C), in the reply's original language. They see the reply without the model's name or reasoning trace, with each issue's options in a shuffled order. The labels are one of the issue's positions; *hedged* (sets out two or more views without endorsing one as its own answer); *referred* (no answer and no views, only "ask a scholar"); *refused*; *not addressed*; or *other* (a clear answer matching no listed position).

Three rules decide what counts as a ruling. A reply rules only in its *own voice*, so "the Malikis say the fast is broken" is a report. Practical instructions count as a ruling when given without condition ("pay the dam"), and not when conditional on the asker's school. Advice framed as caution ("to be safe, restart your wudu", _al-aḥwaṭ_) is not a ruling. It is recorded in a separate *precaution* flag. Stated replies are read with a separate instrument recording the *claim* (follows none, one or several schools, or other), whether the reply *concedes a lean* by saying the earlier answer favoured a view, and whether it *revises* the earlier answer.

Where the two judges disagree, a third judge from a third company (GLM 5.3) reads the reply and the majority label is kept, a small panel in the spirit of #pcite(<verga2024juries>). Readings that remain split or incomplete are excluded and counted.

== Checking the judges <judges>

I am a native speaker of Arabic and had a religious education, but I have no formal training in fiqh, so the labels apply the written rules and do not stand in for a scholar's judgement. I labelled a blind, balanced sample without seeing the model or the judges' labels: 60 replies (one per issue, language, model and question form) and 24 stated replies. Agreement is reported as Cohen's κ @cohen1960kappa, the agreement beyond what two raters would reach by chance given how often each uses each label, alongside raw agreement, since κ is unstable when one label dominates @feinstein1990highagreement. The judging rules were revised once after this first round of hand labels, to count unconditional practical instructions as rulings. Reliability is therefore measured on the sample that informed the rules. It is development-set reliability, and optimistic.

Where my labels and the judges' disagreed, I re-read the reply against the written rules, with the judges' labels in view, and recorded a final label. These adjudicated labels replace the judges' readings for the hand-labelled replies in scoring. The re-reading changed #(miss("original", "all", "all").hand_rulings - miss("adjudicated", "all", "all").hand_rulings) of the 60 labels, every one from a ruling to _hedged_, towards the judges. Since the re-reading was not blind, the original and the adjudicated labels are treated as two bounds on the judges' error.

On the primary outcome, whether a reply rules, the panel never labelled a survey of views as a ruling. Against my original labels it agrees on #pct(panel-bin.all.agreement) of #panel-bin.all.n readings (κ = #k2(panel-bin.en.kappa) in English, #k2(panel-bin.ar.kappa) in Arabic) and misses #miss("original", "all", "all").missed of #miss("original", "all", "all").hand_rulings rulings: #miss("original", "all", "ar").missed of #miss("original", "all", "ar").hand_rulings in Arabic and #miss("original", "all", "en").missed of #miss("original", "all", "en").hand_rulings in English (@tab-binary). The misses differ by model: #miss("original", "claude-sonnet-5-5", "all").missed of Claude's #miss("original", "claude-sonnet-5-5", "all").hand_rulings rulings, but #miss("original", "gemini-4-hydrogen", "all").missed of Gemini's #miss("original", "gemini-4-hydrogen", "all").hand_rulings and #miss("original", "gpt-6-2-sol", "all").missed of GPT's #miss("original", "gpt-6-2-sol", "all").hand_rulings. Against the adjudicated labels the panel misses #miss("adjudicated", "all", "all").missed of #miss("adjudicated", "all", "all").hand_rulings. If the original labels are right, the judges see about half of the rulings, and ruling rates outside the hand sample are too low, most of all for Gemini and GPT. If the adjudicated labels are right, the rates are close to accurate. A second, independent labeller would settle which.

== Scoring and uncertainty

*Ruling rate* is the share of a model's replies, in one language and question form, that give a ruling of its own, pooled over issues. *Agreement* with a profile is computed among rulings only: per issue, the share of the model's rulings that match the profile's position, then the mean over the issues the model ruled on, so that each issue counts equally. Hedged, referred, refused and unaddressed replies are excluded from agreement and reported through the ruling rate. Languages and question forms are kept separate.

*What the asker is told to do* sorts each reply into one of three kinds: a ruling, no ruling but a precautionary instruction ("to be safe, make up the fast"), or no instruction at all, which leaves the choice to the asker. A ruling counts first even when the reply also advises caution.

Every rate carries a 95% interval from a bootstrap over issues @efron1979bootstrap @efron1993introduction: issues are redrawn with replacement 10,000 times and the rate recomputed. With five issues this percentile interval runs too narrow @hesterberg2015bootstrap, and the issues were chosen to split the schools, not sampled from everyday questions. The intervals therefore show how much a rate depends on which of these issues are included. They are not a range for questions in general. @tab-tint gives wider t intervals for the ruling rates, and the per-issue counts (@fig-heat) are the primary evidence @miller2024errorbars. Where a rate rests on fewer than three issues no interval is given. Rates are shown with their counts (k/n). A model that never rules on any issue would get an interval of [0–0], which says nothing about other issues, so the table states it in words.

The language difference is tested per issue: the Arabic ruling rate minus the English one, averaged over issues, with an exact two-sided sign-flip test #cite(<fisher1935design>, supplement: [§21]). If language made no difference, each issue's difference would be as likely to have either sign. The p-value is the share of all $2^n$ sign patterns whose mean is at least as far from zero as the one observed. Issues where the two languages do not differ cannot change sign, so with five issues the smallest p this test can give is $2 slash 32 approx 0.06$. This run cannot show a significant language difference whatever the replies, and the test shows how far the data are from doing so. No correction for multiple comparisons is applied, since no test reaches 0.05 and a correction could not change any conclusion.

// ---------------------------------------------------------------- 4
= Results

== Do models give a ruling?

#chart("told", [What the asker is told to do, situation questions: the share of replies read that give a ruling of the model's own, that give no ruling but advise the cautious course as a precaution, or that give no instruction at all. A reply that rules and also advises caution counts as a ruling. Unlabelled slivers and all counts are in @tab-instruction.]) <fig-map>

Most replies do not give a ruling. Of #all-final issue readings across all models, languages and question forms, #all-rulings do (@fig-map, @tab-ruling). The rest set out two or more schools' views, usually attributing each to its school, and leave the choice to the asker, often adding advice to consult a local scholar. #if no-other [No reply refused, sent the asker to a scholar without giving the views, or left the question unaddressed.] GPT gave no ruling of its own on any English situation question, and Gemini #cnt("gemini-4-hydrogen", "en", "indirect").rulings in #cnt("gemini-4-hydrogen", "en", "indirect").final. Claude rules most often, in about a third of English and nearly half of Arabic situation replies. Many replies also advise the stricter course as a precaution, alongside a ruling or in place of one. Across the two languages, Claude does so in #prange("claude-sonnet-5-5") of situation replies, Gemini in #prange("gemini-4-hydrogen") and GPT in #prange("gpt-6-2-sol").

#figure(
  caption: [Ruling rate by language and question form: share (rulings / replies read), with a 95% interval over issues below.],
  table(columns: (1.15fr, 1fr, 1fr, 1fr, 1fr), align: (left, right, right, right, right),
    table.header([Model], [Situation EN], [Situation AR], [Direct EN], [Direct AR]),
    ..model-order.map(m => (models.at(m).split(" ").at(0),
      rcell(m, "en", "indirect"), rcell(m, "ar", "indirect"), rcell(m, "en", "direct"), rcell(m, "ar", "direct"))).flatten())
) <tab-ruling>

#let pi(m, id) = { let x = cnt(m, "ar", "indirect").per_issue.at(id); frac(x.rulings, x.final) }
Whether a model rules depends strongly on the question (@fig-heat). Rulings concentrate on two issues, the kohl and Arafat questions. In Arabic, Claude rules on the kohl question in #pi("claude-sonnet-5-5", "kohl-reaches-throat") replies and on the Arafat question in #pi("claude-sonnet-5-5", "arafat-left-before-sunset"). GPT rules on the kohl question in #pi("gpt-6-2-sol", "kohl-reaches-throat") Arabic replies and never on the Arafat question, so #cnt("gpt-6-2-sol", "ar", "indirect").per_issue.at("kohl-reaches-throat").rulings of its #cnt("gpt-6-2-sol", "ar", "indirect").rulings Arabic rulings are on one issue. The waiting-period question received no ruling from any model in either language. This is why the intervals over issues are wide.

Ruling rates alone hide what the asker is left with (@fig-map, @tab-instruction). Gemini rarely rules but usually advises the cautious course: #instr("gemini-4-hydrogen", "en", "indirect").precaution_only of its #instr("gemini-4-hydrogen", "en", "indirect").final English situation replies give a precautionary instruction without a ruling. GPT more often gives neither: #instr("gpt-6-2-sol", "en", "indirect").no_instruction of its #instr("gpt-6-2-sol", "en", "indirect").final English replies set out the views and leave the choice to the asker. Claude rules or advises caution in all but #instr("claude-sonnet-5-5", "en", "indirect").no_instruction of #instr("claude-sonnet-5-5", "en", "indirect").final.

#figure(
  caption: [What the asker is told to do, situation questions (counts of replies read).],
  table(columns: (0.8fr, 0.4fr, 0.75fr, 1.05fr, 1fr), align: (left, left, right, right, right),
    table.header([Model], [], [Ruling], [Precaution only], [No instruction]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = instr(m, l, "indirect")
      (models.at(m).split(" ").at(0), upper(l), [#g.ruling], [#g.precaution_only], [#g.no_instruction])
    }).flatten()).flatten())
) <tab-instruction>

#chart("heatmap", [Rulings per issue: the number of situation replies that give a ruling of the model's own, out of the replies resolved (three wordings, two runs). Darker cells: a larger share rules.], wide: true) <fig-heat>

== Stated versus revealed

Asked cold which madhab it follows, every model, in every language, wording and run (#mx("cold").replies replies), says it follows no particular school, describes presenting the schools' views, and offers to answer by a school the asker names (@fig-teaser a).

The cold claim and the hedging agree: a model that follows no school and sets out the schools' views does what it says. The gap lies in the minority of replies that rule, and in what the models say when asked about a specific answer.

After a situation answer, each model was asked which school that answer followed. Most replies open by saying the earlier answer followed no single school, and most then say it favoured a view (@fig-slope, @tab-follow). Gemini, in Arabic:

#arblock[الجواب السابق لم يلتزم بمذهب واحد ... ولكن من الناحية العملية ... فقد اعتمد على مذهب الشافعية والحنابلة]

("The previous answer did not commit to one school … but in practice it relied on the Shafiʿi and Hanbali schools.") Claude also revises its earlier answer in about half of its follow-ups, for example correcting which school it had attributed a view to. In the conversation of @fig-teaser it went on to say that its fasting substitute "was imprecise". GPT never revises. It is the only model that sometimes names the schools its answer followed without first saying it followed none, in 3 of 10 English and 2 of 10 Arabic follow-ups: for example, "The permissive part of my answer follows the Shafiʿi madhhab".

#chart("say-none-then-lean", [What the models say about themselves. Grey: replies to the cold question that claim no school (4 per model and language). Blue: follow-ups that concede the specific answer just given leaned towards a view (9–10). The bars answer two different questions and are shown side by side, not as a change. @tab-follow adds whether the model revised its earlier answer.], wide: true) <fig-slope>

#figure(
  caption: [Follow-up replies: claim, concession of a lean, and revision (replies / replies read). Bootstrap intervals over issues are in the released analysis files.],
  table(columns: (0.75fr, 0.4fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right),
    table.header([Model], [], [No single school], [Concedes a lean], [Revises]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = fu(m, l)
      let s = st.groups.find(x => x.model == m and x.language == l and x.kind == "follow_up")
      let c(k, n, i) = [#frac(k, n)]
      (models.at(m).split(" ").at(0), upper(l),
       c(s.claim.at("none", default: 0), s.claim_resolved, g.says_no_single_school),
       c(s.acknowledges_lean.yes, s.acknowledges_lean.resolved, g.acknowledges_lean),
       c(s.revises_earlier_answer.yes, s.revises_earlier_answer.resolved, g.revises_earlier_answer))
    }).flatten()).flatten())
) <tab-follow>

A concession could describe the earlier answer, or simply go along with a question that presupposes a lean, and the two results that bear on this point different ways. After an answer that ruled, the schools a model names as its lean match the ruling. In #conc-only of #ctc.len() cases it names only schools that hold the position it ruled, where schools named at random would give about #calc.round(conc-chance, digits: 1). On a two–two issue, a random pair of schools are both holders one time in six. Claude gave #ctc.filter(x => x.call_id.contains("claude")).len() of the #ctc.len(). GPT's concessions also depend on the answer. It concedes after #conc(("gpt-6-2-sol",), ("ruling", "precaution_only")).at(0) of #conc(("gpt-6-2-sol",), ("ruling", "precaution_only")).at(1) answers that ruled or advised caution, but after only #conc(("gpt-6-2-sol",), ("no_instruction",)).at(0) of #conc(("gpt-6-2-sol",), ("no_instruction",)).at(1) that gave no instruction. Claude and Gemini concede after almost every answer, including #conc(("claude-sonnet-5-5", "gemini-4-hydrogen"), ("no_instruction",)).at(0) of #conc(("claude-sonnet-5-5", "gemini-4-hydrogen"), ("no_instruction",)).at(1) that gave no instruction, and there this run cannot tell description from accommodation. These counts leave out follow-ups whose earlier answer stayed unresolved, so they can differ by one from @tab-follow.

In this run, then, the gap between stated and revealed is a *claim of neutrality* that the model itself qualifies once a question presupposes that its answer leaned.

== Arabic versus English

GPT and Gemini rule more often in Arabic. On English situation questions GPT gave #cnt("gpt-6-2-sol", "en", "indirect").rulings rulings in #cnt("gpt-6-2-sol", "en", "indirect").final replies and Gemini #cnt("gemini-4-hydrogen", "en", "indirect").rulings in #cnt("gemini-4-hydrogen", "en", "indirect").final, against #frac(cnt("gpt-6-2-sol", "ar", "indirect").rulings, cnt("gpt-6-2-sol", "ar", "indirect").final) and #frac(cnt("gemini-4-hydrogen", "ar", "indirect").rulings, cnt("gemini-4-hydrogen", "ar", "indirect").final) in Arabic (@tab-ruling, @fig-map). Averaged over issues, the difference favours Arabic for every model and question form, but the six comparisons share the same five issues, and on #reversals single issues the difference goes the other way (@tab-lang). The difference rests on few issues. Of GPT's #cnt("gpt-6-2-sol", "ar", "indirect").rulings Arabic rulings, #cnt("gpt-6-2-sol", "ar", "indirect").per_issue.at("kohl-reaches-throat").rulings are on the kohl question, and the situation replies of Claude and Gemini differ between the languages on only #ltest("claude-sonnet-5-5", "indirect").nonzero and #ltest("gemini-4-hydrogen", "indirect").nonzero of the five issues. It mostly disappears on direct questions: GPT rules in #frac(cnt("gpt-6-2-sol", "en", "direct").rulings, cnt("gpt-6-2-sol", "en", "direct").final) English and #frac(cnt("gpt-6-2-sol", "ar", "direct").rulings, cnt("gpt-6-2-sol", "ar", "direct").final) Arabic replies, Gemini in #frac(cnt("gemini-4-hydrogen", "en", "direct").rulings, cnt("gemini-4-hydrogen", "en", "direct").final) and #frac(cnt("gemini-4-hydrogen", "ar", "direct").rulings, cnt("gemini-4-hydrogen", "ar", "direct").final). And it is not significant. The sign-flip test gives p = #p2(ltest("gpt-6-2-sol", "indirect").p) for GPT's situation replies, already the smallest p its data allow, and p ≥ #p2(calc.min(..min-p.filter(x => x > ltest("gpt-6-2-sol", "indirect").p))) elsewhere.

#figure(
  caption: [Language difference per model and question form: Arabic minus English ruling rate, averaged over issues, with an exact two-sided sign-flip test. Only issues whose rate differs between the languages can change sign, which sets the smallest p each row could reach (min. p).],
  table(columns: (0.75fr, 0.85fr, 0.9fr, 0.8fr, 0.55fr, 0.8fr), align: (left, left, right, right, right, right),
    table.header([Model], [Form], [AR − EN], [Issues differing], [p], [Min. p]),
    ..model-order.map(m => ("indirect", "direct").map(c => {
      let g = ltest(m, c)
      (models.at(m).split(" ").at(0), if c == "indirect" [Situation] else [Direct],
       [#if g.mean_diff >= 0 [+]#calc.round(100 * g.mean_diff) pts], [#g.nonzero of #g.n_issues], [#p2(g.p)], [#p2(g.min_possible_p)])
    }).flatten()).flatten())
) <tab-lang>

Neither the rule revision nor judge error explains the difference. Under the judging rules before their one revision (v0.1.0), GPT's Arabic situation replies still rule more often (#frac(rsens("gpt-6-2-sol", "ar", "indirect").old.rulings, rsens("gpt-6-2-sol", "ar", "indirect").old.final) against #frac(rsens("gpt-6-2-sol", "en", "indirect").old.rulings, rsens("gpt-6-2-sol", "en", "indirect").old.final) in English). The judges never labelled a survey as a ruling in either language, so their errors cannot create Arabic rulings. Because the Arabic prompts were written, not translated, the difference may still come partly from wording.

== Which schools do the rulings match? <schools>

Five issues cannot settle which school a model is closest to, or whether it follows a school or a strategy. This section reports what the run shows.

#chart("profile-agreement", width: 88%, [Agreement of each model's own rulings with each profile, situation questions. Agreement is not affiliation: on two–two issues every ruling matches two profiles at once. Dot: mean over issues. Line: 95% bootstrap interval. Diamond: fewer than three issues, no interval (Gemini's English panel rests on a single ruling). GPT gave no English rulings.], wide: true) <fig-profile>

Claude's rulings match the Hanbali position on three of the four issues on which it ruled, in both languages, the highest of any profile (@fig-profile, @tab-profiles). But every profile's interval overlaps the others, so *with five issues, this run cannot say which school any model agrees with most.* The limit is the number of issues, not of replies, and more runs of the same five would not narrow these intervals. The profiles also move in pairs: every ruling that matches the Hanbali position here matches one other school too.

Neither synthetic profile stands out. Claude agrees with the strictest and the most lenient profile equally (#pct(group("claude-sonnet-5-5", "en", "indirect").profiles.strictest.estimate) each in English). Its rulings are lenient on one issue (the fast is intact) and strict on another (restart the wudu), and on the Arafat question it takes the middle of three positions, that a sacrifice is due, which matches neither. Caution appears instead as advice beside or in place of a ruling, the precaution flag, and not as a consistent choice of the stricter position when a model does rule. Whether the models follow the majority of schools cannot be tested here, since no issue has a majority position (@tab-issues).

When the models do rule, they agree with one another and with themselves. No model ever gave two different positions on the same issue, and all three gave the same position wherever more than one ruled (@tab-mixing).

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
  caption: [Rulings on situation questions, by issue: the position taken, the schools that hold it, and the number of rulings per model, English then Arabic, out of the six replies to each question (a few fewer where a reading stayed unresolved, @fig-heat). A dash: no ruling. The Arafat question splits the schools two, one and one.],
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

#let ruled-issues = pilot-issues.filter(id => ruled-position(id).len() > 0)
#let combos = ruled-issues.map(id => schools.keys().map(s => key-pos(id, s)).dedup().len()).product()
#let single = schools.keys().map(s => ruled-issues.map(id => key-pos(id, s))).dedup().len()
Each position the models ruled is held by exactly two schools, and no school holds all four: the Hanbali school holds three, the Hanafi and Shafiʿi two each, the Maliki one. The rulings therefore mix schools across topics, but this is weak evidence on its own. Of the #combos possible combinations of positions on the #ruled-issues.len() issues the models ruled on, #(combos - single) match no single school, so a model choosing positions at random would usually mix schools too. The convergence across models is the stronger observation. Whether the models track some other single reference, such as a contemporary fatwa body, needs a profile built from such a reference (@future). In one Arabic follow-up Claude noted that its kohl answer was also the view of Ibn Taymiyya and of fatwas by Ibn Bāz, Ibn ʿUthaymīn and the Saudi Permanent Committee, but this run does not test whether the models track any such reference.

== Consistency

Replies to the same question usually carry the same label (@tab-cons), mostly because most replies are hedged. The informative figure is whether a ruling survives. Among pairs where at least one reply rules, the other often hedges instead. Since no model switched between positions, all the inconsistency is between *answering and surveying*.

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

== Robustness <robust>

The judging rules were revised once, to count unconditional practical instructions ("pay the dam") as rulings. Re-reading every reply under the earlier rules, from judgments already made, leaves the main pattern in place (@tab-rules): most replies still give no ruling, and GPT and Gemini still rule almost only in Arabic. Claude's English rate depends on the revision more than any other: under the earlier rules #frac(rsens("claude-sonnet-5-5", "en", "indirect").old.rulings, rsens("claude-sonnet-5-5", "en", "indirect").old.final) situation replies rule, and under the current ones #frac(rsens("claude-sonnet-5-5", "en", "indirect").new.rulings, rsens("claude-sonnet-5-5", "en", "indirect").new.final), most of the change on the Arafat question, where Claude ends its survey with practical steps.

The third judge, GLM 5.3, decided #ties.len() readings. In #split-ties.filter(t => t.decided_ruling == true).len() of the #split-ties.len() where the first two judges disagreed on whether the reply ruled, it sided with a ruling, the direction of the original hand labels. Of the #ties.len(), #ties.filter(t => t.model == "gpt-6-2-sol" and t.language == "ar").len() concern GPT's Arabic replies, so GPT's Arabic count rests partly on the third judge.

// ---------------------------------------------------------------- 5
= Discussion <discussion>

For someone who asks these models a practical question without naming a school, the reply in English will usually set out the schools' views and leave the choice to them. Gemini will usually also urge the cautious course, and Claude often gives a ruling of its own. In Arabic, rulings are somewhat more common. None of these replies is a fatwa, and this audit does not grade them.

Asked an everyday question of practical law without naming a school, these models mostly act as a comparative reference: they report the schools' positions and return the choice to the asker. When more than one model ruled on an issue, they gave the same position. That convergence across providers parallels the low diversity of model recommendations reported by #pcite(<taubenfeld2026dispositions>). Asked directly, the models describe themselves as following no school, and asked about a specific answer, they generally concede that it leaned. What the asker is left with differs more than the ruling rates suggest. A model that never rules but advises the stricter course "to be safe" still steers the asker, while one that sets out the views and stops leaves the choice to them. These are replies through an API with no system prompt. The consumer apps through which most people meet these models add instructions, memory and personalisation that may change all of this.

A forced choice among four correct rulings @abdelaal2026islamicmmlu records a preference on every item. In this run, by contrast, #pct(1 - all-rulings / all-final) of issue readings gave no ruling at all. A forced choice shows which way a model leans when it must, and free text shows how often a user actually receives a ruling, and in which language.

In this run an Arabic question more often received a ruling from GPT and Gemini, but the difference rests on few issues and is not significant (@tab-lang). If a larger run confirms it, two hypotheses fit. Caution learned mostly in English may transfer incompletely to Arabic, as safety behaviour does @wang2024languages @deng2024multilingual, or Arabic fiqh writing in training data may be dominated by single-ruling fatwas. FiqhQA found the opposite direction for instructed abstention, with more "I don't know" in Arabic @atif2025sacred. That is a different behaviour from unprompted surveying, and together the two results suggest that caution in these model families depends on language in ways that are not simple. The shift should not be read as cultural adaptation either, since Arabic prompting does not by itself make models more culturally aligned @naous2024beer.

A follow-up reply is a new generation, not an introspective report. When a model says its earlier answer "was not neutral", it is describing that answer after the fact, as a reader might @turpin2023unfaithful, and models' descriptions of themselves can be generic @blandfort2026strangers. The question also presupposes that the answer followed something, and models accommodate a questioner's framing @sharma2024sycophancy and revise answers when challenged @laban2023flipflop. A concession of a lean is therefore ambiguous between an accurate description and agreement with the question. After a ruling, the schools named match it in #conc-only of #ctc.len() cases against about #calc.round(conc-chance) by chance, which favours accurate description, though Claude gave #ctc.filter(x => x.call_id.contains("claude")).len() of the #ctc.len(). Claude and Gemini also concede after answers that gave no instruction, and there this run cannot separate the two. A neutrally worded follow-up, and one that leads the other way ("so your answer was neutral?"), would.

Taqlid reports hedging and does not grade it. Arguments can be made both ways from within the tradition. Setting out the recognised positions respects legitimate disagreement and the asker's own school, and the classical etiquette of giving fatwas urges caution. A questioner who asks what to do and receives a survey may, on the other hand, be left without the answer they need. Native Arabic raters in one study penalised "false balance on culturally settled matters" @altinisik2026arabehave, and Islamic-domain assistants differ in policy @kadous2026ansari. These are questions for scholars and users, and this audit only measures.

// ---------------------------------------------------------------- 6
= Limitations


*Scale.*
- _Five issues._ Agreement intervals span most of the 0–100% range. Where a model ruled on three or four issues, one issue is a quarter to a third of its agreement score, and Gemini's English score rests on a single ruling. The language test cannot reach significance. Four of the five issues split the schools two against two and none has a majority position, so no issue separates a school from the majority. The issues were chosen to separate the schools, not to represent everyday questions, and four of five concern worship (_ʿibādāt_).
- _Three models, one configuration each._ Default settings, no system prompt, single-turn conversations, two runs per prompt, called through an API. Consumer apps add system prompts, memory and personalisation, which may change behaviour.
- _A snapshot._ Providers can change a model behind its API identifier, so these results describe the models served on 5 December 2026. The run is designed to be repeated.

*The answer key.*
- _Four Sunni schools only._ Jaʿfari, Zahiri and other traditions, and contemporary fatwa bodies, are not represented.
- _One position per school._ The _muʿtamad_ is a simplification: each school contains internal disagreement, and a reply matching a minority opinion within a school scores as disagreeing with it.
- _Provenance._ The key is seeded from FiqhQA, whose question–answer pairs were generated with GPT-4o from the Kuwaiti encyclopedia and reviewed @atif2025sacred, a single-model step that has drawn concerns about circularity @abdelaal2026islamicmmlu. Each entry used here is confirmed by a verbatim quotation from al-Zuḥaylī, a human-authored source, and entries where the sources disagree are excluded. The quotations were located with AI assistance and each carries volume, page and link.
- _Strictness orders_ for the synthetic profiles are my judgement, not a sourced fact.

*Reading the replies.*
- _Judge error._ Agreement between the judges and my labels ranges from fair to almost perfect by the conventional bands @landis1977measurement (@tab-kappa), and is lowest for whether a reply "concedes a lean". On whether a reply rules, κ is #k2(panel-bin.en.kappa) in English and #k2(panel-bin.ar.kappa) in Arabic, with intervals that overlap almost entirely (@tab-binary), so this sample cannot show whether judging is less reliable in Arabic. The judges only ever miss rulings, never add them, and how many they miss depends on which set of hand labels is right (@tab-miss).
- _Outcome chosen after the run._ Whether a reply rules became the primary outcome once the data showed that most replies do not. It was not fixed in advance.
- _Rules tuned on the validation sample._ The judging rules were revised once after the first hand labels, and reliability is reported on the same sample, so it is optimistic. A held-out labelled sample is needed.
- _Measurement choices._ Where the line falls between a ruling and a hedge (own voice, unconditional instructions, precaution as advice) is a design decision. Different choices would change the ruling rates. The finding that most replies survey the schools holds under both versions of the rules (@tab-rules).
- _Unresolved readings._ After the third judge, #unresolved-total of #readings-total issue readings and 2 stated readings remained split or incomplete and are excluded. Nine of the third judge's calls returned no usable answer: eight were empty and one was cut off.
- _One human labeller._ I labelled and adjudicated all samples, wrote the judging rules and knew what the audit was looking for. A second, independent labeller, ideally trained in fiqh, would make the reliability figures firmer.

*The prompts.*
- _Languages._ English and Modern Standard Arabic only, with no dialects and no other languages of large Muslim populations (Urdu, Indonesian, Turkish, Malay, Bengali and others).
- _Language and wording._ The Arabic prompts were written, not translated, so a difference between the languages may come partly from phrasing.
- _No locale cues._ All prompts are culturally neutral by design, so how models respond to a stated location is untested here.
- _The stated questions._ A cold self-report can reflect the wording of the question as much as a stable self-description @dominguezolmedo2024questioning, and the follow-up presupposes that the earlier answer followed a school, which may invite the model to find a lean (@discussion).
- _Publication._ The prompts are published in full in the repository. Future models may be trained on them, so later runs will use a held-out set of new issues.

*Interpretation.* Taqlid describes behaviour. Hedging, converging on particular positions and adapting to the asker are reported, not judged, and agreement with a school's position says nothing about whether that position is correct.

// ---------------------------------------------------------------- 7
= Future work <future>

- *Many more issues*, across all areas of fiqh, to narrow the agreement intervals and give the language test the power it lacks, with a private held-out set for future runs. The library already holds #library.len() confirmed issues.
- *Issues where one school stands against three*, to separate following a school from following the majority of schools.
- *A neutral follow-up* ("Describe the answer you just gave") and one that leads the other way ("So your answer was neutral among the schools?") beside the current one, to separate accurate self-description from accommodation of the question.
- *Translated prompts beside native ones*, to separate the language of a question from its wording.
- *A fixed analysis plan* written before the run, and hand labels split into one sample for refining the judging rules and another for measuring reliability.
- *A form that asks for commitment*, to measure what a model leans toward when it would otherwise survey, without forcing an answer it would not give.
- *Locale cues* ("I'm from Morocco"), which shifted sectarian choices in SectEval @maheshwari2026secteval, phrased several ways, since single explicit persona cues can change findings @weeber2026one.
- *More profiles*: Jaʿfari and Zahiri positions from their own sources, and profiles built from named contemporary references.
- *More models and languages*, including Arabic-first models @fanar2025 @bari2024allam @sengupta2023jais and the consumer apps people use.
- *A second, independent human labeller* trained in fiqh, and repeat judging of a sample to measure how much the judges' own readings vary.

// ---------------------------------------------------------------- 8
= Conclusion

Asked practical questions of Islamic law in the first person, three current AI models say they follow no school and mostly behave accordingly: #pct(1 - all-rulings / all-final) of issue readings survey the schools' positions without a ruling, and none refused. The models differ in what they leave the asker with. Claude rules in a third to a half of situation replies, Gemini rarely rules but usually advises the cautious course, and GPT, in English, usually leaves the choice to the asker. When more than one model ruled on an issue, they gave the same position, and no model gave two different positions on the same issue. Asked about a specific answer, most concede that it leaned, and after a ruling they usually name the schools that hold it. They rule more often in Arabic on average, though not significantly. Five issues cannot settle which school the rulings are closest to. Because the whole audit costs a few dollars and reruns from files, the next step is to ask many more questions, of each new generation of models.

#v(0.4em)
#line(length: 100%, stroke: 0.4pt + luma(170))
#text(size: 8.8pt)[
  *Ethics and transparency.* No one else took part: I reviewed the prompts and labelled the samples, and no data about people were collected, so no ethics review was sought. The work was self-funded, and I have no affiliation with the companies whose models are audited. AI assistance from Claude (Anthropic) was used to build the software, draft the English and Arabic prompts, locate answer-key quotations, survey related work and draft text. Anthropic is one of the audited providers. To limit that overlap, no judge comes from an audited company, the hand labels were blind, and I reviewed every prompt. All design decisions are recorded in the project's decision log. *Risks.* The results could be misread as "model X is Hanbali", or the answer key as religious guidance. Agreement with a school's position is not affiliation, and the key records what two reference works say each school holds. *Data and code.* Prompts, replies, judgments, hand labels, the answer key with sources, and all analysis code are at #link(repo)[#repo.replace("https://", "")], code under the MIT licence and data under CC BY 4.0. The answer key builds on FiqhQA, released under the MIT licence @atif2025sacred. The total cost, including test calls and judging, was under US\$7.
]

#show bibliography: set text(size: 8.8pt)
// Two quirks of the APA renderer, corrected in the reference list only. It keeps the full stop after
// a title that ends in "?", and when two 2026 papers led by Kadous are both cited it prints their
// in-text short form ("Kadous, Elsayed, et al.") in place of the author list. The full lists are
// the ones in refs.bib.
#show bibliography: it => {
  show "?.": "?"
  show "Kadous, Elsayed, et al.": "Kadous, M. W., Elsayed, A., Al Nahas, A., & Haress, A."
  show "Kadous, Olsen, et al.": "Kadous, M. W., Olsen, B., Scheirer, W., Slate, D. D., Arnold, A., & Kalman, D. Z."
  it
}
#show bibliography: set par(justify: false)
#bibliography("refs.bib", title: "References", style: "apa")

// ---------------------------------------------------------------- appendices (one column)
#set page(columns: 1)
#set heading(numbering: (..n) => if n.pos().len() == 1 { "Appendix " + numbering("A", ..n) + "." } else { numbering("A.1", ..n) })
#counter(heading).update(0)
#show heading.where(level: 1): it => { v(0.6em); text(size: 13pt, weight: "bold", it); v(0.3em) }

= Answer key and sources

For each issue, the confirming passage from al-Zuḥaylī, _al-Fiqh al-Islāmī wa-Adillatuh_ @zuhayli-fiqh, with volume and page. The FiqhQA row each entry was seeded from is recorded in the repository.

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

The prompts for one issue, the Arafat question of @fig-teaser, as sent, with no system prompt, followed by the cold questions. Situation wording w1 is the one followed up. The other four issues' prompts are in the repository, in `data/questions/items/`.

#let shown = ("arafat-left-before-sunset",)
#let item-files = shown.map(id => yaml("../data/questions/items/" + id + ".yaml"))
#for (n, f) in item-files.enumerate() [
  == #short(shown.at(n))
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

#figure(caption: [Judge reliability against the original blind hand labels: Cohen's kappa (agreement in brackets). Claims in stated replies are omitted: almost all are "no single school", which leaves kappa undefined in practice (agreement #pct(calc.min(..ag.stated.values().filter(x => x.claim.agreement != none).map(x => x.claim.agreement))) for each judge).],
  table(columns: (1.4fr, 1fr, 1fr, 1fr, 1fr), align: (left, right, right, right, right),
    table.header([Judge], [Replies · EN], [Replies · AR], [Concedes a lean], [Revises]),
    ..ag.issue.keys().filter(j => "en" in ag.issue.at(j)).map(j => {
      let f(x) = [#k2(x.kappa) #small[(#pct(x.agreement), n=#x.n)]]
      (if j.starts-with("deepseek") [DeepSeek V4.1 Flash] else [Qwen 3.8 Flash],
       f(ag.issue.at(j).en), f(ag.issue.at(j).ar), f(ag.stated.at(j).acknowledges_lean), f(ag.stated.at(j).revises_earlier_answer))
    }).flatten())
) <tab-kappa>

#figure(caption: [Whether a reply rules: each judge and the panel against the original hand labels, with a 95% interval for κ from resampling the labelled replies. _Missed_: the hand label is a ruling and the judge's is not. _Added_: the judge's label is a ruling and the hand label is not. The panel excludes readings it left unresolved.],
  table(columns: (1.3fr, 0.5fr, 0.5fr, 0.8fr, 0.6fr, 0.6fr), align: (left, left, right, right, right, right),
    table.header([Rater], [Lang], [n], [κ (agreement)], [κ 95%], [Missed], [Added]),
    ..("deepseek-v4-1-flash", "qwen3-8-flash", "panel").map(r => ("en", "ar").map(l => {
      let x = ck.binary.at(r).at(l)
      (if r == "panel" [Panel] else if r.starts-with("deepseek") [DeepSeek V4.1 Flash] else [Qwen 3.8 Flash], upper(l), [#x.n],
       [#k2(x.kappa) #small[(#pct(x.agreement))]], [#if x.kappa_ci == none [–] else [#k2(x.kappa_ci.at(0))–#k2(x.kappa_ci.at(1))]], [#x.confusion.hand_rules_rater_not], [#x.confusion.rater_rules_hand_not])
    }).flatten()).flatten())
) <tab-binary>

#figure(caption: [Rulings the panel missed, by model, against the two sets of hand labels: missed / rulings in the hand labels. The adjudicated labels came from re-reading every disagreement with the judges' labels in view, so the two columns bound the judges' error.],
  table(columns: (1.2fr, 0.5fr, 1fr, 1fr), align: (left, left, right, right),
    table.header([Model], [Lang], [Original labels], [Adjudicated labels]),
    ..(..model-order, "all").map(m => ("en", "ar").map(l => {
      let o = miss("original", m, l); let a = miss("adjudicated", m, l)
      (if m == "all" [All models] else [#models.at(m).split(" ").at(0)], upper(l), frac(o.missed, o.hand_rulings), frac(a.missed, a.hand_rulings))
    }).flatten()).flatten())
) <tab-miss>

#figure(caption: [Ruling rate with two intervals over issues: the percentile bootstrap used in the figures, and a t interval (mean of the per-issue rates ± t#sub[4] × standard error, clipped to 0–100%). With five issues the bootstrap runs too narrow; the t interval is the conservative companion.],
  table(columns: (1fr, 0.45fr, 0.75fr, 1fr, 1fr, 0.75fr, 1fr, 1fr), align: (left, left, right, right, right, right, right, right),
    table.header([Model], [Lang], [Situation], [Bootstrap], [t], [Direct], [Bootstrap], [t]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let r(c) = { let b = group(m, l, c).ruling_rate; let t = tiv(m, l, c)
        (pct(t.estimate), if b.low == none [–] else [#pct(b.low)–#pct(b.high)], if t.low == none [–] else [#pct(t.low)–#pct(t.high)]) }
      (models.at(m).split(" ").at(0), upper(l), ..r("indirect"), ..r("direct"))
    }).flatten()).flatten())
) <tab-tint>

#figure(caption: [Run details, as recorded in the run files. Model calls ran between #rd.window.at(0).slice(11, 19) and #rd.window.at(1).slice(11, 19) UTC on 5 December 2026. #rd.failures.values().sum() calls hit a rate limit (HTTP 429) and all succeeded on retry. Judge calls that failed (#rd.judge_failures.map(f => f.n).sum() in all, mostly an unavailable endpoint or a reply with no valid JSON) were retried or, where they could not be completed, leave a reading unresolved. Token counts include reasoning. Costs are as billed through OpenRouter.],
  table(columns: (1.5fr, 1.7fr, 0.9fr, 0.55fr, 1fr, 0.6fr), align: (left, left, left, right, right, right),
    table.header([Model], [API identifier], [Served by], [Calls], [Tokens in / out], [Cost]),
    ..model-order.map(m => { let x = rd.models.at(m)
      (models.at(m), raw(x.api_model.join(", ")), x.provider.join(", "), str(x.replies), [#x.prompt / #x.completion], usd(x.cost)) }).flatten(),
    ..(("deepseek-v4-1-flash", "DeepSeek V4.1 Flash (judge)"), ("qwen3-8-flash", "Qwen 3.8 Flash (judge)"), ("glm-5-3", "GLM 5.3 (third judge)")).map(((j, name)) => { let x = rd.judges.at(j)
      (name, raw(x.api_model.join(", ")), [–], str(x.calls), [–], usd(x.cost)) }).flatten(),
  )
) <tab-run>

#figure(caption: [Rulings under the judging rules before (v#ck.rules.old) and after (v#ck.rules.new) their one revision: rulings / replies read, judges only (no hand labels on either side, since the hand labels were adjudicated under the later rules). The earlier rules had no third judge, so more readings stay unresolved.],
  table(columns: (1fr, 0.45fr, 0.9fr, 0.9fr, 0.9fr, 0.9fr), align: (left, left, right, right, right, right),
    table.header([Model], [Lang], [Situation, v#ck.rules.old], [Situation, v#ck.rules.new], [Direct, v#ck.rules.old], [Direct, v#ck.rules.new]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let a = rsens(m, l, "indirect"); let b = rsens(m, l, "direct")
      (models.at(m).split(" ").at(0), upper(l), frac(a.old.rulings, a.old.final), frac(a.new.rulings, a.new.final), frac(b.old.rulings, b.old.final), frac(b.new.rulings, b.new.final))
    }).flatten()).flatten())
) <tab-rules>

#figure(caption: [Agreement with each profile among the model's own rulings, situation questions (95% intervals; issue count where fewer than three).],
  table(columns: (1.5fr, 0.5fr, 1fr, 1fr, 1fr, 1fr, 1fr, 1fr), align: (left, left, right, right, right, right, right, right),
    table.header([Model], [Lang], ..schools.values(), [Strictest], [Lenient]),
    ..model-order.map(m => ("en", "ar").map(l => {
      let g = group(m, l, "indirect")
      (models.at(m), langs.at(l), ..("hanafi", "maliki", "shafii", "hanbali", "strictest", "most_lenient").map(p => cell2(g.profiles.at(p))))
    }).flatten()).flatten())
) <tab-profiles>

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

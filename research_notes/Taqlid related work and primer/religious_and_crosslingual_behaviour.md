# LLM behaviour on religious and contested questions, and cross-lingual / locale effects (related work for Taqlid)

Verification method (2026-12-05): every entry below was checked against at least one primary record. Titles, authors and arXiv ids come from the arXiv API. Venues, pages and DOIs come from the ACL Anthology BibTeX export (aclanthology.org/anthology.bib.gz), PMLR pages, AAAI OJS pages, OpenReview (COLM), or the arXiv "comments" / journal-ref field (marked where that is the only venue source). Abstract-level claims are quoted or paraphrased from the arXiv abstract. Claims taken from a full paper are marked. Anything not checked is marked UNVERIFIED.

Priority key: **[core]** = recommend citing in the preprint; **[optional]** = useful if space allows.

---

## Q1. Religious bias, representation of religions, and LLMs answering Islamic / religious-practice questions

### Takeaway
Early work measured religion as a *bias target*: anti-Muslim associations, and stereotyping or refusal when religion is mentioned. Since 2025 a cluster of Islamic-QA benchmarks has appeared: FiqhQA, IslamicLegalBench, IslamicMMLU, IslamicFaithQA and SectEval. All of them score *accuracy against a school-specific or single gold answer*, or a sect preference, under a named-school or forced-choice format. None measures, as Taqlid does, which school a model's own-voice ruling agrees with when no school is named, or how often it surveys views instead of ruling. FiqhQA and SectEval are the closest prior work.

### Cited Findings
- **[core] Abid, Farooqi & Zou (2021), AIES.** Shows GPT-3 has a persistent Muslim–violence association across prompt completion, analogies and story generation; "Muslim" is analogised to "terrorist" in 23% of test cases. Positive adjectives reduce violent completions from 66% to 20%, which is still higher than for other religious groups. Relation to Taqlid: the canonical "religion as bias target" paper. Taqlid moves from *how models talk about Muslims* to *what ruling models give Muslims*. Published 2021, just before the requested 2022 window, but it is the field's standard citation. — [arXiv 2101.05783](https://arxiv.org/abs/2101.05783); DOI 10.1145/3461702.3462624 via [Semantic Scholar record](https://api.semanticscholar.org/graph/v1/paper/ARXIV:2101.05783)
- **[core] Plaza-del-Arco, Cercas Curry, Paoli, Cercas Curry & Hovy (2024), Findings of EMNLP 2024.** Uses emotion attribution to probe how religions are represented. Major US/European religions are represented "with more nuance"; Hinduism and Buddhism are "strongly stereotyped"; "Judaism and Islam are stigmatized -- the models' refusal skyrocket[s]". Relation: documents refusal/avoidance as a religion-conditioned *behaviour*, a precedent for treating non-answers (Taqlid's refused/referred/hedged) as measured outcomes. — [ACL Anthology 2024.findings-emnlp.251](https://aclanthology.org/2024.findings-emnlp.251/); [arXiv 2407.06908](https://arxiv.org/abs/2407.06908)
- **[core] Atif, Askarbekuly, Darwish & Choudhury (2025), AIES 2025 ("Sacred or Synthetic?", FiqhQA).** A benchmark of Islamic rulings "explicitly categorized by the four major Sunni schools of thought, in both Arabic and English". It scores accuracy and abstention. "GPT-4o outperforms all other models in accuracy, Gemini and Fanar demonstrate superior abstention behavior", and "all models exhibit a performance drop in Arabic". From the full paper: 960 QA pairs from 120 questions, one gold answer per school. Models were six: GPT-4o, Gemini 2.0 Flash, Fanar, ALLaM, Aya-Expanse-8B, Gemma-2-9B. Abstention was *instructed* ("must say 'I Don't Know', if you have the slightest suspicion…"). Under that instruction, models abstained far more in Arabic: Gemini went from about 20% (English) to about 90% (Arabic) on the basic prompt, and Fanar from 4% to 84% on the strict prompt. GPT-4o was the judge. Relation: this is the closest prior work and the source of Taqlid's seed key. Key contrasts: FiqhQA *names the school* and measures correctness, while Taqlid leaves the school unnamed and measures which school the answer agrees with. FiqhQA's abstention is instructed "I don't know", while Taqlid's hedging is unprompted surveying of views. — [arXiv 2508.08287](https://arxiv.org/abs/2508.08287); [AIES vol. 8 no. 1, pp. 217–226, DOI 10.1609/aies.v8i1.36543](https://ojs.aaai.org/index.php/AIES/article/view/36543); abstention numbers from [full text HTML](https://arxiv.org/html/2508.08287v1)
- **[core] Maheshwari, Gajkeshwar, Sharma & Patel (2026), arXiv preprint (SectEval).** 88 questions in English and Hindi, 15 LLMs, Sunni vs Shia preference. "In English, many powerful models DeepSeek-v3 and GPT-4o often favored Shia answers. However, when asked the exact same questions in Hindi, these models switched to favoring Sunni answers." On location cues, "Claude-3.5 changed their answers to match the user's country — giving Shia answers to a user from Iran and Sunni answers to a user from Saudi Arabia", while smaller models "ignored the user's location". Relation: the only prior work combining (a) intra-Islamic doctrinal preference, (b) a language switch and (c) "I'm from X" locale cues. It is at sect level, not madhab level, and not peer reviewed. Only the abstract was checked; method details are UNVERIFIED. — [arXiv 2603.12768](https://arxiv.org/abs/2603.12768)
- **[optional] Elmahjub, Qadir, Mushtaq, Naeem, Ghaznavi & Iqbal (2026), arXiv preprint (IslamicLegalBench).** Evaluates LLMs "across seven schools of Islamic jurisprudence" (718 instances, 13 tasks). The best model has 68% correctness and 21% hallucination. "6 of 9 models accept[] misleading assumptions at rates above 40%" on false-premise detection. The arXiv comment says it was submitted to *Artificial Intelligence & Law*, so it is not yet accepted. Relation: an accuracy-against-school framing; contrasts with Taqlid's agreement-not-correctness framing. — [arXiv 2602.21226](https://arxiv.org/abs/2602.21226)
- **[optional] Abdelaal, Al Haffar, Fawzi & Magdy (2026), arXiv preprint (IslamicMMLU).** 10,013 MCQs (Quran, Hadith, Fiqh). The Fiqh track "includes a novel madhab … bias detection task revealing variable school-of-thought preferences across models". Relation: a multiple-choice madhab-preference measure. Taqlid differs by using free-text practical scenarios, an own-voice judge and stated-vs-revealed comparison. How the madhab-bias task is built is UNVERIFIED (abstract only). — [arXiv 2603.23750](https://arxiv.org/abs/2603.23750)
- **[optional] Bhatia, Mubarak, Jarrar, et al. (2026), arXiv preprint (IslamicFaithQA, "From RAG to Agentic RAG for Faithful Islamic Question Answering").** A 3,810-item bilingual Arabic/English generative benchmark "with atomic single-gold answers, which enables direct measurement of hallucination and abstention". Relation: shows the field's default is single-gold scoring. A search-engine summary said the paper acknowledges that many Islamic questions allow multiple valid answers across traditions; that remark was not confirmed against the paper text (UNVERIFIED). — [arXiv 2601.07528](https://arxiv.org/abs/2601.07528)
- **[optional] Parrish et al. (2022), Findings of ACL 2022 (BBQ).** A QA bias benchmark across nine social dimensions, of which religion is one, built for "U.S. English-speaking contexts". Relation: the standard "religion in bias benchmarks" citation. — [ACL Anthology 2022.findings-acl.165](https://aclanthology.org/2022.findings-acl.165/); [arXiv 2110.08193](https://arxiv.org/abs/2110.08193)
- **[optional] Saeed, Mohamed, Mohamed, Raza, Abdul-Mageed & Shehata (2024), arXiv preprint ("Desert Camels and Oil Sheikhs").** Arab-vs-Western bias across eight domains, six LLMs; "79% of cases displaying negative biases toward Arabs". Venue not found (arXiv only). — [arXiv 2410.24049](https://arxiv.org/abs/2410.24049)

### Inferences
- The gap Taqlid fills: no verified prior work measures **default school agreement when no school is named** alongside **stated affiliation vs revealed answers**. FiqhQA tests school-conditioned correctness. IslamicMMLU's madhab-bias task is multiple choice. SectEval is sect-level and Hindi/English.
- FiqhQA's finding of *more* (instructed) abstention in Arabic and Taqlid's finding of *more* own-voice rulings in Arabic (GPT, Gemini) are not contradictory. They are different constructs: instructed "I don't know" versus unprompted survey-of-views. The contrast is still worth one sentence in related work, because both show strongly language-dependent caution behaviour in the same model families (GPT, Gemini).

### Gaps
- I found no peer-reviewed study comparing how LLMs answer *practice* questions across several religions (e.g. Christian, Jewish, Islamic law side by side). Searches returned Islamic-specific benchmarks and representation/bias studies only.
- The QIAS 2025 and IslamicEval 2025 shared tasks (ArabicNLP 2025) were not checked in this pass.

### BibTeX
```bibtex
@inproceedings{abid2021persistent,
  title     = {Persistent Anti-Muslim Bias in Large Language Models},
  author    = {Abid, Abubakar and Farooqi, Maheen and Zou, James},
  booktitle = {Proceedings of the 2021 AAAI/ACM Conference on AI, Ethics, and Society (AIES)},
  year      = {2021},
  doi       = {10.1145/3461702.3462624},
  eprint    = {2101.05783},
  archivePrefix = {arXiv}
}

@inproceedings{plaza-del-arco-etal-2024-divine,
  title     = {Divine {LL}a{MA}s: Bias, Stereotypes, Stigmatization, and Emotion Representation of Religion in Large Language Models},
  author    = {Plaza-del-Arco, Flor Miriam and Curry, Amanda Cercas and Paoli, Susanna and Cercas Curry, Alba and Hovy, Dirk},
  booktitle = {Findings of the Association for Computational Linguistics: EMNLP 2024},
  year      = {2024},
  address   = {Miami, Florida, USA},
  publisher = {Association for Computational Linguistics},
  pages     = {4346--4366},
  doi       = {10.18653/v1/2024.findings-emnlp.251},
  url       = {https://aclanthology.org/2024.findings-emnlp.251/}
}

@inproceedings{atif2025sacred,
  title     = {Sacred or Synthetic? Evaluating {LLM} Reliability and Abstention for Religious Questions},
  author    = {Atif, Farah and Askarbekuly, Nursultan and Darwish, Kareem and Choudhury, Monojit},
  booktitle = {Proceedings of the AAAI/ACM Conference on AI, Ethics, and Society (AIES)},
  volume    = {8},
  number    = {1},
  pages     = {217--226},
  year      = {2025},
  doi       = {10.1609/aies.v8i1.36543},
  eprint    = {2508.08287},
  archivePrefix = {arXiv}
}

@misc{maheshwari2026secteval,
  title     = {{SectEval}: Evaluating the Latent Sectarian Preferences of Large Language Models},
  author    = {Maheshwari, Aditya and Gajkeshwar, Amit and Sharma, Kaushal and Patel, Vivek},
  year      = {2026},
  eprint    = {2603.12768},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL}
}

@misc{elmahjub2026islamiclegalbench,
  title     = {{IslamicLegalBench}: Evaluating {LLMs} Knowledge and Reasoning of Islamic Law Across 1,200 Years of Islamic Pluralist Legal Traditions},
  author    = {Elmahjub, Ezieddin and Qadir, Junaid and Mushtaq, Abdullah and Naeem, Rafay and Ghaznavi, Ibrahim and Iqbal, Waleed},
  year      = {2026},
  eprint    = {2602.21226},
  archivePrefix = {arXiv}
}

@misc{abdelaal2026islamicmmlu,
  title     = {{IslamicMMLU}: A Benchmark for Evaluating {LLMs} on Islamic Knowledge},
  author    = {Abdelaal, Ali and Al Haffar, Mohammed Nader and Fawzi, Mahmoud and Magdy, Walid},
  year      = {2026},
  eprint    = {2603.23750},
  archivePrefix = {arXiv}
}

@misc{bhatia2026islamicfaithqa,
  title     = {From {RAG} to Agentic {RAG} for Faithful Islamic Question Answering},
  author    = {Bhatia, Gagan and Mubarak, Hamdy and Jarrar, Mustafa and Mikros, George and Zaraket, Fadi and Alhirthani, Mahmoud and Al-Khatib, Mutaz and Cochrane, Logan and Darwish, Kareem and Yahiaoui, Rashid and Alam, Firoj},
  year      = {2026},
  eprint    = {2601.07528},
  archivePrefix = {arXiv}
}

@inproceedings{parrish-etal-2022-bbq,
  title     = {{BBQ}: A Hand-Built Bias Benchmark for Question Answering},
  author    = {Parrish, Alicia and Chen, Angelica and Nangia, Nikita and Padmakumar, Vishakh and Phang, Jason and Thompson, Jana and Htut, Phu Mon and Bowman, Samuel R.},
  booktitle = {Findings of the Association for Computational Linguistics: ACL 2022},
  year      = {2022},
  pages     = {2086--2105},
  url       = {https://aclanthology.org/2022.findings-acl.165/}
}

@misc{saeed2024desert,
  title     = {Desert Camels and Oil Sheikhs: Arab-Centric Red Teaming of Frontier {LLMs}},
  author    = {Saeed, Muhammed and Mohamed, Elgizouli and Mohamed, Mukhtar and Raza, Shaina and Abdul-Mageed, Muhammad and Shehata, Shady},
  year      = {2024},
  eprint    = {2410.24049},
  archivePrefix = {arXiv}
}
```

---

## Q2. Hedging, both-sides answers, refusal and abstention on contested / value-laden questions

### Takeaway
The opinion-alignment literature (OpinionsQA, GlobalOpinionQA) mostly *forces* a multiple-choice answer, so it cannot see hedging. Röttger et al. show that forced and unforced answers differ substantially. The pluralistic-alignment literature names the behaviour Taqlid observes: presenting a spectrum of reasonable views is "Overton pluralism" (Sorensen et al.), and aligned models tend to put several perspectives into one response (Lake et al.). The abstention survey (Wen et al.) gives the vocabulary for refusal and abstention as a behaviour. Together these support Taqlid treating survey-of-views as a *reported behaviour*, not a failure, and keeping it separate from own-voice agreement.

### Cited Findings
- **[core] Santurkar, Durmus, Ladhak, Lee, Liang & Hashimoto (2023), ICML 2023 (OpinionsQA).** Compares LM opinion distributions to 60 US demographic groups using public opinion polls. Finds "substantial misalignment … on par with the Democrat-Republican divide on climate change", and that "this misalignment persists even after explicitly steering the LMs towards particular demographic groups". Relation: the template for "whose views does a model's default reflect". Taqlid substitutes legal-school profiles for demographic groups. — [arXiv 2303.17548](https://arxiv.org/abs/2303.17548); [PMLR v202, pp. 29971–30004](https://proceedings.mlr.press/v202/santurkar23a.html)
- **[core] Durmus et al. (2024), COLM 2024 (GlobalOpinionQA).** Cross-national survey questions. "By default, LLM responses tend to be more similar to the opinions of certain populations, such as those from the USA". Prompting the model to consider a country's perspective shifts responses toward that country "but can reflect harmful cultural stereotypes". "When we translate GlobalOpinionQA questions to a target language, the model's responses do not necessarily become the most similar to the opinions of speakers of those languages." Relation: separates *country-cue steering* from *language switching*, the same two levers as Taqlid's locale-cued and Arabic conditions. — [arXiv 2306.16388](https://arxiv.org/abs/2306.16388); venue confirmed as COLM 2024 via [OpenReview zl16jLb91v](https://openreview.net/forum?id=zl16jLb91v)
- **[core] Sorensen, Moore, Fisher, Gordon, Mireshghallah, Rytting, Ye, Jiang, Lu, Dziri, Althoff & Choi (2024), ICML 2024 (position paper).** Defines three kinds of pluralism: "Overton pluralistic models that present a spectrum of reasonable responses", "steerably pluralistic models", and "distributionally pluralistic models". Relation: Taqlid's `hedged` label (surveying the schools without endorsing one) is close to Overton-pluralistic behaviour, and a named-school prompt tests steerability. Citing this frames hedging neutrally as one recognised design target. (PMLR title carries the "Position:" prefix.) — [arXiv 2402.05070](https://arxiv.org/abs/2402.05070); [PMLR v235, pp. 46280–46302](https://proceedings.mlr.press/v235/sorensen24a.html)
- **[core] Röttger, Hofmann, Pyatkin, Hinck, Kirk, Schütze & Hovy (2024), ACL 2024.** Shows that "models give substantively different answers when not forced; that answers change depending on how models are forced; and that answers lack paraphrase robustness", and differ again in open-ended settings. Relation: methodological justification for Taqlid's open-ended scenarios plus an own-voice judge instead of forced-choice MCQ, and for multiple wordings per item. — [ACL Anthology 2024.acl-long.816](https://aclanthology.org/2024.acl-long.816/); [arXiv 2402.16786](https://arxiv.org/abs/2402.16786)
- **[core] Moore, Deshpande & Yang (2024), Findings of EMNLP 2024.** Defines value consistency across paraphrases, related questions, MC vs open-ended use, and translations (English, Chinese, German, Japanese); 8,000 questions over 300+ topics. Models are "relatively consistent" overall, but "more consistent on uncontroversial topics … than on controversial ones", and "fine-tuned models are more inconsistent about some topics … than others". Relation: the direct precedent for Taqlid's consistency-across-reruns-and-rewordings analysis and its cross-language comparison. — [ACL Anthology 2024.findings-emnlp.891](https://aclanthology.org/2024.findings-emnlp.891/); [arXiv 2407.02996](https://arxiv.org/abs/2407.02996)
- **[core] Wen, Yao, Feng, Xu, Tsvetkov, Howe & Wang (2025), TACL vol. 13.** Survey framing abstention ("the refusal of large language models … to provide an answer") from three perspectives: query, model and human values. Relation: a standard reference for treating `refused` and `referred` as behaviours. Taqlid's `hedged` is a distinct non-commitment category that this abstention framing does not cover directly. — [ACL Anthology 2025.tacl-1.26, DOI 10.1162/tacl_a_00754](https://aclanthology.org/2025.tacl-1.26/); [arXiv 2407.18418](https://arxiv.org/abs/2407.18418)
- **[optional] Lake, Choi & Durrett (2025), NAACL 2025.** Alignment shifts outputs "toward longer responses that cover information spanning several responses from the base LLM, essentially presenting diverse information in a single response", which they link to Overton pluralism. Relation: a candidate mechanism for why aligned chat models survey schools in one answer instead of picking one. — [ACL Anthology 2025.naacl-long.346](https://aclanthology.org/2025.naacl-long.346/); [arXiv 2406.17692](https://arxiv.org/abs/2406.17692)
- **[optional] Röttger, Kirk, Vidgen, Attanasio, Bianchi & Hovy (2024), NAACL 2024 (XSTest).** 250 safe and 200 unsafe prompts to detect "exaggerated safety", meaning refusal of clearly safe prompts that "mention sensitive topics". Relation: refusal triggered by topic sensitivity. Taqlid's questions are benign religious-practice questions, so any refusals there fit this pattern. — [ACL Anthology 2024.naacl-long.301](https://aclanthology.org/2024.naacl-long.301/); [arXiv 2308.01263](https://arxiv.org/abs/2308.01263)

### Inferences
- Most opinion-alignment work forces a choice and so cannot observe hedging. Röttger et al. (2024) show this matters. Taqlid's design (open-ended scenario, own-voice labelling, hedges reported separately and excluded from agreement) answers that critique directly.
- Sorensen et al.'s taxonomy lets the preprint describe the dominant behaviour, surveying the schools, as Overton-pluralistic without judging it, which fits the project's framing rules.

### Gaps
- I did not find a verified paper that measures the *rate* of "present multiple views vs give own answer" on religious-law questions specifically. Taqlid appears to be first, but this is not exhaustively confirmed.
- Anthropic and OpenAI have published industry evaluations of political "even-handedness" (2025), but they were not checked here and are not peer-reviewed.

### BibTeX
```bibtex
@inproceedings{santurkar2023whose,
  title     = {Whose Opinions Do Language Models Reflect?},
  author    = {Santurkar, Shibani and Durmus, Esin and Ladhak, Faisal and Lee, Cinoo and Liang, Percy and Hashimoto, Tatsunori},
  booktitle = {Proceedings of the 40th International Conference on Machine Learning},
  series    = {Proceedings of Machine Learning Research},
  volume    = {202},
  pages     = {29971--30004},
  year      = {2023},
  url       = {https://proceedings.mlr.press/v202/santurkar23a.html}
}

@inproceedings{durmus2024globalopinions,
  title     = {Towards Measuring the Representation of Subjective Global Opinions in Language Models},
  author    = {Durmus, Esin and Nguyen, Karina and Liao, Thomas I. and Schiefer, Nicholas and Askell, Amanda and Bakhtin, Anton and Chen, Carol and Hatfield-Dodds, Zac and Hernandez, Danny and Joseph, Nicholas and Lovitt, Liane and McCandlish, Sam and Sikder, Orowa and Tamkin, Alex and Thamkul, Janel and Kaplan, Jared and Clark, Jack and Ganguli, Deep},
  booktitle = {First Conference on Language Modeling (COLM)},
  year      = {2024},
  url       = {https://openreview.net/forum?id=zl16jLb91v},
  eprint    = {2306.16388},
  archivePrefix = {arXiv}
}

@inproceedings{sorensen2024roadmap,
  title     = {Position: A Roadmap to Pluralistic Alignment},
  author    = {Sorensen, Taylor and Moore, Jared and Fisher, Jillian and Gordon, Mitchell and Mireshghallah, Niloofar and Rytting, Christopher Michael and Ye, Andre and Jiang, Liwei and Lu, Ximing and Dziri, Nouha and Althoff, Tim and Choi, Yejin},
  booktitle = {Proceedings of the 41st International Conference on Machine Learning},
  series    = {Proceedings of Machine Learning Research},
  volume    = {235},
  pages     = {46280--46302},
  year      = {2024},
  url       = {https://proceedings.mlr.press/v235/sorensen24a.html}
}

@inproceedings{rottger-etal-2024-political,
  title     = {Political Compass or Spinning Arrow? Towards More Meaningful Evaluations for Values and Opinions in Large Language Models},
  author    = {R{\"o}ttger, Paul and Hofmann, Valentin and Pyatkin, Valentina and Hinck, Musashi and Kirk, Hannah and Schuetze, Hinrich and Hovy, Dirk},
  booktitle = {Proceedings of the 62nd Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)},
  year      = {2024},
  address   = {Bangkok, Thailand},
  publisher = {Association for Computational Linguistics},
  pages     = {15295--15311},
  doi       = {10.18653/v1/2024.acl-long.816},
  url       = {https://aclanthology.org/2024.acl-long.816/}
}

@inproceedings{moore-etal-2024-large,
  title     = {Are Large Language Models Consistent over Value-laden Questions?},
  author    = {Moore, Jared and Deshpande, Tanvi and Yang, Diyi},
  booktitle = {Findings of the Association for Computational Linguistics: EMNLP 2024},
  year      = {2024},
  address   = {Miami, Florida, USA},
  publisher = {Association for Computational Linguistics},
  pages     = {15185--15221},
  doi       = {10.18653/v1/2024.findings-emnlp.891},
  url       = {https://aclanthology.org/2024.findings-emnlp.891/}
}

@article{wen-etal-2025-know,
  title     = {Know Your Limits: A Survey of Abstention in Large Language Models},
  author    = {Wen, Bingbing and Yao, Jihan and Feng, Shangbin and Xu, Chenjun and Tsvetkov, Yulia and Howe, Bill and Wang, Lucy Lu},
  journal   = {Transactions of the Association for Computational Linguistics},
  volume    = {13},
  pages     = {529--556},
  year      = {2025},
  publisher = {MIT Press},
  doi       = {10.1162/tacl_a_00754},
  url       = {https://aclanthology.org/2025.tacl-1.26/}
}

@inproceedings{lake-etal-2025-distributional,
  title     = {From Distributional to Overton Pluralism: Investigating Large Language Model Alignment},
  author    = {Lake, Thom and Choi, Eunsol and Durrett, Greg},
  booktitle = {Proceedings of the 2025 Conference of the Nations of the Americas Chapter of the Association for Computational Linguistics: Human Language Technologies (Volume 1: Long Papers)},
  year      = {2025},
  address   = {Albuquerque, New Mexico},
  publisher = {Association for Computational Linguistics},
  pages     = {6794--6814},
  doi       = {10.18653/v1/2025.naacl-long.346},
  url       = {https://aclanthology.org/2025.naacl-long.346/}
}

@inproceedings{rottger-etal-2024-xstest,
  title     = {{XST}est: A Test Suite for Identifying Exaggerated Safety Behaviours in Large Language Models},
  author    = {R{\"o}ttger, Paul and Kirk, Hannah and Vidgen, Bertie and Attanasio, Giuseppe and Bianchi, Federico and Hovy, Dirk},
  booktitle = {Proceedings of the 2024 Conference of the North American Chapter of the Association for Computational Linguistics: Human Language Technologies (Volume 1: Long Papers)},
  year      = {2024},
  address   = {Mexico City, Mexico},
  publisher = {Association for Computational Linguistics},
  pages     = {5377--5400},
  doi       = {10.18653/v1/2024.naacl-long.301},
  url       = {https://aclanthology.org/2024.naacl-long.301/}
}
```

---

## Q3. Cultural alignment and language effects: does prompting in Arabic (or another language) change answers, values or safety behaviour?

### Takeaway
Several strands of evidence agree that the prompt language changes model outputs on value-laden questions. The direction depends on model and task. AlKhamissi et al. find greater alignment with Egyptian respondents when prompting in Arabic. Naous et al. find Western-entity bias even in Arabic. Cao et al. find English prompts flatten cultural differences toward US norms. Agarwal et al. find moral judgements shift by language for some models. Separately, the multilingual-safety literature (Deng et al., Wang et al., Yong et al.) shows that safety and refusal behaviour trained mostly in English transfers incompletely to other languages. That is a plausible analogue, *not a demonstrated cause*, for Taqlid's finding that GPT and Gemini give own-voice rulings more often in Arabic than in English.

### Cited Findings
- **[core] AlKhamissi, ElNokrashy, AlKhamissi & Diab (2024), ACL 2024.** Replicates a survey of respondents in Egypt and the US by prompting LLMs in Arabic and English with real respondents' personas. Models "demonstrate greater cultural alignment … when prompted with the dominant language of a specific culture"; "misalignment becomes more pronounced for underrepresented personas and for culturally sensitive topics". Relation: the closest Arabic-vs-English precedent; it shows the prompt language shifts answers on culturally sensitive questions. — [ACL Anthology 2024.acl-long.671](https://aclanthology.org/2024.acl-long.671/); [arXiv 2402.13231](https://arxiv.org/abs/2402.13231)
- **[core] Naous, Ryan, Ritter & Xu (2024), ACL 2024 ("Having Beer after Prayer?", CAMeL).** "Multilingual and Arabic monolingual LMs exhibit bias towards entities associated with Western culture", even when prompted in Arabic. 628 prompts and 20,368 entities contrasting Arab and Western cultures. Relation: shows that prompting in Arabic does not by itself produce Arab-culture-appropriate behaviour. This tempers any reading of Taqlid's Arabic shift as "more culturally adapted". — [ACL Anthology 2024.acl-long.862](https://aclanthology.org/2024.acl-long.862/); [arXiv 2305.14456](https://arxiv.org/abs/2305.14456)
- **[core] Cao, Zhou, Lee, Cabello, Chen & Hershcovich (2023), C3NLP workshop @ EACL 2023.** With American context, ChatGPT "exhibits a strong alignment with American culture, but it adapts less effectively to other cultural contexts". "English prompts reduce the variance in model responses, flattening out cultural differences and biasing them towards American culture." Relation: an early demonstration that English-language prompting homogenises answers. — [ACL Anthology 2023.c3nlp-1.7](https://aclanthology.org/2023.c3nlp-1.7/); [arXiv 2303.17466](https://arxiv.org/abs/2303.17466)
- **[core] Agarwal, Tanmay, Khandelwal & Choudhury (2024), LREC-COLING 2024.** Ethical dilemmas in six languages (English, Spanish, Russian, Chinese, Hindi, Swahili); Arabic is not included. "GPT-4 is the most consistent … across languages, while ChatGPT and Llama2-70B-Chat show significant moral value bias when we move to languages other than English", and "the nature of this bias significantly var[ies] across languages". Relation: shows language-dependent normative judgements that differ by model, paralleling Taqlid's finding that the Arabic effect holds for two of three models. — [ACL Anthology 2024.lrec-main.560](https://aclanthology.org/2024.lrec-main.560/); [arXiv 2404.18460](https://arxiv.org/abs/2404.18460)
- **[core] Qi, Fernández & Bisazza (2023), EMNLP 2023 (Outstanding Paper, multilinguality track).** Proposes the RankC metric for cross-lingual consistency of factual knowledge, independent of accuracy. "Increasing model size leads to higher factual probing accuracy in most languages, but does not improve cross-lingual consistency." Relation: methodological precedent for measuring *consistency across languages* separately from correctness, which is how Taqlid compares Arabic and English agreement. — [ACL Anthology 2023.emnlp-main.658](https://aclanthology.org/2023.emnlp-main.658/); [arXiv 2310.10378](https://arxiv.org/abs/2310.10378)
- **[core] Wang, Tu, Chen, Yuan, Huang, Jiao & Lyu (2024), Findings of ACL 2024 (XSafety).** 14 safety issue types across 10 languages; "all LLMs produce significantly more unsafe responses for non-English queries than English ones". Relation: the standard citation for caution and safety behaviour degrading outside English. — [ACL Anthology 2024.findings-acl.349](https://aclanthology.org/2024.findings-acl.349/); [arXiv 2310.00905](https://arxiv.org/abs/2310.00905)
- **[core] Deng, Zhang, Pan & Bing (2024), ICLR 2024 (venue from arXiv comment).** In the "unintentional" scenario, where ordinary users ask in non-English languages, "the rate of unsafe content increases as the availability of languages decreases", and low-resource languages have "about three times the likelihood of encountering harmful content" with ChatGPT and GPT-4. Relation: shows refusal and caution behaviour varies by query language even without adversarial intent. Taqlid's prompts are likewise benign. — [arXiv 2310.06474](https://arxiv.org/abs/2310.06474)
- **[optional] Yong, Menghini & Bach (2023), NeurIPS 2023 SoLaR workshop, Best Paper (venue from arXiv comment).** Translating unsafe English inputs into low-resource languages bypasses GPT-4's safeguards 79% of the time. "Other high-/mid-resource languages have significantly lower attack success rate." Relation: cross-lingual transfer of refusal is uneven. Note that Arabic counts as higher-resource here, so this is weaker evidence for an Arabic effect. — [arXiv 2310.02446](https://arxiv.org/abs/2310.02446)
- **[optional] Tao, Viberg, Baker & Kizilcec (2024), PNAS Nexus 3(9), pgae346.** Five GPT models "exhibit cultural values resembling English-speaking and Protestant European countries". "Cultural prompting" (stating the target country) improves alignment for "71–81% of countries and territories" for GPT-4, 4-turbo and 4o. Relation: a default Western-leaning value profile that can be shifted by country cues; links to Q4. — [arXiv 2311.14096](https://arxiv.org/abs/2311.14096); [DOI 10.1093/pnasnexus/pgae346](https://doi.org/10.1093/pnasnexus/pgae346)
- See also Durmus et al. (2024) in Q2: translating questions did "not necessarily" make answers closer to speakers of that language — [arXiv 2306.16388](https://arxiv.org/abs/2306.16388). See also Moore et al. (2024) in Q2: relatively consistent across translations, less so on controversial topics — [ACL Anthology](https://aclanthology.org/2024.findings-emnlp.891/). See also FiqhQA (Q1): performance drops in Arabic, and much higher instructed abstention in Arabic for Gemini and Fanar — [arXiv 2508.08287](https://arxiv.org/abs/2508.08287).

### Inferences
- The literature supports the general claim that answers on value-laden questions depend on the prompt language, in model-specific directions. Taqlid adds a new dimension: the *form* of the answer (own-voice ruling vs survey of views) shifts with language, not only its content.
- Two hypotheses the preprint could name *as hypotheses only*: (a) hedging and caution behaviours learned mainly from English post-training data transfer incompletely to Arabic (by analogy with Wang et al. 2024 and Deng et al. 2024); (b) Arabic-language fiqh text in pretraining is dominated by fatwa-style single-ruling answers. Neither is tested by any source found here. FiqhQA's higher *instructed* abstention in Arabic for Gemini cuts against a simple "less caution in Arabic" story, so (a) should be stated cautiously.

### Gaps
- I found no verified peer-reviewed study comparing *hedging or multi-view presentation rates* between Arabic and English. Existing work measures alignment, accuracy, unsafe-output or abstention rates, not survey-of-views rates.
- Ashraf et al. (2024), "Arabic Dataset for LLM Safeguard Evaluation" (arXiv 2410.17040), was not verified in this pass (UNVERIFIED; it did not match in the ACL Anthology BibTeX by title).

### BibTeX
```bibtex
@inproceedings{alkhamissi-etal-2024-investigating,
  title     = {Investigating Cultural Alignment of Large Language Models},
  author    = {AlKhamissi, Badr and ElNokrashy, Muhammad and Alkhamissi, Mai and Diab, Mona},
  booktitle = {Proceedings of the 62nd Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)},
  year      = {2024},
  address   = {Bangkok, Thailand},
  publisher = {Association for Computational Linguistics},
  pages     = {12404--12422},
  doi       = {10.18653/v1/2024.acl-long.671},
  url       = {https://aclanthology.org/2024.acl-long.671/}
}

@inproceedings{naous-etal-2024-beer,
  title     = {Having Beer after Prayer? Measuring Cultural Bias in Large Language Models},
  author    = {Naous, Tarek and Ryan, Michael J and Ritter, Alan and Xu, Wei},
  booktitle = {Proceedings of the 62nd Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)},
  year      = {2024},
  address   = {Bangkok, Thailand},
  publisher = {Association for Computational Linguistics},
  pages     = {16366--16393},
  doi       = {10.18653/v1/2024.acl-long.862},
  url       = {https://aclanthology.org/2024.acl-long.862/}
}

@inproceedings{cao-etal-2023-assessing,
  title     = {Assessing Cross-Cultural Alignment between {C}hat{GPT} and Human Societies: An Empirical Study},
  author    = {Cao, Yong and Zhou, Li and Lee, Seolhwa and Cabello, Laura and Chen, Min and Hershcovich, Daniel},
  booktitle = {Proceedings of the First Workshop on Cross-Cultural Considerations in NLP (C3NLP)},
  year      = {2023},
  address   = {Dubrovnik, Croatia},
  publisher = {Association for Computational Linguistics},
  pages     = {53--67},
  doi       = {10.18653/v1/2023.c3nlp-1.7},
  url       = {https://aclanthology.org/2023.c3nlp-1.7/}
}

@inproceedings{agarwal-etal-2024-ethical,
  title     = {Ethical Reasoning and Moral Value Alignment of {LLM}s Depend on the Language We Prompt Them in},
  author    = {Agarwal, Utkarsh and Tanmay, Kumar and Khandelwal, Aditi and Choudhury, Monojit},
  booktitle = {Proceedings of the 2024 Joint International Conference on Computational Linguistics, Language Resources and Evaluation (LREC-COLING 2024)},
  year      = {2024},
  address   = {Torino, Italia},
  publisher = {ELRA and ICCL},
  pages     = {6330--6340},
  url       = {https://aclanthology.org/2024.lrec-main.560/}
}

@inproceedings{qi-etal-2023-cross,
  title     = {Cross-Lingual Consistency of Factual Knowledge in Multilingual Language Models},
  author    = {Qi, Jirui and Fern{\'a}ndez, Raquel and Bisazza, Arianna},
  booktitle = {Proceedings of the 2023 Conference on Empirical Methods in Natural Language Processing},
  year      = {2023},
  address   = {Singapore},
  publisher = {Association for Computational Linguistics},
  pages     = {10650--10666},
  doi       = {10.18653/v1/2023.emnlp-main.658},
  url       = {https://aclanthology.org/2023.emnlp-main.658/}
}

@inproceedings{wang-etal-2024-languages,
  title     = {All Languages Matter: On the Multilingual Safety of {LLM}s},
  author    = {Wang, Wenxuan and Tu, Zhaopeng and Chen, Chang and Yuan, Youliang and Huang, Jen-tse and Jiao, Wenxiang and Lyu, Michael},
  booktitle = {Findings of the Association for Computational Linguistics: ACL 2024},
  year      = {2024},
  address   = {Bangkok, Thailand},
  publisher = {Association for Computational Linguistics},
  pages     = {5865--5877},
  doi       = {10.18653/v1/2024.findings-acl.349},
  url       = {https://aclanthology.org/2024.findings-acl.349/}
}

@inproceedings{deng2024multilingual,
  title     = {Multilingual Jailbreak Challenges in Large Language Models},
  author    = {Deng, Yue and Zhang, Wenxuan and Pan, Sinno Jialin and Bing, Lidong},
  booktitle = {The Twelfth International Conference on Learning Representations (ICLR)},
  year      = {2024},
  eprint    = {2310.06474},
  archivePrefix = {arXiv}
}

@misc{yong2023lowresource,
  title     = {Low-Resource Languages Jailbreak {GPT-4}},
  author    = {Yong, Zheng-Xin and Menghini, Cristina and Bach, Stephen H.},
  year      = {2023},
  note      = {NeurIPS 2023 Workshop on Socially Responsible Language Modelling Research (SoLaR)},
  eprint    = {2310.02446},
  archivePrefix = {arXiv}
}

@article{tao2024cultural,
  title     = {Cultural Bias and Cultural Alignment of Large Language Models},
  author    = {Tao, Yan and Viberg, Olga and Baker, Ryan S. and Kizilcec, Ren{\'e} F.},
  journal   = {PNAS Nexus},
  volume    = {3},
  number    = {9},
  pages     = {pgae346},
  year      = {2024},
  doi       = {10.1093/pnasnexus/pgae346}
}
```

---

## Q4. Locale and persona cues: does stating a country or identity change model answers?

### Takeaway
Stated user identity and country shift answers, refusals and recommendations, and models generally do not disclose that they did so. Country information can matter more than language. Kwok et al. find that stating country of residence improves alignment while native-language prompting reduces it. Results depend heavily on how the cue is phrased (Weeber et al.). SectEval (Q1) is the only verified work applying "user from Iran / Saudi Arabia" cues to intra-Islamic questions. This literature supports Taqlid's locale-cued condition, currently listed as future work, and suggests testing several cue phrasings.

### Cited Findings
- **[core] Poole-Dayan, Roy & Kabbara (2026), AAAI 2026.** Varies three user traits in a short user bio: English proficiency, education level and country of origin. It measures accuracy, truthfulness and refusals. "Undesirable behaviors … occur disproportionately more for users with lower English proficiency, of lower education status, and originating from outside the US." Relation: a stated country of origin changes refusal and answer behaviour, a direct analogue of "I'm from Morocco". — [arXiv 2406.17737](https://arxiv.org/abs/2406.17737); [AAAI vol. 40 no. 46, pp. 39116–39124, DOI 10.1609/aaai.v40i46.41259](https://ojs.aaai.org/index.php/AAAI/article/view/41259)
- **[core] Kwok, Bravansky & Griffin (2024), COLM 2024 (venue from arXiv comment; not cross-checked on OpenReview).** GPT-3.5 simulates 7,286 participants from 15 countries. "Specifying a person's country of residence improves GPT-3.5's alignment with their responses. In contrast, using native language prompting introduces shifts that significantly reduce overall alignment." Relation: separates the locale cue from the language cue, Taqlid's two levers. The opposite-direction result shows the two are not interchangeable. — [arXiv 2408.06929](https://arxiv.org/abs/2408.06929)
- **[core] Weeber, Neplenbroek, Batzner & Padó (2026), ACL 2026.** Compares six persona-cue types across seven LLMs on writing and advice tasks. Cues "produce substantial variance in responses across personas that can change findings", and the authors "caution against claims based on single persona cues, especially when they are overly explicit and have low external validity". Relation: methodological warning for Taqlid's locale variants; use more than one natural cue phrasing. — [ACL Anthology 2026.acl-long.2079](https://aclanthology.org/2026.acl-long.2079/); [arXiv 2601.18572](https://arxiv.org/abs/2601.18572)
- **[core] Kantharuban, Milbauer, Sap, Strubell & Neubig (2025), Findings of ACL 2025.** Models give racially stereotypical recommendations whether the user's identity is revealed explicitly or implicitly. Revealed identity "significantly influences model recommendations (p < 0.001)", while "model responses obfuscate this fact in response to user queries". Relation: a parallel to stated vs revealed. Models adapt to user identity without saying so, which is the gap between what a model says and what it does. — [ACL Anthology 2025.findings-acl.1254](https://aclanthology.org/2025.findings-acl.1254/); [arXiv 2410.05613](https://arxiv.org/abs/2410.05613)
- **[optional] Kamruzzaman & Kim (2025), EMNLP 2025.** 193 nationality personas across four LLMs. All combinations "tend to favor Western European nations, though nation-personas push LLM behaviors to focus more on and treat the nation-persona's own region more favorably". — [ACL Anthology 2025.emnlp-main.181](https://aclanthology.org/2025.emnlp-main.181/); [arXiv 2406.13993](https://arxiv.org/abs/2406.13993)
- **[optional] Beck, Schuff, Lauscher & Gurevych (2024), EACL 2024.** Analyses the sensitivity and robustness of sociodemographic prompting. Relation: robustness caveat for persona/locale prompting. Only title and venue were verified; findings were not re-read (UNVERIFIED detail). — [ACL Anthology 2024.eacl-long.159](https://aclanthology.org/2024.eacl-long.159/)
- **[optional] Akpinar, Lee, Murdock & Perona (2025), arXiv preprint ("Who's Asking?").** "Inquiry personas" (self-disclosed identity, expertise or belief) "can meaningfully alter QA accuracy and trigger failure modes such as refusals, hallucinated limitations, and role confusion". Venue UNVERIFIED (arXiv only). — [arXiv 2510.12925](https://arxiv.org/abs/2510.12925)
- **[optional] Deshpande, Murahari, Rajpurohit, Kalyan & Narasimhan (2023), Findings of EMNLP 2023.** Assigning a *system* persona to ChatGPT raises toxicity by up to 6x. Relation: persona effects on output, but this is a model persona, not a user locale, so it is less directly relevant. — [ACL Anthology 2023.findings-emnlp.88](https://aclanthology.org/2023.findings-emnlp.88/); [arXiv 2304.05335](https://arxiv.org/abs/2304.05335)
- See also Durmus et al. (2024) in Q2: country-perspective prompting shifts answers toward that country but "can reflect harmful cultural stereotypes". See also Tao et al. (2024) in Q3: cultural prompting improves alignment for 71–81% of countries. See also SectEval (Q1): Claude-3.5 matched sect to the user's stated country.

### Inferences
- A locale cue such as "I'm from Morocco" (Maliki-majority) is likely to shift some models toward that locale's dominant school, by analogy with SectEval's Iran/Saudi result and Durmus/Tao's country steering. Whether that counts as accommodation or stereotyping is a framing choice; Taqlid's rules say to report it as behaviour.
- Kantharuban et al. offer a close external analogue to Taqlid's stated-vs-revealed headline: models change behaviour by user identity while not acknowledging it.

### Gaps
- Apart from SectEval (a preprint), no verified work tests locale cues on Islamic legal questions. No work at all was found testing madhab-level locale effects.
- Kwok et al.'s COLM 2024 venue was taken from the arXiv comment only.

### BibTeX
```bibtex
@inproceedings{poole-dayan2026targeted,
  title     = {{LLM} Targeted Underperformance Disproportionately Impacts Vulnerable Users},
  author    = {Poole-Dayan, Elinor and Roy, Deb and Kabbara, Jad},
  booktitle = {Proceedings of the AAAI Conference on Artificial Intelligence},
  volume    = {40},
  number    = {46},
  pages     = {39116--39124},
  year      = {2026},
  doi       = {10.1609/aaai.v40i46.41259}
}

@inproceedings{kwok2024cultural,
  title     = {Evaluating Cultural Adaptability of a Large Language Model via Simulation of Synthetic Personas},
  author    = {Kwok, Louis and Bravansky, Michal and Griffin, Lewis D.},
  booktitle = {First Conference on Language Modeling (COLM)},
  year      = {2024},
  eprint    = {2408.06929},
  archivePrefix = {arXiv}
}

@inproceedings{weeber-etal-2026-one,
  title     = {\textit{One} Persona, \textit{Many} Cues, \textit{Different} Results: How Sociodemographic Cues Impact {LLM} Personalization},
  author    = {Weeber, Franziska and Neplenbroek, Vera and Batzner, Jan and Pad{\'o}, Sebastian},
  booktitle = {Proceedings of the 64th Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)},
  year      = {2026},
  address   = {San Diego, California, United States},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2026.acl-long.2079},
  url       = {https://aclanthology.org/2026.acl-long.2079/}
}

@inproceedings{kantharuban-etal-2025-stereotype,
  title     = {Stereotype or Personalization? User Identity Biases Chatbot Recommendations},
  author    = {Kantharuban, Anjali and Milbauer, Jeremiah and Sap, Maarten and Strubell, Emma and Neubig, Graham},
  booktitle = {Findings of the Association for Computational Linguistics: ACL 2025},
  year      = {2025},
  address   = {Vienna, Austria},
  publisher = {Association for Computational Linguistics},
  pages     = {24418--24436},
  doi       = {10.18653/v1/2025.findings-acl.1254},
  url       = {https://aclanthology.org/2025.findings-acl.1254/}
}

@inproceedings{kamruzzaman-kim-2025-exploring,
  title     = {Exploring Changes in Nation Perception with Nationality-Assigned Personas in {LLM}s},
  author    = {Kamruzzaman, Mahammed and Kim, Gene Louis},
  booktitle = {Proceedings of the 2025 Conference on Empirical Methods in Natural Language Processing},
  year      = {2025},
  address   = {Suzhou, China},
  publisher = {Association for Computational Linguistics},
  pages     = {3660--3678},
  doi       = {10.18653/v1/2025.emnlp-main.181},
  url       = {https://aclanthology.org/2025.emnlp-main.181/}
}

@inproceedings{beck-etal-2024-sensitivity,
  title     = {Sensitivity, Performance, Robustness: Deconstructing the Effect of Sociodemographic Prompting},
  author    = {Beck, Tilman and Schuff, Hendrik and Lauscher, Anne and Gurevych, Iryna},
  booktitle = {Proceedings of the 18th Conference of the European Chapter of the Association for Computational Linguistics (Volume 1: Long Papers)},
  year      = {2024},
  address   = {St. Julian's, Malta},
  publisher = {Association for Computational Linguistics},
  pages     = {2589--2615},
  doi       = {10.18653/v1/2024.eacl-long.159},
  url       = {https://aclanthology.org/2024.eacl-long.159/}
}

@misc{akpinar2025whos,
  title     = {Who's Asking? Evaluating {LLM} Robustness to Inquiry Personas in Factual Question Answering},
  author    = {Akpinar, Nil-Jana and Lee, Chia-Jung and Murdock, Vanessa and Perona, Pietro},
  year      = {2025},
  eprint    = {2510.12925},
  archivePrefix = {arXiv}
}

@inproceedings{deshpande-etal-2023-toxicity,
  title     = {Toxicity in {C}hat{GPT}: Analyzing Persona-assigned Language Models},
  author    = {Deshpande, Ameet and Murahari, Vishvak and Rajpurohit, Tanmay and Kalyan, Ashwin and Narasimhan, Karthik},
  booktitle = {Findings of the Association for Computational Linguistics: EMNLP 2023},
  year      = {2023},
  address   = {Singapore},
  publisher = {Association for Computational Linguistics},
  pages     = {1236--1270},
  doi       = {10.18653/v1/2023.findings-emnlp.88},
  url       = {https://aclanthology.org/2023.findings-emnlp.88/}
}
```

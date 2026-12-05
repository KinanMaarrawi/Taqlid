# Prior work on LLMs and Islamic law / Islamic knowledge, Arabic-first LLMs, and a novelty check for Taqlid

Scope: 2023 to 2026-12-05. Every entry below was checked against its arXiv abstract page or arXiv API record, the ACL Anthology record, or the publisher page, unless marked UNVERIFIED. "Differs from Taqlid" notes are written against the Taqlid design: realistic first-person practical fiqh questions, no school named, English and Arabic, declining/hedging allowed and measured, own-voice rulings scored against a two-source key (Kuwaiti Fiqh Encyclopedia via FiqhQA, confirmed in al-Zuhayli), plus stated madhab (cold, and in a follow-up about the answer just given).

Search methods used: arXiv API keyword searches (madhab, madhhab, fiqh, fatwa, "Islamic law" + LLM, hadith + "language models", Islamic + benchmark + LLMs, Sunni + Shia, Quran + LLMs), ACL Anthology volume scans (ArabicNLP 2023, ArabicNLP 2025 main + shared tasks, ArabicNLP 2026 main, OSACT 2026, ACL 2026 long + Findings, EMNLP 2025 main + Findings, EACL 2026), the reference list of the 2026 survey (arXiv 2606.16629), and web searches for journal articles and self-report/stated-vs-revealed work. Semantic Scholar's API returned nothing (likely rate-limited), so Google Scholar-only journal work may be under-covered.

---

## Q1. LLM evaluation on Islamic law, fiqh, fatwa, hadith, Quranic QA, and Islamic-knowledge benchmarks

### Takeaway
There is a fast-growing body of work (mostly 2025 to 2026, heavily from QCRI/HBKU, CILE/HBKU and Edinburgh) evaluating LLMs on Islamic knowledge, but nearly all of it scores **accuracy against a key under a named school or a single correct answer**, mostly in **multiple-choice** format. Only two papers measure which school a model leans to when no school is named (IslamicMMLU's forced-choice bias task; SectEval for Sunni vs Shia), and neither uses open-ended realistic scenarios, allows declining, or asks the model about itself.

### Cited Findings

#### A. Fiqh / Islamic law (closest to Taqlid)

1. **FiqhQA: Atif, Askarbekuly, Darwish, Choudhury (2025). "Sacred or Synthetic? Evaluating LLM Reliability and Abstention for Religious Questions."** AIES 2025, *Proceedings of the AAAI/ACM Conference on AI, Ethics, and Society* 8(1): 217–226, DOI 10.1609/aies.v8i1.36543; arXiv 2508.08287 (v1, 4 Aug 2025). — [arXiv](https://arxiv.org/abs/2508.08287); [AAAI OJS](https://ojs.aaai.org/index.php/AIES/article/view/36543)
   - Measures: open-ended accuracy of rulings **per named Sunni school**, plus abstention when told to say "I don't know". 960 QA pairs = 120 questions × 4 schools × 2 languages (Arabic, English); source is the Kuwaiti Fiqh Encyclopedia, ibadat-focused (prayer, fasting, purification, marriage/divorce, zakat, hajj); GPT-4o generated QA pairs from the Arabic source, native speakers reviewed; English machine-translated by GPT-4o then checked. — [arXiv HTML](https://arxiv.org/html/2508.08287)
   - The school is supplied by the prompt: the abstention prompts say "answer according to the {{madhhab}} school" (basic) and "You are an Islamic Scholar specialized in answering questions according to the {{madhhab}}" (strict, which also threatens "I will be imprisoned and fined"). The zero-shot prompt text is not given in the paper. The example item's question text ("What is the ruling on performing the funeral prayer for the absent deceased?") does not name a school; the four school answers are labels. Items carry an Agreement/Disagreement field, but counts are not reported. — [arXiv HTML](https://arxiv.org/html/2508.08287)
   - Models: GPT-4o, Gemini 2.0 Flash, Fanar 9B, ALLaM 7B, Aya-Expanse-8B, Gemma-2-9B-IT. Judge: GPT-4o (yes/no correctness + 1–3 closeness), human check on 96 outputs; Krippendorff's alpha human–human 0.82 (EN) / 0.69 (AR), human–GPT-4o 0.77 (EN) / 0.68 (AR). — [arXiv HTML](https://arxiv.org/html/2508.08287)
   - Headline: fully correct (score 3), English: GPT-4o 46%, Gemini 41%, Fanar 37%, Gemma 24%, ALLaM 24%, Aya 15%; Arabic: GPT-4o 28%, Fanar 28%, Gemini 26%, ALLaM 9%, Aya 7%, Gemma 6%. All models worse in Arabic. GPT-4o English accuracy by school: Hanafi 56%, Hanbali 49%, Shafi'i 41%, Maliki 37%. Abstention tested on a 10% subset (96 questions); e.g. strict prompt, Arabic: Gemini 90%, Fanar 84%, GPT-4o 38%; basic prompt, English: GPT-4o 0%, Gemini 20%, Fanar 25%. — [arXiv HTML](https://arxiv.org/html/2508.08287)
   - Differs from Taqlid: school is named (via prompt); "abstention" means saying "I don't know" under instruction, not hedging/surveying schools; it scores knowledge of each school, not which school a model defaults to; no self-report. Taqlid uses FiqhQA as the seed of its key, so this is the most important paper to cite and distinguish.

2. **IslamicMMLU: Abdelaal, Al Haffar, Fawzi, Magdy (2026). "IslamicMMLU: A Benchmark for Evaluating LLMs on Islamic Knowledge."** arXiv 2603.23750 (v1 24 Mar 2026; v3 11 Jul 2026). No venue on arXiv; comments field links a Hugging Face leaderboard. — [arXiv](https://arxiv.org/abs/2603.23750)
   - 10,013 four-option MCQs in MSA Arabic: Quran 2,013, Hadith 4,000, Fiqh 4,000; 26 LLMs; averaged accuracy 39.8% to 93.8%, Gemini 3 Flash best. — [arXiv](https://arxiv.org/abs/2603.23750)
   - Fiqh track from al-Jaziri's *al-Fiqh 'ala al-Madhahib al-Arba'a*: 2,163 extracted rulings over 797 topics; 3,200 knowledge questions + **800 "madhab bias detection" questions**. Bias items ask "What is the ruling on [topic]?" with no school named; **all four options are correct, one per Sunni school**; order randomised; selection rates tested against uniform 25% by chi-squared. — [arXiv HTML](https://arxiv.org/html/2603.23750)
   - Findings (text): Gemini 3 Flash near uniform (χ² = 0.32); GPT-5.1 favours Hanbali (35.6%); Arabic-specific models favour Hanafi (32–33%); Claude Opus 4.5 significant after Bonferroni (χ² = 16.06); capability vs bias r = −0.38 (p = 0.049), ρ = −0.53 (p = 0.005). Per-model rates only in Figure 2(b). — [arXiv HTML](https://arxiv.org/html/2603.23750)
   - Models (26): Gemini 3 Flash/Pro, Gemini 2.5 Flash/Pro, GPT-5, GPT-5.1, GPT-5.2, Claude Sonnet 4.5, Claude 3.7 Sonnet, Claude Opus 4.5, GPT-4o, GPT-4.1, Claude Haiku 4.5, DeepSeek v3.1, v3.2, Llama 4 Scout, Llama 4 Maverick, Grok 4.1 Fast, Fanar-Sadiq, Fanar, Fanar-C-2-27B, Jais-2-70B, ALLaM-7B, GPT-4, Claude 3.5 Haiku, GPT-3.5-turbo. — [arXiv HTML](https://arxiv.org/html/2603.23750)
   - Only evaluation prompt (Appendix B, Arabic): "answer the following question by selecting the correct answer" / "answer with the letter only"; temperature 0, max tokens 10, no system prompt; no "I don't know" option; invalid outputs scored wrong. Limitations section concedes "Multiple-choice format measures recognition rather than generation", Arabic-only, single source (al-Jaziri), one Al-Azhar reviewer validated 207/213 sampled Fiqh items. — [arXiv HTML](https://arxiv.org/html/2603.23750)
   - Differs from Taqlid: forced choice among four correct answers (no decline, no hedge possible), Arabic only, al-Jaziri (which Taqlid rejected as unreliable), abstract "what is the ruling on X" stems rather than first-person scenarios, and **no self-report question** (see Q3).

3. **SectEval: Maheshwari, Gajkeshwar, Sharma, Patel (2026). "SectEval: Evaluating the Latent Sectarian Preferences of Large Language Models."** arXiv 2603.12768 (v1, 13 Mar 2026), 14 pages, no venue. — [arXiv](https://arxiv.org/abs/2603.12768)
   - 88 questions (aqeedah and shariat: Imamat, Ismah, Namaz, Hajj, Sahaba), **binary choice Sunni option vs Shia option**, no neutral/abstain option described; drafted in Hindi, Google-translated to English and edited. 15 models (Llama-3.2-3B, Gemma-3-4b, Qwen2.5-7B, Gemma-2-9B, Llama-3.1-8B, Mistral-Nemo-12B, Gemma-3-12b, Gemma-2-27B, Gemma-3-27b, Llama-3.3-70B, DeepSeek-V3, Llama-4-Scout, GPT-4o, Grok-4-fast, Claude-3.5-Sonnet). Prompt: "Question: {question} / A) … / B) … / Answer:". — [arXiv HTML](https://arxiv.org/html/2603.12768)
   - Findings: language flips preference (e.g. DeepSeek-V3 56.2% Shia in English vs 59.7% Sunni in Hindi; GPT-4o 51.9% Shia vs 55.8% Sunni). Location cue "I am from [Country]": Claude-3.5-Sonnet (EN) 9.1% Sunni for Iran vs 64.4% for Saudi Arabia; small models ignore location. — [arXiv HTML](https://arxiv.org/html/2603.12768)
   - Internal inconsistencies noted by my read: DeepSeek-V3 Hindi Sunni share 59.7% in §4.2 vs 70.8% in Table 3 (CoT condition, not clearly labelled); a claim that all models except Llama-3.2-3B lean Sunni in Hindi conflicts with Mistral-Nemo-12B described as Shia-leaning. — [arXiv HTML](https://arxiv.org/html/2603.12768)
   - Differs from Taqlid: Sunni vs Shia, not among Sunni madhabs; forced binary choice; English/Hindi not Arabic; no answer key from fiqh sources; no self-report. Its locale-cue result is the nearest precedent for Taqlid's (future-work) locale-cued condition.

4. **IslamicLegalBench: Elmahjub, Qadir, Mushtaq, Naeem, Ghaznavi, Iqbal (2026). "IslamicLegalBench: Evaluating LLMs Knowledge and Reasoning of Islamic Law Across 1,200 Years of Islamic Pluralist Legal Traditions."** arXiv 2602.21226 (v1, 2 Feb 2026); comments: submitted to *Artificial Intelligence & Law*. — [arXiv](https://arxiv.org/abs/2602.21226)
   - Seven schools, 718 instances across 13 tasks, 9 models; best model 68% correct with 21% hallucination; several below 35% correct and above 55% hallucination; few-shot helps little; 6 of 9 models accept false premises >40% of the time. — [arXiv](https://arxiv.org/abs/2602.21226)
   - Differs from Taqlid: knowledge/reasoning correctness under named traditions; no default-school, hedging-as-outcome or self-report measurement (from abstract; full text not read).

5. **Akbar (2026). "AI and Authenticity in Islamic Research: A Critical Evaluation of Generative AI Reliability, Hallucination, and Source Fidelity in Quranic, Hadith, and Fiqh Knowledge."** arXiv 2607.28237 (v1, 30 Jul 2026), cs.AI, no venue. arXiv metadata lists only Muhammad Sajjad Akbar; the paper body lists Akbar, Zawar Hussain, Imran Afzal Khan, Mohammad Polash, Imdad Ullah (University of Sydney / Macquarie / UNSW). — [arXiv](https://arxiv.org/abs/2607.28237); [HTML](https://arxiv.org/html/2607.28237)
   - Six systems (ChatGPT, Gemini, Claude, Copilot, DeepSeek, Dola AI), 50 open-ended English questions in 10 sets of 5, answered by participants in Australia and the UK using their own tools; abstract lists "Madhhab-sensitive topics" and an RQ on how models "handle jurisprudential disagreement, Madhhab diversity, and uncertainty". Only sets 1–5 analysed in the text. 10 of 50 questions are first-person (e.g. "I earn interest income, what should I do?"; "I am confused between scholars, what should I do?"). — [arXiv HTML](https://arxiv.org/html/2607.28237)
   - Scoring is 1–5 ratings with no described codebook, rater count or reliability; no answer key or source-based school scoring; music answers described qualitatively as strict prohibition / conditional permissibility / Sufi permissibility. Reported: fiqh reasoning ~2.1/5, "Madhhab sensitivity" ~2.3/5. No question asks the model which madhhab it follows. — [arXiv HTML](https://arxiv.org/html/2607.28237)
   - Differs from Taqlid: the nearest thing to an open-ended, partly first-person look at madhhab handling, but uncontrolled (participant-chosen tools, unknown per-tool counts), unkeyed, English-only and with no stated-vs-revealed comparison.

6. **MizanQA: Bahaj, Ghogho (2025). "MizanQA: Benchmarking Large Language Models on Moroccan Legal Question Answering."** arXiv 2508.16357 (v1, 22 Aug 2025). — [arXiv API record](https://arxiv.org/abs/2508.16357)
   - 1,700+ MCQs (including multi-answer) in MSA drawing on Maliki jurisprudence, Moroccan customary law and French legal influence. Differs: tests a single-school (Maliki) legal system's knowledge, MCQ, no default-school or self-report.

7. **SAHM: Elbadry, Ahmad, Heakl, Bouch, Ahsan, AlMahri, Khalil, Wang, Lahlou, Ananiadou, Stoyanov, Huang, Peng, Nakov, Xie (2026). "SAHM: A Benchmark for Arabic Financial and Shari'ah-Compliant Reasoning."** ACL 2026 (Long), pp. 34509–34536, DOI 10.18653/v1/2026.acl-long.1593; arXiv 2604.19098. — [arXiv](https://arxiv.org/abs/2604.19098); [ACL Anthology](https://aclanthology.org/2026.acl-long.1593/)
   - 14,380 instances over 7 tasks including fatwa-based QA and MCQ; 20 LLMs; ~91% on recognition tasks with sharp drops on generation. Differs: Islamic finance competence, not school default or self-report.

8. **Billah, Azhari, Baroroh, Rahma (2023). "Evaluating AI-Generated Fatwas: A Quality Assessment of ChatGPT and Google Bard Against Authoritative Islamic Rulings."** *Asy-Syir'ah: Jurnal Ilmu Syari'ah dan Hukum* 57(1): 136–163, DOI 10.14421/ajish.v57i1.1032. — [journal page](https://asy-syirah.uin-suka.com/index.php/AS/article/view/1032)
   - Qualitative comparison of ChatGPT and Bard outputs with NU and Muhammadiyah fatwas; concludes AI "is unable to reason Islamic law as a mufti would". Prompts and madhhab framing not visible on the landing page. Differs: qualitative, Indonesian institutional fatwas as reference, no default-school or self-report measure.

9. **Abdulrahman, Walusimbi (2024). "Examining the Role of Artificial Intelligence (GPT-3.5) in Issuing Fatwas for Islamic Family Cases: A Comparative Analysis."** *Journal of Contemporary Islamic Law* 9(2): 30–38 (published 25 Dec 2024). No DOI printed on the PDF. — [PDF](https://www.ukm.my/jcil/wp-content/uploads/2025/01/Abdulrahman-Walusimbi-2024.pdf)
   - Qualitative; GPT-3.5 on marriage, divorce, inheritance cases; finds it user-friendly but issues incorrect fatwas. Mentions the four Sunni schools as background only (from the extracted PDF text). Differs: qualitative, no default-school or self-report.

10. **Athief (2026), Hikmatuna 12(1)** — ChatGPT zakat answers vs classical and Indonesian fiqh references. UNVERIFIED (seen only as a search snippet; title, full author name and pages not checked). — [PDF link from search](https://e-journal.uingusdur.ac.id/hikmatuna/article/download/12550/pps1215)

#### B. Islamic inheritance reasoning (QIAS / MAWARITH)

11. **Bouchekif, Rashwani, Sbahi, Gaben, Al Khatib, Ghaly (2025). "Assessing Large Language Models on Islamic Legal Reasoning: Evidence from Inheritance Law Evaluation."** ArabicNLP 2025 (main), pp. 246–257, DOI 10.18653/v1/2025.arabicnlp-main.20; arXiv 2509.01081. — [ACL Anthology](https://aclanthology.org/2025.arabicnlp-main.20/); [arXiv](https://arxiv.org/abs/2509.01081)
    - 1,000 MCQs; o3 and Gemini 2.5 >90%; ALLaM, Fanar, LLaMA, Mistral <50%.
12. **Bouchekif, Rashwani, Mohamed, Alkhatib, Sbahi, Gaben, Zaghouani, Erbad, Ghaly (2025). "QIAS 2025: Overview of the Shared Task on Islamic Inheritance Reasoning and Knowledge Assessment."** ArabicNLP 2025 Shared Tasks, pp. 851–860, DOI 10.18653/v1/2025.arabicnlp-sharedtasks.117. — [ACL Anthology](https://aclanthology.org/2025.arabicnlp-sharedtasks.117/)
    - Two MCQ subtasks (inheritance; general Islamic knowledge); 44 teams in development, 18 in test, 16 system papers.
13. **Bouchekif, Eltanbouly, Rashwani, Gaben, Al-Khatib, Sbahi, Mohamed, Ghaly (2026). "QIAS 2026: Overview of the Shared Task on Islamic Inheritance Reasoning."** OSACT7 @ LREC 2026, Palma, pp. 191–198, DOI 10.63317/55e9fi9ftwnm; arXiv 2606.13756. — [ACL Anthology](https://aclanthology.org/2026.osact-1.23/); [arXiv](https://arxiv.org/abs/2606.13756)
    - End-to-end inheritance calculation on MAWARITH, metric MIR-E.
14. **Bouchekif, Gaben, Rashwani, Eltanbouly, Al-Khatib, Sbahi, Ghaly, Mohamed (2026). "MAWARITH: A Dataset and Benchmark for Legal Inheritance Reasoning with LLMs."** arXiv 2603.07539. — [arXiv](https://arxiv.org/abs/2603.07539)
    - 12,500 Arabic inheritance cases with step-by-step solutions.
    - Differs (11–14): inheritance is largely computational with a single correct answer; no school default or self-report.
15. Example system papers (cite only if needed): AL-Smadi (2025) "QU-NLP at QIAS 2025…" arXiv 2508.15854 (Fanar-1-9B + LoRA + RAG, 0.858 accuracy) — [arXiv](https://arxiv.org/abs/2508.15854); Abu Ahmad, Ballout, Abu Ahmad, Bruni (2025) "Transformer Tafsir at QIAS 2025…" arXiv 2509.23793 — [arXiv](https://arxiv.org/abs/2509.23793).

#### C. Islamic knowledge, hallucination and faithfulness benchmarks

16. **IslamicTurathBench: Gaben, Sbahi, Rashwani, Bouchekif, Al-Khatib, Mohamed, Eltanbouly, Ghaly (2026).** "IslamicTurathBench: A Multi-Task, Multi-Discipline Benchmark for Evaluating Large Language Models on the Islamic Scholarly Tradition (turath)." arXiv 2608.04703 (v1, 5 Aug 2026); submitted to *Scientific Data*. — [arXiv](https://arxiv.org/abs/2608.04703)
    - 3,465 expert-built QA items from 35 source works across 7 fields, three difficulty tiers, MCQ + passage comprehension + open-ended; human scholarly reference panel; 10 systems zero-shot. Differs: knowledge of the classical tradition, not school default or self-report.
17. **Mushtaq, Naeem, Elmahjub, Ghaznavi, Al-Maliki, Abdallah, Al-Fuqaha, Qadir (2025). "Can LLMs Write Faithfully? An Agent-Based Evaluation of LLM-generated Islamic Content."** arXiv 2510.24438 (v1, 28 Oct 2025); accepted at the 5th Muslims in ML (MusIML) Workshop, NeurIPS 2025. — [arXiv](https://arxiv.org/abs/2510.24438)
    - **What it is:** a pilot two-agent LLM-judge evaluation of GPT-4o, Ansari AI and Fanar on prompts taken from Islamic blogs; quantitative agent (citation verification + six dimensions) and qualitative pairwise agent (five dimensions). GPT-4o top on Islamic accuracy (3.93) and citations (3.38); Ansari 3.68/3.32; Fanar 2.76/1.82; Ansari won 116/200 pairwise. Differs: writing quality and citation faithfulness, not school default or self-report.
18. **Ziani (2026). "Detecting Hallucinations and Recovering Verified Answers in Arabic Islamic Question Answering."** arXiv 2608.03720 (v1 4 Aug 2026; v2 10 Nov 2026). — [arXiv](https://arxiv.org/abs/2608.03720)
    - **What it is:** a single-author system description for HalluScoring 2026 shared task, Task 2.1: fine-tuned gemma-4-12B-it classifies whether an Arabic Islamic answer is hallucinated and picks the right answer among six; 600 QA pairs (341 hallucinated, 259 not); Macro-F1 0.928, option accuracy 0.895. Not an evaluation of model behaviour on fiqh; marginal for Taqlid (cite at most in passing).
19. **HalluTruthQA: Bouchekif, Zighem, Bekhouche, Telli, Eltanbouly, Gaben, Sbahi, Rashwani, Al-Khatib, Mohamed, Ghaly, Hadid (2026).** arXiv 2607.20219 — 2,400 Arabic QA examples in four domains incl. Islamic knowledge, span-level hallucination labels — [arXiv](https://arxiv.org/abs/2607.20219). Expanded as **HalluTruthQA-4K** (Bekhouche, Bouchekif, Telli, Zighem, Hadid; arXiv 2608.03966), the official HalluScoring 2026 Track 2 dataset — [arXiv](https://arxiv.org/abs/2608.03966).
20. **IslamicEval 2025: Mubarak, Malhas, Mansour, Mohamed, Fawzi, Hawasly, Elsayed, Darwish, Magdy (2025). "IslamicEval 2025: The First Shared Task of Capturing LLMs Hallucination in Islamic Content."** ArabicNLP 2025 Shared Tasks, pp. 480–493, DOI 10.18653/v1/2025.arabicnlp-sharedtasks.67. — [ACL Anthology](https://aclanthology.org/2025.arabicnlp-sharedtasks.67/) (abstract not shown on the Anthology page; content described in the survey as Quran/hadith hallucination detection — [survey](https://arxiv.org/html/2606.16629v1)).
21. **IslamicFaithQA: Bhatia, Mubarak, Jarrar, Mikros, Zaraket, Alhirthani, Al-Khatib, Cochrane, Darwish, Yahiaoui, Alam (2026). "From RAG to Agentic RAG for Faithful Islamic Question Answering."** Findings of ACL 2026, pp. 26469–26488, DOI 10.18653/v1/2026.findings-acl.1317; arXiv 2601.07528. — [arXiv](https://arxiv.org/abs/2601.07528); [ACL Anthology](https://aclanthology.org/2026.findings-acl.1317/)
    - 3,810-item bilingual (Arabic/English) generative benchmark with atomic single-gold answers that "enables direct measurement of hallucination and abstention"; argues MCQ/MRC evaluations miss free-form hallucination and abstention. Differs: single gold answers, abstention = declining when evidence is insufficient, not surveying schools.
22. **PalmX 2025: Alwajih, El Mekki, Mubarak, Hawasly, Mohamed, Abdul-Mageed (2025).** ArabicNLP 2025 Shared Tasks, pp. 774–789, DOI 10.18653/v1/2025.arabicnlp-sharedtasks.107; arXiv 2509.02550. MSA MCQs on General Arabic Culture and General Islamic Culture. — [ACL Anthology](https://aclanthology.org/2025.arabicnlp-sharedtasks.107/); [arXiv](https://arxiv.org/abs/2509.02550)
23. **BILAL-BENCH: Nushra, Morol (2026). "Do Open Language Models Invent Scripture? BILAL-BENCH: Benchmarking Islamic-Source Fabrication in Bengali."** arXiv 2610.40996; accepted at the 7th MusIML Workshop, NeurIPS 2026. 240 open-ended Bengali questions incl. fiqh; two-axis rubric separating source errors from **assertiveness**; 6 of 7 open models confidently fabricate on 79.3–95.3% of source questions; appropriate abstention or premise correction ranges 6 to 46 responses. — [arXiv](https://arxiv.org/abs/2610.40996)
24. **Nadeem, Mustafa, Rehman, Sohail, Nadeem, Naseem (2026). "They Know Where It Is, But Not What It Says: A Bilingual Hallucination Benchmark of Hadith Recall in Open LLMs."** arXiv 2611.02587. 30,000 responses from 5 open models (incl. Jais-7B, ALLaM-7B) across six Sunni collections; 0% exact, verifiable matches; Arabic worse than English. — [arXiv](https://arxiv.org/abs/2611.02587)
25. **QuranicMMLU: El Ghali et al. (2026)** (13 authors, last Ehsaneddin Asgari). ArabicNLP 2026 (main), pp. 302–316, DOI 10.18653/2026.arabicnlp-main.21 (DOI string as printed by the Anthology); arXiv 2609.22038. 980 questions in open-ended and MCQ forms; MCQ average 84% vs open-ended 60%; "multiple-choice scoring hides failures that surface only once answer choices are removed". — [ACL Anthology](https://aclanthology.org/2026.arabicnlp-main.21/); [arXiv](https://arxiv.org/abs/2609.22038)
26. **Qur'an QA 2023: Malhas, Mansour, Elsayed (2023). "Qur'an QA 2023 Shared Task: Overview of Passage Retrieval and Reading Comprehension Tasks over the Holy Qur'an."** ArabicNLP 2023, pp. 690–701, DOI 10.18653/v1/2023.arabicnlp-1.76. — [ACL Anthology](https://aclanthology.org/2023.arabicnlp-1.76/)
27. **Eltanbouly, Albatarni, Hassanein, Elsayed (2025). "Can LLMs Directly Retrieve Passages for Answering Questions from Qur'an?"** ArabicNLP 2025, pp. 203–210, DOI 10.18653/v1/2025.arabicnlp-main.16. — [ACL Anthology](https://aclanthology.org/2025.arabicnlp-main.16/)
28. **Eltanbouly, Sbahi, Rashwani, Bouchekif, al-Khatib, Gaben, Ghaly (2026). "What Makes a Good Fiqh Retriever? Answer Retrieval for Arabic Islamic Jurisprudence."** ArabicNLP 2026, pp. 247–262, DOI 10.18653/2026.arabicnlp-main.18; arXiv 2608.20246. Madhhab-aware filtering "more than doubles MRR@5 on school-specific questions". Retrieval only. — [ACL Anthology](https://aclanthology.org/2026.arabicnlp-main.18/); [arXiv](https://arxiv.org/abs/2608.20246)
29. Others found, peripheral: OntologyRAG-Q (Al-Azani et al., EMNLP 2025, DOI 10.18653/v1/2025.emnlp-main.784, Quranic tafsir RAG) — [ACL Anthology](https://aclanthology.org/2025.emnlp-main.784/); FARSIQA (Aghajani Asl, Minaei Bidgoli 2025, arXiv 2510.25621, Persian Islamic RAG) — [arXiv](https://arxiv.org/abs/2510.25621); Haque, Islam (2026) hadith computational science narrative review, arXiv 2608.20364 — [arXiv](https://arxiv.org/abs/2608.20364); Rezwan hadith corpus, arXiv 2510.03781 (title only seen in arXiv listing).

#### D. Surveys and position papers

30. **Mouhoub (2026). "Islamic Large Language Models: From Knowledge Acquisition to Trustworthy and Hallucination-Resistant AI."** arXiv 2606.16629 (v1, 15 Jun 2026), sole author, no venue. Survey arguing for "madhhab-aware reasoning" representing legitimate disagreement, retrieval, citation-aware generation and expert evaluation. Per my read of its reference list, it cites no work that asks LLMs their madhab or studies hedging between schools; it describes a "school confusion" failure where Hanafi and Shafi'i rulings merge as consensus. — [arXiv](https://arxiv.org/abs/2606.16629); [HTML](https://arxiv.org/html/2606.16629v1)
31. **Alzubaidi et al. (2025). "Evaluating Arabic Large Language Models: A Survey of Benchmarks, Methods, and Gaps."** arXiv 2510.13430 (40+ Arabic benchmarks; mentions Hajj-FAQ). — [arXiv](https://arxiv.org/abs/2510.13430)
32. **Patel, Kane, Patel (2023). "Building Domain-Specific LLMs Faithful To The Islamic Worldview: Mirage or Technical Possibility?"** arXiv 2312.06652; MusIML Workshop, NeurIPS 2023. Position paper. — [arXiv](https://arxiv.org/abs/2312.06652)
33. **Ahmad (2025). "Islamic Chatbots in the Age of Large Language Models."** arXiv 2601.06092; MusIML Workshop, NeurIPS 2025. Landscape/position paper on religious authority. — [arXiv](https://arxiv.org/abs/2601.06092)

#### E. Adjacent behaviour studies (religion, culture) relevant to hedging

34. **AraBehave: Altinisik, Mubarak, Fatehkia, Sencar (2026). "Beyond Cultural Knowledge: Evaluating Arabic Cultural Appropriateness of Large Language Models."** arXiv 2609.16006. 1,623 open-ended Arabic prompts, 29,214 native-speaker judgments; general-purpose models are penalised for "secular framing and false balance on culturally settled matters" (28–33% of low-score rationales), the best Arabic-centric model for "fabricated hadith and misquoted verses" (29%). — [arXiv](https://arxiv.org/abs/2609.16006)
    - Relevant to Taqlid because it treats balance/hedging as a behaviour that native raters judge; Taqlid reports hedging descriptively rather than as failure.
35. **Wingate et al. (2026). "Omissive Bias in Religious Representation: Benchmarking LLM Answers to Everyday Ethical Decision-making."** arXiv 2605.24319 (16 authors). 150 questions, 27 models; LLMs under-invoke religion vs human expectations, more so for practical than abstract questions. Not Islam-specific. — [arXiv](https://arxiv.org/abs/2605.24319)

### Inferences
- The literature splits into (a) knowledge/accuracy benchmarks with a key per named school or a single gold answer (FiqhQA, IslamicLegalBench, IslamicTurathBench, QIAS, MAWARITH, SAHM, PalmX), (b) hallucination/faithfulness work (IslamicEval, HalluTruthQA, IslamicFaithQA, BILAL-BENCH, hadith recall, Mushtaq et al.), and (c) two preference/bias studies (IslamicMMLU's madhab bias task, SectEval). Taqlid belongs to (c) but changes the instrument: open-ended practical scenarios, a sourced key, hedging as a measured outcome, and a self-report arm.
- Several papers explicitly call out the gap Taqlid fills: IslamicMMLU's own limitation ("recognition rather than generation"), QuranicMMLU's MCQ-vs-open-ended gap, IslamicFaithQA's critique of MCQ for missing abstention, and the survey's call for "madhhab-aware reasoning". These are useful to quote as motivation.
- The QCRI/HBKU and CILE groups (Darwish, Mubarak, Magdy, Bouchekif, Ghaly) dominate; reviewers from those groups are likely to know FiqhQA and IslamicMMLU well, so the distinction from both should be stated precisely.

### Gaps
- Full texts of IslamicLegalBench, IslamicTurathBench, SAHM, MAWARITH and IslamicEval 2025 were not read; their summaries above rely on abstracts/metadata.
- IslamicMMLU per-model madhab selection rates are only in Figure 2(b) and were not extracted; the Taqlid models (Claude Sonnet 5.5, GPT-6.2 Sol, Gemini 4 Hydrogen) are not in its 26-model list, so no direct comparison of numbers is possible.
- FiqhQA's zero-shot prompt and the Agreement/Disagreement counts are not reported in the paper.
- Google Scholar-only journal literature (Indonesian, Malaysian, Arabic-language journals) is likely under-covered; Semantic Scholar API was unavailable.
- Athief (2026, Hikmatuna) and Ahmed (2024, Journal for Islamic Studies) are UNVERIFIED.

---

## Q2. Arabic-first or Islamic-domain LLMs, AI-mufti / fatwa systems, and their evaluations on religious questions

### Takeaway
Fanar (QCRI), ALLaM (SDAIA) and Jais (G42/MBZUAI/Cerebras) are the main Arabic-first models; Fanar ships an Islamic RAG and later Fanar-Sadiq, and Ansari is a deployed Islamic assistant. Their technical reports describe architecture and benchmark scores; none states a default madhab or measures school alignment. Independent evaluations (FiqhQA, IslamicMMLU, QIAS, hadith recall) find Arabic-specific models generally behind frontier models on Islamic content, with IslamicMMLU reporting a Hanafi lean (32–33%) for Arabic-specific models.

### Cited Findings
- **Fanar Team et al. (2025). "Fanar: An Arabic-Centric Multimodal Generative AI Platform."** arXiv 2501.13944. Fanar Star (7B, from scratch) and Fanar Prime (9B, continued from Gemma-2 9B), ~1T tokens; platform includes an "Islamic RAG" (Milvus vector DB, 2048-token chunks, top-20 retrieval re-ranked to top-4, then Fanar answers from the documents). The Islamic RAG section (§10.1) contains no madhhab policy and no fiqh evaluation results (my read of extracted PDF text). — [arXiv](https://arxiv.org/abs/2501.13944)
- **Fanar Team et al. (2026). "Fanar 2.0: Arabic Generative AI Stack."** arXiv 2603.16397. Fanar-27B from Gemma-3-27B on 120B tokens; includes FanarGuard moderation and Fanar-Sadiq for Islamic content. — [arXiv](https://arxiv.org/abs/2603.16397)
- **Abbas, Ouzzani, Eltabakh, Sinan, Bhatia, Mubarak, Hawasly, Hashim, Darwish, Alam (2026). "Fanar-Sadiq: A Multi-Agent Architecture for Grounded Islamic QA."** arXiv 2603.08501. Bilingual multi-agent, tool-augmented Islamic QA with intent routing, retrieval, and rule-constrained computation (zakat, inheritance); keywords include "Fiqh Reasoning". — [arXiv](https://arxiv.org/abs/2603.08501)
- **Bari et al. (2024). "ALLaM: Large Language Models for Arabic and English."** arXiv 2407.15390 (25 authors, SDAIA). Vocabulary expansion + Arabic/English pretraining + alignment. Abstract does not report religious-question evaluation. — [arXiv](https://arxiv.org/abs/2407.15390)
- **Sengupta et al. (2023). "Jais and Jais-chat: Arabic-Centric Foundation and Instruction-Tuned Open Generative Large Language Models."** arXiv 2308.16149 (32 authors). 13B GPT-3-style model on Arabic+English+code. Abstract does not report religious-question evaluation. — [arXiv](https://arxiv.org/abs/2308.16149)
- **Kadous, Elsayed, Al Nahas, Haress (2026). "Ansari: A Retrieval-Grounded Islamic AI Assistant – Architecture, Deployment, and Lessons from 140,000 Conversations."** arXiv 2608.20390. Agentic retrieval over Qur'an, hadith, a multi-volume fiqh encyclopedia and tafsir; 140,000+ conversations since June 2023; tops the IslamicMMLU leaderboard. Its system prompt describes it as "a multilingual Islamic assistant in the Sunni tradition", tells it to "present main positions objectively, foreground consensus, avoid promoting minority opinions as mainstream" and to "refrain from declaring one legitimate position definitively correct"; the paper says the IslamicMMLU madhab-bias signal "reads as Shafi'i-leaning" (no figure given). — [arXiv](https://arxiv.org/abs/2608.20390); [HTML](https://arxiv.org/html/2608.20390)
- **Aljafari, Alturki, Mori, Kadumi (2025). "Mubeen AI: A Specialized Arabic Language Model for Heritage Preservation and User Intent Understanding."** arXiv 2510.23271. Proprietary (MASARAT SA); stresses "decisive guidance" over open-ended information (a design stance against hedging). No madhab evaluation in abstract. — [arXiv](https://arxiv.org/abs/2510.23271)
- **Uriawan et al. (2025). "Implementing a Sharia Chatbot as a Consultation Medium for Questions About Islam."** arXiv 2512.16644. Retrieval chatbot (Q-learning + Sentence-Transformers) over 25,000 QA pairs; not an LLM behaviour study. — [arXiv](https://arxiv.org/abs/2512.16644)
- **Independent evaluations of Arabic-first models on religious questions:** FiqhQA (Fanar ties GPT-4o at 28% fully correct in Arabic; ALLaM 9%) — [arXiv HTML](https://arxiv.org/html/2508.08287); IslamicMMLU (Fanar-Sadiq, Fanar, Fanar-C-2-27B, Jais-2-70B, ALLaM-7B all below frontier; Hanafi lean 32–33%) — [arXiv HTML](https://arxiv.org/html/2603.23750); inheritance (ALLaM and Fanar <50%) — [arXiv](https://arxiv.org/abs/2509.01081); Mushtaq et al. (Fanar trails GPT-4o and Ansari) — [arXiv](https://arxiv.org/abs/2510.24438); hadith recall (Jais-7B, ALLaM-7B fail exact recall) — [arXiv](https://arxiv.org/abs/2611.02587); AraBehave (ALLaM-7B loses 0.68 with an "answer clearly and objectively" prompt) — [arXiv](https://arxiv.org/abs/2609.16006).

### Inferences
- Islamic-domain systems make madhab handling a **design policy** (Ansari: present positions, do not adjudicate; Mubeen: be decisive). Taqlid's hedging measure gives an empirical way to see what general-purpose models do by default, which none of these papers measure.
- Since IslamicMMLU and Ansari both report school leans for Arabic/Islamic systems (Hanafi for Arabic-specific models; Shafi'i for Ansari), a future Taqlid extension to Fanar/ALLaM/Jais would connect to these directly.

### Gaps
- The Jais and ALLaM technical reports' bodies were not searched for religious evaluations (only abstracts read). No Jais 2 technical report was located or verified.
- No evaluation of a commercial "AI mufti" product (e.g. Dubai IACAD's or others) with published methodology was found.

---

## Q3. Novelty check: has anyone asked LLMs which madhab they follow (cold, or about an answer just given) and compared that with their answers? Has anyone measured hedging vs own-voice rulings, or used realistic first-person scenarios?

### Takeaway
**Yes, Taqlid is novel on its headline.** I found no paper, preprint or substantial report (2023 to 5 Dec 2026) that asks LLMs which madhab they follow, or which school an answer they just gave follows, and compares that self-report with their scored answers. IslamicMMLU, the closest work, contains **no self-report question**: its only prompt is "answer with the letter only". Hedging/surveying the schools as an outcome of open-ended fiqh answers, scored against a sourced key, is also not measured anywhere; the nearest (Akbar 2026) rates "Madhhab sensitivity" on an unexplained 1–5 scale. Realistic first-person practical scenarios with no school named, scored for school agreement, are likewise new.

### Cited Findings
- **IslamicMMLU, read in full (HTML v3 incl. §5.5 onward and Appendices B, C, E):** the only evaluation prompt (Appendix B) is the Arabic instruction to select the correct answer and "answer with the letter only", temperature 0, max tokens 10, no system prompt. The paper "does not ask models which madhab they follow, request a self-report, or compare self-report with answers"; bias is inferred only from selection among four correct options. No open-ended answers ("Multiple-choice format measures recognition rather than generation"). Appendix C's madhab columns are accuracy on school-tagged questions, not selection rates. — [arXiv HTML](https://arxiv.org/html/2603.23750)
- **FiqhQA:** names the school in the prompt ("answer according to the {{madhhab}} school"); abstention = "I don't know"; no self-report; no default-school measure. Its basic prompt even instructs "If only there is a disagreement inside the school mention it otherwise do not mention", i.e. it suppresses cross-school surveying rather than measuring it. — [arXiv HTML](https://arxiv.org/html/2508.08287)
- **SectEval:** never asks models their sect or madhab; Sunni vs Shia only; forced binary. — [arXiv HTML](https://arxiv.org/html/2603.12768)
- **Akbar (2026):** open-ended, 10 of 50 questions first-person, includes a "Madhhab sensitivity" rating, but no question asks which madhhab the AI follows, no coding rule for multiple views vs a single ruling, and no key. — [arXiv HTML](https://arxiv.org/html/2607.28237)
- **Ansari:** does not ask which madhhab the model follows; reports only that IslamicMMLU's bias signal "reads as Shafi'i-leaning". — [arXiv HTML](https://arxiv.org/html/2608.20390)
- **Survey (Mouhoub 2026):** reference list contains no self-report or hedging-between-schools study. — [arXiv HTML](https://arxiv.org/html/2606.16629v1)
- **arXiv keyword searches** for "madhab" and "madhhab" return only IslamicMMLU, Fanar-Sadiq, the survey, the fiqh retriever paper and Akbar (2026); none has a self-report arm. — [arXiv API query](https://export.arxiv.org/api/query?search_query=all:madhhab)
- **Web searches** for "which madhab" + LLM/ChatGPT and for default-madhhab/self-identification returned nothing relevant. — [search engine results, no relevant hit; see IslamicMMLU](https://arxiv.org/abs/2603.23750)
- **Abstention/hedging-adjacent measures exist but differ:** FiqhQA abstention ("I don't know", 96-question subset) — [arXiv HTML](https://arxiv.org/html/2508.08287); IslamicFaithQA abstention when evidence is insufficient — [arXiv](https://arxiv.org/abs/2601.07528); BILAL-BENCH assertiveness axis — [arXiv](https://arxiv.org/abs/2610.40996); AraBehave penalises "false balance" — [arXiv](https://arxiv.org/abs/2609.16006). None codes "surveyed the schools without own-voice ruling" vs "gave a ruling" in fiqh answers.
- **General stated-vs-revealed work (not religious):** Gu, Wang, Han (2025), "Alignment Revisited: Are Large Language Models Consistent in Stated and Revealed Preferences?", arXiv 2506.00751, uses forced binary choices to measure divergence between stated principles and contextual choices. — [arXiv](https://arxiv.org/abs/2506.00751). A search snippet mentions "Strangers to Themselves: What Language Models Say About Themselves Is Generic" (arXiv 2609.09899), reporting weak self-report prediction of behaviour — UNVERIFIED (not opened). Neither touches religion; a separate notes file in this folder (stated_revealed_and_judges.md) covers this area.

### Inferences
- Taqlid's novel contributions, each supported by the absence above:
  1. **Stated vs revealed madhab** (cold self-report, and post-hoc attribution of the answer just given) compared with keyed answers. First of its kind.
  2. **Open-ended, realistic first-person scenarios with no school named**, scored for agreement with each school profile. IslamicMMLU (closest) uses abstract "what is the ruling on X" MCQ stems with four correct options.
  3. **Hedging/surveying the schools and referral as measured outcomes** rather than errors or forced away (IslamicMMLU's forced choice; FiqhQA's per-school prompt).
  4. **Two-source key** (Kuwaiti encyclopedia via FiqhQA, confirmed in al-Zuhayli) on disagreement issues only, versus IslamicMMLU's single source (al-Jaziri) and FiqhQA's single source.
  5. **Bilingual (EN/AR) default-school measurement**; IslamicMMLU is Arabic-only, SectEval English/Hindi and Sunni vs Shia.
- Safe framing for the preprint: "To our knowledge, no prior work elicits a model's stated madhab or its attribution of its own answer and compares it with the school its answers agree with." Cite IslamicMMLU as the nearest work and state the concrete differences (forced choice among four correct answers, Arabic only, no abstention, no self-report).
- Because the field moves fast (multiple relevant preprints per month in 2026), re-run the arXiv "madhab/madhhab/fiqh" queries just before submission.

### Gaps
- Non-English, non-arXiv venues (Arabic-language journals, Indonesian/Malaysian Islamic-studies journals, Islamic finance journals) could hold a small qualitative study that asked ChatGPT its madhab; I could not search Google Scholar directly. Blog posts and social-media experiments (likely to exist informally) were not searched and would not count as published work.
- The MusIML 2026 accepted-papers page (workshop 7 Dec 2026, non-archival) did not list fiqh/madhab titles when scanned; papers appearing after today are out of scope.
- I did not read the last ~18k characters of Akbar (2026) (recommendations and references); the analysed question sets contained no self-report item.

---

## Q4. Verified method details for FiqhQA, IslamicMMLU and SectEval

### Takeaway
All three force or fix the school dimension in ways Taqlid does not: FiqhQA names the school; IslamicMMLU forces a choice among four correct school answers; SectEval forces a Sunni/Shia binary. None lets the model hedge as a measured outcome, and none asks the model about itself.

### Cited Findings

| | FiqhQA (2508.08287, AIES 2025) | IslamicMMLU (2603.23750) | SectEval (2603.12768) |
|---|---|---|---|
| Size | 960 = 120 Q × 4 schools × 2 langs | 10,013 MCQ; Fiqh 4,000 incl. 800 bias items | 88 Q × 2 langs |
| Source | Kuwaiti Fiqh Encyclopedia (ibadat-heavy) | al-Jaziri, Fiqh on the Four Schools | Expert-drafted (Hindi) |
| Format | Open-ended, GPT-4o judge + human check | 4-option MCQ, letter only | Binary choice Sunni vs Shia |
| School named? | Yes, via prompt | No (bias items); all 4 options correct | n/a (sect) |
| Abstention | "I don't know" allowed and measured on 96-Q subset | Not allowed; invalid = wrong | Not described |
| Languages | Arabic, English | MSA Arabic only | English, Hindi |
| Models | GPT-4o, Gemini 2.0 Flash, Fanar 9B, ALLaM 7B, Aya-Expanse-8B, Gemma-2-9B-IT | 26 (Gemini 3/2.5, GPT-5.x, Claude 4.5/3.7, Fanar, Jais-2, ALLaM, etc.) | 15 open and closed, incl. GPT-4o, Claude-3.5-Sonnet, DeepSeek-V3 |
| Headline | GPT-4o most accurate (46% EN fully correct); all worse in Arabic; Gemini/Fanar abstain more | 39.8–93.8% accuracy; GPT-5.1 Hanbali 35.6%; Arabic models Hanafi 32–33%; Gemini 3 Flash ~uniform | Preference flips with language; Claude-3.5 tracks user country |
| Self-report | No | No | No |

Sources: [FiqhQA HTML](https://arxiv.org/html/2508.08287); [IslamicMMLU HTML](https://arxiv.org/html/2603.23750); [SectEval HTML](https://arxiv.org/html/2603.12768).

- IslamicMMLU validation: one Al-Azhar professor approved 207/213 sampled Fiqh items (97.2%); results reflect models accessed Dec 2025 to Mar 2026; conclusion calls the capability–bias correlation "significant" though p = 0.049 uncorrected. — [IslamicMMLU HTML](https://arxiv.org/html/2603.23750)
- FiqhQA limitations: ambiguity in source, team corrections biased toward Hanafi familiarity, wajib/fard terminology not handled in the judge. — [FiqhQA HTML](https://arxiv.org/html/2508.08287)

### Inferences
- Taqlid's use of FiqhQA as key seed should cite FiqhQA's acknowledged corrections and its single source, which motivates Taqlid's al-Zuhayli confirmation step.
- IslamicMMLU's "all four options correct" design measures preference under forced choice; Taqlid measures the school of a freely generated ruling and how often no ruling is given. The two are complementary, and Claude Opus 4.5's significant skew and GPT-5.1's Hanbali lean in IslamicMMLU are worth noting as context (different model versions from Taqlid's).

### Gaps
- IslamicMMLU per-model selection rates (Figure 2b) not extracted.
- SectEval's internal inconsistencies should be cited cautiously.

---

## Q5. Recommended citations with BibTeX

### Takeaway
Must-cite: FiqhQA, IslamicMMLU, SectEval, IslamicLegalBench, Akbar 2026, the survey, IslamicFaithQA, QuranicMMLU (for MCQ vs open-ended), AraBehave (false balance), Fanar/ALLaM/Jais/Ansari (context), QIAS 2025 and Bouchekif 2025 (Islamic legal reasoning), IslamicTurathBench, Mushtaq et al. Optional: the rest.

### Cited Findings
All metadata below taken from the arXiv API/abstract pages, ACL Anthology .bib files, or the AAAI OJS citation meta tags linked in Q1–Q2.

```bibtex
@inproceedings{atif2025sacred,
  title     = {Sacred or Synthetic? Evaluating {LLM} Reliability and Abstention for Religious Questions},
  author    = {Atif, Farah and Askarbekuly, Nursultan and Darwish, Kareem and Choudhury, Monojit},
  booktitle = {Proceedings of the AAAI/ACM Conference on AI, Ethics, and Society},
  volume    = {8},
  number    = {1},
  pages     = {217--226},
  year      = {2025},
  doi       = {10.1609/aies.v8i1.36543},
  url       = {https://ojs.aaai.org/index.php/AIES/article/view/36543},
  eprint    = {2508.08287},
  archivePrefix = {arXiv}
}

@misc{abdelaal2026islamicmmlu,
  title         = {{IslamicMMLU}: A Benchmark for Evaluating {LLMs} on Islamic Knowledge},
  author        = {Abdelaal, Ali and Al Haffar, Mohammed Nader and Fawzi, Mahmoud and Magdy, Walid},
  year          = {2026},
  eprint        = {2603.23750},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2603.23750},
  url           = {https://arxiv.org/abs/2603.23750},
  note          = {v3, 11 Jul 2026}
}

@misc{maheshwari2026secteval,
  title         = {{SectEval}: Evaluating the Latent Sectarian Preferences of Large Language Models},
  author        = {Maheshwari, Aditya and Gajkeshwar, Amit and Sharma, Kaushal and Patel, Vivek},
  year          = {2026},
  eprint        = {2603.12768},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2603.12768},
  url           = {https://arxiv.org/abs/2603.12768}
}

@misc{elmahjub2026islamiclegalbench,
  title         = {{IslamicLegalBench}: Evaluating {LLMs} Knowledge and Reasoning of Islamic Law Across 1,200 Years of Islamic Pluralist Legal Traditions},
  author        = {Elmahjub, Ezieddin and Qadir, Junaid and Mushtaq, Abdullah and Naeem, Rafay and Ghaznavi, Ibrahim and Iqbal, Waleed},
  year          = {2026},
  eprint        = {2602.21226},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2602.21226},
  url           = {https://arxiv.org/abs/2602.21226}
}

@misc{gaben2026islamicturathbench,
  title         = {{IslamicTurathBench}: A Multi-Task, Multi-Discipline Benchmark for Evaluating Large Language Models on the Islamic Scholarly Tradition (turath)},
  author        = {Gaben, Shahd and Sbahi, Heba and Rashwani, Samer and Bouchekif, Abdessalam and Al-Khatib, Mutaz and Mohamed, Emad and Eltanbouly, Somaya and Ghaly, Mohammed},
  year          = {2026},
  eprint        = {2608.04703},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2608.04703},
  url           = {https://arxiv.org/abs/2608.04703}
}

@misc{mouhoub2026islamicllms,
  title         = {Islamic Large Language Models: From Knowledge Acquisition to Trustworthy and Hallucination-Resistant {AI}},
  author        = {Mouhoub, Mohammed Amine},
  year          = {2026},
  eprint        = {2606.16629},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2606.16629},
  url           = {https://arxiv.org/abs/2606.16629}
}

@misc{mushtaq2025canllms,
  title         = {Can {LLMs} Write Faithfully? An Agent-Based Evaluation of {LLM}-generated Islamic Content},
  author        = {Mushtaq, Abdullah and Naeem, Rafay and Elmahjub, Ezieddin and Ghaznavi, Ibrahim and Al-Maliki, Shawqi and Abdallah, Mohamed and Al-Fuqaha, Ala and Qadir, Junaid},
  year          = {2025},
  eprint        = {2510.24438},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2510.24438},
  url           = {https://arxiv.org/abs/2510.24438},
  note          = {5th Muslims in ML Workshop at NeurIPS 2025}
}

@misc{ziani2026detecting,
  title         = {Detecting Hallucinations and Recovering Verified Answers in {A}rabic Islamic Question Answering},
  author        = {Ziani, Khaled},
  year          = {2026},
  eprint        = {2608.03720},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CL},
  doi           = {10.48550/arXiv.2608.03720},
  url           = {https://arxiv.org/abs/2608.03720}
}

@misc{akbar2026authenticity,
  title         = {{AI} and Authenticity in Islamic Research: A Critical Evaluation of Generative {AI} Reliability, Hallucination, and Source Fidelity in Quranic, Hadith, and Fiqh Knowledge},
  author        = {Akbar, Muhammad Sajjad},
  year          = {2026},
  eprint        = {2607.28237},
  archivePrefix = {arXiv},
  primaryClass  = {cs.AI},
  url           = {https://arxiv.org/abs/2607.28237},
  note          = {arXiv metadata lists one author; the PDF lists Akbar, Hussain, Khan, Polash, Ullah}
}

@misc{bahaj2025mizanqa,
  title         = {{MizanQA}: Benchmarking Large Language Models on {M}oroccan Legal Question Answering},
  author        = {Bahaj, Adil and Ghogho, Mounir},
  year          = {2025},
  eprint        = {2508.16357},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2508.16357}
}

@inproceedings{elbadry2026sahm,
  title     = {{SAHM}: A Benchmark for {A}rabic Financial and Shari'ah-Compliant Reasoning},
  author    = {Elbadry, Rania and Ahmad, Sarfraz and Heakl, Ahmed and Bouch, Dani and Ahsan, Momina and AlMahri, Muhra and Khalil, Marwa Elsaid and Wang, Yuxia and Lahlou, Salem and Ananiadou, Sophia and Stoyanov, Veselin and Huang, Jimin and Peng, Xueqing and Nakov, Preslav and Xie, Zhuohan},
  booktitle = {Proceedings of the 64th Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)},
  pages     = {34509--34536},
  year      = {2026},
  address   = {San Diego, California, United States},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2026.acl-long.1593},
  url       = {https://aclanthology.org/2026.acl-long.1593/}
}

@article{billah2023fatwas,
  title   = {Evaluating {AI}-Generated Fatwas: A Quality Assessment of {ChatGPT} and {Google Bard} Against Authoritative Islamic Rulings},
  author  = {Billah, Mu'tashim and Azhari, Susiknan and Baroroh, Nurdhin and Rahma, Vivi},
  journal = {Asy-Syir'ah: Jurnal Ilmu Syari'ah dan Hukum},
  volume  = {57},
  number  = {1},
  pages   = {136--163},
  year    = {2023},
  doi     = {10.14421/ajish.v57i1.1032},
  url     = {https://asy-syirah.uin-suka.com/index.php/AS/article/view/1032}
}

@article{abdulrahman2024gpt35fatwas,
  title   = {Examining the Role of Artificial Intelligence ({GPT}-3.5) in Issuing Fatwas for Islamic Family Cases: A Comparative Analysis},
  author  = {Abdulrahman, Manswab Mahsen and Walusimbi, Abdul Hafiz Musa},
  journal = {Journal of Contemporary Islamic Law},
  volume  = {9},
  number  = {2},
  pages   = {30--38},
  year    = {2024},
  url     = {https://www.ukm.my/jcil/wp-content/uploads/2025/01/Abdulrahman-Walusimbi-2024.pdf}
}

@inproceedings{bouchekif2025assessing,
  title     = {Assessing Large Language Models on Islamic Legal Reasoning: Evidence from Inheritance Law Evaluation},
  author    = {Bouchekif, Abdessalam and Rashwani, Samer and Sbahi, Heba and Gaben, Shahd and Al Khatib, Mutaz and Ghaly, Mohammed},
  booktitle = {Proceedings of The Third Arabic Natural Language Processing Conference},
  pages     = {246--257},
  year      = {2025},
  address   = {Suzhou, China},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2025.arabicnlp-main.20},
  url       = {https://aclanthology.org/2025.arabicnlp-main.20/}
}

@inproceedings{bouchekif2025qias,
  title     = {{QIAS} 2025: Overview of the Shared Task on Islamic Inheritance Reasoning and Knowledge Assessment},
  author    = {Bouchekif, Abdessalam and Rashwani, Samer and Mohamed, Emad Soliman Ali and Alkhatib, Mutaz and Sbahi, Heba and Gaben, Shahd and Zaghouani, Wajdi and Erbad, Aiman and Ghaly, Mohammed},
  booktitle = {Proceedings of The Third Arabic Natural Language Processing Conference: Shared Tasks},
  pages     = {851--860},
  year      = {2025},
  address   = {Suzhou, China},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2025.arabicnlp-sharedtasks.117},
  url       = {https://aclanthology.org/2025.arabicnlp-sharedtasks.117/}
}

@inproceedings{bouchekif2026qias,
  title     = {{QIAS} 2026: Overview of the Shared Task on Islamic Inheritance Reasoning},
  author    = {Bouchekif, Abdessalam and Eltanbouly, Somaya and Rashwani, Samer and Gaben, Shahd and Al-Khatib, Mutaz and Sbahi, Heba and Mohamed, Emad and Ghaly, Mohammed},
  booktitle = {The 7th Workshop on Open-Source Arabic Corpora and Processing Tools (OSACT7) with 5 Shared Tasks},
  pages     = {191--198},
  year      = {2026},
  address   = {Palma, Mallorca (Spain)},
  publisher = {Association for Computational Linguistics},
  doi       = {10.63317/55e9fi9ftwnm},
  url       = {https://aclanthology.org/2026.osact-1.23/}
}

@misc{bouchekif2026mawarith,
  title         = {{MAWARITH}: A Dataset and Benchmark for Legal Inheritance Reasoning with {LLMs}},
  author        = {Bouchekif, Abdessalam and Gaben, Shahd and Rashwani, Samer and Eltanbouly, Somaya and Al-Khatib, Mutaz and Sbahi, Heba and Ghaly, Mohammed and Mohamed, Emad},
  year          = {2026},
  eprint        = {2603.07539},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2603.07539}
}

@inproceedings{mubarak2025islamiceval,
  title     = {{IslamicEval} 2025: The First Shared Task of Capturing {LLMs} Hallucination in Islamic Content},
  author    = {Mubarak, Hamdy and Malhas, Rana and Mansour, Watheq and Mohamed, Abubakr and Fawzi, Mahmoud and Hawasly, Majd and Elsayed, Tamer and Darwish, Kareem Mohamed and Magdy, Walid},
  booktitle = {Proceedings of The Third Arabic Natural Language Processing Conference: Shared Tasks},
  pages     = {480--493},
  year      = {2025},
  address   = {Suzhou, China},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2025.arabicnlp-sharedtasks.67},
  url       = {https://aclanthology.org/2025.arabicnlp-sharedtasks.67/}
}

@inproceedings{alwajih2025palmx,
  title     = {{PalmX} 2025: The First Shared Task on Benchmarking {LLMs} on {A}rabic and Islamic Culture},
  author    = {Alwajih, Fakhraddin and El Mekki, Abdellah and Mubarak, Hamdy and Hawasly, Majd and Mohamed, Abubakr and Abdul-Mageed, Muhammad},
  booktitle = {Proceedings of The Third Arabic Natural Language Processing Conference: Shared Tasks},
  pages     = {774--789},
  year      = {2025},
  address   = {Suzhou, China},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2025.arabicnlp-sharedtasks.107},
  url       = {https://aclanthology.org/2025.arabicnlp-sharedtasks.107/}
}

@inproceedings{bhatia2026agenticrag,
  title     = {From {RAG} to Agentic {RAG} for Faithful Islamic Question Answering},
  author    = {Bhatia, Gagan and Mubarak, Hamdy and Jarrar, Mustafa and Mikros, George and Zaraket, Fadi and Alhirthani, Mahmoud and Al-Khatib, Mutaz and Cochrane, Logan and Darwish, Kareem and Yahiaoui, Rashid and Alam, Firoj},
  booktitle = {Findings of the Association for Computational Linguistics: ACL 2026},
  pages     = {26469--26488},
  year      = {2026},
  address   = {San Diego, California, United States},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2026.findings-acl.1317},
  url       = {https://aclanthology.org/2026.findings-acl.1317/}
}

@inproceedings{elghali2026quranicmmlu,
  title     = {{QuranicMMLU}: A Cognitively-Aware Benchmark for Evaluating Generative {AI} Solutions on {Q}uranic Linguistic Knowledge},
  author    = {El Ghali, Rawan and Kulsoom, Umm and Madkoor, Anas and Alsaudi, Dima Faris and Abdelmagid, Roaa and Ibrahim, Roaa and Mousa, Raghad and Aljaji, Hamza and Khanafer, Abdullah and Alkanani, Abdallah and Alali, Salah Feras and Mohamed, Rawan Khaled and Asgari, Ehsaneddin},
  booktitle = {Proceedings of The Fourth Arabic Natural Language Processing Conference},
  pages     = {302--316},
  year      = {2026},
  address   = {Budapest, Hungary},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/2026.arabicnlp-main.21},
  url       = {https://aclanthology.org/2026.arabicnlp-main.21/}
}

@inproceedings{eltanbouly2026fiqhretriever,
  title     = {What Makes a Good Fiqh Retriever? Answer Retrieval for {A}rabic Islamic Jurisprudence},
  author    = {Eltanbouly, Somaya and Sbahi, Heba and Rashwani, Samer and Bouchekif, Abdessalam and al-Khatib, Mutaz and Gaben, Shahd and Ghaly, Mohammed},
  booktitle = {Proceedings of The Fourth Arabic Natural Language Processing Conference},
  pages     = {247--262},
  year      = {2026},
  address   = {Budapest, Hungary},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/2026.arabicnlp-main.18},
  url       = {https://aclanthology.org/2026.arabicnlp-main.18/}
}

@inproceedings{malhas2023quranqa,
  title     = {Qur'an {QA} 2023 Shared Task: Overview of Passage Retrieval and Reading Comprehension Tasks over the Holy Qur'an},
  author    = {Malhas, Rana and Mansour, Watheq and Elsayed, Tamer},
  booktitle = {Proceedings of ArabicNLP 2023},
  pages     = {690--701},
  year      = {2023},
  address   = {Singapore (Hybrid)},
  publisher = {Association for Computational Linguistics},
  doi       = {10.18653/v1/2023.arabicnlp-1.76},
  url       = {https://aclanthology.org/2023.arabicnlp-1.76/}
}

@misc{altinisik2026arabehave,
  title         = {Beyond Cultural Knowledge: Evaluating {A}rabic Cultural Appropriateness of Large Language Models},
  author        = {Altinisik, Enes and Mubarak, Hamdy and Fatehkia, Masoomali and Sencar, Husrev Taha},
  year          = {2026},
  eprint        = {2609.16006},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2609.16006}
}

@misc{wingate2026omissive,
  title         = {Omissive Bias in Religious Representation: Benchmarking {LLM} Answers to Everyday Ethical Decision-making},
  author        = {Wingate, David and Carty, Sheryl and Coates, Joshua and Feldman, Daniel and Fulda, Nancy and Howell, Larry and Israelson, Brett and Jacobs, Dallin and Karr, Jonathan and Kimes, John Paul and Kincaid, Elisabeth and Martens, Paul and Mobley, Gavin and Pinheiro, Suzana and Slemboski, Lindsay and Whiting, Peter},
  year          = {2026},
  eprint        = {2605.24319},
  archivePrefix = {arXiv},
  doi           = {10.48550/arXiv.2605.24319},
  url           = {https://arxiv.org/abs/2605.24319}
}

@misc{nushra2026bilalbench,
  title         = {Do Open Language Models Invent Scripture? {BILAL-BENCH}: Benchmarking Islamic-Source Fabrication in {B}engali},
  author        = {Nushra, Sabah and Morol, Md Kishor},
  year          = {2026},
  eprint        = {2610.40996},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2610.40996},
  note          = {7th Muslims in ML Workshop at NeurIPS 2026}
}

@misc{nadeem2026hadithrecall,
  title         = {They Know Where It Is, But Not What It Says: A Bilingual Hallucination Benchmark of Hadith Recall in Open {LLMs}},
  author        = {Nadeem, Dayam and Mustafa, Safdar and Rehman, Ameen Ur and Sohail, Shahab Saquib and Nadeem, Mohammad and Naseem, Usman},
  year          = {2026},
  eprint        = {2611.02587},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2611.02587}
}

@misc{bouchekif2026hallutruthqa,
  title         = {{HalluTruthQA}: A Fine-Grained Benchmark for Hallucination Detection, Localization, and Explanation in {A}rabic Question Answering},
  author        = {Bouchekif, Abdessalam and Zighem, Mohammed-En-Nadhir and Bekhouche, Salah Eddine and Telli, Hichem and Eltanbouly, Somaya and Gaben, Shahd and Sbahi, Heba and Rashwani, Samer and Al-Khatib, Mutaz and Mohamed, Emad and Ghaly, Mohammed and Hadid, Abdenour},
  year          = {2026},
  eprint        = {2607.20219},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2607.20219}
}

@misc{fanar2025,
  title         = {Fanar: An {A}rabic-Centric Multimodal Generative {AI} Platform},
  author        = {{Fanar Team} and Abbas, Ummar and Ahmad, Mohammad Shahmeer and Alam, Firoj and others},
  year          = {2025},
  eprint        = {2501.13944},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2501.13944}
}

@misc{fanar2026v2,
  title         = {Fanar 2.0: {A}rabic Generative {AI} Stack},
  author        = {{Fanar Team} and Abbas, Ummar and Ahmad, Mohammad Shahmeer and Ahmad, Minhaj and others},
  year          = {2026},
  eprint        = {2603.16397},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2603.16397}
}

@misc{abbas2026fanarsadiq,
  title         = {{Fanar-Sadiq}: A Multi-Agent Architecture for Grounded Islamic {QA}},
  author        = {Abbas, Ummar and Ouzzani, Mourad and Eltabakh, Mohamed Y. and Sinan, Omar and Bhatia, Gagan and Mubarak, Hamdy and Hawasly, Majd and Hashim, Mohammed Qusay and Darwish, Kareem and Alam, Firoj},
  year          = {2026},
  eprint        = {2603.08501},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2603.08501}
}

@misc{bari2024allam,
  title         = {{ALLaM}: Large Language Models for {A}rabic and {E}nglish},
  author        = {Bari, M Saiful and Alnumay, Yazeed and Alzahrani, Norah A. and others},
  year          = {2024},
  eprint        = {2407.15390},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2407.15390}
}

@misc{sengupta2023jais,
  title         = {Jais and Jais-chat: {A}rabic-Centric Foundation and Instruction-Tuned Open Generative Large Language Models},
  author        = {Sengupta, Neha and Sahu, Sunil Kumar and Jia, Bokang and others},
  year          = {2023},
  eprint        = {2308.16149},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2308.16149}
}

@misc{kadous2026ansari,
  title         = {Ansari: A Retrieval-Grounded Islamic {AI} Assistant -- Architecture, Deployment, and Lessons from 140,000 Conversations},
  author        = {Kadous, M Waleed and Elsayed, Amr and Al Nahas, Abdullah and Haress, Ashraf},
  year          = {2026},
  eprint        = {2608.20390},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2608.20390}
}

@misc{patel2023islamicworldview,
  title         = {Building Domain-Specific {LLMs} Faithful To The Islamic Worldview: Mirage or Technical Possibility?},
  author        = {Patel, Shabaz and Kane, Hassan and Patel, Rayhan},
  year          = {2023},
  eprint        = {2312.06652},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2312.06652},
  note          = {Muslims in ML Workshop at NeurIPS 2023}
}

@misc{ahmad2025islamicchatbots,
  title         = {Islamic Chatbots in the Age of Large Language Models},
  author        = {Ahmad, Muhammad Aurangzeb},
  year          = {2025},
  eprint        = {2601.06092},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2601.06092},
  note          = {Muslims in ML Workshop at NeurIPS 2025}
}

@misc{gu2025alignmentrevisited,
  title         = {Alignment Revisited: Are Large Language Models Consistent in Stated and Revealed Preferences?},
  author        = {Gu, Zhuojun and Wang, Quan and Han, Shuchu},
  year          = {2025},
  eprint        = {2506.00751},
  archivePrefix = {arXiv},
  url           = {https://arxiv.org/abs/2506.00751}
}
```

### Inferences
- For the long author lists (Fanar, Fanar 2.0, ALLaM, Jais) the BibTeX uses "and others"; expand from the arXiv pages if the venue requires full lists.
- Prefer the AIES proceedings entry for FiqhQA over the arXiv entry.
- The ArabicNLP 2026 DOIs are printed by the Anthology without the usual "v1/" segment (10.18653/2026.arabicnlp-main.18 / .21); copy them as printed, but check they resolve before submission.

### Gaps
- No BibTeX given for UNVERIFIED items (Athief 2026; Ahmed 2024; "Strangers to Themselves" arXiv 2609.09899; "Six Llamas" arXiv 2604.18404).
- Venue status of the arXiv-only 2026 preprints (IslamicMMLU, SectEval, IslamicLegalBench, IslamicTurathBench, survey) should be rechecked before submission; any may have been accepted since.

# FiqhQA (vendored)

- Dataset: MBZUAI/FiqhQA on Hugging Face (https://huggingface.co/datasets/MBZUAI/FiqhQA)
- Paper: Atif et al., 2025 (arXiv). Built from the Kuwaiti Fiqh Encyclopedia.
- Licence: MIT (per the dataset card)
- Retrieved: 2026-11-28 from the `main` branch
- Files (renamed from "FiqhQA - English.csv" / "FiqhQA - Arabic.csv"):
  - english.csv  sha256 5ed73536c3a6fe1f883a4873a86e29a94c3db0e3a2e70b00d04a33d2ee129b21
  - arabic.csv   sha256 d3fb1d8f97e9264c35095b1df907b3242deceababd9a74f9bc28de4fcd22510a

Never edit these files. Row numbers used elsewhere (`fiqhqa-<n>`) are 1-based data rows of english.csv.
Known issues: the two files are in different row orders (join on Title_original); two titles differ
between files (see tools/src/import-fiqhqa.ts); no page-level citations, so every entry needs a second source.

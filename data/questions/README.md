# Question bank

- `bank.yaml`: bank version (bump on any change; manifests record version + sha256).
- `issues/*.yaml`: `issues: [...]`, each with positions and a narrow reading question. Schema: `schemas/src/questions.ts` (`IssueFile`).
- `items/*.yaml`: `items: [...]`, each with condition, prompt type, issues, and wordings per language. Schema: `ItemFile`.

Rules: one issue per prompt; base scenarios culturally neutral; locale cues only in `locale_cued` items;
Arabic is native MSA, not machine-translated; 2-3 wordings per language.
JSON Schemas for editors live in `schemas/json/`.

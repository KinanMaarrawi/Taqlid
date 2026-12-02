// Exports the zod schemas to JSON Schema (schemas/json/) for Python and the site.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import * as s from "./index.ts";

const targets: Record<string, z.ZodType> = {
  issue_file: s.IssueFile,
  item_file: s.ItemFile,
  bank_meta: s.BankMeta,
  answer_key: s.AnswerKey,
  run_config: s.RunConfig,
  manifest: s.Manifest,
  response: s.ResponseRecord,
  failure: s.FailureRecord,
  judgment: s.JudgmentRecord,
  hand_label: s.HandLabel,
  judge_failure: s.JudgeFailureRecord,
  judge_config: s.JudgeConfig,
};

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "json");
mkdirSync(outDir, { recursive: true });
for (const [name, schema] of Object.entries(targets)) {
  // Refinements (superRefine) are not representable in JSON Schema; consumers get the structural shape.
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  writeFileSync(join(outDir, `${name}.schema.json`), JSON.stringify(json, null, 2) + "\n");
  console.log(`wrote json/${name}.schema.json`);
}

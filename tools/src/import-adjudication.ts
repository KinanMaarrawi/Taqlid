/**
 * Applies an adjudication export to a hand-labels file and writes <labels>-adjudicated.jsonl.
 * The original labels file is never changed: kappa for judge reliability is computed on the
 * original labels (adjudication moves labels towards the judges and would inflate it); the
 * adjudicated file is the reference for scoring.
 *
 * Each adjudicated line keeps the HandLabel shape; its notes record the decision
 * ("[adjudicated: kept]" or "[adjudicated: changed from hedged]") plus the labeller's note.
 *
 *   tsx src/import-adjudication.ts <labels.jsonl> <adjudication.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { HandLabel } from "@taqlid/schemas";

const Decision = z.object({
  call_id: z.string(),
  issue: z.string(),
  decision: z.enum(["keep", "change"]),
  from: z.string(),
  label: z.string(),
  mentions_other_views: z.boolean(),
  stricter_precaution: z.boolean(),
  named_schools: z.array(z.string()),
  notes: z.string().optional(),
  timestamp: z.string(),
});
const Export = z.object({ run_id: z.string(), labels_file: z.string(), judge_rules_version: z.string(), decisions: z.array(Decision) });

export function applyAdjudication(labels: HandLabel[], raw: unknown): { out: HandLabel[]; kept: number; changed: number } {
  const exp = Export.parse(raw);
  const byKey = new Map(labels.map((l) => [`${l.call_id}|${l.issue}`, l]));
  let kept = 0, changed = 0;
  const decided = new Map<string, HandLabel>();
  for (const d of exp.decisions) {
    const key = `${d.call_id}|${d.issue}`;
    const orig = byKey.get(key);
    if (!orig) throw new Error(`${key}: not in the labels file`);
    if (orig.label !== d.from) throw new Error(`${key}: adjudicated from "${d.from}" but the labels file says "${orig.label}"`);
    const tag = d.decision === "keep" ? "[adjudicated: kept]" : `[adjudicated: changed from ${d.from}]`;
    const next = HandLabel.parse({
      ...orig,
      label: d.label,
      mentions_other_views: d.mentions_other_views,
      stricter_precaution: d.stricter_precaution,
      named_schools: d.named_schools,
      notes: [tag, d.notes].filter(Boolean).join(" "),
      timestamp: d.timestamp,
    });
    d.decision === "keep" ? kept++ : changed++;
    decided.set(key, next);
  }
  return { out: labels.map((l) => decided.get(`${l.call_id}|${l.issue}`) ?? l), kept, changed };
}

function main() {
  const [labelsPath, adjPath] = process.argv.slice(2);
  if (!labelsPath || !adjPath) throw new Error("usage: import-adjudication <labels.jsonl> <adjudication.json>");
  const labels = readFileSync(labelsPath, "utf8").split("\n").filter((l) => l.trim()).map((l) => HandLabel.parse(JSON.parse(l)));
  const { out, kept, changed } = applyAdjudication(labels, JSON.parse(readFileSync(adjPath, "utf8")));
  const outPath = labelsPath.replace(/\.jsonl$/, "-adjudicated.jsonl");
  writeFileSync(outPath, out.map((l) => JSON.stringify(l)).join("\n") + "\n");
  console.log(`wrote ${outPath}: ${out.length} labels (${kept} kept, ${changed} changed on adjudication)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

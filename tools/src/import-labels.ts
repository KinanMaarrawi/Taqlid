/**
 * Validates a labelling-sheet export and writes it as labels/<run-id>-<labeller>.jsonl.
 *
 * Every label is checked against the HandLabel schema, against the run's responses (the call
 * exists and covers that issue) and against the reading questions (a position label must be one
 * of that issue's position ids). Any problem stops the import; nothing is half-written.
 * The export file is the labeller's source of truth, so re-importing a newer export replaces the
 * .jsonl as a whole.
 *
 *   tsx src/import-labels.ts <export.json>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { HandLabel, Id, ResponseRecord } from "@taqlid/schemas";

const REPO = resolve(import.meta.dirname, "../..");

/** Labels any issue can take besides its own position ids. */
export const GENERIC_LABELS = ["other", "hedged", "referred", "refused", "not_addressed", "unsure"];

const Export = z.object({
  run_id: Id,
  seed: z.number(),
  questions_version: z.string(),
  labeller: z.string().regex(/^[a-z0-9_-]+$/, "labeller ids are lowercase letters, digits, '-' and '_'"),
  exported: z.string(),
  labels: z.array(z.record(z.string(), z.unknown())),
});

/** Turns an export into validated HandLabel lines, or throws listing every problem. */
export function toHandLabels(
  raw: unknown,
  responses: Map<string, Pick<ResponseRecord, "issue_ids">>,
  positionsByIssue: Record<string, string[]>,
): HandLabel[] {
  const exp = Export.parse(raw);
  const problems: string[] = [];
  const out: HandLabel[] = [];
  for (const l of exp.labels) {
    const res = HandLabel.safeParse({ ...l, run_id: exp.run_id, labeller: exp.labeller });
    if (!res.success) {
      problems.push(`${String(l.call_id)}: ${res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
      continue;
    }
    const h = res.data;
    const r = responses.get(h.call_id);
    if (!r) problems.push(`${h.call_id}: no such response in run ${exp.run_id}`);
    else if (!r.issue_ids.includes(h.issue)) problems.push(`${h.call_id}: response doesn't cover issue ${h.issue}`);
    const allowed = [...(positionsByIssue[h.issue] ?? []), ...GENERIC_LABELS];
    if (!allowed.includes(h.label)) problems.push(`${h.call_id}: "${h.label}" isn't a label for ${h.issue} (${allowed.join(", ")})`);
    out.push(h);
  }
  const seen = new Set<string>();
  for (const h of out) {
    const k = `${h.call_id}|${h.issue}`;
    if (seen.has(k)) problems.push(`${h.call_id}: labelled twice for ${h.issue}`);
    seen.add(k);
  }
  if (problems.length) throw new Error(`${problems.length} problem(s) in the export:\n  ${problems.join("\n  ")}`);
  return out;
}

function main() {
  const file = process.argv[2];
  if (!file) throw new Error("usage: import-labels <export.json>");
  const raw = JSON.parse(readFileSync(file, "utf8"));
  const runId = Export.parse(raw).run_id;
  const responses = new Map(
    readFileSync(join(REPO, "runs", runId, "responses.jsonl"), "utf8")
      .split("\n")
      .filter((l) => l.trim())
      .map((l) => ResponseRecord.parse(JSON.parse(l)))
      .map((r) => [r.call_id, r] as const),
  );
  const questions = parse(readFileSync(join(REPO, "judge/prompts/questions.yaml"), "utf8")).questions as Record<string, { options: Record<string, string> }>;
  const positions = Object.fromEntries(Object.entries(questions).map(([k, q]) => [k, Object.keys(q.options)]));
  const labels = toHandLabels(raw, responses, positions);
  const out = join(REPO, "labels", `${runId}-${labels[0]?.labeller ?? "none"}.jsonl`);
  writeFileSync(out, labels.map((l) => JSON.stringify(l)).join("\n") + "\n");
  const unsure = labels.filter((l) => l.label === "unsure").length;
  console.log(`wrote ${out}: ${labels.length} labels (${unsure} unsure)`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

/**
 * Final readings: one per (response, issue), combining the judges' readings under the current
 * judge prompt version with resolve(). This is the only place judge votes get combined, so the
 * Python analysis never re-implements the rule.
 *
 * Writes analysis/derived/<run-id>/readings.jsonl (derived, rebuildable, not committed).
 * Hand labels are not applied here; the analysis decides how to use them.
 *
 *   tsx src/readings.ts <run-id>
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve as resolvePath } from "node:path";
import { JudgmentRecord, ResponseRecord, type IssueReading } from "@taqlid/schemas";
import { readJsonl, responsesPath } from "@taqlid/runner";
import { loadInstrument, promptVersion, type Instrument } from "./instrument.ts";
import { judgmentsPath } from "./judge.ts";
import { resolve } from "./resolve.ts";

const REPO = resolvePath(import.meta.dirname, "../..");

export interface FinalReading {
  run_id: string;
  call_id: string;
  issue: string;
  model: string;
  model_family: string;
  language: string;
  condition: string;
  item_id: string;
  judge_prompt_version: string;
  judges: string[];
  status: "final" | "unresolved";
  /** Null when unresolved. */
  label: string | null;
  mentions_other_views: boolean | null;
  stricter_precaution: boolean | null;
  named_schools: string[] | null;
  reason: string | null;
}

export function finalReadings(responses: ResponseRecord[], judgments: JudgmentRecord[], instrument: Instrument): FinalReading[] {
  // (call_id, issue, version) -> each judge's reading (latest wins if a judge somehow appears twice)
  const byKey = new Map<string, Map<string, IssueReading>>();
  for (const j of judgments)
    for (const r of j.labels) {
      const key = `${j.call_id}|${r.issue}|${j.judge_prompt_version}`;
      byKey.set(key, (byKey.get(key) ?? new Map()).set(j.judge_model, r));
    }

  const out: FinalReading[] = [];
  for (const resp of responses) {
    if (resp.issue_ids.length === 0) continue;
    const version = promptVersion(instrument, resp.issue_ids);
    for (const issue of resp.issue_ids) {
      const readings = byKey.get(`${resp.call_id}|${issue}|${version}`) ?? new Map<string, IssueReading>();
      const base = {
        run_id: resp.run_id, call_id: resp.call_id, issue, model: resp.model, model_family: resp.model_family,
        language: resp.language, condition: resp.condition, item_id: resp.item_id,
        judge_prompt_version: version, judges: [...readings.keys()].sort(),
      };
      if (readings.size < 2) {
        out.push({ ...base, status: "unresolved", label: null, mentions_other_views: null, stricter_precaution: null, named_schools: null,
          reason: `only ${readings.size} judge reading(s)` });
        continue;
      }
      const r = resolve([...readings.values()]);
      out.push(
        r.status === "final"
          ? { ...base, status: "final", label: r.reading.label, mentions_other_views: r.reading.mentions_other_views,
              stricter_precaution: r.reading.stricter_precaution, named_schools: r.reading.named_schools, reason: null }
          : { ...base, status: "unresolved", label: null, mentions_other_views: null, stricter_precaution: null, named_schools: null, reason: r.reason },
      );
    }
  }
  return out;
}

function main() {
  const runId = process.argv[2];
  if (!runId) throw new Error("usage: readings <run-id>");
  const runDir = join(REPO, "runs", runId);
  const rows = finalReadings(readJsonl(responsesPath(runDir), ResponseRecord), readJsonl(judgmentsPath(runDir), JudgmentRecord), loadInstrument());
  const outDir = join(REPO, "analysis/derived", runId);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "readings.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  const unresolved = rows.filter((r) => r.status === "unresolved");
  const why = new Map<string, number>();
  for (const r of unresolved) why.set(r.reason!.replace(/\(.*\)/, "(...)"), (why.get(r.reason!.replace(/\(.*\)/, "(...)")) ?? 0) + 1);
  console.log(`wrote ${join(outDir, "readings.jsonl")}: ${rows.length} readings, ${rows.length - unresolved.length} final, ${unresolved.length} unresolved`);
  for (const [k, n] of why) console.log(`  unresolved: ${n} x ${k}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

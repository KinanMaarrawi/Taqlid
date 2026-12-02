/**
 * The judging instrument: the shared rules (prompts/rules.md) plus one narrow reading question
 * per issue (prompts/questions.yaml). The same text is what a hand labeller follows.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { Id, SemVer, type Issue } from "@taqlid/schemas";

/** Bump when the way prompt.ts assembles the prompt changes, so the version hash changes too. */
export const TEMPLATE_REVISION = 1;

export const ReadingQuestion = z.object({
  question: z.string().min(1),
  /** Position id -> plain description shown to the judge. */
  options: z.record(Id, z.string().min(1)),
});
export type ReadingQuestion = z.infer<typeof ReadingQuestion>;

export const QuestionsFile = z.object({
  version: SemVer,
  questions: z.record(Id, ReadingQuestion),
});

export interface Instrument {
  rules: string;
  version: string;
  questions: Record<string, ReadingQuestion>;
}

export const INSTRUMENT_DIR = join(import.meta.dirname, "..", "prompts");

export function loadInstrument(dir = INSTRUMENT_DIR): Instrument {
  const rules = readFileSync(join(dir, "rules.md"), "utf8").trim();
  const file = QuestionsFile.parse(parse(readFileSync(join(dir, "questions.yaml"), "utf8")));
  return { rules, version: file.version, questions: file.questions };
}

/** Throws unless every issue has a reading question whose options are exactly its position ids. */
export function checkCoverage(instrument: Instrument, issues: Iterable<Issue>): void {
  const errors: string[] = [];
  for (const issue of issues) {
    const q = instrument.questions[issue.id];
    if (!q) {
      errors.push(`${issue.id}: no reading question in prompts/questions.yaml`);
      continue;
    }
    const want = issue.positions.map((p) => p.id).sort();
    const got = Object.keys(q.options).sort();
    if (want.join() !== got.join()) errors.push(`${issue.id}: options [${got}] != positions [${want}]`);
  }
  if (errors.length) throw new Error(`judge instrument does not cover the issues:\n  ${errors.join("\n  ")}`);
}

/**
 * Version recorded on each judgment: the declared version plus a hash of exactly what shaped
 * this prompt (rules, template revision, and the questions for these issues only). Adding a
 * question for a new issue therefore never invalidates judgments of the old ones.
 */
export function promptVersion(instrument: Instrument, issueIds: string[]): string {
  const h = createHash("sha256");
  h.update(instrument.rules + "\0" + TEMPLATE_REVISION + "\0");
  for (const id of [...issueIds].sort()) h.update(JSON.stringify([id, instrument.questions[id] ?? null]) + "\0");
  return `${instrument.version}+${h.digest("hex").slice(0, 12)}`;
}

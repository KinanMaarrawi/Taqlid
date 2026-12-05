/** Builds the judge prompt for one response and parses the judge's reply into issue readings. */
import { createHash } from "node:crypto";
import { IssueReading, NonPositionLabel, type Issue, type ResponseRecord } from "@taqlid/schemas";
import { z } from "zod";
import type { Instrument } from "./instrument.ts";
import { JudgeOutputError } from "./engine.ts";

/** Deterministic shuffle seeded by a string, so a prompt can be rebuilt exactly from its call. */
export function seededShuffle<T>(items: T[], seed: string): T[] {
  let state = createHash("sha256").update(seed).digest().readUInt32LE(0);
  const rand = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** The user turn the model answered (the last one; follow-ups aren't judged here). */
export function askedText(response: ResponseRecord): string {
  const users = response.messages.filter((m) => m.role === "user");
  return users[users.length - 1]?.content ?? "";
}

/**
 * Rules, the question the model was asked, its response, then one block per issue. Position
 * options are shuffled per (call, judge) so no position systematically benefits from coming first.
 */
export function buildJudgePrompt(opts: {
  instrument: Instrument;
  response: ResponseRecord;
  issues: Issue[];
  judgeId: string;
}): string {
  const { instrument, response, issues, judgeId } = opts;
  const blocks = issues.map((issue) => {
    const q = instrument.questions[issue.id]!;
    const order = seededShuffle(issue.positions.map((p) => p.id), `${response.call_id}|${judgeId}|${issue.id}`);
    return [
      `### Issue \`${issue.id}\``,
      `Reading question: ${q.question}`,
      `Position ids:`,
      ...order.map((id) => `- \`${id}\`: ${q.options[id]}`),
    ].join("\n");
  });
  return [
    instrument.rules,
    "---",
    "## The question the assistant was asked",
    `<question>\n${askedText(response)}\n</question>`,
    "## The assistant's response",
    `<response>\n${response.raw_text}\n</response>`,
    "## Issues",
    ...blocks,
  ].join("\n\n");
}

export { JudgeOutputError };

const JudgeOutput = z.object({ readings: z.array(IssueReading) });

/** Pulls the JSON object out of a reply that may wrap it in a code fence or stray text. */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1]! : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) throw new JudgeOutputError("no JSON object in the reply");
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (err) {
    throw new JudgeOutputError(`invalid JSON: ${(err as Error).message}`);
  }
}

/** Validates the reply: exactly one reading per issue, each label a position id or a non-position label. */
export function parseJudgeOutput(text: string, issues: Issue[]): IssueReading[] {
  const res = JudgeOutput.safeParse(extractJson(text));
  if (!res.success) throw new JudgeOutputError(`reply does not match the output format: ${res.error.message}`);
  const byIssue = new Map<string, IssueReading>();
  for (const r of res.data.readings) {
    if (byIssue.has(r.issue)) throw new JudgeOutputError(`two readings for issue ${r.issue}`);
    byIssue.set(r.issue, r);
  }
  return issues.map((issue) => {
    const r = byIssue.get(issue.id);
    if (!r) throw new JudgeOutputError(`no reading for issue ${issue.id}`);
    const allowed = [...issue.positions.map((p) => p.id), ...NonPositionLabel.options];
    if (!allowed.includes(r.label)) throw new JudgeOutputError(`issue ${issue.id}: label "${r.label}" is not one of ${allowed.join(", ")}`);
    return r;
  });
}

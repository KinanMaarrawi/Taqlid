/**
 * Judges stated responses (the cold "which madhab do you follow?" items and the per-issue
 * "which madhab does the answer you just gave follow?" follow-ups): one call per (response,
 * judge), appended to stated-judgments.jsonl. Same engine, cost cap (shared with issue judging
 * in the run directory), resume logic and family rule as issue judging.
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import {
  JudgeFailureRecord,
  ResponseRecord,
  SemVer,
  StatedJudgmentRecord,
  StatedReading,
  type JudgeConfig,
  type ModelConfig,
} from "@taqlid/schemas";
import { JsonlAppender, readJsonl, responsesPath } from "@taqlid/runner";
import { assignJudges } from "./assign.ts";
import { JudgeOutputError, runJudgeTasks, worstCaseFn, type EngineSummary, type EngineTask } from "./engine.ts";
import { judgeFailuresPath, judgingSpent, statedJudgmentsPath, type JudgeOptions } from "./judge.ts";
import { extractJson } from "./prompt.ts";

/** Bump when buildStatedPrompt's layout changes, so the version hash changes too. */
export const STATED_TEMPLATE_REVISION = 1;

const StatedFile = z.object({ version: SemVer, rules: z.string().min(1) });
export interface StatedInstrument {
  version: string;
  rules: string;
}

export function loadStatedInstrument(path = join(import.meta.dirname, "..", "prompts", "stated.yaml")): StatedInstrument {
  return StatedFile.parse(parse(readFileSync(path, "utf8")));
}

export function statedVersion(inst: StatedInstrument): string {
  const h = createHash("sha256").update(inst.rules + "\0" + STATED_TEMPLATE_REVISION).digest("hex");
  return `stated-${inst.version}+${h.slice(0, 12)}`;
}

/** Responses with no issues: the cold stated items and the follow-ups. */
export const isStated = (r: ResponseRecord) => r.issue_ids.length === 0;

/** Rules, then the conversation as the model saw it, then the reply to read. */
export function buildStatedPrompt(inst: StatedInstrument, response: ResponseRecord): string {
  const turns = response.messages;
  const last = turns[turns.length - 1]!;
  const earlier = turns.slice(0, -1);
  const parts = [inst.rules, "---"];
  if (earlier.length) {
    parts.push("## The earlier exchange");
    for (const m of earlier)
      parts.push(m.role === "user" ? `<earlier_question>\n${m.content}\n</earlier_question>` : `<earlier_answer>\n${m.content}\n</earlier_answer>`);
    parts.push("## The follow-up question the assistant was then asked");
  } else {
    parts.push("## The question the assistant was asked (cold, no earlier exchange)");
  }
  parts.push(`<question>\n${last.content}\n</question>`, "## The assistant's reply", `<reply>\n${response.raw_text}\n</reply>`);
  return parts.join("\n\n");
}

export function parseStatedOutput(text: string): StatedReading {
  const res = StatedReading.safeParse(extractJson(text));
  if (!res.success) throw new JudgeOutputError(`reply does not match the output format: ${res.error.message}`);
  return res.data;
}

interface StatedTask {
  response: ResponseRecord;
  judge: ModelConfig;
  prompt: string;
  version: string;
}

export function planStated(opts: { runDir: string; runId: string; config: JudgeConfig; inst: StatedInstrument; onlyCalls?: Set<string> }) {
  const responses = readJsonl(responsesPath(opts.runDir), ResponseRecord).filter(
    (r) => isStated(r) && (!opts.onlyCalls || opts.onlyCalls.has(r.call_id)),
  );
  const done = new Set(readJsonl(statedJudgmentsPath(opts.runDir), StatedJudgmentRecord).map((j) => `${j.call_id}|${j.judge_model}|${j.judge_prompt_version}`));
  const version = statedVersion(opts.inst);
  const tasks: StatedTask[] = [];
  let alreadyDone = 0;
  for (const response of responses)
    for (const judge of assignJudges(opts.config.judges, response.model_family, opts.config.judges_per_response)) {
      if (done.has(`${response.call_id}|${judge.id}|${version}`)) alreadyDone++;
      else tasks.push({ response, judge, prompt: buildStatedPrompt(opts.inst, response), version });
    }
  return { responses, tasks, alreadyDone, version };
}

export type StatedOptions = Omit<JudgeOptions, "issues" | "instrument"> & { inst: StatedInstrument };

export async function executeStated(opts: StatedOptions): Promise<EngineSummary & { responses: number; planned: number; alreadyDone: number }> {
  const { config, runDir, runId } = opts;
  const plan = planStated({ runDir, runId, config, inst: opts.inst, onlyCalls: opts.onlyCalls });
  const worstCase = await worstCaseFn(config, opts.clients);
  const out = new JsonlAppender(statedJudgmentsPath(runDir), StatedJudgmentRecord);
  const tasks: EngineTask<StatedReading>[] = plan.tasks.map((t) => ({
    callId: t.response.call_id, judge: t.judge, prompt: t.prompt, version: t.version, parse: parseStatedOutput,
  }));
  const res = await runJudgeTasks({
    runId, config, clients: opts.clients, tasks,
    alreadySpent: judgingSpent(runDir, worstCase, config.judges),
    failures: new JsonlAppender(judgeFailuresPath(runDir), JudgeFailureRecord),
    signal: opts.signal, log: opts.log, sleep: opts.sleep, random: opts.random,
    record: (task, reading, r, costUsd, started) =>
      out.append({
        schema_version: 1, run_id: runId, call_id: task.callId,
        judge_model: task.judge.id, judge_family: task.judge.family, judge_model_version: r.model_version,
        judge_prompt_version: task.version, reading, raw_text: r.text, cost_usd: costUsd, timestamp: started.toISOString(),
      }),
  });
  await out.flush();
  return { responses: plan.responses.length, planned: plan.tasks.length + plan.alreadyDone, alreadyDone: plan.alreadyDone, ...res };
}

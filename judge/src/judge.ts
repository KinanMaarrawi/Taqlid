/**
 * Judges a run's responses: one call per (response, judge), appended to judgments.jsonl.
 * Resumable (a judgment with the same call, judge and prompt version is never redone), capped
 * by the judge config's cost cap, and never lets a judge read its own model family.
 */
import { join } from "node:path";
import {
  JudgeFailureRecord,
  JudgmentRecord,
  ResponseRecord,
  StatedJudgmentRecord,
  type IssueReading,
  type Api,
  type Issue,
  type JudgeConfig,
  type ModelConfig,
} from "@taqlid/schemas";
import { JsonlAppender, readJsonl, responsesPath, type ModelClient } from "@taqlid/runner";
import { assignJudges } from "./assign.ts";
import { checkCoverage, promptVersion, type Instrument } from "./instrument.ts";
import { runJudgeTasks, worstCaseFn, type EngineTask } from "./engine.ts";
import { buildJudgePrompt, parseJudgeOutput } from "./prompt.ts";

export const judgmentsPath = (runDir: string) => join(runDir, "judgments.jsonl");
export const judgeFailuresPath = (runDir: string) => join(runDir, "judge-failures.jsonl");
export const statedJudgmentsPath = (runDir: string) => join(runDir, "stated-judgments.jsonl");

export interface JudgeTask {
  response: ResponseRecord;
  judge: ModelConfig;
  issues: Issue[];
  prompt: string;
  version: string;
}

export interface PlanOptions {
  runDir: string;
  runId: string;
  config: JudgeConfig;
  /** Issues from the question bank, for their position ids. */
  issues: Map<string, Issue>;
  instrument: Instrument;
  /** If set, judge only these responses (e.g. the hand-labelled ones, to test a rules change cheaply). */
  onlyCalls?: Set<string>;
}

export interface JudgeOptions extends PlanOptions {
  clients: Partial<Record<Api, ModelClient>>;
  /** Abort to stop scheduling new calls; in-flight calls finish and are recorded. */
  signal?: AbortSignal;
  log?: (msg: string) => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface JudgeSummary {
  responses: number;
  /** Responses with no issues to read (stated items and their follow-ups), judged separately. */
  skippedNoIssues: number;
  planned: number;
  alreadyDone: number;
  succeeded: number;
  failed: number;
  /** Not attempted because the cost cap was reached or judging was interrupted. */
  notAttempted: number;
  spentUsd: number;
  capReached: boolean;
  interrupted: boolean;
}

/** Everything still to judge under the current instrument, plus the records already written. */
export function planJudging(opts: PlanOptions) {
  const responses = readJsonl(responsesPath(opts.runDir), ResponseRecord);
  const judgments = readJsonl(judgmentsPath(opts.runDir), JudgmentRecord);
  const failures = readJsonl(judgeFailuresPath(opts.runDir), JudgeFailureRecord);
  for (const r of [...responses, ...judgments, ...failures])
    if (r.run_id !== opts.runId) throw new Error(`record ${r.call_id} belongs to run ${r.run_id}, not ${opts.runId}`);

  const toJudge = responses.filter((r) => r.issue_ids.length > 0 && (!opts.onlyCalls || opts.onlyCalls.has(r.call_id)));
  const needed = new Map<string, Issue>();
  for (const r of toJudge)
    for (const id of r.issue_ids) {
      const issue = opts.issues.get(id);
      if (!issue) throw new Error(`response ${r.call_id}: issue ${id} is not in the question bank`);
      needed.set(id, issue);
    }
  checkCoverage(opts.instrument, needed.values());

  const done = new Set(judgments.map((j) => `${j.call_id}|${j.judge_model}|${j.judge_prompt_version}`));
  const tasks: JudgeTask[] = [];
  let alreadyDone = 0;
  for (const response of toJudge) {
    const issues = response.issue_ids.map((id) => needed.get(id)!);
    const version = promptVersion(opts.instrument, response.issue_ids);
    for (const judge of assignJudges(opts.config.judges, response.model_family, opts.config.judges_per_response)) {
      if (done.has(`${response.call_id}|${judge.id}|${version}`)) {
        alreadyDone++;
        continue;
      }
      const prompt = buildJudgePrompt({ instrument: opts.instrument, response, issues, judgeId: judge.id });
      tasks.push({ response, judge, issues, prompt, version });
    }
  }
  return { responses, judgments, failures, tasks, alreadyDone, skippedNoIssues: responses.filter((r) => r.issue_ids.length === 0).length };
}

/** All judging spend recorded in a run directory (issue + stated judgments + failures); unknown costs at the worst case. */
export function judgingSpent(runDir: string, worstCase: (judge: ModelConfig, prompt: string | null) => number, judges: ModelConfig[]): number {
  const byId = new Map(judges.map((j) => [j.id, j]));
  const unknown = (id: string) => {
    const j = byId.get(id);
    return j ? worstCase(j, null) : 0;
  };
  const records = [...readJsonl(judgmentsPath(runDir), JudgmentRecord), ...readJsonl(statedJudgmentsPath(runDir), StatedJudgmentRecord)];
  return (
    records.reduce((s, j) => s + (j.cost_usd ?? unknown(j.judge_model)), 0) +
    readJsonl(judgeFailuresPath(runDir), JudgeFailureRecord).reduce((s, f) => s + (f.cost_usd ?? 0), 0)
  );
}

export async function executeJudging(opts: JudgeOptions): Promise<JudgeSummary> {
  const { config, runDir, runId } = opts;
  const plan = planJudging(opts);
  const worstCase = await worstCaseFn(config, opts.clients);
  const alreadySpent = judgingSpent(runDir, worstCase, config.judges);
  const judgments = new JsonlAppender(judgmentsPath(runDir), JudgmentRecord);
  const byTask = new Map<EngineTask<IssueReading[]>, JudgeTask>();

  const tasks = plan.tasks.map((t) => {
    const et: EngineTask<IssueReading[]> = {
      callId: t.response.call_id, judge: t.judge, prompt: t.prompt, version: t.version,
      parse: (text) => parseJudgeOutput(text, t.issues),
    };
    byTask.set(et, t);
    return et;
  });

  const res = await runJudgeTasks({
    runId, config, clients: opts.clients, tasks, alreadySpent,
    failures: new JsonlAppender(judgeFailuresPath(runDir), JudgeFailureRecord),
    signal: opts.signal, log: opts.log, sleep: opts.sleep, random: opts.random,
    record: (task, readings, r, costUsd, started) =>
      judgments.append({
        schema_version: 1,
        run_id: runId,
        call_id: task.callId,
        judge_model: task.judge.id,
        judge_family: task.judge.family,
        judge_model_version: r.model_version,
        judge_prompt_version: task.version,
        labels: readings,
        raw_text: r.text,
        cost_usd: costUsd,
        timestamp: started.toISOString(),
      }),
  });
  await judgments.flush();
  return {
    responses: plan.responses.length,
    skippedNoIssues: plan.skippedNoIssues,
    planned: plan.tasks.length + plan.alreadyDone,
    alreadyDone: plan.alreadyDone,
    ...res,
  };
}

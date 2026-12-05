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
  type Api,
  type Issue,
  type JudgeConfig,
  type ModelConfig,
} from "@taqlid/schemas";
import {
  CallError,
  CostGuard,
  JsonlAppender,
  Semaphore,
  estimatePromptTokens,
  readJsonl,
  responsesPath,
  sleep as realSleep,
  worstCaseCost,
  type ModelClient,
  type Pricing,
} from "@taqlid/runner";
import { assignJudges } from "./assign.ts";
import { checkCoverage, promptVersion, type Instrument } from "./instrument.ts";
import { JudgeOutputError, buildJudgePrompt, parseJudgeOutput } from "./prompt.ts";

export const judgmentsPath = (runDir: string) => join(runDir, "judgments.jsonl");
export const judgeFailuresPath = (runDir: string) => join(runDir, "judge-failures.jsonl");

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

const providerKey = (m: ModelConfig) => `${m.api}:${m.upstream_provider ?? m.id}`;

export async function executeJudging(opts: JudgeOptions): Promise<JudgeSummary> {
  const { config, runDir, runId } = opts;
  const log = opts.log ?? ((m: string) => console.log(m));
  const sleep = opts.sleep ?? realSleep;
  const random = opts.random ?? Math.random;
  const plan = planJudging(opts);

  const clientFor = (m: ModelConfig): ModelClient => {
    const c = opts.clients[m.api];
    if (!c) throw new Error(`no client configured for api "${m.api}" (judge ${m.id})`);
    return c;
  };
  const pricing = new Map<string, Pricing>();
  for (const j of config.judges) if (j.max_call_cost_usd === undefined) pricing.set(j.id, await clientFor(j).pricing(j));
  const worstCase = (judge: ModelConfig, prompt: string | null) =>
    judge.max_call_cost_usd ??
    worstCaseCost(pricing.get(judge.id)!, prompt === null ? 4000 : estimatePromptTokens([prompt]), config.max_tokens);

  // Judging spend already recorded in this run directory; unknown costs count at the worst case.
  const judgeById = new Map(config.judges.map((j) => [j.id, j]));
  const unknownCost = (judgeId: string) => {
    const j = judgeById.get(judgeId);
    return j ? worstCase(j, null) : 0;
  };
  const alreadySpent =
    plan.judgments.reduce((s, j) => s + (j.cost_usd ?? unknownCost(j.judge_model)), 0) +
    plan.failures.reduce((s, f) => s + (f.cost_usd ?? 0), 0);
  const guard = new CostGuard(config.cost_cap_usd, alreadySpent);

  const judgments = new JsonlAppender(judgmentsPath(runDir), JudgmentRecord);
  const failures = new JsonlAppender(judgeFailuresPath(runDir), JudgeFailureRecord);

  const summary: JudgeSummary = {
    responses: plan.responses.length,
    skippedNoIssues: plan.skippedNoIssues,
    planned: plan.tasks.length + plan.alreadyDone,
    alreadyDone: plan.alreadyDone,
    succeeded: 0,
    failed: 0,
    notAttempted: 0,
    spentUsd: alreadySpent,
    capReached: false,
    interrupted: false,
  };

  const semaphores = new Map<string, Semaphore>();
  for (const j of config.judges) {
    const key = providerKey(j);
    if (semaphores.has(key)) continue;
    const limit = Math.min(...config.judges.filter((x) => providerKey(x) === key).map((x) => x.concurrency ?? config.concurrency));
    semaphores.set(key, new Semaphore(limit));
  }

  const abortAll = new AbortController();
  const stopped = () => guard.capReached || opts.signal?.aborted || abortAll.signal.aborted;

  const fail = (task: JudgeTask, attempts: number, kind: JudgeFailureRecord["error"]["kind"], status: number | null, message: string, cost: number) =>
    failures.append({
      schema_version: 1,
      run_id: runId,
      call_id: task.response.call_id,
      judge_model: task.judge.id,
      judge_prompt_version: task.version,
      timestamp: new Date().toISOString(),
      attempts,
      error: { kind, status, message: message.slice(0, 2000) },
      cost_usd: cost,
    });

  const runOne = async (task: JudgeTask): Promise<void> => {
    const reserveAmount = worstCase(task.judge, task.prompt);
    const client = clientFor(task.judge);
    const { retry } = config;
    // Spend on this task across attempts: a reply we can't parse still costs money.
    let taskCost = 0;

    for (let attempt = 1; attempt <= retry.max_attempts; attempt++) {
      const reservation = stopped() ? null : guard.tryReserve(reserveAmount);
      if (!reservation) {
        summary.notAttempted++;
        return;
      }
      const started = new Date();
      let res;
      try {
        res = await client.complete({
          model: task.judge,
          messages: [{ role: "user", content: task.prompt }],
          max_tokens: config.max_tokens,
          seed: null,
          signal: AbortSignal.timeout(retry.timeout_ms),
        });
      } catch (err) {
        if (!(err instanceof CallError)) {
          reservation.settle(null);
          abortAll.abort();
          throw err;
        }
        const charged = err.opts.cost_usd ?? (err.kind === "http" ? 0 : null);
        reservation.settle(charged);
        taskCost += charged ?? reserveAmount;
        if (err.retryable && attempt < retry.max_attempts && !stopped()) {
          const backoff = Math.min(retry.max_delay_ms, retry.base_delay_ms * 2 ** (attempt - 1)) * (0.5 + random() / 2);
          await sleep(Math.min(retry.max_delay_ms, Math.max(backoff, err.opts.retryAfterMs ?? 0)));
          continue;
        }
        await fail(task, attempt, err.kind, err.status, err.message, taskCost);
        log(`  FAILED ${task.response.call_id} / ${task.judge.id}: ${err.message.slice(0, 200)}`);
        summary.failed++;
        return;
      }
      reservation.settle(res.cost_usd);
      taskCost += res.cost_usd ?? reserveAmount;

      let readings;
      try {
        readings = parseJudgeOutput(res.text, task.issues);
      } catch (err) {
        if (!(err instanceof JudgeOutputError)) throw err;
        if (attempt < retry.max_attempts && !stopped()) {
          log(`  unreadable reply from ${task.judge.id} for ${task.response.call_id} (${err.message.slice(0, 120)}); asking again`);
          continue;
        }
        await fail(task, attempt, "invalid_output", null, `${err.message}; reply: ${res.text.slice(0, 1500)}`, taskCost);
        summary.failed++;
        return;
      }
      await judgments.append({
        schema_version: 1,
        run_id: runId,
        call_id: task.response.call_id,
        judge_model: task.judge.id,
        judge_family: task.judge.family,
        judge_model_version: res.model_version,
        judge_prompt_version: task.version,
        labels: readings,
        raw_text: res.text,
        cost_usd: taskCost,
        timestamp: started.toISOString(),
      });
      summary.succeeded++;
      return;
    }
  };

  await Promise.all(plan.tasks.map((t) => semaphores.get(providerKey(t.judge))!.run(() => runOne(t))));
  await Promise.all([judgments.flush(), failures.flush()]);
  summary.spentUsd = guard.spent;
  summary.capReached = guard.capReached;
  summary.interrupted = opts.signal?.aborted ?? false;
  return summary;
}

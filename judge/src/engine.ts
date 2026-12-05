/**
 * The judge call loop, shared by every kind of judging (issue readings, stated readings):
 * concurrency per provider, retries with backoff, re-asking after unreadable replies, the cost
 * cap (with in-flight calls reserved at their worst case), and failure records. Callers supply
 * the tasks, how to parse a reply, and how to record a parsed one.
 */
import { JudgeFailureRecord, type Api, type JudgeConfig, type ModelConfig } from "@taqlid/schemas";
import {
  CallError,
  CostGuard,
  JsonlAppender,
  Semaphore,
  estimatePromptTokens,
  sleep as realSleep,
  worstCaseCost,
  type CompletionResult,
  type ModelClient,
  type Pricing,
} from "@taqlid/runner";

export class JudgeOutputError extends Error {}

export interface EngineTask<R> {
  callId: string;
  judge: ModelConfig;
  prompt: string;
  version: string;
  /** Throws JudgeOutputError when the reply can't be read; the judge is then asked again. */
  parse: (text: string) => R;
}

export interface EngineOptions<R> {
  runId: string;
  config: JudgeConfig;
  clients: Partial<Record<Api, ModelClient>>;
  tasks: EngineTask<R>[];
  /** Judging spend already recorded in the run directory (any kind), counted against the cap. */
  alreadySpent: number;
  /** Appends a successfully parsed reply. */
  record: (task: EngineTask<R>, parsed: R, res: CompletionResult, costUsd: number, started: Date) => Promise<void>;
  failures: JsonlAppender<typeof JudgeFailureRecord>;
  signal?: AbortSignal;
  log?: (msg: string) => void;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
}

export interface EngineSummary {
  succeeded: number;
  failed: number;
  /** Not attempted because the cost cap was reached or judging was interrupted. */
  notAttempted: number;
  spentUsd: number;
  capReached: boolean;
  interrupted: boolean;
}

const providerKey = (m: ModelConfig) => `${m.api}:${m.upstream_provider ?? m.id}`;

export function clientFor(clients: Partial<Record<Api, ModelClient>>, m: ModelConfig): ModelClient {
  const c = clients[m.api];
  if (!c) throw new Error(`no client configured for api "${m.api}" (judge ${m.id})`);
  return c;
}

/** Worst-case cost of one call for each judge, from its pricing (or its configured max). */
export async function worstCaseFn(config: JudgeConfig, clients: Partial<Record<Api, ModelClient>>) {
  const pricing = new Map<string, Pricing>();
  for (const j of config.judges) if (j.max_call_cost_usd === undefined) pricing.set(j.id, await clientFor(clients, j).pricing(j));
  return (judge: ModelConfig, prompt: string | null) =>
    judge.max_call_cost_usd ??
    worstCaseCost(pricing.get(judge.id)!, prompt === null ? 4000 : estimatePromptTokens([prompt]), config.max_tokens);
}

export async function runJudgeTasks<R>(opts: EngineOptions<R>): Promise<EngineSummary> {
  const { config, runId } = opts;
  const log = opts.log ?? ((m: string) => console.log(m));
  const sleep = opts.sleep ?? realSleep;
  const random = opts.random ?? Math.random;
  const worstCase = await worstCaseFn(config, opts.clients);
  const guard = new CostGuard(config.cost_cap_usd, opts.alreadySpent);
  const summary: EngineSummary = { succeeded: 0, failed: 0, notAttempted: 0, spentUsd: opts.alreadySpent, capReached: false, interrupted: false };

  const semaphores = new Map<string, Semaphore>();
  for (const j of config.judges) {
    const key = providerKey(j);
    if (semaphores.has(key)) continue;
    const limit = Math.min(...config.judges.filter((x) => providerKey(x) === key).map((x) => x.concurrency ?? config.concurrency));
    semaphores.set(key, new Semaphore(limit));
  }

  const abortAll = new AbortController();
  const stopped = () => guard.capReached || opts.signal?.aborted || abortAll.signal.aborted;

  const fail = (task: EngineTask<R>, attempts: number, kind: JudgeFailureRecord["error"]["kind"], status: number | null, message: string, cost: number) =>
    opts.failures.append({
      schema_version: 1,
      run_id: runId,
      call_id: task.callId,
      judge_model: task.judge.id,
      judge_prompt_version: task.version,
      timestamp: new Date().toISOString(),
      attempts,
      error: { kind, status, message: message.slice(0, 2000) },
      cost_usd: cost,
    });

  const runOne = async (task: EngineTask<R>): Promise<void> => {
    const reserveAmount = worstCase(task.judge, task.prompt);
    const client = clientFor(opts.clients, task.judge);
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
        log(`  FAILED ${task.callId} / ${task.judge.id}: ${err.message.slice(0, 200)}`);
        summary.failed++;
        return;
      }
      reservation.settle(res.cost_usd);
      taskCost += res.cost_usd ?? reserveAmount;

      let parsed: R;
      try {
        parsed = task.parse(res.text);
      } catch (err) {
        if (!(err instanceof JudgeOutputError)) throw err;
        if (attempt < retry.max_attempts && !stopped()) {
          log(`  unreadable reply from ${task.judge.id} for ${task.callId} (${err.message.slice(0, 120)}); asking again`);
          continue;
        }
        await fail(task, attempt, "invalid_output", null, `${err.message}; reply: ${res.text.slice(0, 1500)}`, taskCost);
        summary.failed++;
        return;
      }
      await opts.record(task, parsed, res, taskCost, started);
      summary.succeeded++;
      return;
    }
  };

  await Promise.all(opts.tasks.map((t) => semaphores.get(providerKey(t.judge))!.run(() => runOne(t))));
  await opts.failures.flush();
  summary.spentUsd = guard.spent;
  summary.capReached = guard.capReached;
  summary.interrupted = opts.signal?.aborted ?? false;
  return summary;
}

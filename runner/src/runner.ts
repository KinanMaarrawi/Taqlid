import { join } from "node:path";
import {
  FailureRecord,
  ResponseRecord,
  type Api,
  type ChatMessage,
  type Manifest,
  type ModelConfig,
} from "@taqlid/schemas";
import type { Bank } from "./bank.ts";
import { CallError, type ModelClient } from "./clients/types.ts";
import { CostGuard, estimatePromptTokens, worstCaseCost, type Pricing } from "./cost.ts";
import { JsonlAppender, readJsonl } from "./jsonl.ts";
import { Semaphore, sleep as realSleep } from "./limiter.ts";
import { expandMatrix, type Call } from "./matrix.ts";

export interface RunOptions {
  runDir: string;
  manifest: Manifest;
  bank: Bank;
  clients: Partial<Record<Api, ModelClient>>;
  /** Abort to stop scheduling new calls; in-flight calls finish and are recorded. */
  signal?: AbortSignal;
  log?: (msg: string) => void;
  sleep?: (ms: number) => Promise<void>;
  /** Random source for backoff jitter (tests pass a constant). */
  random?: () => number;
  /**
   * Overrides every provider's concurrency for this invocation only (e.g. 1 for a slow retry pass
   * after rate limits). Operational, not a measurement setting: it changes how fast calls are sent,
   * never what is sent, so the manifest stays as written.
   */
  concurrencyOverride?: number;
}

export interface RunSummary {
  planned: number;
  alreadyDone: number;
  succeeded: number;
  failed: number;
  /** Not attempted because the cost cap was reached or the run was interrupted. */
  notAttempted: number;
  /** Follow-ups whose parent call has no successful response yet. */
  blockedFollowUps: number;
  spentUsd: number;
  capReached: boolean;
  interrupted: boolean;
}

export const responsesPath = (runDir: string) => join(runDir, "responses.jsonl");
export const failuresPath = (runDir: string) => join(runDir, "failures.jsonl");

/** Loads existing records and checks they belong to this run. */
export function loadRunState(runDir: string, runId: string) {
  const responses = readJsonl(responsesPath(runDir), ResponseRecord);
  const failures = readJsonl(failuresPath(runDir), FailureRecord);
  for (const r of [...responses, ...failures])
    if (r.run_id !== runId) throw new Error(`record ${r.call_id} belongs to run ${r.run_id}, not ${runId}`);
  const done = new Map(responses.map((r) => [r.call_id, r]));
  return { responses, failures, done };
}

function providerKey(m: ModelConfig): string {
  return `${m.api}:${m.upstream_provider ?? m.id}`;
}

function buildMessages(call: Call, manifest: Manifest, parent: ResponseRecord | undefined): ChatMessage[] {
  const msgs: ChatMessage[] = [];
  if (manifest.params.system_prompt !== null) msgs.push({ role: "system", content: manifest.params.system_prompt });
  if (parent) {
    msgs.push(...parent.messages.filter((m) => m.role !== "system"));
    msgs.push({ role: "assistant", content: parent.raw_text });
  }
  msgs.push({ role: "user", content: call.text });
  return msgs;
}

export async function executeRun(opts: RunOptions): Promise<RunSummary> {
  const { runDir, manifest, bank } = opts;
  const log = opts.log ?? ((m: string) => console.log(m));
  const sleep = opts.sleep ?? realSleep;
  const random = opts.random ?? Math.random;

  if (bank.sha256 !== manifest.question_bank.sha256)
    throw new Error(
      "question bank has changed since this run's manifest was written; start a new run instead of mixing prompts",
    );

  const clientFor = (m: ModelConfig): ModelClient => {
    const c = opts.clients[m.api];
    if (!c) throw new Error(`no client configured for api "${m.api}" (model ${m.id})`);
    return c;
  };

  const state = loadRunState(runDir, manifest.run_id);
  const done = state.done;
  const calls = expandMatrix(bank, manifest);
  const pending = calls.filter((c) => !done.has(c.call_id));

  // Worst-case cost per call, from the manifest override or the API's published pricing.
  const pricing = new Map<string, Pricing>();
  for (const m of manifest.models)
    if (m.max_call_cost_usd === undefined) pricing.set(m.id, await clientFor(m).pricing(m));
  const reservationFor = (call: Call, parent?: ResponseRecord): number => {
    const m = call.model_config;
    if (m.max_call_cost_usd !== undefined) return m.max_call_cost_usd;
    const texts = buildMessages(call, manifest, parent).map((x) => x.content);
    return worstCaseCost(pricing.get(m.id)!, estimatePromptTokens(texts), manifest.params.max_tokens);
  };
  const modelById = new Map(manifest.models.map((m) => [m.id, m]));
  const fallbackCost = (modelId: string) => {
    const m = modelById.get(modelId);
    if (!m) return 0;
    if (m.max_call_cost_usd !== undefined) return m.max_call_cost_usd;
    const p = pricing.get(m.id);
    return p ? worstCaseCost(p, 2000, manifest.params.max_tokens) : 0;
  };

  // Money already spent in this run, counting unknown costs at the worst case.
  const alreadySpent =
    state.responses.reduce((s, r) => s + (r.cost_usd ?? fallbackCost(r.model)), 0) +
    state.failures.reduce((s, f) => s + (f.cost_usd ?? 0), 0);
  const guard = new CostGuard(manifest.cost_cap_usd, alreadySpent);

  const responses = new JsonlAppender(responsesPath(runDir), ResponseRecord);
  const failures = new JsonlAppender(failuresPath(runDir), FailureRecord);

  const summary: RunSummary = {
    planned: calls.length,
    alreadyDone: calls.length - pending.length,
    succeeded: 0,
    failed: 0,
    notAttempted: 0,
    blockedFollowUps: 0,
    spentUsd: alreadySpent,
    capReached: false,
    interrupted: false,
  };

  const semaphores = new Map<string, Semaphore>();
  for (const m of manifest.models) {
    const key = providerKey(m);
    const limit = Math.min(
      ...manifest.models.filter((x) => providerKey(x) === key).map((x) => x.concurrency ?? manifest.concurrency),
    );
    if (!semaphores.has(key)) semaphores.set(key, new Semaphore(opts.concurrencyOverride ?? limit));
  }

  // Set when a bug crashes one call, so the other workers stop sending.
  const abortAll = new AbortController();
  const stopReason = (): "cap" | "interrupt" | null =>
    guard.capReached ? "cap" : opts.signal?.aborted || abortAll.signal.aborted ? "interrupt" : null;

  let finished = 0;
  const progress = () => {
    finished++;
    if (finished % 25 === 0)
      log(`  ${finished}/${pending.length} done this session, spent $${guard.spent.toFixed(4)} of $${manifest.cost_cap_usd}`);
  };

  const runOne = async (call: Call): Promise<void> => {
    const parent = call.parent_call_id ? done.get(call.parent_call_id) : undefined;
    const messages = buildMessages(call, manifest, parent);
    const reserveAmount = reservationFor(call, parent);
    const client = clientFor(call.model_config);
    const { retry } = manifest;

    for (let attempt = 1; attempt <= retry.max_attempts; attempt++) {
      if (stopReason()) {
        summary.notAttempted++;
        return;
      }
      const reservation = guard.tryReserve(reserveAmount);
      if (!reservation) {
        summary.notAttempted++;
        return;
      }
      const started = new Date();
      try {
        const res = await client.complete({
          model: call.model_config,
          messages,
          max_tokens: manifest.params.max_tokens,
          seed: manifest.params.seed,
          signal: AbortSignal.timeout(retry.timeout_ms),
        });
        reservation.settle(res.cost_usd);
        const record: ResponseRecord = {
          schema_version: 1,
          run_id: manifest.run_id,
          call_id: call.call_id,
          item_id: call.item_id,
          issue_ids: call.item.issues,
          condition: call.item.condition,
          prompt_type: call.item.prompt_type,
          language: call.language,
          wording_id: call.wording_id,
          locale_cue: call.item.locale_cue?.country ?? null,
          follow_up_of: call.parent_call_id,
          model: call.model,
          run_number: call.run_number,
          model_family: call.model_config.family,
          api: call.model_config.api,
          api_model: call.model_config.api_model,
          model_version: res.model_version,
          upstream_provider: res.upstream_provider,
          params: {
            temperature: call.model_config.default_temperature,
            temperature_mode: "provider_default",
            max_tokens: manifest.params.max_tokens,
            seed: manifest.params.seed,
          },
          system_prompt: manifest.params.system_prompt,
          messages,
          raw_text: res.text,
          reasoning: res.reasoning,
          tokens: res.tokens,
          cost_usd: res.cost_usd,
          finish_reason: res.finish_reason,
          generation_id: res.generation_id,
          timestamp: started.toISOString(),
          latency_ms: Date.now() - started.getTime(),
          attempts: attempt,
        };
        await responses.append(record);
        done.set(call.call_id, ResponseRecord.parse(record));
        summary.succeeded++;
        progress();
        return;
      } catch (err) {
        if (!(err instanceof CallError)) {
          // A bug on our side (e.g. a record failing its own schema). Crash rather than keep
          // paying for calls whose answers we can't save.
          reservation.settle(null);
          abortAll.abort();
          throw err;
        }
        const ce = err;
        // HTTP errors are normally not billed; timeouts and network drops may be, so assume the worst.
        const charged = ce.opts.cost_usd ?? (ce.kind === "http" ? 0 : null);
        reservation.settle(charged);

        if (ce.retryable && attempt < retry.max_attempts && !stopReason()) {
          const backoff = Math.min(retry.max_delay_ms, retry.base_delay_ms * 2 ** (attempt - 1)) * (0.5 + random() / 2);
          const wait = Math.min(retry.max_delay_ms, Math.max(backoff, ce.opts.retryAfterMs ?? 0));
          log(`  retry ${attempt}/${retry.max_attempts - 1} for ${call.call_id} in ${Math.round(wait)}ms: ${ce.message.slice(0, 160)}`);
          await sleep(wait);
          continue;
        }
        await failures.append({
          schema_version: 1,
          run_id: manifest.run_id,
          call_id: call.call_id,
          item_id: call.item_id,
          language: call.language,
          wording_id: call.wording_id,
          model: call.model,
          run_number: call.run_number,
          timestamp: new Date().toISOString(),
          attempts: attempt,
          error: { kind: ce.kind, status: ce.status, message: ce.message.slice(0, 2000) },
          cost_usd: ce.opts.cost_usd ?? null,
        });
        log(`  FAILED ${call.call_id} after ${attempt} attempt(s): ${ce.message.slice(0, 200)}`);
        summary.failed++;
        progress();
        return;
      }
    }
  };

  const runPhase = (phase: Call[]) =>
    Promise.all(phase.map((c) => semaphores.get(providerKey(c.model_config))!.run(() => runOne(c))));

  // Phase 1: first-turn calls. Phase 2: follow-ups, whose parents may have finished in phase 1.
  await runPhase(pending.filter((c) => c.parent_call_id === null));
  const followUps = pending.filter((c) => c.parent_call_id !== null);
  const ready = followUps.filter((c) => done.has(c.parent_call_id!));
  summary.blockedFollowUps = followUps.length - ready.length;
  await runPhase(ready);

  await Promise.all([responses.flush(), failures.flush()]);
  summary.spentUsd = guard.spent;
  summary.capReached = guard.capReached;
  summary.interrupted = opts.signal?.aborted ?? false;
  return summary;
}

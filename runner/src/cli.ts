import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { Api } from "@taqlid/schemas";
import { loadBank } from "./bank.ts";
import { MockClient } from "./clients/mock.ts";
import { OpenRouterClient } from "./clients/openrouter.ts";
import type { ModelClient } from "./clients/types.ts";
import { initRun, loadManifest } from "./manifest.ts";
import { expandMatrix } from "./matrix.ts";
import { executeRun, loadRunState } from "./runner.ts";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const USAGE = `taqlid runner

  init   <run-id> --config <run-config.yaml>   write runs/<run-id>/manifest.json
  plan   <run-id>                              show matrix size, progress and spend
  run    <run-id> [--yes]                      send pending calls (resumable)

options:
  --bank <dir>       question bank (default data/questions)
  --runs-dir <dir>   runs directory (default runs)
  --key <file>       answer key, only its version is read (default data/key/key.yaml)
  --concurrency <n>  run: override the manifest's concurrency for this invocation (e.g. 1 after rate limits)
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    config: { type: "string" },
    bank: { type: "string", default: join(REPO, "data/questions") },
    "runs-dir": { type: "string", default: join(REPO, "runs") },
    key: { type: "string", default: join(REPO, "data/key/key.yaml") },
    yes: { type: "boolean", default: false },
    concurrency: { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
});

const [cmd, runId] = positionals;
if (values.help || !cmd || !runId) {
  console.log(USAGE);
  process.exit(cmd ? 1 : 0);
}

const envFile = join(REPO, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const runDir = join(values["runs-dir"]!, runId);

function clients(apis: Set<Api>): Partial<Record<Api, ModelClient>> {
  const out: Partial<Record<Api, ModelClient>> = {};
  if (apis.has("openrouter")) {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) throw new Error("OPENROUTER_API_KEY is not set (see .env.example)");
    out.openrouter = new OpenRouterClient(key);
  }
  if (apis.has("mock")) out.mock = new MockClient();
  return out;
}

async function main() {
  const bank = loadBank(values.bank!);

  if (cmd === "init") {
    if (!values.config) throw new Error("init needs --config");
    const m = initRun({ runId: runId!, configPath: values.config, runsDir: values["runs-dir"]!, bank, keyPath: values.key!, repoRoot: REPO });
    console.log(`wrote ${join(runDir, "manifest.json")}: ${m.models.length} models, cap $${m.cost_cap_usd}, ${expandMatrix(bank, m).length} calls`);
    if (m.git_dirty) console.warn("warning: working tree has uncommitted changes; the manifest's git commit won't fully describe this run");
    return;
  }

  const manifest = loadManifest(runDir);
  const calls = expandMatrix(bank, manifest);
  const state = loadRunState(runDir, manifest.run_id);
  const pending = calls.filter((c) => !state.done.has(c.call_id)).length;
  const spent = [...state.responses, ...state.failures].reduce((s, r) => s + (r.cost_usd ?? 0), 0);

  console.log(`run ${manifest.run_id} (${manifest.purpose}), bank v${manifest.question_bank.version}, key v${manifest.key_version ?? "none"}`);
  console.log(`  ${calls.length} calls, ${calls.length - pending} done, ${pending} pending, ${state.failures.length} failure records`);
  console.log(`  spent $${spent.toFixed(4)} (reported costs) of cap $${manifest.cost_cap_usd}`);
  for (const m of manifest.models) {
    const n = calls.filter((c) => c.model === m.id).length;
    const d = state.responses.filter((r) => r.model === m.id).length;
    console.log(`  ${m.id.padEnd(24)} ${d}/${n}  via ${m.api}:${m.upstream_provider ?? "-"}  ${m.api_model}`);
  }
  if (cmd === "plan") return;
  if (cmd !== "run") throw new Error(`unknown command ${cmd}\n${USAGE}`);
  if (pending === 0) return console.log("nothing to do");

  if (!values.yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question(`send ${pending} calls, spending up to $${(manifest.cost_cap_usd - spent).toFixed(2)}? [y/N] `);
    rl.close();
    if (ans.trim().toLowerCase() !== "y") return console.log("aborted");
  }

  const ac = new AbortController();
  process.on("SIGINT", () => {
    if (ac.signal.aborted) process.exit(130);
    console.log("\nstopping: letting in-flight calls finish (Ctrl-C again to quit now)");
    ac.abort();
  });

  const summary = await executeRun({
    runDir,
    manifest,
    bank,
    clients: clients(new Set(manifest.models.map((m) => m.api))),
    signal: ac.signal,
    concurrencyOverride: values.concurrency ? Number(values.concurrency) : undefined,
  });
  console.log(JSON.stringify(summary, null, 2));
  if (summary.capReached) console.log("stopped: cost cap reached");
  if (summary.failed) console.log(`${summary.failed} calls failed; see failures.jsonl. Re-run to retry them.`);
}

main().catch((err) => {
  console.error(`error: ${(err as Error).message}`);
  process.exit(1);
});

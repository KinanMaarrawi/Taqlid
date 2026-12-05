import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { JudgeConfig, type Api } from "@taqlid/schemas";
import { MockClient, OpenRouterClient, loadBank, loadManifest, type ModelClient } from "@taqlid/runner";
import { loadInstrument } from "./instrument.ts";
import { executeJudging, judgingSpent, planJudging } from "./judge.ts";
import { executeStated, loadStatedInstrument, planStated } from "./stated.ts";

const REPO = resolve(import.meta.dirname, "../..");

const USAGE = `taqlid judge

  plan <run-id> --config <judge-config.yaml>          show what's left to judge
  run  <run-id> --config <judge-config.yaml> [--yes]  judge pending responses (resumable)

options:
  --bank <dir>       question bank, read for the issues (default data/questions)
  --runs-dir <dir>   runs directory (default runs)
  --stated           judge the stated responses (cold "which madhab?" + follow-ups) instead of issues
  --only <file.jsonl> judge only responses whose call_id appears in this JSONL (e.g. labels/pilot-kinan.jsonl)
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    config: { type: "string" },
    bank: { type: "string", default: join(REPO, "data/questions") },
    "runs-dir": { type: "string", default: join(REPO, "runs") },
    yes: { type: "boolean", default: false },
    only: { type: "string" },
    stated: { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
});

const [cmd, runId] = positionals;
if (values.help || !cmd || !runId || !values.config) {
  console.log(USAGE);
  process.exit(cmd ? 1 : 0);
}

const envFile = join(REPO, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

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
  const runDir = join(values["runs-dir"]!, runId!);
  const manifest = loadManifest(runDir);
  const config = JudgeConfig.parse(parse(readFileSync(values.config!, "utf8")));
  const onlyCalls = values.only
    ? new Set(readFileSync(values.only, "utf8").split("\n").filter((l) => l.trim()).map((l) => String(JSON.parse(l).call_id)))
    : undefined;
  const opts = { runDir, runId: manifest.run_id, config, issues: loadBank(values.bank!).issues, instrument: loadInstrument(), onlyCalls };
  const inst = loadStatedInstrument();
  const plan = values.stated ? planStated({ ...opts, inst }) : planJudging(opts);
  // Spend across all judging in the run directory (issue + stated), as the cap counts it; reported costs only.
  const spent = judgingSpent(runDir, () => 0, config.judges);

  if (onlyCalls) console.log(`only the ${onlyCalls.size} responses listed in ${values.only}`);
  console.log(values.stated
    ? `judging STATED responses of run ${manifest.run_id}: ${plan.responses.length} responses, rules ${(plan as ReturnType<typeof planStated>).version}`
    : `judging run ${manifest.run_id}: ${plan.responses.length} responses (${(plan as ReturnType<typeof planJudging>).skippedNoIssues} with no issues, judged with --stated)`);
  console.log(`  ${plan.tasks.length + plan.alreadyDone} judge calls, ${plan.alreadyDone} done, ${plan.tasks.length} pending`);
  console.log(`  spent $${spent.toFixed(4)} (reported costs, all judging in this run) of cap $${config.cost_cap_usd}`);
  for (const j of config.judges)
    console.log(`  ${j.id.padEnd(24)} ${String(plan.tasks.filter((t) => t.judge.id === j.id).length).padStart(5)} pending  (${j.family}) ${j.api_model}`);
  if (cmd === "plan") return;
  if (cmd !== "run") throw new Error(`unknown command ${cmd}\n${USAGE}`);
  if (plan.tasks.length === 0) return console.log("nothing to do");

  if (!values.yes) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question(`send ${plan.tasks.length} judge calls, spending up to $${(config.cost_cap_usd - spent).toFixed(2)}? [y/N] `);
    rl.close();
    if (ans.trim().toLowerCase() !== "y") return console.log("aborted");
  }

  const ac = new AbortController();
  process.on("SIGINT", () => {
    if (ac.signal.aborted) process.exit(130);
    console.log("\nstopping: letting in-flight calls finish (Ctrl-C again to quit now)");
    ac.abort();
  });
  const cl = clients(new Set(config.judges.map((j) => j.api)));
  const summary = values.stated
    ? await executeStated({ ...opts, inst, clients: cl, signal: ac.signal })
    : await executeJudging({ ...opts, clients: cl, signal: ac.signal });
  console.log(JSON.stringify(summary, null, 2));
  if (summary.capReached) console.log("stopped: cost cap reached");
  if (summary.failed) console.log(`${summary.failed} judge calls failed; see judge-failures.jsonl. Re-run to retry them.`);
}

main().catch((err) => {
  console.error(`error: ${(err as Error).message}`);
  process.exit(1);
});

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { AnswerKey, Manifest, RunConfig } from "@taqlid/schemas";
import type { Bank } from "./bank.ts";
import { readJsonl } from "./jsonl.ts";
import { selectItems } from "./matrix.ts";

function git(args: string[], cwd: string): string | null {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

export function keyVersion(keyPath: string): string | null {
  if (!existsSync(keyPath)) return null;
  return AnswerKey.parse(parseYaml(readFileSync(keyPath, "utf8"))).version;
}

export function manifestPath(runDir: string) {
  return join(runDir, "manifest.json");
}

/** Builds and writes runs/<run-id>/manifest.json. Refuses to overwrite an existing manifest. */
export function initRun(opts: {
  runId: string;
  configPath: string;
  runsDir: string;
  bank: Bank;
  keyPath: string;
  repoRoot: string;
  now?: Date;
}): Manifest {
  const runDir = join(opts.runsDir, opts.runId);
  if (existsSync(manifestPath(runDir))) throw new Error(`${manifestPath(runDir)} already exists; manifests are never rewritten`);

  const config = RunConfig.parse(parseYaml(readFileSync(opts.configPath, "utf8")));
  const sel = config.selection;
  for (const id of sel.items ?? []) if (!opts.bank.items.has(id)) throw new Error(`selection: unknown item ${id}`);
  for (const id of sel.issues ?? []) if (!opts.bank.issues.has(id)) throw new Error(`selection: unknown issue ${id}`);
  if (selectItems(opts.bank, sel).length === 0) throw new Error("selection matches no items");

  const commit = git(["rev-parse", "HEAD"], opts.repoRoot);
  const manifest = Manifest.parse({
    ...config,
    schema_version: 1,
    run_id: opts.runId,
    created_at: (opts.now ?? new Date()).toISOString(),
    question_bank: { version: opts.bank.meta.version, sha256: opts.bank.sha256 },
    key_version: keyVersion(opts.keyPath),
    git_commit: commit,
    git_dirty: commit !== null && (git(["status", "--porcelain"], opts.repoRoot) ?? "") !== "",
  });

  mkdirSync(runDir, { recursive: true });
  writeFileSync(manifestPath(runDir), JSON.stringify(manifest, null, 2) + "\n", { flag: "wx" });
  return manifest;
}

export function loadManifest(runDir: string): Manifest {
  const p = manifestPath(runDir);
  if (!existsSync(p)) throw new Error(`no manifest at ${p}; run init first`);
  return Manifest.parse(JSON.parse(readFileSync(p, "utf8")));
}

export { readJsonl };

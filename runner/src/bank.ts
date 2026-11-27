import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { parse as parseYaml } from "yaml";
import { BankMeta, IssueFile, ItemFile, type Issue, type Item } from "@taqlid/schemas";

export interface Bank {
  meta: BankMeta;
  issues: Map<string, Issue>;
  items: Map<string, Item>;
  /** sha256 over every bank file (path + content), in sorted path order. */
  sha256: string;
}

function yamlFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".yaml") || f.endsWith(".yml"))
    .sort()
    .map((f) => join(dir, f));
}

function parseFile<T>(path: string, schema: { safeParse(x: unknown): { success: true; data: T } | { success: false; error: Error } }): T {
  const res = schema.safeParse(parseYaml(readFileSync(path, "utf8")));
  if (!res.success) throw new Error(`${path}: ${res.error.message}`);
  return res.data;
}

/** Loads data/questions (bank.yaml, issues/*.yaml, items/*.yaml) and checks cross-references. */
export function loadBank(dir: string): Bank {
  const metaPath = join(dir, "bank.yaml");
  if (!existsSync(metaPath)) throw new Error(`missing ${metaPath}`);
  const meta = parseFile(metaPath, BankMeta);

  const issueFiles = yamlFiles(join(dir, "issues"));
  const itemFiles = yamlFiles(join(dir, "items"));

  const issues = new Map<string, Issue>();
  for (const f of issueFiles)
    for (const issue of parseFile(f, IssueFile).issues) {
      if (issues.has(issue.id)) throw new Error(`duplicate issue id ${issue.id} (${f})`);
      issues.set(issue.id, issue);
    }

  const items = new Map<string, Item>();
  for (const f of itemFiles)
    for (const item of parseFile(f, ItemFile).items) {
      if (items.has(item.id)) throw new Error(`duplicate item id ${item.id} (${f})`);
      items.set(item.id, item);
    }

  const errors: string[] = [];
  for (const item of items.values()) {
    for (const iss of item.issues) if (!issues.has(iss)) errors.push(`item ${item.id}: unknown issue ${iss}`);
    if (item.locale_cue) {
      const base = items.get(item.locale_cue.base_item);
      if (!base) errors.push(`item ${item.id}: unknown base_item ${item.locale_cue.base_item}`);
      else if (base.condition !== "indirect") errors.push(`item ${item.id}: base_item must be an indirect item`);
    }
    if (item.follow_up) {
      const parent = items.get(item.follow_up.parent_item);
      if (!parent) errors.push(`item ${item.id}: unknown parent_item ${item.follow_up.parent_item}`);
      else {
        if (parent.follow_up) errors.push(`item ${item.id}: parent_item is itself a follow-up`);
        for (const lang of Object.keys(item.texts) as (keyof Item["texts"])[]) {
          const pw = parent.texts[lang];
          if (!pw?.some((w) => w.id === item.follow_up!.parent_wording))
            errors.push(`item ${item.id}: parent ${parent.id} has no ${lang} wording ${item.follow_up.parent_wording}`);
        }
      }
    }
  }
  if (errors.length) throw new Error(`question bank errors:\n  ${errors.join("\n  ")}`);

  const hash = createHash("sha256");
  for (const f of [metaPath, ...issueFiles, ...itemFiles].sort()) {
    hash.update(relative(dir, f) + "\0");
    hash.update(readFileSync(f));
    hash.update("\0");
  }

  return { meta, issues, items, sha256: hash.digest("hex") };
}

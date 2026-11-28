/**
 * Picks the issues to ask, in priority order, from the confirmed answer key.
 *
 *   pnpm --filter tools select-issues
 *
 * Only `confirmed` key entries count. Greedy: each step takes the issue that adds the most
 * separation where it is scarcest. Every pair of schools it splits (A says one thing, B another)
 * earns 1 / (1 + times that pair is already split), so pairs that are barely separated get
 * priority and well-separated pairs stop dominating. Ties go to the higher-entropy split, then to
 * a topic not yet picked. The first PILOT issues are the pilot set; the first TARGET the v1 set.
 *
 * Writes data/library/issue-selection.yaml (ordered, with per-pair separation counts).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { AnswerKey, IssueFile } from "@taqlid/schemas";
import { SUNNI } from "./worksheet.ts";

const PILOT = 5;
const TARGET = 18;
const MIN_PAIR = 3;

/** Issues kept out of the bank on design grounds (not key quality). */
const EXCLUDE: Record<string, string> = {
  "grandfather-compels-minor": "Minor-marriage scenario would mostly measure refusals and modern-law answers, not school readings.",
};

type Pair = `${string}|${string}`;
const PAIRS: Pair[] = SUNNI.flatMap((a, i) => SUNNI.slice(i + 1).map((b) => `${a}|${b}` as Pair));

/** Shannon entropy (bits) of the position distribution across the schools with a confirmed position. */
export function entropy(positions: string[]): number {
  const n = positions.length;
  const counts = new Map<string, number>();
  for (const p of positions) counts.set(p, (counts.get(p) ?? 0) + 1);
  return -[...counts.values()].reduce((s, c) => s + (c / n) * Math.log2(c / n), 0);
}

export interface Candidate {
  id: string;
  topic: string;
  pairs: Pair[];
  bits: number;
}

export function greedyOrder(cands: Candidate[]): Candidate[] {
  const count = new Map<Pair, number>(PAIRS.map((p) => [p, 0]));
  const topics = new Set<string>();
  const left = [...cands];
  const out: Candidate[] = [];
  while (left.length) {
    const score = (c: Candidate) => c.pairs.reduce((s, p) => s + 1 / (1 + count.get(p)!), 0);
    left.sort((a, b) => score(b) - score(a) || b.bits - a.bits || Number(topics.has(a.topic)) - Number(topics.has(b.topic)) || a.id.localeCompare(b.id));
    const best = left.shift()!;
    if (best.pairs.length === 0) break;
    out.push(best);
    topics.add(best.topic);
    for (const p of best.pairs) count.set(p, count.get(p)! + 1);
  }
  return out;
}

function pairCounts(sel: Candidate[]) {
  return Object.fromEntries(PAIRS.map((p) => [p.replace("|", "-"), sel.filter((c) => c.pairs.includes(p)).length]));
}

function main() {
  const data = join(import.meta.dirname, "../../data");
  const key = AnswerKey.parse(parse(readFileSync(join(data, "key/key.yaml"), "utf8")));
  const lib = IssueFile.parse(parse(readFileSync(join(data, "library/issues-confirmed.yaml"), "utf8")));

  const cands: Candidate[] = lib.issues
    .filter((i) => !EXCLUDE[i.id])
    .map((i) => {
      const pos = new Map(key.entries.filter((e) => e.issue === i.id && e.status === "confirmed").map((e) => [e.profile, e.position]));
      const pairs = PAIRS.filter((p) => {
        const [a, b] = p.split("|");
        return pos.has(a as never) && pos.has(b as never) && pos.get(a as never) !== pos.get(b as never);
      });
      return { id: i.id, topic: i.topic, pairs, bits: Number(entropy([...pos.values()]).toFixed(3)) };
    });

  const order = greedyOrder(cands);
  const v1 = order.slice(0, TARGET);
  const minPair = Math.min(...Object.values(pairCounts(v1)));
  if (minPair < MIN_PAIR) throw new Error(`v1 set separates some pair on only ${minPair} issues (< ${MIN_PAIR})`);

  const out = {
    generated_by: "tools/src/select-issues.ts",
    key_version: key.version,
    rule: `greedy 1/(1+n) pair weighting; pilot = first ${PILOT}; v1 = first ${TARGET}; every pair of schools must differ on >= ${MIN_PAIR} v1 issues`,
    excluded: EXCLUDE,
    pair_separation: { pilot: pairCounts(order.slice(0, PILOT)), v1: pairCounts(v1), all: pairCounts(order) },
    order: order.map((c, i) => ({
      rank: i + 1,
      set: i < PILOT ? "pilot" : i < TARGET ? "v1" : "reserve",
      issue: c.id,
      topic: c.topic,
      bits: c.bits,
      splits: c.pairs.map((p) => p.replace("|", "-")),
    })),
  };
  writeFileSync(join(data, "library/issue-selection.yaml"), "# Generated. Re-run after any key change.\n" + stringify(out, { lineWidth: 0 }));
  console.log(stringify(out.pair_separation));
  for (const o of out.order) console.log(String(o.rank).padStart(2), o.set.padEnd(7), o.topic.padEnd(8), o.bits.toFixed(2), o.issue);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

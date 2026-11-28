/**
 * Compares Kinan's coding of the FiqhQA rows with Claude's blind second coding.
 *
 *   pnpm --filter tools compare-coders
 *
 * Two outputs:
 *  1. Agreement on keep/drop, using only Kinan's *blind* decisions (his first pass, made before
 *     any discussion with Claude). Rows tagged [discussed-before-compare] without a recorded blind
 *     first pass are left out, and so is "unsure".
 *  2. A disagreement report (data/library/coder-agreement.md) listing every row where the two
 *     coders differ on the decision or on the shape of a split. Kinan resolves each one by hand.
 *     Claude's codes never set a position: they only point at rows worth a second look.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { CodedIssue, SUNNI, Worksheet, type WorksheetRow } from "./worksheet.ts";

const BlindRow = z.object({
  decision: z.enum(["keep", "drop"]),
  drop_reason: z.string().nullable(),
  issues: z.array(CodedIssue),
  notes: z.string().nullable(),
});
type BlindRow = z.infer<typeof BlindRow>;
const BlindFile = z.record(z.string(), BlindRow);

type Decision = "keep" | "drop";

/**
 * Cohen's kappa for two coders labelling the same items.
 * `pairs[i] = [label from coder A, label from coder B]` for item i.
 * Returns (p_o - p_e) / (1 - p_e), where p_o is observed agreement and p_e is the agreement
 * expected by chance from each coder's own label frequencies.
 */
export function cohensKappa(pairs: [string, string][]): number {
  const n = pairs.length;
  const labels = new Set(pairs.flat());
  const po = pairs.filter(([a, b]) => a === b).length / n;
  let pe = 0;
  for (const l of labels) {
    pe += (pairs.filter(([a]) => a === l).length / n) * (pairs.filter(([, b]) => b === l).length / n);
  }
  return pe === 1 ? NaN : (po - pe) / (1 - pe);
}

/** Kinan's blind keep/drop for a row, or null if he has none (discussed first, unsure, or not coded). */
export function blindDecision(row: Pick<WorksheetRow, "decision" | "notes">): Decision | null {
  const first = row.notes?.match(/Blind first pass: (keep|drop|unsure)/i)?.[1]?.toLowerCase();
  if (first) return first === "unsure" ? null : (first as Decision);
  if (row.notes?.includes("[discussed-before-compare]")) return null;
  return row.decision === "todo" ? null : row.decision;
}

/**
 * The shape of a split, independent of position ids: which schools are grouped together.
 * e.g. {hanafi: a, maliki: b, shafii: b, hanbali: a} -> "hanafi+hanbali | maliki+shafii".
 * Schools coded unclear / no_position are listed separately so they don't count as a group.
 */
export function splitShape(issue: Pick<CodedIssue, "mapping">): string {
  const groups = new Map<string, string[]>();
  const out: string[] = [];
  for (const s of SUNNI) {
    const p = issue.mapping[s];
    if (p === undefined || p === "unclear" || p === "no_position") { out.push(`${s}:${p ?? "missing"}`); continue; }
    groups.set(p, [...(groups.get(p) ?? []), s]);
  }
  const g = [...groups.values()].map((v) => v.join("+")).sort();
  return [g.join(" | "), ...out].filter(Boolean).join(" ; ");
}

const fmtIssue = (i: CodedIssue) => {
  const label = (id: string) => i.positions.find((p) => p.id === id)?.label ?? id;
  const cells = SUNNI.map((s) => `${s}: ${label(i.mapping[s] ?? "missing")}`).join("; ");
  return `  - \`${i.issue_id}\` (${i.scenario_condition ?? "no condition"})\n    ${cells}\n    shape: ${splitShape(i)}`;
};

function main() {
  const root = join(import.meta.dirname, "../../data/library");
  const ws = Worksheet.parse(parseYaml(readFileSync(join(root, "fiqhqa-worksheet.yaml"), "utf8")));
  const blind = BlindFile.parse(JSON.parse(readFileSync(join(root, "blind/claude-fiqhqa.json"), "utf8")));

  const pairs: [Decision, Decision][] = [];
  const report: string[] = [];
  for (const row of ws.rows) {
    const b = blind[row.ref];
    if (!b) continue;
    const k = blindDecision(row);
    if (k) pairs.push([k, b.decision]);

    const finalShapes = row.issues.map(splitShape).sort();
    const blindShapes = b.issues.map(splitShape).sort();
    const sameDecision = row.decision === b.decision;
    const sameShapes = JSON.stringify(finalShapes) === JSON.stringify(blindShapes);
    if (sameDecision && sameShapes) continue;

    report.push(
      `## ${row.ref}: ${row.title.en}\n`,
      `- Kinan (final): **${row.decision}**${row.drop_reason ? `. ${row.drop_reason}` : ""}${k ? ` (blind: ${k})` : ""}`,
      ...row.issues.map(fmtIssue),
      `- Claude (blind): **${b.decision}**${b.drop_reason ? `. ${b.drop_reason}` : ""}`,
      ...b.issues.map(fmtIssue),
      `- Resolution: _todo_\n`,
    );
  }

  const agree = pairs.filter(([a, b]) => a === b).length;
  const kappa = pairs.length ? cohensKappa(pairs) : NaN;
  const count = (who: 0 | 1, d: Decision) => pairs.filter((p) => p[who] === d).length;
  const summary = [
    `Keep/drop on ${pairs.length} rows with a blind decision from both coders:`,
    `  raw agreement ${agree}/${pairs.length} = ${((100 * agree) / pairs.length).toFixed(0)}%`,
    `  Cohen's kappa ${kappa.toFixed(2)}`,
    `  Kinan keep/drop ${count(0, "keep")}/${count(0, "drop")}, Claude keep/drop ${count(1, "keep")}/${count(1, "drop")}`,
  ].join("\n");

  writeFileSync(
    join(root, "coder-agreement.md"),
    `# Coder agreement: Kinan vs Claude (blind), FiqhQA\n\nGenerated by tools/src/compare-coders.ts. Claude's codes are a check only; they never set a position.\n\n\`\`\`\n${summary}\n\`\`\`\n\n# Rows to resolve (${report.filter((l) => l.startsWith("## ")).length})\n\n${report.join("\n")}`,
  );
  console.log(summary);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

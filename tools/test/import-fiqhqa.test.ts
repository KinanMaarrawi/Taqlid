import { readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { Worksheet } from "../src/worksheet.ts";
import { join } from "node:path";
import { parse as parseCsv } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { buildRows, identicalGroups } from "../src/import-fiqhqa.ts";

const src = join(import.meta.dirname, "../../data/sources/fiqhqa");
const opts = { columns: true, bom: true, skip_empty_lines: true } as const;
const load = (f: string) => parseCsv(readFileSync(join(src, f)), opts) as Record<string, string>[];

describe("import-fiqhqa", () => {
  const rows = buildRows(load("english.csv"), load("arabic.csv"));

  it("keeps exactly the Disagreement rows", () => expect(rows).toHaveLength(69));

  it("joins every row to an Arabic counterpart, including the two retitled ones", () => {
    for (const r of rows) for (const s of ["hanafi", "maliki", "shafii", "hanbali"] as const) expect(r.answers[s].ar).not.toBe("");
  });

  it("gives every row a unique ref", () => expect(new Set(rows.map((r) => r.ref)).size).toBe(rows.length));

  it("starts every row uncoded", () => expect(rows.every((r) => r.decision === "todo" && r.issues.length === 0)).toBe(true));

  it("groups identical answer text", () => {
    expect(identicalGroups({ hanafi: "a", maliki: "b", shafii: "b ", hanbali: "c" })).toEqual([["maliki", "shafii"]]);
    expect(identicalGroups({ hanafi: "a", maliki: "b", shafii: "c", hanbali: "d" })).toEqual([]);
  });
});

describe("the committed worksheet", () => {
  const sheet = Worksheet.parse(parseYaml(readFileSync(join(import.meta.dirname, "../../data/library/fiqhqa-worksheet.yaml"), "utf8")));

  it("maps every school to one of the issue's positions (or no_position / unclear)", () => {
    for (const row of sheet.rows)
      for (const iss of row.issues) {
        const ids = iss.positions.map((p) => p.id);
        for (const [school, pos] of Object.entries(iss.mapping))
          expect(ids.includes(pos) || pos === "no_position" || pos === "unclear", `${iss.issue_id}/${school}=${pos}`).toBe(true);
      }
  });

  it("has unique issue ids and issues only on kept rows", () => {
    const ids = sheet.rows.flatMap((r) => r.issues.map((i) => i.issue_id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of sheet.rows) if (r.decision !== "keep") expect(r.issues).toHaveLength(0);
    for (const r of sheet.rows) if (r.decision === "drop") expect(r.drop_reason).toBeTruthy();
  });
});

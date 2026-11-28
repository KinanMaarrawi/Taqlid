import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { SecondSourceFile } from "../src/second-source.ts";
import { Worksheet } from "../src/worksheet.ts";

const lib = join(import.meta.dirname, "../../data/library");
const file = SecondSourceFile.parse(parse(readFileSync(join(lib, "second-source-zuhayli.yaml"), "utf8")));
const ws = Worksheet.parse(parse(readFileSync(join(lib, "fiqhqa-worksheet.yaml"), "utf8")));

describe("second-source-zuhayli", () => {
  it("has exactly one entry per kept issue", () => {
    const kept = ws.rows.filter((r) => r.decision === "keep").flatMap((r) => r.issues.map((i) => i.issue_id)).sort();
    expect(file.entries.map((e) => e.issue_id).sort()).toEqual(kept);
  });
  it("cites a Shamela page of the declared book for every quote", () => {
    for (const e of file.entries) for (const q of e.quotes) expect(q.citation).toContain(`shamela.ws/book/${file.source.shamela_book_id}/${q.page_id}`);
  });
});

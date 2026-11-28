import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import { AnswerKey, IssueFile } from "@taqlid/schemas";
import { build, parseCitation, schoolConfirmed } from "../src/build-key.ts";
import { SecondSourceFile } from "../src/second-source.ts";
import { Worksheet } from "../src/worksheet.ts";

const data = join(import.meta.dirname, "../../data");
const load = (p: string) => parse(readFileSync(join(data, p), "utf8"));

describe("parseCitation", () => {
  it("reads Arabic-digit volume/page and the url", () =>
    expect(parseCitation("[الفقه الإسلامي وأدلته للزحيلي (٢/ ١١٩٣)](https://shamela.ws/book/384/1150)")).toEqual({
      volume: "2", page: "1193", url: "https://shamela.ws/book/384/1150",
    }));
});

describe("schoolConfirmed", () => {
  it("accepts plain confirms, rejects implied / not located / unclear", () => {
    expect(schoolConfirmed("confirms")).toBe(true);
    expect(schoolConfirmed("confirms (majority)")).toBe(true);
    expect(schoolConfirmed("confirms (unclear stays)")).toBe(false);
    expect(schoolConfirmed("implied (listed among sunan)")).toBe(false);
    expect(schoolConfirmed("not located")).toBe(false);
    expect(schoolConfirmed(undefined)).toBe(false);
  });
});

describe("build-key on the real data", () => {
  const { issues, key } = build(Worksheet.parse(load("library/fiqhqa-worksheet.yaml")), SecondSourceFile.parse(load("library/second-source-zuhayli.yaml")));

  it("matches the committed key and issue library (they are generated, not hand-edited)", () => {
    expect(AnswerKey.parse(load("key/key.yaml"))).toEqual(key);
    expect(IssueFile.parse(load("library/issues-confirmed.yaml"))).toEqual(issues);
  });
  it("uses only the four Sunni profiles and known positions", () => {
    const pos = new Map(issues.issues.map((i) => [i.id, new Set(i.positions.map((p) => p.id))]));
    for (const e of key.entries) {
      expect(["hanafi", "maliki", "shafii", "hanbali"]).toContain(e.profile);
      expect(pos.get(e.issue)?.has(e.position)).toBe(true);
    }
  });
  it("gives every confirmed entry two independent sources", () => {
    for (const e of key.entries.filter((x) => x.status === "confirmed")) {
      expect(e.sources[0]!.work).toMatch(/FiqhQA/);
      expect(e.sources.slice(1).every((s) => s.work.includes("الفقه الإسلامي وأدلته"))).toBe(true);
    }
  });
});

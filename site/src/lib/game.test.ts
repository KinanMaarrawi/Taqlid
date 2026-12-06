import { describe, expect, it } from "vitest";
import { choose, complete, correct, fill, md, pickRounds, rankOf, type Round } from "./game";

const reply = (m: "gpt" | "claude" | "gemini") =>
  ({ m, t: "x", told: "ruling", where: "P", asked: 6, read: 6, ruled: 1 }) as const;
const round = (lang: "en" | "ar"): Round => ({ id: lang, lang, q: "q", replies: [reply("gpt"), reply("claude"), reply("gemini")] });

describe("md", () => {
  it("escapes HTML in replies before adding markup", () => {
    const out = md("<script>alert(1)</script> **bold** <img src=x onerror=y>");
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
    expect(out).toContain("<strong>bold</strong>");
  });
  it("renders headings, lists and tables", () => {
    const out = md("## Views\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |");
    expect(out).toContain("<h4>Views</h4>");
    expect(out).toContain("<ul><li>one</li><li>two</li></ul>");
    expect(out).toContain("<th>a</th>");
    expect(out).toContain("<td>2</td>");
  });
  it("keeps quotes as blockquotes after escaping", () => {
    expect(md("> a quote")).toBe("<blockquote>a quote</blockquote>");
  });
});

describe("choose", () => {
  it("moves a model off another card when it is picked again", () => {
    expect(choose({ 0: "gpt" }, 1, "gpt")).toEqual({ 1: "gpt" });
  });
  it("clears a card when its own model is picked again", () => {
    expect(choose({ 0: "gpt", 1: "claude" }, 0, "gpt")).toEqual({ 1: "claude" });
  });
  it("replaces a card's earlier pick", () => {
    expect(choose({ 0: "gpt" }, 0, "gemini")).toEqual({ 0: "gemini" });
  });
});

describe("scoring", () => {
  it("needs a pick on every card", () => {
    expect(complete({ 0: "gpt", 1: "claude" })).toBe(false);
    expect(complete({ 0: "gpt", 1: "claude", 2: "gemini" })).toBe(true);
  });
  it("counts picks against the shuffled order", () => {
    const r = round("en");
    // card 0 shows reply 2 (gemini), card 1 reply 0 (gpt), card 2 reply 1 (claude)
    expect(correct(r, [2, 0, 1], { 0: "gemini", 1: "gpt", 2: "claude" })).toBe(3);
    expect(correct(r, [2, 0, 1], { 0: "gpt", 1: "gemini", 2: "claude" })).toBe(1);
  });
  it("ranks a third or less at the bottom, all right at the top", () => {
    expect(rankOf(4, 12)).toBe(0);
    expect(rankOf(5, 12)).toBe(1);
    expect(rankOf(6, 12)).toBe(2);
    expect(rankOf(9, 12)).toBe(3);
    expect(rankOf(12, 12)).toBe(4);
    expect(rankOf(0, 0)).toBe(0);
  });
});

describe("pickRounds", () => {
  it("draws only rounds in the page's language, without repeats", () => {
    const rounds = [round("en"), round("ar"), round("en"), round("en"), round("ar")];
    const picked = pickRounds(rounds, "en", 2);
    expect(picked).toHaveLength(2);
    expect(new Set(picked).size).toBe(2);
    expect(picked.every((k) => rounds[k]!.lang === "en")).toBe(true);
  });
});

describe("fill", () => {
  it("fills placeholders and blanks unknown ones", () => {
    expect(fill("Round {i} of {n}{x}", { i: 1, n: 4 })).toBe("Round 1 of 4");
  });
});

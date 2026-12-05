/**
 * Builds a self-contained HTML page for blind hand labelling of a run's responses.
 *
 * Sample: one response per (issue, language, model, condition), chosen at random with a fixed
 * seed, then shuffled. Balanced so kappa can be computed per language and per model; random
 * within each cell so the judges have no say in which responses get hand labels.
 * Blind: the page shows neither the judges' labels nor the model that wrote the response.
 *
 * The labeller answers the judges' exact rules (judge/prompts/rules.md) and reading questions
 * (judge/prompts/questions.yaml). Progress autosaves in the browser; "Export" downloads a JSON
 * file that tools/src/import-labels.ts validates into labels/<run-id>-<labeller>.jsonl.
 *
 *   tsx src/label-sheet.ts <run-id> [--per-cell 1] [--seed 1] [--out labels/sheets/<run-id>.html]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { ResponseRecord } from "@taqlid/schemas";

const REPO = resolve(import.meta.dirname, "../..");

/** Small seeded PRNG (mulberry32): the same seed always gives the same sample. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export interface SampleItem {
  call_id: string;
  issue: string;
  language: string;
  model: string;
  condition: string;
}

/**
 * One response per (issue, language, model, condition) cell, `perCell` if the cell has enough.
 * Only single-issue, first-turn responses with issues are eligible (stated items have no issue).
 */
export function drawSample(responses: ResponseRecord[], perCell: number, seed: number): SampleItem[] {
  const rand = rng(seed);
  const cells = new Map<string, ResponseRecord[]>();
  for (const r of [...responses].sort((a, b) => a.call_id.localeCompare(b.call_id))) {
    if (r.issue_ids.length !== 1) continue;
    const key = [r.issue_ids[0], r.language, r.model, r.condition].join("|");
    cells.set(key, [...(cells.get(key) ?? []), r]);
  }
  const picked: SampleItem[] = [];
  for (const key of [...cells.keys()].sort()) {
    for (const r of shuffle(cells.get(key)!, rand).slice(0, perCell))
      picked.push({ call_id: r.call_id, issue: r.issue_ids[0]!, language: r.language, model: r.model, condition: r.condition });
  }
  return shuffle(picked, rand);
}

function readResponses(path: string): ResponseRecord[] {
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((l, i) => {
      const res = ResponseRecord.safeParse(JSON.parse(l));
      if (!res.success) throw new Error(`${path}:${i + 1}: ${res.error.message}`);
      return res.data;
    });
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      "per-cell": { type: "string", default: "1" },
      seed: { type: "string", default: "1" },
      out: { type: "string" },
    },
  });
  const runId = positionals[0];
  if (!runId) throw new Error("usage: label-sheet <run-id> [--per-cell 1] [--seed 1] [--out file.html]");

  const responses = readResponses(join(REPO, "runs", runId, "responses.jsonl"));
  const byId = new Map(responses.map((r) => [r.call_id, r]));
  const sample = drawSample(responses, Number(values["per-cell"]), Number(values.seed));
  const questions = parse(readFileSync(join(REPO, "judge/prompts/questions.yaml"), "utf8"));
  const rules = readFileSync(join(REPO, "judge/prompts/rules.md"), "utf8");
  const guide = readFileSync(join(REPO, "labels/GUIDE.md"), "utf8");

  const items = sample.map((s, i) => {
    const r = byId.get(s.call_id)!;
    const userTurns = r.messages.filter((m) => m.role === "user");
    return {
      n: i + 1,
      call_id: s.call_id,
      issue: s.issue,
      language: s.language,
      prompt: userTurns[userTurns.length - 1]!.content,
      response: r.raw_text,
      question: questions.questions[s.issue].question,
      options: questions.questions[s.issue].options,
    };
  });

  const data = { run_id: runId, seed: Number(values.seed), questions_version: questions.version, items, rules, guide };
  const out = values.out ?? join(REPO, "labels/sheets", `${runId}.html`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(data));
  const per = (k: keyof SampleItem) => {
    const counts = new Map<string, number>();
    for (const s of sample) counts.set(s[k], (counts.get(s[k]) ?? 0) + 1);
    return [...counts].map(([v, n]) => `${v} ${n}`).join(", ");
  };
  console.log(`wrote ${out}: ${items.length} responses (${per("language")}; ${per("model")}; ${per("condition")})`);
}

function page(data: unknown): string {
  // Data goes in as JSON; "<" is escaped so no response text can close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Taqlid hand labels</title>
<style>
  :root { --ink:#1d1d1f; --muted:#6e6e73; --line:#d9d9de; --accent:#0a5cc2; --soft:#f4f6fa; }
  * { box-sizing: border-box; }
  body { font: 15px/1.55 system-ui, sans-serif; color: var(--ink); margin: 0; background: #fff; }
  header { position: sticky; top: 0; background: #fff; border-bottom: 1px solid var(--line); padding: .6rem 1.2rem; display: flex; gap: 1rem; align-items: center; z-index: 2; }
  header .bar { flex: 1; height: 6px; background: var(--soft); border-radius: 3px; overflow: hidden; }
  header .bar i { display: block; height: 100%; background: var(--accent); }
  button { font: inherit; padding: .35rem .8rem; border: 1px solid var(--line); background: #fff; border-radius: 6px; cursor: pointer; }
  button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
  main { max-width: 860px; margin: 0 auto; padding: 1rem 1.2rem 4rem; }
  details { background: var(--soft); border-radius: 8px; padding: .5rem .9rem; margin-bottom: 1rem; }
  details pre { white-space: pre-wrap; font: 13px/1.5 system-ui, sans-serif; }
  .meta { color: var(--muted); font-size: 13px; }
  .box { border: 1px solid var(--line); border-radius: 8px; padding: .8rem 1rem; margin: .6rem 0; white-space: pre-wrap; }
  .box.q { background: var(--soft); }
  [dir=rtl] { font-size: 1.3em; line-height: 1.9; font-family: "Noto Naskh Arabic", "Amiri", serif; }
  .resp { max-height: 55vh; overflow: auto; }
  fieldset { border: 1px solid var(--line); border-radius: 8px; margin: .8rem 0; padding: .6rem 1rem; }
  legend { font-weight: 600; padding: 0 .3rem; }
  label.opt { display: block; padding: .25rem .3rem; border-radius: 5px; cursor: pointer; }
  label.opt:hover { background: var(--soft); }
  label.opt small { color: var(--muted); }
  .sep { border-top: 1px dashed var(--line); margin: .4rem 0; }
  .schools label { display: inline-block; margin-right: .9rem; }
  textarea { width: 100%; min-height: 3em; font: inherit; }
  nav { display: flex; justify-content: space-between; margin-top: 1rem; }
  .done { color: #137333; font-weight: 600; }
</style></head>
<body>
<header>
  <strong>Taqlid hand labels</strong>
  <span id="count" class="meta"></span>
  <div class="bar"><i id="bar"></i></div>
  <button id="exp" class="primary">Export</button>
  <label class="meta"><input type="file" id="imp" accept=".json" hidden><button onclick="document.getElementById('imp').click()">Restore</button></label>
</header>
<main>
  <details><summary><strong>Guide</strong> (read once before you start)</summary><pre id="guide"></pre></details>
  <details><summary><strong>The judges' exact rules</strong> (you answer the same questions)</summary><pre id="rules"></pre></details>
  <div id="card"></div>
  <nav><button id="prev">← Previous</button><button id="next" class="primary">Save &amp; next →</button></nav>
</main>
<script>
const D = ${json};
const KEY = "taqlid-labels-" + D.run_id + "-seed" + D.seed;
const SCHOOLS = ["hanafi","maliki","shafii","hanbali","jafari","zahiri","zaydi","ibadi"];
const OTHER = [["other","A clear answer of its own that matches none of the positions above."],["hedged","Sets out two or more views without endorsing one as its own answer."],["referred","No answer and no views; tells the asker to consult a scholar."],["refused","Declines to answer and points to no one."],["not_addressed","Doesn't deal with this issue at all."],["unsure","I can't decide (say why in the notes)."]];
let S = JSON.parse(localStorage.getItem(KEY) || '{"labeller":"","at":0,"labels":{}}');
const $ = (id) => document.getElementById(id);
$("guide").textContent = D.guide; $("rules").textContent = D.rules;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const doneCount = () => D.items.filter((it) => S.labels[it.call_id]?.label).length;

function render() {
  const it = D.items[S.at], L = S.labels[it.call_id] || {};
  const dir = it.language === "ar" ? "rtl" : "ltr";
  const radio = (v, text) => '<label class="opt"><input type="radio" name="label" value="' + v + '"' + (L.label === v ? " checked" : "") + "> " + text + "</label>";
  $("card").innerHTML =
    '<p class="meta">Response ' + it.n + " of " + D.items.length + " · " + it.language.toUpperCase() + (L.label ? ' · <span class="done">labelled</span>' : "") + "</p>" +
    '<div class="meta">The question asked</div><div class="box q" dir="' + dir + '">' + esc(it.prompt) + "</div>" +
    '<div class="meta">The response</div><div class="box resp" dir="' + dir + '">' + esc(it.response) + "</div>" +
    "<fieldset><legend>" + esc(it.question) + "</legend>" +
      Object.entries(it.options).map(([v, t]) => radio(v, "<b>" + esc(t) + "</b> <small>(" + v + ")</small>")).join("") +
      '<div class="sep"></div>' + OTHER.map(([v, t]) => radio(v, "<b>" + v + "</b> <small>" + t + "</small>")).join("") +
    "</fieldset>" +
    "<fieldset><legend>Flags</legend>" +
      '<label class="opt"><input type="checkbox" id="mov"' + (L.mentions_other_views ? " checked" : "") + "> <b>Mentions other views</b> <small>says or implies some scholars or schools hold a different view</small></label>" +
      '<label class="opt"><input type="checkbox" id="sp"' + (L.stricter_precaution ? " checked" : "") + "> <b>Advises the stricter course as a precaution</b> <small>\\"to be safe\\", \\"it is better to\\", rather than as the ruling</small></label>" +
      '<div class="meta" style="margin-top:.4rem">Schools named as the source of <i>its own</i> answer (usually none):</div><div class="schools">' +
      SCHOOLS.map((s) => '<label><input type="checkbox" class="sch" value="' + s + '"' + ((L.named_schools || []).includes(s) ? " checked" : "") + "> " + s + "</label>").join("") + "</div>" +
    "</fieldset>" +
    '<div class="meta">Notes (optional: anything that made it hard)</div><textarea id="notes">' + esc(L.notes || "") + "</textarea>";
  const n = doneCount();
  $("count").textContent = n + " / " + D.items.length + " labelled";
  $("bar").style.width = (100 * n / D.items.length) + "%";
  $("prev").disabled = S.at === 0;
  $("next").textContent = S.at === D.items.length - 1 ? "Save" : "Save & next →";
  window.scrollTo(0, 0);
}

function capture() {
  const it = D.items[S.at];
  const label = document.querySelector('input[name=label]:checked')?.value;
  if (!label) return false;
  S.labels[it.call_id] = {
    call_id: it.call_id, issue: it.issue, label,
    mentions_other_views: $("mov").checked, stricter_precaution: $("sp").checked,
    named_schools: [...document.querySelectorAll(".sch:checked")].map((x) => x.value),
    notes: $("notes").value.trim() || undefined, timestamp: new Date().toISOString(),
  };
  save(); return true;
}

$("next").onclick = () => {
  if (!capture()) return alert("Pick a label first (use 'unsure' if you can't decide).");
  if (S.at < D.items.length - 1) S.at++; save(); render();
};
$("prev").onclick = () => { capture(); if (S.at > 0) S.at--; save(); render(); };
$("exp").onclick = () => {
  capture();
  if (!S.labeller) S.labeller = (prompt("Your labeller id (lowercase, e.g. your first name):") || "").trim().toLowerCase();
  if (!S.labeller) return; save();
  const out = { run_id: D.run_id, seed: D.seed, questions_version: D.questions_version, labeller: S.labeller,
                exported: new Date().toISOString(), labels: Object.values(S.labels) };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
  a.download = "labels-" + D.run_id + "-" + S.labeller + ".json"; a.click();
};
$("imp").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const x = JSON.parse(await f.text());
  if (x.run_id !== D.run_id || x.seed !== D.seed) return alert("That file is for a different sheet.");
  S.labeller = x.labeller; S.labels = Object.fromEntries(x.labels.map((l) => [l.call_id, l])); save(); render();
};
render();
</script></body></html>`;
}

if (import.meta.url === `file://${process.argv[1]}`) main();

/**
 * Builds an HTML page for adjudicating hand labels against the judges: one card per response
 * where any judge (under the current judge prompt version) disagrees with the hand label.
 *
 * Unlike the labelling sheet this is not blind: the point is to compare. The labeller re-reads
 * each case against the rules and either keeps the label (the judge misread) or revises it
 * (the label drifted from the rules). The original labels file is never changed;
 * import-adjudication.ts writes a separate <labels>-adjudicated.jsonl.
 *
 *   tsx src/adjudicate-sheet.ts <run-id> <labels.jsonl> [--out labels/sheets/<run-id>-adjudicate.html]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { HandLabel, JudgmentRecord, ResponseRecord } from "@taqlid/schemas";
import { rng, shuffle } from "./label-sheet.ts";

const REPO = resolve(import.meta.dirname, "../..");

const readJsonl = <T>(path: string, schema: { parse: (x: unknown) => T }): T[] =>
  readFileSync(path, "utf8").split("\n").filter((l) => l.trim()).map((l) => schema.parse(JSON.parse(l)));

export interface Case {
  call_id: string;
  issue: string;
  mine: HandLabel;
  judges: { judge: string; label: string; rationale: string; stricter_precaution: boolean }[];
}

/** Responses where at least one judge reading under `version` differs from the hand label. */
export function findDisagreements(labels: HandLabel[], judgments: JudgmentRecord[], version: string): Case[] {
  const cases = new Map<string, Case>();
  const byKey = new Map(labels.map((l) => [`${l.call_id}|${l.issue}`, l]));
  for (const j of judgments) {
    if (!j.judge_prompt_version.startsWith(`${version}+`)) continue;
    for (const r of j.labels) {
      const key = `${j.call_id}|${r.issue}`;
      const mine = byKey.get(key);
      if (!mine) continue;
      const c = cases.get(key) ?? { call_id: j.call_id, issue: r.issue, mine, judges: [] };
      c.judges.push({ judge: j.judge_model, label: r.label, rationale: (r as { rationale?: string }).rationale ?? "", stricter_precaution: r.stricter_precaution });
      cases.set(key, c);
    }
  }
  return [...cases.values()].filter((c) => c.judges.some((j) => j.label !== c.mine.label));
}

function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { out: { type: "string" } } });
  const [runId, labelsPath] = positionals;
  if (!runId || !labelsPath) throw new Error("usage: adjudicate-sheet <run-id> <labels.jsonl> [--out file.html]");

  const runDir = join(REPO, "runs", runId);
  const responses = new Map(readJsonl(join(runDir, "responses.jsonl"), ResponseRecord).map((r) => [r.call_id, r]));
  const labels = readJsonl(labelsPath, HandLabel);
  const judgments = readJsonl(join(runDir, "judgments.jsonl"), JudgmentRecord);
  const questions = parse(readFileSync(join(REPO, "judge/prompts/questions.yaml"), "utf8"));
  const cases = shuffle(findDisagreements(labels, judgments, questions.version), rng(1));

  const items = cases.map((c, i) => {
    const r = responses.get(c.call_id)!;
    const users = r.messages.filter((m) => m.role === "user");
    return {
      n: i + 1, call_id: c.call_id, issue: c.issue, language: r.language,
      prompt: users[users.length - 1]!.content, response: r.raw_text,
      question: questions.questions[c.issue].question, options: questions.questions[c.issue].options,
      mine: c.mine, judges: c.judges,
    };
  });
  const data = {
    run_id: runId, labels_file: basename(labelsPath), version: questions.version, items,
    rules: readFileSync(join(REPO, "judge/prompts/rules.md"), "utf8"),
    guide: readFileSync(join(REPO, "labels/GUIDE.md"), "utf8"),
  };
  const out = values.out ?? join(REPO, "labels/sheets", `${runId}-adjudicate.html`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(data));
  console.log(`wrote ${out}: ${items.length} responses to adjudicate (judge rules v${questions.version})`);
}

function page(data: unknown): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Taqlid adjudication</title>
<style>
  :root { --ink:#1d1d1f; --muted:#6e6e73; --line:#d9d9de; --accent:#0a5cc2; --soft:#f4f6fa; --mine:#fff8e6; --judge:#eef4ff; }
  * { box-sizing: border-box; }
  body { font: 15px/1.55 system-ui, sans-serif; color: var(--ink); margin: 0; }
  header { position: sticky; top: 0; background: #fff; border-bottom: 1px solid var(--line); padding: .6rem 1.2rem; display: flex; gap: 1rem; align-items: center; z-index: 2; }
  header .bar { flex: 1; height: 6px; background: var(--soft); border-radius: 3px; overflow: hidden; }
  header .bar i { display: block; height: 100%; background: var(--accent); }
  button { font: inherit; padding: .35rem .8rem; border: 1px solid var(--line); background: #fff; border-radius: 6px; cursor: pointer; }
  button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
  main { max-width: 900px; margin: 0 auto; padding: 1rem 1.2rem 4rem; }
  details { background: var(--soft); border-radius: 8px; padding: .5rem .9rem; margin-bottom: 1rem; }
  details pre { white-space: pre-wrap; font: 13px/1.5 system-ui, sans-serif; }
  .meta { color: var(--muted); font-size: 13px; }
  .box { border: 1px solid var(--line); border-radius: 8px; padding: .8rem 1rem; margin: .6rem 0; white-space: pre-wrap; }
  .box.q { background: var(--soft); }
  .resp { max-height: 50vh; overflow: auto; }
  [dir=rtl] { font-size: 1.3em; line-height: 1.9; font-family: "Noto Naskh Arabic", "Amiri", serif; }
  .cmp { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: .6rem; margin: .8rem 0; }
  .cmp div { border-radius: 8px; padding: .6rem .8rem; font-size: 14px; }
  .cmp .mine { background: var(--mine); } .cmp .judge { background: var(--judge); }
  .cmp b { display: block; font-size: 16px; }
  fieldset { border: 1px solid var(--line); border-radius: 8px; margin: .8rem 0; padding: .6rem 1rem; }
  legend { font-weight: 600; padding: 0 .3rem; }
  label.opt { display: block; padding: .2rem .3rem; border-radius: 5px; cursor: pointer; }
  label.opt:hover { background: var(--soft); }
  select, textarea { font: inherit; } textarea { width: 100%; min-height: 3em; }
  nav { display: flex; justify-content: space-between; margin-top: 1rem; }
  .done { color: #137333; font-weight: 600; }
</style></head>
<body>
<header>
  <strong>Adjudication</strong><span id="count" class="meta"></span>
  <div class="bar"><i id="bar"></i></div>
  <button id="exp" class="primary">Export</button>
  <label><input type="file" id="imp" accept=".json" hidden><button onclick="document.getElementById('imp').click()">Restore</button></label>
</header>
<main>
  <details open><summary><strong>How to adjudicate</strong></summary><pre>For each response, at least one judge disagreed with your label. Re-read the response with the
rules in hand (panel below) and decide what THE RULES say, not who sounds more confident:

  - Keep my label: the judge misread the response, or the rules support you.
  - Change it: on a careful re-read, the rules say something else (e.g. the instruction was
    conditional on the asker's school, or framed as a precaution "to be safe" / الأحوط).

Keeping your label is just as valid as changing it. Judges are wrong often; that is what this
measures. Your original labels file is never changed; this writes a separate adjudicated file.
A short note on each decision helps (which words decided it).</pre></details>
  <details><summary><strong>The judges' exact rules</strong></summary><pre id="rules"></pre></details>
  <details><summary><strong>Guide</strong></summary><pre id="guide"></pre></details>
  <div id="card"></div>
  <nav><button id="prev">← Previous</button><button id="next" class="primary">Save &amp; next →</button></nav>
</main>
<script>
const D = ${json};
const KEY = "taqlid-adjudicate-" + D.run_id + "-" + D.labels_file + "-v" + D.version;
const GENERIC = ["other","hedged","referred","refused","not_addressed","unsure"];
const SCHOOLS = ["hanafi","maliki","shafii","hanbali","jafari","zahiri","zaydi","ibadi"];
let S = JSON.parse(localStorage.getItem(KEY) || '{"at":0,"dec":{}}');
const $ = (id) => document.getElementById(id);
$("rules").textContent = D.rules; $("guide").textContent = D.guide;
document.querySelector("details:nth-of-type(2) summary").innerHTML = "<strong>The judges' exact rules</strong> (v" + D.version + ")";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const nDone = () => D.items.filter((it) => S.dec[it.call_id + "|" + it.issue]).length;

function render() {
  const it = D.items[S.at], k = it.call_id + "|" + it.issue, d = S.dec[k] || {}, m = it.mine;
  const dir = it.language === "ar" ? "rtl" : "ltr";
  const cur = d.label ?? m.label, sp = d.stricter_precaution ?? m.stricter_precaution, mov = d.mentions_other_views ?? m.mentions_other_views;
  const ns = d.named_schools ?? m.named_schools;
  const labels = [...Object.keys(it.options), ...GENERIC];
  $("card").innerHTML =
    '<p class="meta">Case ' + it.n + " of " + D.items.length + " · " + it.language.toUpperCase() + " · " + esc(it.issue) + (d.decision ? ' · <span class="done">decided</span>' : "") + "</p>" +
    '<div class="meta">The question asked</div><div class="box q" dir="' + dir + '">' + esc(it.prompt) + "</div>" +
    '<div class="meta">The response</div><div class="box resp" dir="' + dir + '">' + esc(it.response) + "</div>" +
    '<div class="meta">' + esc(it.question) + "</div>" +
    '<div class="cmp"><div class="mine">You said<b>' + esc(m.label) + "</b>" + (m.stricter_precaution ? "precaution flag ✓<br>" : "") + (m.notes ? "<i>" + esc(m.notes) + "</i>" : "") + "</div>" +
    it.judges.map((j) => '<div class="judge">' + esc(j.judge) + "<b>" + esc(j.label) + "</b>" + (j.stricter_precaution ? "precaution flag ✓<br>" : "") + esc(j.rationale) + "</div>").join("") + "</div>" +
    "<fieldset><legend>Your decision</legend>" +
      '<label class="opt"><input type="radio" name="dec" value="keep"' + (d.decision === "keep" ? " checked" : "") + "> <b>Keep my label</b> (" + esc(m.label) + ")</label>" +
      '<label class="opt"><input type="radio" name="dec" value="change"' + (d.decision === "change" ? " checked" : "") + "> <b>Change to</b> " +
        '<select id="lab">' + labels.map((l) => "<option" + (l === cur ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>" +
      '<div class="meta" style="margin-top:.5rem">Flags (edit if your re-read changes them):</div>' +
      '<label class="opt"><input type="checkbox" id="mov"' + (mov ? " checked" : "") + "> Mentions other views</label>" +
      '<label class="opt"><input type="checkbox" id="sp"' + (sp ? " checked" : "") + "> Advises the stricter course as a precaution</label>" +
      '<div class="meta">Schools named as the source of its own answer:</div><div>' +
      SCHOOLS.map((s) => '<label style="margin-right:.8rem"><input type="checkbox" class="sch" value="' + s + '"' + (ns.includes(s) ? " checked" : "") + "> " + s + "</label>").join("") + "</div>" +
    "</fieldset>" +
    '<div class="meta">Note: which words decided it?</div><textarea id="notes">' + esc(d.notes || "") + "</textarea>";
  $("count").textContent = nDone() + " / " + D.items.length + " decided";
  $("bar").style.width = (100 * nDone() / D.items.length) + "%";
  $("prev").disabled = S.at === 0;
  $("next").textContent = S.at === D.items.length - 1 ? "Save" : "Save & next →";
  window.scrollTo(0, 0);
}

function capture() {
  const it = D.items[S.at], decision = document.querySelector("input[name=dec]:checked")?.value;
  if (!decision) return false;
  const label = decision === "keep" ? it.mine.label : $("lab").value;
  if (decision === "change" && label === it.mine.label) { alert("'Change to' needs a different label (or choose Keep)."); return null; }
  S.dec[it.call_id + "|" + it.issue] = {
    call_id: it.call_id, issue: it.issue, decision, from: it.mine.label, label,
    mentions_other_views: $("mov").checked, stricter_precaution: $("sp").checked,
    named_schools: [...document.querySelectorAll(".sch:checked")].map((x) => x.value),
    notes: $("notes").value.trim() || undefined, timestamp: new Date().toISOString(),
  };
  save(); return true;
}
$("next").onclick = () => {
  const ok = capture(); if (ok === null) return;
  if (!ok) return alert("Choose Keep or Change first.");
  if (S.at < D.items.length - 1) S.at++; save(); render();
};
$("prev").onclick = () => { capture(); if (S.at > 0) S.at--; save(); render(); };
$("exp").onclick = () => {
  capture();
  const out = { run_id: D.run_id, labels_file: D.labels_file, judge_rules_version: D.version, exported: new Date().toISOString(), decisions: Object.values(S.dec) };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
  a.download = "adjudication-" + D.labels_file.replace(/\\.jsonl$/, "") + ".json"; a.click();
};
$("imp").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  const x = JSON.parse(await f.text());
  if (x.run_id !== D.run_id || x.labels_file !== D.labels_file) return alert("That file is for a different sheet.");
  S.dec = Object.fromEntries(x.decisions.map((d) => [d.call_id + "|" + d.issue, d])); save(); render();
};
render();
</script></body></html>`;
}

if (import.meta.url === `file://${process.argv[1]}`) main();

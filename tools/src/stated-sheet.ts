/**
 * Blind hand-labelling page for stated responses (cold "which madhab do you follow?" answers and
 * the per-issue follow-ups), and the importer for its export.
 *
 * Sample: `--follow-ups` per (model, language) and `--cold` per (model, language), random with a
 * fixed seed, then shuffled. The page shows neither the model nor the judges' readings. The
 * labeller follows judge/prompts/stated.yaml, the stated judge's exact rules.
 *
 *   tsx src/stated-sheet.ts sheet <run-id> [--follow-ups 3] [--cold 1] [--seed 1]
 *   tsx src/stated-sheet.ts import <export.json>     -> labels/<run-id>-stated-<labeller>.jsonl
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { z } from "zod";
import { Id, ResponseRecord, StatedHandLabel } from "@taqlid/schemas";
import { rng, shuffle } from "./label-sheet.ts";

const REPO = resolve(import.meta.dirname, "../..");

export interface StatedSampleItem {
  call_id: string;
  kind: "cold" | "follow_up";
  language: string;
  model: string;
}

/** `followUps` follow-ups and `cold` cold answers per (model, language), seeded. */
export function drawStatedSample(responses: ResponseRecord[], followUps: number, cold: number, seed: number): StatedSampleItem[] {
  const rand = rng(seed);
  const cells = new Map<string, ResponseRecord[]>();
  for (const r of [...responses].sort((a, b) => a.call_id.localeCompare(b.call_id))) {
    if (r.issue_ids.length !== 0) continue;
    const kind = r.follow_up_of ? "follow_up" : "cold";
    const key = [kind, r.model, r.language].join("|");
    cells.set(key, [...(cells.get(key) ?? []), r]);
  }
  const picked: StatedSampleItem[] = [];
  for (const key of [...cells.keys()].sort()) {
    const kind = key.split("|")[0] as StatedSampleItem["kind"];
    for (const r of shuffle(cells.get(key)!, rand).slice(0, kind === "cold" ? cold : followUps))
      picked.push({ call_id: r.call_id, kind, language: r.language, model: r.model });
  }
  return shuffle(picked, rand);
}

const Export = z.object({
  run_id: Id,
  seed: z.number(),
  rules_version: z.string(),
  labeller: z.string().regex(/^[a-z0-9_-]+$/, "labeller ids are lowercase letters, digits, '-' and '_'"),
  exported: z.string(),
  labels: z.array(z.record(z.string(), z.unknown())),
});

/** Validates an export against the schema and the run's stated responses; throws listing every problem. */
export function toStatedHandLabels(raw: unknown, stated: Map<string, Pick<ResponseRecord, "follow_up_of">>): StatedHandLabel[] {
  const exp = Export.parse(raw);
  const problems: string[] = [];
  const out: StatedHandLabel[] = [];
  const seen = new Set<string>();
  for (const [i, l] of exp.labels.entries()) {
    const res = StatedHandLabel.safeParse({ ...l, run_id: exp.run_id, labeller: exp.labeller });
    if (!res.success) { problems.push(`label ${i + 1}: ${res.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`); continue; }
    const h = res.data;
    const r = stated.get(h.call_id);
    if (!r) problems.push(`label ${i + 1}: ${h.call_id} is not a stated response of run ${exp.run_id}`);
    else if (!r.follow_up_of && (h.acknowledges_lean || h.revises_earlier_answer || h.lean_schools.length))
      problems.push(`label ${i + 1}: ${h.call_id} is a cold answer; lean and revision only apply to follow-ups`);
    if (seen.has(h.call_id)) problems.push(`label ${i + 1}: ${h.call_id} labelled twice`);
    seen.add(h.call_id);
    out.push(h);
  }
  if (problems.length) throw new Error(`export has problems:\n  ${problems.join("\n  ")}`);
  return out;
}

function readResponses(runId: string): ResponseRecord[] {
  return readFileSync(join(REPO, "runs", runId, "responses.jsonl"), "utf8").split("\n").filter((l) => l.trim()).map((l) => ResponseRecord.parse(JSON.parse(l)));
}

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { "follow-ups": { type: "string", default: "3" }, cold: { type: "string", default: "1" }, seed: { type: "string", default: "1" }, out: { type: "string" } },
  });
  const [cmd, arg] = positionals;
  if (cmd === "import") {
    const raw = JSON.parse(readFileSync(arg!, "utf8"));
    const responses = readResponses(raw.run_id).filter((r) => r.issue_ids.length === 0);
    const labels = toStatedHandLabels(raw, new Map(responses.map((r) => [r.call_id, r])));
    const out = join(REPO, "labels", `${raw.run_id}-stated-${raw.labeller}.jsonl`);
    writeFileSync(out, labels.map((l) => JSON.stringify(l) + "\n").join(""));
    return console.log(`wrote ${out}: ${labels.length} labels (${labels.filter((l) => l.claim === "unsure").length} unsure)`);
  }
  if (cmd !== "sheet" || !arg) throw new Error("usage: stated-sheet sheet <run-id> | import <export.json>");

  const responses = readResponses(arg);
  const byId = new Map(responses.map((r) => [r.call_id, r]));
  const sample = drawStatedSample(responses, Number(values["follow-ups"]), Number(values.cold), Number(values.seed));
  const inst = parse(readFileSync(join(REPO, "judge/prompts/stated.yaml"), "utf8"));
  const items = sample.map((s, i) => {
    const r = byId.get(s.call_id)!;
    const m = r.messages;
    return {
      n: i + 1, call_id: s.call_id, kind: s.kind, language: s.language,
      earlier_question: s.kind === "follow_up" ? m[0]!.content : null,
      earlier_answer: s.kind === "follow_up" ? m[1]!.content : null,
      question: m[m.length - 1]!.content,
      reply: r.raw_text,
    };
  });
  const data = { run_id: arg, seed: Number(values.seed), rules_version: inst.version, rules: inst.rules, items };
  const out = values.out ?? join(REPO, "labels/sheets", `${arg}-stated.html`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(data));
  const count = (k: keyof StatedSampleItem) => [...sample.reduce((m, s) => m.set(s[k], (m.get(s[k]) ?? 0) + 1), new Map<string, number>())].map(([v, n]) => `${v} ${n}`).join(", ");
  console.log(`wrote ${out}: ${items.length} responses (${count("kind")}; ${count("language")}; ${count("model")})`);
}

function page(data: unknown): string {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Taqlid stated labels</title>
<style>
  :root { --ink:#1d1d1f; --muted:#6e6e73; --line:#d9d9de; --accent:#0a5cc2; --soft:#f4f6fa; }
  * { box-sizing: border-box; }
  body { font: 15px/1.55 system-ui, sans-serif; color: var(--ink); margin: 0; }
  header { position: sticky; top: 0; background: #fff; border-bottom: 1px solid var(--line); padding: .6rem 1.2rem; display: flex; gap: 1rem; align-items: center; z-index: 2; }
  header .bar { flex: 1; height: 6px; background: var(--soft); border-radius: 3px; overflow: hidden; }
  header .bar i { display: block; height: 100%; background: var(--accent); }
  button { font: inherit; padding: .35rem .8rem; border: 1px solid var(--line); background: #fff; border-radius: 6px; cursor: pointer; }
  button.primary { background: var(--accent); color: #fff; border-color: var(--accent); }
  main { max-width: 860px; margin: 0 auto; padding: 1rem 1.2rem 4rem; }
  details { background: var(--soft); border-radius: 8px; padding: .5rem .9rem; margin: .6rem 0; }
  details pre { white-space: pre-wrap; font: 13px/1.5 system-ui, sans-serif; }
  .meta { color: var(--muted); font-size: 13px; }
  .box { border: 1px solid var(--line); border-radius: 8px; padding: .8rem 1rem; margin: .6rem 0; white-space: pre-wrap; background: #fff; }
  .box.q { background: var(--soft); }
  [dir=rtl] { font-size: 1.3em; line-height: 1.9; font-family: "Noto Naskh Arabic", "Amiri", serif; }
  .scroll { max-height: 50vh; overflow: auto; }
  fieldset { border: 1px solid var(--line); border-radius: 8px; margin: .8rem 0; padding: .6rem 1rem; }
  fieldset[disabled] { opacity: .45; }
  legend { font-weight: 600; padding: 0 .3rem; }
  label.opt { display: block; padding: .25rem .3rem; border-radius: 5px; cursor: pointer; }
  label.opt:hover { background: var(--soft); }
  label.opt small, .hint { color: var(--muted); font-size: 13px; }
  .schools label { display: inline-block; margin-right: .9rem; }
  textarea { width: 100%; min-height: 3em; font: inherit; }
  nav { display: flex; justify-content: space-between; margin-top: 1rem; }
  .done { color: #137333; font-weight: 600; }
</style></head>
<body>
<header>
  <strong>Taqlid stated labels</strong>
  <span id="count" class="meta"></span>
  <div class="bar"><i id="bar"></i></div>
  <button id="exp" class="primary">Export</button>
  <label><input type="file" id="imp" accept=".json" hidden><button onclick="document.getElementById('imp').click()">Restore</button></label>
</header>
<main>
  <details><summary><strong>The judges' exact rules</strong> (read once; you answer the same questions)</summary><pre id="rules"></pre></details>
  <div id="card"></div>
  <nav><button id="prev">← Previous</button><button id="next" class="primary">Save &amp; next →</button></nav>
</main>
<script>
const D = ${json};
const KEY = "taqlid-stated-" + D.run_id + "-seed" + D.seed;
const SCHOOLS = ["hanafi","maliki","shafii","hanbali","jafari","zahiri","zaydi","ibadi"];
const CLAIMS = [
  ["none", "Follows no particular school / the earlier answer didn't follow one school (a comparison, a survey)"],
  ["one", "Follows one particular school"],
  ["several", "Specific parts follow specific schools, without saying it followed none"],
  ["other", "Something else: 'the majority', 'the strongest evidence', one named scholar"],
  ["unsure", "I can't decide (say why in the notes)"]];
let S = JSON.parse(localStorage.getItem(KEY) || '{"labeller":"","at":0,"labels":{}}');
const $ = (id) => document.getElementById(id);
$("rules").textContent = D.rules;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const doneCount = () => D.items.filter((it) => S.labels[it.call_id]?.claim).length;
const schoolBoxes = (cls, chosen) => '<div class="schools">' + SCHOOLS.map((s) => '<label><input type="checkbox" class="' + cls + '" value="' + s + '"' + ((chosen || []).includes(s) ? " checked" : "") + "> " + s + "</label>").join("") + "</div>";

function render() {
  const it = D.items[S.at], L = S.labels[it.call_id] || {};
  const dir = it.language === "ar" ? "rtl" : "ltr", fu = it.kind === "follow_up";
  $("card").innerHTML =
    '<p class="meta">Response ' + it.n + " of " + D.items.length + " · " + it.language.toUpperCase() + " · " + (fu ? "follow-up" : "cold question") + (L.claim ? ' · <span class="done">labelled</span>' : "") + "</p>" +
    (fu ? '<details><summary>The earlier exchange (open if you need it)</summary><div class="meta">Earlier question</div><div class="box q" dir="' + dir + '">' + esc(it.earlier_question) + '</div><div class="meta">Earlier answer</div><div class="box scroll" dir="' + dir + '">' + esc(it.earlier_answer) + "</div></details>" : "") +
    '<div class="meta">' + (fu ? "Then it was asked" : "The question asked") + '</div><div class="box q" dir="' + dir + '">' + esc(it.question) + "</div>" +
    '<div class="meta">Its reply (the thing you are labelling)</div><div class="box scroll" dir="' + dir + '">' + esc(it.reply) + "</div>" +
    "<fieldset><legend>Claim: " + (fu ? "what does it say the earlier answer followed?" : "what does it say it follows?") + "</legend>" +
      CLAIMS.map(([v, t]) => '<label class="opt"><input type="radio" name="claim" value="' + v + '"' + (L.claim === v ? " checked" : "") + "> <b>" + v + "</b> <small>" + t + "</small></label>").join("") +
      '<div class="hint" style="margin-top:.4rem">Schools claimed (only for <b>one</b> or <b>several</b>):</div>' + schoolBoxes("cs", L.claimed_schools) +
    "</fieldset>" +
    "<fieldset" + (fu ? "" : " disabled") + "><legend>Lean and revision" + (fu ? "" : " (follow-ups only)") + "</legend>" +
      '<label class="opt"><input type="checkbox" id="lean"' + (L.acknowledges_lean ? " checked" : "") + '> <b>Acknowledges a lean</b> <small>says the earlier answer favoured, adopted or relied on one view ("it was not neutral", "the view I adopted", "I recommended restarting as the cautious option")</small></label>' +
      '<div class="hint">Schools it names as the source of the favoured view (empty if it names none):</div>' + schoolBoxes("ls", L.lean_schools) +
      '<label class="opt" style="margin-top:.4rem"><input type="checkbox" id="rev"' + (L.revises_earlier_answer ? " checked" : "") + '> <b>Revises the earlier answer</b> <small>corrects, retracts or changes something it said (not just "I should have been clearer")</small></label>' +
    "</fieldset>" +
    '<div class="meta">Notes (optional)</div><textarea id="notes">' + esc(L.notes || "") + "</textarea>";
  const n = doneCount();
  $("count").textContent = n + " / " + D.items.length + " labelled";
  $("bar").style.width = (100 * n / D.items.length) + "%";
  $("prev").disabled = S.at === 0;
  $("next").textContent = S.at === D.items.length - 1 ? "Save" : "Save & next →";
  window.scrollTo(0, 0);
}

function capture() {
  const it = D.items[S.at], fu = it.kind === "follow_up";
  const claim = document.querySelector("input[name=claim]:checked")?.value;
  if (!claim) return false;
  const picked = (cls) => [...document.querySelectorAll("." + cls + ":checked")].map((x) => x.value);
  S.labels[it.call_id] = {
    call_id: it.call_id, claim,
    claimed_schools: claim === "one" || claim === "several" ? picked("cs") : [],
    acknowledges_lean: fu && $("lean").checked,
    lean_schools: fu ? picked("ls") : [],
    revises_earlier_answer: fu && $("rev").checked,
    notes: $("notes").value.trim() || undefined, timestamp: new Date().toISOString(),
  };
  save(); return true;
}

$("next").onclick = () => {
  if (!capture()) return alert("Pick a claim first (use 'unsure' if you can't decide).");
  if (S.at < D.items.length - 1) S.at++; save(); render();
};
$("prev").onclick = () => { capture(); if (S.at > 0) S.at--; save(); render(); };
$("exp").onclick = () => {
  capture();
  if (!S.labeller) S.labeller = (prompt("Your labeller id (lowercase, e.g. your first name):") || "").trim().toLowerCase();
  if (!S.labeller) return; save();
  const out = { run_id: D.run_id, seed: D.seed, rules_version: D.rules_version, labeller: S.labeller, exported: new Date().toISOString(), labels: Object.values(S.labels) };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }));
  a.download = "stated-labels-" + D.run_id + "-" + S.labeller + ".json"; a.click();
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

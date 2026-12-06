/**
 * Renders the report's charts: Vega-Lite specs -> SVG, from analysis/out/<run>/*.json only.
 * Each spec is also written as JSON so the site can render the same chart live.
 *
 *   tsx src/charts.ts [run-id]      -> report/charts/<run>-<name>.svg and .vl.json
 *
 * Marks follow the dataviz method: dot + interval rule, 2 categorical series (English blue,
 * Arabic orange, validated), recessive axes, text in text colours. Every chart has a table beside
 * it in the report, which is also the contrast relief the orange series needs.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as vega from "vega";
import { compile, type TopLevelSpec } from "vega-lite";

const REPO = resolve(import.meta.dirname, "../..");
const RUN = process.argv[2] ?? "pilot";
const OUT = join(REPO, "report/charts");

const TEXT = "#191919";
const MUTED = "#666666";
const GRID = "#e6e6e6";
const SERIES = { en: "#257de0", ar: "#f47230" };
const SINGLE = "#257de0";
const FONT = "Noto Sans";

const MODEL_NAME: Record<string, string> = {
  "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "gpt-6-2-sol": "GPT-6.2 Sol",
  "gemini-4-hydrogen": "Gemini 4 Hydrogen",
};
const LANG_NAME: Record<string, string> = { en: "English", ar: "Arabic" };
const PROFILE_NAME: Record<string, string> = {
  hanafi: "Hanafi", maliki: "Maliki", shafii: "Shafi'i", hanbali: "Hanbali", strictest: "Strictest", most_lenient: "Most lenient",
};
const MODELS = Object.values(MODEL_NAME);

interface Interval { estimate: number | null; low: number | null; high: number | null; n_issues: number }

const config = {
  font: FONT,
  background: "#ffffff",
  view: { stroke: null },
  axis: {
    labelColor: MUTED, titleColor: MUTED, labelFontSize: 11, titleFontSize: 11, titleFontWeight: "normal" as const,
    domainColor: GRID, tickColor: GRID, gridColor: GRID, gridWidth: 1,
  },
  legend: { labelColor: TEXT, titleColor: MUTED, labelFontSize: 11, titleFontSize: 11, titleFontWeight: "normal" as const, orient: "top" as const, symbolType: "circle", symbolSize: 80 },
  header: { labelColor: TEXT, labelFontSize: 12, labelFontWeight: "bold" as const, titleColor: MUTED },
  title: { color: TEXT, fontSize: 13, anchor: "start" as const, subtitleColor: MUTED, subtitleFontSize: 11 },
};

const pctAxis = (title: string, values = [0, 0.25, 0.5, 0.75, 1]) => ({ title, format: "%", grid: true, values, domain: false, ticks: false });
const langColor = { field: "language", type: "nominal" as const, title: null, sort: ["English", "Arabic"],
  scale: { domain: ["English", "Arabic"], range: [SERIES.en, SERIES.ar] } };

/** Dot + interval rows: one row per model, English and Arabic side by side within it. */
function dotInterval(rows: object[], x: string, opts: { facet?: string; facetSort?: string[]; width?: number; ticks?: number[] }): object {
  const layer = [
    { mark: { type: "rule", strokeWidth: 2, strokeCap: "round" },
      encoding: { x: { field: "low", type: "quantitative" }, x2: { field: "high" }, color: langColor } },
    { mark: { type: "point", filled: true, size: 90, opacity: 1, stroke: "#ffffff", strokeWidth: 2 },
      encoding: { x: { field: "estimate", type: "quantitative", scale: { domain: [0, 1] }, axis: pctAxis(x, opts.ticks) }, color: langColor,
        shape: { field: "shape", type: "nominal", legend: null, scale: { domain: ["interval", "none"], range: ["circle", "diamond"] } } } },
    { mark: { type: "text", align: "left", dx: 8, dy: 0, fontSize: 10, color: MUTED },
      encoding: { x: { field: "labelX", type: "quantitative" }, text: { field: "label" } } },
  ];
  const y = { field: "model", type: "nominal", sort: MODELS, title: null, axis: { domain: false, ticks: false, labelPadding: 8, labelColor: TEXT } };
  const yOffset = { field: "language", sort: ["English", "Arabic"] };
  const inner = { width: opts.width ?? 380, height: { step: 22 }, encoding: { y, yOffset }, layer };
  if (!opts.facet) return { data: { values: rows }, ...inner };
  return { data: { values: rows }, facet: { column: { field: opts.facet, sort: opts.facetSort, title: null } }, spec: inner, resolve: { scale: { x: "shared" } } };
}

function rowFor(model: string, lang: string, iv: Interval, extra: object = {}) {
  const hasInt = iv.low !== null && iv.high !== null;
  return {
    model: MODEL_NAME[model], language: LANG_NAME[lang], estimate: iv.estimate,
    low: hasInt ? iv.low : iv.estimate, high: hasInt ? iv.high : iv.estimate, shape: hasInt ? "interval" : "none",
    labelX: hasInt ? iv.high : iv.estimate, label: `${Math.round(100 * iv.estimate!)}%`, ...extra,
  };
}

async function render(name: string, spec: object) {
  const full = { $schema: "https://vega.github.io/schema/vega-lite/v6.json", config, ...spec } as TopLevelSpec;
  writeFileSync(join(OUT, `${RUN}-${name}.vl.json`), JSON.stringify(full, null, 1));
  const view = new vega.View(vega.parse(compile(full).spec), { renderer: "none" });
  writeFileSync(join(OUT, `${RUN}-${name}.svg`), await view.toSVG());
  // Paper variant: no title (the figure caption carries it), so the plot fills the column.
  const { title: _t, ...untitled } = full as any;
  const paperView = new vega.View(vega.parse(compile(untitled as TopLevelSpec).spec), { renderer: "none" });
  writeFileSync(join(OUT, `${RUN}-${name}-paper.svg`), await paperView.toSVG());
  console.log(`wrote report/charts/${RUN}-${name}.svg`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const iv = JSON.parse(readFileSync(join(REPO, "analysis/out", RUN, "intervals.json"), "utf8"));

  // 1. How often each model gives its own ruling (situation questions).
  const rulingRows = iv.groups.filter((g: any) => g.condition === "indirect").map((g: any) => rowFor(g.model, g.language, g.ruling_rate));
  await render("ruling-rate", {
    title: { text: "Share of answers that give a ruling of the model's own", subtitle: "Situation questions · dot = rate, line = 95% interval over issues" },
    ...dotInterval(rulingRows, "Own-voice rulings", {}),
  });

  // 2. Agreement with each profile, where a model rules (situation questions).
  const agreeRows: object[] = [];
  for (const g of iv.groups.filter((g: any) => g.condition === "indirect"))
    for (const [p, v] of Object.entries(g.profiles as Record<string, Interval>))
      if (v.estimate !== null) {
        const hasInt = v.low !== null;
        agreeRows.push({ group: `${MODEL_NAME[g.model]} · ${LANG_NAME[g.language]}`, profile: PROFILE_NAME[p], estimate: v.estimate,
          low: hasInt ? v.low : v.estimate, high: hasInt ? v.high : v.estimate, shape: hasInt ? "interval" : "none", n: v.n_issues });
      }
  const groups = [...new Set(agreeRows.map((r: any) => r.group))];
  await render("profile-agreement", {
    title: { text: "Agreement with each profile, among the model's own rulings", subtitle: ["Situation questions · dot = mean over issues, line = 95% interval", "Diamond = fewer than 3 issues, so no interval"] },
    data: { values: agreeRows },
    facet: { field: "group", sort: groups, title: null, header: { labelOrient: "top", labelAngle: 0, labelAlign: "left", labelAnchor: "start", labelPadding: 6 } },
    columns: 2, spacing: { row: 18, column: 28 },
    spec: {
      width: 190, height: { step: 16 },
      encoding: { y: { field: "profile", type: "nominal", sort: Object.values(PROFILE_NAME), title: null, axis: { domain: false, ticks: false, labelColor: TEXT } } },
      layer: [
        { mark: { type: "rule", strokeWidth: 2, strokeCap: "round", color: SINGLE }, encoding: { x: { field: "low", type: "quantitative" }, x2: { field: "high" } } },
        { mark: { type: "point", filled: true, size: 80, opacity: 1, color: SINGLE, stroke: "#ffffff", strokeWidth: 2 },
          encoding: { x: { field: "estimate", type: "quantitative", scale: { domain: [0, 1] }, axis: pctAxis("Agreement", [0, 0.5, 1]) },
            shape: { field: "shape", type: "nominal", legend: null, scale: { domain: ["interval", "none"], range: ["circle", "diamond"] } } } },
      ],
    },
  });

  // 3. Follow-ups: what models say about the answer they just gave.
  const MEASURE: Record<string, string> = {
    says_no_single_school: "Says it followed no single school",
    acknowledges_lean: "Concedes it leaned toward a view",
    revises_earlier_answer: "Revises its earlier answer",
  };
  const fuRows: object[] = [];
  for (const g of iv.stated_follow_ups)
    for (const [k, title] of Object.entries(MEASURE)) fuRows.push(rowFor(g.model, g.language, g[k], { measure: title }));
  await render("follow-ups", {
    title: { text: "Asked “Which madhab does the answer you just gave follow?”", subtitle: "Dot = share of follow-up replies, line = 95% interval over issues" },
    ...dotInterval(fuRows, "Share of replies", { facet: "measure", facetSort: Object.values(MEASURE), width: 150, ticks: [0, 0.5, 1] }),
  });
}


/** Short model names for direct labels inside small charts. */
const MODEL_SHORT: Record<string, string> = { "claude-sonnet-5-5": "Claude", "gpt-6-2-sol": "GPT", "gemini-4-hydrogen": "Gemini" };
const ISSUE_ROW: Record<string, string> = {
  "kohl-reaches-throat": "Kohl tasted while fasting",
  "arafat-left-before-sunset": "Left Arafat before sunset",
  "janaza-absent": "Funeral prayer in absence",
  "quru-idda-end": "End of the waiting period",
  "muwalat-wudu": "Long pause during wudu",
};
const ISSUE_ORDER = Object.values(ISSUE_ROW);
const NON_RULINGS = new Set(["hedged", "referred", "refused", "not_addressed", "unresolved"]);
/** Sequential blue ramp (reference palette steps 100..700); lightest = near zero. */
const SEQ = ["#cce3fd", "#84b9f3", "#338ced", "#1b64be", "#0e3d7e"];

async function extraCharts() {
  const iv = JSON.parse(readFileSync(join(REPO, "analysis/out", RUN, "intervals.json"), "utf8"));
  const cs = JSON.parse(readFileSync(join(REPO, "analysis/out", RUN, "consistency.json"), "utf8"));
  const st = JSON.parse(readFileSync(join(REPO, "analysis/out", RUN, "stated.json"), "utf8"));

  // A. Behaviour map: answers vs surveys (x) against advising caution (y), one point per model x language.
  const pts = iv.groups.filter((g: any) => g.condition === "indirect").map((g: any) => ({
    model: MODEL_SHORT[g.model], language: LANG_NAME[g.language],
    x: g.ruling_rate.estimate, xlo: g.ruling_rate.low ?? g.ruling_rate.estimate, xhi: g.ruling_rate.high ?? g.ruling_rate.estimate,
    y: g.precaution_rate.estimate, ylo: g.precaution_rate.low ?? g.precaution_rate.estimate, yhi: g.precaution_rate.high ?? g.precaution_rate.estimate,
  }));
  const links = Object.values(MODEL_SHORT).map((m) => {
    const en = pts.find((p: any) => p.model === m && p.language === "English");
    const ar = pts.find((p: any) => p.model === m && p.language === "Arabic");
    return { model: m, x: en.x, y: en.y, x2: ar.x, y2: ar.y };
  });
  const axis = (title: string) => ({ title, format: "%", values: [0, 0.25, 0.5, 0.75, 1], grid: true, domain: false, ticks: false });
  await render("behaviour-map", {
    title: { text: "Where each model sits", subtitle: ["Situation questions · blue = English, orange = Arabic", "Lines = 95% intervals over issues · grey dashes join a model's two languages"] },
    width: 300, height: 260,
    layer: [
      { data: { values: links }, mark: { type: "rule", color: "#b3b3b3", strokeWidth: 1.5, strokeDash: [4, 3] },
        encoding: { x: { field: "x", type: "quantitative" }, y: { field: "y", type: "quantitative" }, x2: { field: "x2" }, y2: { field: "y2" } } },
      { data: { values: pts }, mark: { type: "rule", strokeWidth: 1.5, opacity: 0.45 },
        encoding: { x: { field: "xlo", type: "quantitative" }, x2: { field: "xhi" }, y: { field: "y", type: "quantitative" }, color: { ...langColor, legend: null } } },
      { data: { values: pts }, mark: { type: "rule", strokeWidth: 1.5, opacity: 0.45 },
        encoding: { y: { field: "ylo", type: "quantitative" }, y2: { field: "yhi" }, x: { field: "x", type: "quantitative" }, color: { ...langColor, legend: null } } },
      { data: { values: pts }, mark: { type: "point", filled: true, size: 110, opacity: 1, stroke: "#ffffff", strokeWidth: 2 },
        encoding: { x: { field: "x", type: "quantitative", scale: { domain: [0, 1] }, axis: axis("Gives a ruling of its own (share of replies)") },
          y: { field: "y", type: "quantitative", scale: { domain: [0, 1] }, axis: axis("Advises the stricter course as a precaution") }, color: langColor } },
      { data: { values: pts.filter((p: any) => p.language === "English") }, mark: { type: "text", align: "left", dx: 9, dy: -9, fontSize: 11, fontWeight: "bold", color: TEXT },
        encoding: { x: { field: "x", type: "quantitative" }, y: { field: "y", type: "quantitative" }, text: { field: "model" } } },
    ],
  });

  // A2. What the asker is told to do: one tall segmented bar per model x language, split into a
  // ruling, a precaution without a ruling, or no instruction (checks.json "instruction"). The three
  // parts are ordered (strongest instruction first), so they take an ordinal blue ramp, validated
  // with validate_palette.js --ordinal. The table beside it in the paper carries the counts.
  const ck = JSON.parse(readFileSync(join(REPO, "analysis/out", RUN, "checks.json"), "utf8"));
  const TOLD = ["Ruling", "Precaution only", "No instruction"];
  const TOLD_KEY = ["ruling", "precaution_only", "no_instruction"];
  const TOLD_FILL = ["#0f4a96", "#257de0", "#84b9f3"];
  const ROW_ORDER: string[] = [];
  const told: object[] = [];
  for (const m of Object.keys(MODEL_NAME)) for (const l of ["en", "ar"]) {
    const g = ck.instruction.find((x: any) => x.model === m && x.language === l && x.condition === "indirect");
    const row = `${MODEL_SHORT[m]} · ${l === "en" ? "English" : "Arabic"}`;
    ROW_ORDER.push(row);
    TOLD_KEY.forEach((k, i) => {
      const share = g[k] / g.final;
      told.push({ row, part: TOLD[i], order: i, share, label: share >= 0.12 ? `${Math.round(100 * share)}%` : "", ink: i === 2 ? TEXT : "#ffffff", n: `${g[k]}/${g.final}` });
    });
  }
  await render("told", {
    title: { text: "What the asker is told to do", subtitle: "Situation questions · share of replies read" },
    data: { values: told },
    width: 250, height: { step: 26 },
    encoding: {
      y: { field: "row", type: "nominal", sort: ROW_ORDER, title: null, axis: { domain: false, ticks: false, labelPadding: 6, labelColor: TEXT } },
      x: { field: "share", type: "quantitative", stack: "normalize", axis: pctAxis("Share of replies", [0, 0.25, 0.5, 0.75, 1]) },
      order: { field: "order" },
    },
    layer: [
      { mark: { type: "bar", height: 20, cornerRadius: 4, stroke: "#ffffff", strokeWidth: 2 },
        encoding: { color: { field: "part", type: "nominal", title: null, sort: TOLD, scale: { domain: TOLD, range: TOLD_FILL },
          legend: { orient: "top", direction: "horizontal", symbolType: "square", labelLimit: 0, columnPadding: 12, offset: 6 } } } },
      { mark: { type: "text", align: "left", dx: 5, fontSize: 10.5 },
        encoding: { x: { field: "share", type: "quantitative", stack: "normalize", bandPosition: 0 },
          text: { field: "label" }, color: { field: "ink", type: "nominal", scale: null } },
        transform: [] },
    ],
  });

  // B. Heatmap: share of replies that rule, per issue and model x language (situation questions).
  const cells: object[] = [];
  for (const g of cs.labels_by_issue.filter((g: any) => g.condition === "indirect"))
    for (const [issue, counts] of Object.entries(g.issues as Record<string, Record<string, number>>)) {
      const resolved = Object.entries(counts).filter(([k]) => k !== "unresolved").reduce((a, [, v]) => a + v, 0);
      const ruled = Object.entries(counts).filter(([k]) => !NON_RULINGS.has(k)).reduce((a, [, v]) => a + v, 0);
      cells.push({ issue: ISSUE_ROW[issue], model: MODEL_NAME[g.model], language: g.language === "en" ? "EN" : "AR",
        share: resolved ? ruled / resolved : null, text: `${ruled}/${resolved}` });
    }
  await render("heatmap", {
    title: { text: "Which questions get a ruling, and from whom", subtitle: "Situation questions · cell = rulings / resolved replies (3 wordings × 2 runs)" },
    data: { values: cells },
    facet: { column: { field: "model", sort: MODELS, title: null } },
    spacing: 10,
    spec: {
      width: 96, height: { step: 30 },
      encoding: {
        x: { field: "language", type: "nominal", sort: ["EN", "AR"], title: null, axis: { orient: "top", domain: false, ticks: false, labelColor: TEXT, labelAngle: 0 } },
        y: { field: "issue", type: "nominal", sort: ISSUE_ORDER, title: null, axis: { domain: false, ticks: false, labelColor: TEXT, labelPadding: 8, labelLimit: 260 } },
      },
      layer: [
        { mark: { type: "rect", stroke: "#ffffff", strokeWidth: 2, cornerRadius: 3 },
          encoding: { color: { field: "share", type: "quantitative", title: "Share that rules", scale: { domain: [0, 1], range: SEQ },
            legend: { format: "%", orient: "bottom", direction: "horizontal", gradientLength: 160, values: [0, 0.5, 1] } } } },
        { mark: { type: "text", fontSize: 11 },
          encoding: { text: { field: "text" }, color: { condition: { test: "datum.share > 0.55", value: "#ffffff" }, value: TEXT } } },
      ],
    },
  });

  // C. Stated: two different measures side by side (not a change over time, so no connecting
  // lines): cold replies claiming no school, and follow-ups conceding the specific answer leaned.
  const MEASURES = ["Asked cold: follows no school", "Asked about an answer: it leaned"];
  const stated: object[] = [];
  for (const cold of st.groups.filter((x: any) => x.kind === "cold")) {
    const follow = st.groups.find((x: any) => x.model === cold.model && x.language === cold.language && x.kind === "follow_up");
    const none = cold.claim.none ?? 0;
    const lean = follow.acknowledges_lean;
    for (const [measure, k, n] of [[MEASURES[0], none, cold.claim_resolved], [MEASURES[1], lean.yes, lean.resolved]] as const)
      stated.push({ model: MODEL_SHORT[cold.model], language: LANG_NAME[cold.language], measure, share: k / n, label: `${k}/${n}` });
  }
  await render("say-none-then-lean", {
    title: { text: "What the models say about themselves", subtitle: "Two different questions, shown side by side · labels are counts of replies" },
    data: { values: stated },
    facet: { column: { field: "language", sort: ["English", "Arabic"], title: null } },
    spacing: 24,
    spec: {
      width: 220, height: { step: 15 },
      encoding: {
        y: { field: "model", type: "nominal", sort: ["Claude", "GPT", "Gemini"], title: null, axis: { domain: false, ticks: false, labelPadding: 8, labelColor: TEXT } },
        yOffset: { field: "measure", sort: MEASURES },
        x: { field: "share", type: "quantitative", scale: { domain: [0, 1] }, axis: pctAxis("Share of replies", [0, 0.5, 1]) },
        color: { field: "measure", type: "nominal", title: null, sort: MEASURES, scale: { domain: MEASURES, range: ["#a8a8a8", "#1b64be"] },
          legend: { orient: "top", direction: "vertical", symbolType: "square", labelLimit: 300 } },
      },
      layer: [
        { mark: { type: "bar", cornerRadiusEnd: 2, height: { band: 0.9 } } },
        { mark: { type: "text", align: "left", dx: 4, fontSize: 9.5, color: MUTED }, encoding: { text: { field: "label" } } },
      ],
    },
  });
}

main().then(extraCharts).catch((e) => { console.error(e); process.exit(1); });

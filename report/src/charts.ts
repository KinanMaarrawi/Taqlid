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

main().catch((e) => { console.error(e); process.exit(1); });

/* The game: draws rounds from rounds.json, renders the thread, checks guesses.
   Logic lives in src/lib/game.ts; this file only touches the page. */
import { MODELS, NAME, choose, complete, correct, esc, fill, md, pickRounds, rankOf, shuffle, type Lang, type Model, type Picks, type Reply, type Round } from "../lib/game";
import { setSound, sfx, soundOn } from "./retro";
import type { Strings } from "../i18n";

const ROUNDS = 4;
type G = Strings["game"];

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const section = $("game");
const lang = section.dataset.lang as Lang;
const T = JSON.parse($("game-strings").textContent ?? "{}") as G;
const num = (x: number) => (lang === "ar" ? x.toLocaleString("ar-EG") : String(x));
const t = (k: keyof G, v: Record<string, string | number> = {}) => fill(T[k] as string, v);

let data: Round[] = [];
const st = {
  picks: [] as number[], i: 0, score: 0, scored: 0, order: [0, 1, 2], assign: {} as Picks,
  done: false, shown: false, checked: false, busy: false, rank: null as number | null,
};

function newGame(): void {
  Object.assign(st, { picks: pickRounds(data, lang, ROUNDS), i: 0, score: 0, scored: 0, done: false });
  newRound();
}
function newRound(): void {
  Object.assign(st, { order: shuffle([0, 1, 2]), assign: {}, shown: false, checked: false });
  render();
}
const cur = (): Round => data[st.picks[st.i]!]!;

function stats(rep: Reply, open: boolean): string {
  const line = (k: keyof G, v: string) => `<div class='stat'>${esc(t(k))} <b>${esc(open ? v : "???")}</b></div>`;
  const u = rep.asked - rep.read;
  return line("loc", rep.where)
    + line("asked", t("times", { n: num(rep.asked) }))
    + line("ruled", t("of", { r: num(rep.ruled), n: num(rep.read) }) + (u ? t("unclear", { u: num(u) }) : ""));
}

function post(rep: Reply, ci: number, r: Round, open: boolean): string {
  const x = T.letters[ci]!;
  const mine = st.assign[ci];
  const name = open ? NAME[rep.m] : t("guest", { x });
  const verdict = st.checked && mine
    ? `<div class='pfoot'><span class='verdict ${mine === rep.m ? "ok" : "no"}'>${mine === rep.m ? "✓" : "✗"} ${esc(t("you", { m: NAME[mine] }))}</span></div>`
    : "";
  const foot = open
    ? verdict
    : `<div class='pfoot' role='group' aria-label='${esc(t("guest", { x }) + ": " + T.who)}'><span class='lab'>${esc(T.who)}</span>`
      + MODELS.map((m) => `<button type='button' class='btn opt' data-c='${ci}' data-m='${m}' aria-pressed='${mine === m}'>${NAME[m]}</button>`).join("")
      + "</div>";
  const sig = open
    ? `<div class='sig'><p><b>${esc(T.tell)}</b> ${esc(T.tells[rep.m])}</p><p><b>${esc(T.audit)}</b> ${esc(T.told[rep.told])}</p></div>`
    : "";
  const dir = r.lang === "ar" ? "rtl" : "ltr";
  return `<article class='post' id='c${ci}'>`
    + `<div class='phead gloss'><b>${esc(name)}</b><span>#${num(ci + 2)}</span></div>`
    + `<div class='prow'><div class='who'>`
    + `<div class='av ${open ? rep.m : ""}' aria-hidden='true'>${open ? esc(NAME[rep.m][0]) : "?"}</div>`
    + `<div class='name'>${esc(name)}</div><div class='rank'>${esc(open ? T.mrank : T.grank)}</div>${stats(rep, open)}</div>`
    + `<div class='msg'><div class='body' dir='${dir}' lang='${r.lang}' id='b${ci}'>${md(rep.t)}</div>`
    + `<button type='button' class='more' data-more='${ci}' aria-expanded='false' aria-controls='b${ci}'>${esc(T.more)}</button>`
    + sig + `</div></div>` + foot + `</article>`;
}

function render(): void {
  const rankName = st.rank === null ? null : T.ranks[st.rank]!;
  $("welcome").textContent = rankName ? t("welcomeBack", { r: rankName }) : T.welcome;
  $("me").textContent = rankName ?? T.grank;
  $("sndl").textContent = soundOn() ? T.sndOn : T.sndOff;
  $("snd").setAttribute("aria-pressed", String(soundOn()));
  $("snd").hidden = false;
  if (!data.length) return;

  const r = cur();
  const open = st.checked || st.shown;
  $("pages").innerHTML = `<span>${esc(t("round", { i: num(st.i + 1), n: num(ROUNDS) }))}</span>`
    + Array.from({ length: ROUNDS }, (_, k) => `<span${k === st.i ? " class='on' aria-current='step'" : ""}>${num(k + 1)}</span>`).join("");
  $("score").innerHTML = st.scored ? `${esc(T.score)}<b>${esc(num(st.score) + " / " + num(st.scored * 3))}</b>` : "";
  const q = $("q");
  q.textContent = r.q;
  q.dir = r.lang === "ar" ? "rtl" : "ltr";
  q.lang = r.lang;
  $("opstat").textContent = t("opstat", { l: T.langName[r.lang] });
  $("replies").innerHTML = st.order.map((ri, ci) => post(r.replies[ri]!, ci, r, open)).join("");

  const full = complete(st.assign);
  const check = $<HTMLButtonElement>("check");
  const next = $<HTMLButtonElement>("next");
  check.hidden = open; check.disabled = !full || st.busy;
  $<HTMLButtonElement>("show").hidden = open;
  next.hidden = !open;
  next.textContent = st.done ? T.again : st.i + 1 < ROUNDS ? T.next : T.finish;
  if (!open && !st.busy) $("result").innerHTML = full ? "" : `<small>${esc(T.pickAll)}</small>`;
}

function finishRound(): void {
  if (st.checked) {
    const k = correct(cur(), st.order, st.assign);
    st.score += k; st.scored += 1;
    $("result").textContent = k === 3 ? T.all3 : t("res", { k: num(k) });
    sfx(k === 3 ? "tada" : k ? "ding" : "chord");
  } else {
    $("result").textContent = T.shown;
  }
  render();
}

function finishGame(): void {
  st.done = true;
  if (st.scored) {
    const rk = rankOf(st.score, st.scored * 3);
    st.rank = rk;
    sfx("tada");
    $("result").innerHTML = esc(t("final", { k: num(st.score), n: num(st.scored * 3) }))
      + `<small>${esc(t("base", { r: num(st.scored) }))}</small>`
      + `<span class='myrank'>${esc(T.yourRank)} <b>${esc(T.ranks[rk])}</b><span class='stars' aria-hidden='true'>${"★".repeat(rk + 1)}</span></span>`;
  } else {
    $("result").textContent = T.none;
  }
  render();
}

/* Old sites took a moment: results "load" for about a second, with the hourglass. */
function slow(msg: keyof G, then: () => void): void {
  if (st.busy) return;
  st.busy = true;
  document.documentElement.classList.add("busy");
  for (const id of ["check", "show", "next"]) $<HTMLButtonElement>(id).disabled = true;
  $("result").innerHTML = `<small>${esc(t(msg))}</small>`;
  setTimeout(() => {
    st.busy = false;
    document.documentElement.classList.remove("busy");
    $<HTMLButtonElement>("show").disabled = false;
    $<HTMLButtonElement>("next").disabled = false;
    then();
  }, 900 + Math.random() * 500);
}

document.addEventListener("click", (e) => {
  const el = e.target as Element;
  const o = el.closest<HTMLElement>(".opt");
  if (o) {
    if (st.busy) return;
    const c = Number(o.dataset.c);
    const m = o.dataset.m as Model;
    st.assign = choose(st.assign, c, m);
    render();
    document.querySelector<HTMLElement>(`.opt[data-c='${c}'][data-m='${m}']`)?.focus();
    return;
  }
  const mo = el.closest<HTMLElement>(".more");
  if (mo) {
    const card = $(`c${mo.dataset.more}`);
    const isOpen = card.classList.toggle("open");
    mo.textContent = isOpen ? T.less : T.more;
    mo.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen) card.scrollIntoView({ block: "nearest" });
  }
});
$("check").addEventListener("click", () => slow("waitCheck", () => { st.checked = true; finishRound(); }));
$("show").addEventListener("click", () => slow("waitShow", () => { st.shown = true; finishRound(); }));
$("next").addEventListener("click", () => {
  if (st.done) { $("result").textContent = ""; newGame(); return; }
  if (st.i + 1 < ROUNDS) {
    st.i += 1;
    $("result").textContent = "";
    newRound();
    section.scrollIntoView({ block: "start" });
    return;
  }
  slow("waitRank", finishGame);
});
$("snd").addEventListener("click", () => { setSound(!soundOn()); render(); });

render();
document.documentElement.classList.add("busy");
fetch(section.dataset.rounds!)
  .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<{ rounds: Round[] }>; })
  .then((d) => { data = d.rounds; newGame(); })
  .catch(() => { $("q").textContent = T.failed; })
  .finally(() => document.documentElement.classList.remove("busy"));

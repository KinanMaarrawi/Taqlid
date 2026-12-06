/* Retro kit: click sounds, the sound setting and the scroll lock during the CRT switch-on.
   The cursors, scrollbars and the CRT itself are CSS (src/styles/retro.css).

   Sounds are made with Web Audio; there are no audio files. Browsers allow sound only after the
   visitor's first click or key press, so the audio engine is created inside a click. */

const root = document.documentElement;
const KEY = "taqlid_sound";

let on = true;
try { on = localStorage.getItem(KEY) !== "0"; } catch { /* storage blocked: keep the default */ }

let ac: AudioContext | null = null;
function ctx(): AudioContext | null {
  if (!ac) {
    const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return null;
    ac = new A();
  }
  if (ac.state === "suspended") void ac.resume();
  return ac;
}

function tone(f: number, at: number, len: number, type: OscillatorType = "sine", vol = 0.12, attack = 0.005): void {
  const a = ctx();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  const t0 = a.currentTime + at;
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + len + 0.05);
}

const SOUNDS = {
  click() { tone(1800, 0, 0.03, "square", 0.03); tone(900, 0.012, 0.03, "square", 0.02); },
  ding() { tone(1318.5, 0, 0.7, "sine", 0.12); tone(2637, 0, 0.35, "sine", 0.03); },
  chord() { tone(220, 0, 0.35, "triangle", 0.1); tone(277.2, 0, 0.35, "triangle", 0.08); tone(329.6, 0, 0.35, "triangle", 0.06); },
  tada() { [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, i * 0.09, 0.9 - i * 0.1, "triangle", 0.09)); },
};
export type Sound = keyof typeof SOUNDS;

export function sfx(kind: Sound): void {
  if (!on) return;
  try { SOUNDS[kind](); } catch { /* audio unavailable: stay silent */ }
}
export const soundOn = (): boolean => on;
export function setSound(value: boolean): void {
  on = value;
  try { localStorage.setItem(KEY, on ? "1" : "0"); } catch { /* not remembered, still applied */ }
}

document.addEventListener("pointerdown", (e) => {
  const t = e.target as Element | null;
  if (t?.closest("[data-nosfx]")) { ctx(); return; }
  if (t?.closest("button, a")) sfx("click");
}, true);

/* No scrolling until the CRT switch-on has finished (about 0.8 s). A timer backs up animationend
   in case the browser never sends it, e.g. in a background tab. */
function lockDuringCrt(): void {
  if (!root.classList.contains("crt") || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  root.classList.add("crt-lock");
  const done = () => { root.classList.remove("crt-lock"); root.removeEventListener("animationend", onEnd); };
  const onEnd = (e: AnimationEvent) => { if (e.animationName === "crt-down") done(); };
  root.addEventListener("animationend", onEnd);
  setTimeout(done, 1300);
}
lockDuringCrt();

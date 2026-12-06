/// <reference types="astro/client" />
/* Regression guard for the CRT bug found on the first deploy (2026-12-06): the production CSS minifier
   rewrote an animation shorthand that had no name to "animation:none", so the built site stayed
   black. Dev mode doesn't minify, so only the deployed site showed it. Every animation shorthand
   must therefore name a @keyframes rule defined in our stylesheets. */
import { describe, expect, it } from "vitest";
import forum from "../styles/forum.css?raw";
import retro from "../styles/retro.css?raw";

const css = (forum + retro).replace(/\/\*[\s\S]*?\*\//g, "");
const keyframes = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]));
const shorthands = [...css.matchAll(/animation\s*:\s*([^;}]+)/g)].map((m) => m[1].trim());

describe("stylesheets", () => {
  it("define animations to check", () => {
    expect(keyframes.size).toBeGreaterThan(0);
    expect(shorthands.length).toBeGreaterThan(0);
  });

  it("name a defined @keyframes rule in every animation shorthand", () => {
    for (const value of shorthands) {
      // One entry per comma-separated animation; the commas inside cubic-bezier() don't count.
      for (const one of value.replace(/\([^)]*\)/g, "()").split(",")) {
        const named = one.trim().split(/\s+/).some((token) => keyframes.has(token));
        expect(named, `animation: ${value}`).toBe(true);
      }
    }
  });
});

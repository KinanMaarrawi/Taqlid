# Taqlid site

Astro static site, served at https://kinan.maarrawi.com/taqlid/ (English) and `/taqlid/ar/` (Arabic).
A 2000s Q&A forum thread: the game "Which AI wrote this?", then the findings and links.

```
pnpm dev          # http://localhost:4321/taqlid/
pnpm build        # -> dist/taqlid/
pnpm test         # game logic (src/lib/game.test.ts)
pnpm typecheck
```

## Where things are

- `src/i18n.ts`: every word on the site, English and Arabic. `game` is sent to the browser.
- `src/components/Forum.astro`: the page. `src/layouts/Base.astro`: head, hreflang, CRT class.
- `src/lib/game.ts`: game logic (no DOM, tested). `src/scripts/game.ts`: the page behaviour.
- `src/scripts/retro.ts` + `src/styles/retro.css`: sounds, cursors, scrollbars, CRT switch-on.
- `public/data/rounds.json`: the game's rounds. Derived, never hand-edited; rebuild with
  `cd analysis && python3 -m taqlid_analysis.game` (reads `runs/pilot/`, the readings and the hand labels).
- `prototype/`: the single-file prototype the site was ported from (reference only).

## Deploy

1. New Netlify site from this repo, base directory `site` (build settings come from `netlify.toml`).
   It then serves `<name>.netlify.app/taqlid/`.
2. In the portfolio's `netlify.toml` (~/PersonalWebsiteMK3), above any catch-all `/*` rule:

```toml
[[redirects]]
  from = "/taqlid"
  to = "/taqlid/"
  status = 301

[[redirects]]
  from = "/taqlid/*"
  to = "https://<name>.netlify.app/taqlid/:splat"
  status = 200
  force = true
```

Node: Astro is pinned to 7.4.1, the last release that runs on Node 22.22. Upgrade Node to 22.23.4 or
later before upgrading Astro.

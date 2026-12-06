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
  `cd analysis && python3 -m taqlid_analysis.game` (reads `runs/pilot/`, the readings and the hand labels),
  which `analysis/rebuild.sh` also runs.

## Deploy

1. New Netlify site from this repo, in the same Netlify team as the portfolio (Netlify does not
   proxy between teams). Set the **package directory** to `site` and leave the base directory
   empty: the site is a package of the pnpm workspace, and Netlify installs dependencies in the base
   directory, where it needs the root `pnpm-lock.yaml`. Build settings come from `site/netlify.toml`.
   The site then serves `<name>.netlify.app/taqlid/`.
2. In the portfolio site's `netlify.toml`, above any catch-all `/*` rule:

```toml
# Taqlid, served from its own Netlify site. Proxies, not redirects: Netlify matches paths with and
# without a trailing slash alike, so a redirect from /taqlid to /taqlid/ would loop.
[[redirects]]
  from = "/taqlid"
  to = "https://<name>.netlify.app/taqlid/"
  status = 200
  force = true

[[redirects]]
  from = "/taqlid/*"
  to = "https://<name>.netlify.app/taqlid/:splat"
  status = 200
  force = true
```

Every path in the built pages is absolute (`/taqlid/...`), so the page also works at the bare
`/taqlid`, without the slash.

Node: Astro is pinned to 7.4.1, the last release that runs on Node 22.22. Upgrade Node to 22.23.4 or
later before upgrading Astro.

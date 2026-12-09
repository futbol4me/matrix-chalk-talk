# Matrix Chalk Talk — Developer & Agent Guide

**Matrix Chalk Talk** *(BETA)* is an interactive linear algebra teaching tool designed to inspire a visual intuition behind the simplest $2 \times 2$ linear transformation, then connect that intuition to the old-school "how to do it" writing skills needed for today's assessment-driven classrooms. Led by **Coach Ed** in his rookie year as a developer with council teammates **Gemini** and **Claude**.

Every core idea pairs an interactive visual stage with a hand-written "on paper / by hand" chalkboard. The entire app ships as **one self-contained HTML file** (`dist/index.html`): inline CSS and JS, base64-embedded handwriting & KaTeX fonts, and zero runtime framework.

## Code style (keep it this way)

The owner is learning JavaScript from this codebase (see `README.md` for the reading order):

- Full-word names: verbs for functions (`buildMultiplyTab`), nouns for data, `isX` for booleans, `UPPER_CASE` for fixed tables. Math letters (`A`, `B`, `E`, `x`, `b`, `m`, `n`, `p`, `k`) stay when they match the textbook.
- Every file starts with a header comment; every function has a short comment saying what it returns and why. Comments explain *why*, not *what*.
- Techniques worth learning (especially callbacks, async timers, `requestAnimationFrame`, `sendBeacon`, closures, event delegation, CSS custom properties) are marked with a `TRICK:` comment (2–4 lines).
- CSS classes, ids and `data-*` attributes are full words (`crossroads-cell`, `#ops-apply`, `data-matrix`). Id prefixes: `mul-`, `sys-`, `ops-`, `history-`, `pic-`, `board-`.
- Prettier formats everything (`npm run format`; config in `.prettierrc`). Do not hand-format.
- No secrets or personal tokens in commits.

## Build and test

```bash
npm install
npm run build          # writes dist/index.html from src/
npm test               # offline Playwright checks on installed Google Chrome
npm run format         # Prettier
npm run check-format   # CI-friendly format check
```

Tests drive the installed Google Chrome (`channel: 'chrome'` in `test/run.js`) so no extra browser download is needed. Screenshots written to `test/*.png` are gitignored.

`build.js` concatenates scripts in this order into one global scope:
`core.js` → `telemetry.js` → `multiply.js` → `equations.js` → `picture.js` → `desmos-graphs.js` → `desmos.js` → `main.js`.

## The tabs

Tabs route on the URL hash (`#scaling`, `#multiply`, `#equations`; `#picture` is currently disabled/greyed out for Lesson 2 rework; empty/unknown hash defaults to `#scaling`):

- **Scaling** (`desmos-graphs.js`, `desmos.js`, `src/graphs/*.json`): two interactive local Desmos API graphs (`Scaling you know` and `Matrix scaling`, baked inline by `build.js`, with a 1-field `url` swap back to `?embed` if desired). Markdown + KaTeX teaching messages; clicking `Start Matrix Multiply →` hands the live `2 × 2` matrix straight into Multiply.
- **Multiply** (`multiply.js`, state `multiplyTab`): 3B1B-style **Falk Crossroads** (`B` above `AB`, `A` left of `AB`), 4 lenses (`crossroads`, `columns`, `rows`, `pieces`), **Flat paper ↔ 3D stage** toggle, Live **90° Abacus Conveyor**, dot-docked scalar pills in Column mix & Row mix, sizes `1..5`, `▶ Animate` sweep, and **Paper drill** exam mode (`Guide: On / Off`).
- **Equations** (`equations.js`, state `equationsTab`): top `A × x = b` section (collapsible so `E` + `History` fit one screen), bottom `E × [A | b]` row-op workshop with dimmed `0R_k` terms, and event-sourced history multiplying out to `A⁻¹`.
- **Picture** (`picture.js`, state `pictureTab`): greyed out in `main.js` (`DISABLED_TABS`) while preserved for Lesson 2 rework (linear combinations & gradual scalar dials).
- **Telemetry** (`telemetry.js`): anonymous, cookieless event batching (`visitor_id` in `localStorage`, `session_id` in `sessionStorage`, `navigator.sendBeacon()` on leave), footer Opt-Out toggle, local JSON export, and ready-to-paste Google Apps Script collector in `docs/google-apps-script-collector.gs`.

## Publishing

Published automatically on every push to `main` via `.github/workflows/pages.yml` at:
https://futbol4me.github.io/matrix-chalk-talk/

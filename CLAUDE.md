# Matrix Chalk Talk — Developer & Agent Guide

**Matrix Chalk Talk** *(BETA)* is a multi-modal interactive linear algebra hub led by **Coach Ed** (with council teammates **Gemini** and **Claude**). It started as a single-page HTML chalkboard and has evolved into a connected three-modality learning loop — **feeling first, then the student's own words, then color-coded symbols, then on-paper drills** (drills stay because math knowledge is locked in that language and students must pass exams):

1. **Interactive Visual Play (Desmos Notebooks — phone-first, full-screen):** Students explore drag-first lessons (**Part 1: Vectors** → **Part 2: Scaling** → **Part 3: Turning the Paper**) with zero slider-fumbling and two-way handoff links back to Chalk Talk. The Notebook JSONs are authored and versioned in the companion `desmos-copilot` repository (`graphs/`), then published to Desmos `/view` URLs wired in `src/desmos-graphs.js`.
2. **Animated Conceptual Bridge (in-app):** The **Falk Crossroads** multiplication stage (with Live 90° Abacus, Column/Row/Outer-layer lenses, and Flat ↔ 3D toggle) and the **Equations** elementary-matrix history ($E_k \cdots E_1 = A^{-1}$) connect visual intuition to algebraic structure.
3. **On-Paper Exam Fluency (in-app):** Every core operation pairs the visual stage with a hand-written chalkboard and **Paper drill** (`Guide: On / Off`) so students build pencil / digital-ink speed for exams.

The web hub itself still compiles down to **one self-contained HTML file** (`dist/index.html`): plain, heavily commented HTML/CSS/JS, base64-embedded handwriting & KaTeX fonts, and zero runtime framework — so curious learners can read *both* the math and the code.

## Code style (keep it this way)

The owner is learning JavaScript from this codebase (see `README.md` for the reading order):

- Full-word names: verbs for functions (`buildMultiplyTab`), nouns for data, `isX` for booleans, `UPPER_CASE` for fixed tables. Math letters (`A`, `B`, `E`, `x`, `b`, `m`, `n`, `p`, `k`) stay when they match the textbook.
- Every file starts with a header comment; every function has a short comment saying what it returns and why. Comments explain *why*, not *what*.
- Techniques worth learning (especially callbacks, async timers, `requestAnimationFrame`, `sendBeacon`, closures, event delegation, CSS Grid `auto-fit`, CSS custom properties) are marked with a `TRICK:` comment (2–4 lines).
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

Tabs route on the URL hash (`#scaling`, `#multiply`, `#equations`; `#picture` is currently disabled/greyed out while preserved for future visual rework; empty/unknown hash defaults to `#scaling`):

- **Scaling** (`desmos-graphs.js`, `desmos.js`, `src/graphs/*.json`): primary **3-Notebook BETA deck** launching full-screen phone-first Desmos Notebooks (**Part 1: Vectors** `h2iswxwt58/view`, **Part 2: Scaling** `3sexo7vzal/view`, **Part 3: Turning the Paper** `fiveziy4mf/view`) + a **Step 4 → Matrix Multiplication** CTA. Below it sits a collapsed `<details>` **Legacy route** (`scaling-legacy`) that lazily boots the original built-in Desmos API prototypes (`Scaling you know` and `Matrix scaling`) only if opened.
- **Multiply** (`multiply.js`, state `multiplyTab`): 3B1B-style **Falk Crossroads** (`B` above `AB`, `A` left of `AB`), 4 lenses (`crossroads`, `columns`, `rows`, `pieces`), **Flat paper ↔ 3D stage** toggle, Live **90° Abacus Conveyor**, dot-docked scalar pills in Column mix & Row mix, sizes `1..5`, `▶ Animate` sweep, and **Paper drill** exam mode (`Guide: On / Off`).
- **Equations** (`equations.js`, state `equationsTab`): top `A × x = b` section (collapsible so `E` + `History` fit one screen), bottom `E × [A | b]` row-op workshop with dimmed `0R_k` terms, and event-sourced history multiplying out to `A⁻¹`.
- **Picture** (`picture.js`, state `pictureTab`): greyed out in `main.js` (`DISABLED_TABS`) while preserved for future visual rework.
- **Telemetry** (`telemetry.js`): anonymous, cookieless event batching (`visitor_id` in `localStorage`, `session_id` in `sessionStorage`, `navigator.sendBeacon()` on leave and on outbound Desmos Notebook clicks), footer Opt-Out toggle, local JSON export, and live `@OnlyCurrentDoc`-scoped Google Apps Script collector (`docs/google-apps-script-collector.gs`). Note: Chalk Talk logs outbound `scaling_notebook_open` clicks, not interactions inside external Desmos Notebook pages.

## Publishing

Published automatically on every push to `main` via `.github/workflows/pages.yml` at:
https://futbol4me.github.io/matrix-chalk-talk/

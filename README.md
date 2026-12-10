# Matrix Chalk Talk *(BETA)*

**Live site:** https://futbol4me.github.io/matrix-chalk-talk/

**Matrix Chalk Talk** is an interactive linear algebra teaching tool designed to inspire a visual intuition behind the simplest $2 \times 2$ linear transformation — and then connect that intuition directly to the old-school *"how to do it"* writing skills necessary for success in today's assessment-driven education system.

### Why This Exists
Visual play wakes up intuition fast — especially for a generation of students who grew up on interactive screens and rarely had someone watching how they put math on paper. Still, math knowledge is locked in symbolic notation and students must pass timed exams. Matrix Chalk Talk bridges **multiple learning modalities** in sequence: **drag-first Desmos Notebooks** (feeling the geometry on desktop or phone) → **animated visual-algebra stages** (Crossroads & row-op history) → **on-paper chalkboard & Paper Drill practice** to build real muscle memory with pencil or digital ink.

### About This Project & Team
Matrix Chalk Talk is an open **BETA** council team project led by **Coach Ed** in his rookie year as a developer, built alongside AI coding teammates **Gemini** (primary builder for the Crossroads Multiply studio, 90° Abacus, 3D stage, telemetry, and public launch) and **Claude** (early architecture, readability refactor, and Scaling foundation).

It is released under the **MIT License** and written in plain, heavily commented HTML, CSS, and JavaScript — zero frameworks — so curious learners can study *both* the math and the code.

### Collaborate & Leave Comments
This is an active **BETA** and an open invitation! Whether you're a math teacher, a student grinding through intro linear algebra, a data science learner, or a developer with ideas:
- **Comments, bugs, and teaching ideas:** open a note on [GitHub Issues](https://github.com/futbol4me/matrix-chalk-talk/issues) (or click **Feedback ↗** right in the app header).
- **Want to collaborate?** Fork the repo, experiment, or drop an issue saying what you'd like to build together — especially around Lesson 2 (vectors, linear combinations, gradual scalar dials) and live iPad digital-ink practice.

---

## What's Inside

- **Scaling** *(starts here — 3-Notebook BETA route)*: three phone-friendly, full-screen Desmos Notebooks that build from intuition to $2 \times 2$ matrices, plus a collapsed **Legacy route** holding the original in-page prototypes:
  1. **Part 1 — Vectors: Scale, Add, and Combine:** pull a vector from $(0,0)$, see copies everywhere, scale/add head-to-tail, hit targets with $a\vec{u} + b\vec{v}$, and walk along columns as a coded map.
  2. **Part 2 — Scaling You Know:** quick refresher stretching graphs, circles, and ellipses with axis-locked handles.
  3. **Part 3 — Turning the Paper:** cut the handles loose — watch two arrows become four numbers, bend whole curves, and fly a star in 3D.
- **Multiply** *(3B1B Falk Crossroads Studio)*: arranges $B$ directly above $AB$ and $A$ to the left of $AB$ so Row $i$ of $A$ and Column $j$ of $B$ intersect right where entry $(i, j)$ lives. Includes four lenses on one stage (**Crossroads + Live 90° Abacus**, **Column mix**, **Row mix**, **Outer layers**), a **Flat paper ↔ 3D stage** toggle, matrices up to `5 × 5`, an **on-paper chalkboard**, and **Paper drill** exam practice (`Guide: On / Off`).
- **Equations**: connects a system of equations to $A\vec{x} = \vec{b}$, shows row operations as left-multiplication by elementary matrices $E$, and tracks the step history $E_k \cdots E_1 = A^{-1}$.
- **Picture** *(coming soon — greyed out during BETA)*: reserved for future visual rework.

---

## Anonymous Usage Stats (Data Science Class Side Project)

To understand how visitors use the site (session length, repeat visits, tab dwell times, Paper Drill accuracy with Guide On vs. Off) — and to build a real dataset for an intro **Data Science / Jupyter Notebook (`pandas`)** project — the page includes a lightweight, cookieless logger ([src/telemetry.js](src/telemetry.js)):

- **Zero personal info:** no cookies, no names, no emails, no IP logging — only random anonymous IDs (`visitor_id` in `localStorage`, `session_id` in `sessionStorage`).
- **Full user control:** click **Anonymous stats: On / Off** in the footer at any time to opt out, or click **Export session JSON** to download your own session log directly for `pandas`.
- **Google Sheet collector:** [docs/google-apps-script-collector.gs](docs/google-apps-script-collector.gs) holds the `@OnlyCurrentDoc`-scoped Apps Script Web App template for logging batches into a single Google Sheet.

---

## Running It Locally

```bash
npm install          # once
npm run build        # writes dist/index.html (one self-contained file)
npm test             # runs offline Playwright checks on installed Chrome
npm run format       # tidies all code with Prettier
npm run check-format # verifies Prettier formatting
```

Open `dist/index.html` in any browser. There is no runtime server and no framework.

### What `npm install` puts in `node_modules`
Everything stays inside this folder (nothing installed globally):

| Package | Why the project needs it |
|---|---|
| `@fontsource/patrick-hand` | Chalkboard handwriting font, embedded inline as base64 |
| `@fontsource-variable/instrument-sans`, `bricolage-grotesque` | Page fonts served locally during offline Playwright tests |
| `katex`, `marked` | Render LaTeX math and Markdown in Scaling messages (inlined by `build.js`) |
| `playwright` | Drives local Chrome for automated UI checks and screenshots |
| `prettier` | Formats all JS and CSS consistently |

---

## How It Works, in One Picture

```
src/style.css ────┐
src/body.html ────┤
src/core.js ──────┤
src/telemetry.js ─┼──► build.js ──► dist/index.html (one self-contained file)
src/multiply.js ──┤
src/equations.js ─┤
src/picture.js ───┤
src/desmos*.js ───┤
src/main.js ──────┘
```

`build.js` joins the source files into a single HTML file (published automatically on every push to `main` via `.github/workflows/pages.yml`). Scripts share one global scope in the order listed above.

### Reading List, in Order (For Learning JavaScript)

Every tricky concept in the codebase is tagged with a `TRICK:` comment (`grep -n "TRICK:" src/*.js src/style.css build.js`):

1. **`build.js`** (~120 lines) — how plain files become one self-contained HTML page.
2. **`src/body.html`** — the fixed page skeleton and `mul-` / `sys-` / `ops-` / `history-` / `board-` ids.
3. **`src/core.js`** — exact `Fraction` arithmetic, `Matrix` helpers, `Board` chalkboard, and `ProductView`.
4. **`src/telemetry.js`** — clean intro to `localStorage` vs `sessionStorage`, `navigator.sendBeacon()`, `visibilitychange`, and CORS-safe `text/plain` batching.
5. **`src/multiply.js`** *(best file for learning callbacks & async timing)*:
   1. Sections 1–2 (`multiplyTab`, `stopMultiplySweep`): one state object driving the UI + `clearInterval`.
   2. Sections 3–4 (`renderCrossroadsGrid`, `fitCrossroads`, `drawCrossroadsBeams`): HTML from state, `requestAnimationFrame`, and walking `offsetParent` for 3D-safe coordinates.
   3. Sections 5–6 (`paintMultiplyTab`, `renderInlineSpines`, `renderAbacusConveyor`): highlighting without rebuilding cells.
   4. Section 9 (`handleCellClick`, `toggleSweepAnimation`, `initMultiplyTab`): event delegation, `ResizeObserver`, and `setInterval`.
6. **`src/equations.js`** — event-sourced step history (`systemAfterSteps`) and Gauss–Jordan `suggestNextStep`.
7. **`src/desmos-graphs.js`** & **`src/desmos.js`** — the 3-Notebook launch deck, lazy-loading the collapsed Legacy `<details>` Desmos graphs, and Markdown/KaTeX rendering.
8. **`src/main.js`** — hash routing (`#scaling`, `#multiply`, `#equations`), keyboard shortcuts, and boot sequence.
9. **`src/style.css`** — CSS custom properties (tokens), light/dark themes, and 3D `preserve-3d` transforms.
10. **`test/run.js`** & **`test/multiply-crossroads.js`** — driving Chrome offline with Playwright.

---

## License

[MIT License](LICENSE) — free to use, adapt, teach from, and build upon.

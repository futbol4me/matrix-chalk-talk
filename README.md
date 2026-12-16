# Matrix Chalk Talk *(BETA)*

**Live site:** https://futbol4me.github.io/matrix-chalk-talk/

**Matrix Chalk Talk** is an interactive linear algebra teaching tool designed to inspire a visual intuition behind the simplest $2 \times 2$ linear transformation — and then connect that intuition directly to the old-school *"how to do it"* writing skills necessary for success in today's assessment-driven education system.

### Why This Exists
This is a rough **BETA** starting point—a friendly call to action to spark the dialogue. If Coach Ed (not a career educator or math pro, just an independent thinker) could pull this together, imagine how far YOU can push it. Let's iterate together!

Our math education tradition has carried timeless symbolic notation since before Jane Austen, and it works—let's keep building on it, while seeing what happens if we try a slightly different angle. Students live in a world of thumbs, taps, Minecraft, Catan, and Mahjong, and everyday "non-math people" (from contractors solving 3D problems on the fly to my longtime haircutter guiding her family's finances) do real math every day. Let's meet students where they live and connect classroom math to that intuition.

Better yet: teachers can tell *their* lessons, in *their* visualizations and *their* own stories. Matrix Chalk Talk uses the tech to make math move—bridging **drag-first Desmos Notebooks** → **animated visual-algebra stages** (Crossroads & row-op history) → **on-paper chalkboard & Paper Drill practice** for real muscle memory.

This is an early glimpse of talking through an idea and watching it become a classroom tool. Built in under a month (~1 week for a draft) using repeatable automations, agentic harness engineering, and a Desmos compiler pipeline, this first lesson plan is ~80% there on the road to edge AI deployment. It also reflects Coach Ed's hands-on push into **citizen AI**—moving from static LLM prompts to agentic loops and local, open-source AI workflows owned by everyday builders.

### About This Project & Team
Matrix Chalk Talk is a council team project led by **Coach Ed** in his rookie year as a developer, built alongside AI coding teammates **Gemini** (primary builder for the Crossroads Multiply studio, 90° Abacus, 3D stage, telemetry, and public launch), **Claude** (early architecture, readability refactor, and Scaling foundation), and **the Reef**—the team's most junior member, a small local LLM serving as a capable Desmos graph writer.

It is released under the **MIT License** and written in plain, heavily commented HTML, CSS, and JavaScript — zero frameworks — so curious learners can study *both* the math and the code.

While this is independent work—recreating the wheel on our own terms from Coach Ed's [circa-2019 Desmos transformation sketch](https://www.desmos.com/calculator/t0x5spu8hg) (inspired by [this first Linear Algebra class](https://youtube.com/playlist?list=PLVzSe__TONVtPjoXxqsbRvNkitldVZY8q&si=7aMgRBvVT5LQRKXP))—we love Grant Sanderson's [3Blue1Brown](https://www.3blue1brown.com/topics/linear-algebra) videos (even without having watched the full series). Building things your own way, imperfections and all, is how real understanding sticks.

#### About Coach Ed
From **Bronx PS 108** as an immigrant kid from Korea, to a fancy boarding school and an Ivy, Ed went from early VC and a semiconductor packaging startup to two decades on Wall Street (equity research MD and hedge fund Partner), smart-kitchen tech, teaching urban public high school, and part-time tutoring at City College.

Two early sparks drive this project: an **Apple II** that traded messy handwriting for exact **BASIC** code, and math teacher **Mike Brown** (Dan Brown's father), who taught around a round table—demanding students argue every idea out loud in words and valuing precise thinking over arithmetic slips. Matrix Chalk Talk brings that same spirit to dynamic visual tools.

Two early sparks drive this project: an **Apple II** that traded messy handwriting for exact **BASIC** code, and math teacher **Mike Brown** (Dan Brown's father), who taught around a round table—demanding students argue every idea out loud in words and valuing precise thinking over arithmetic slips. Matrix Chalk Talk brings that same spirit to dynamic visual tools.

![Coach Ed wrangling symbolic soup and a flying abacus in the workshop](docs/Gemini_Generated_Image_ga5rrkga5rrkga5r.jpeg)

### Collaborate & Leave Comments
Whether you're a math teacher, a student grinding through intro linear algebra, a data science learner, or a developer with ideas:
- **Follow along:** [Follow Coach Ed (`@futbol4me`) on GitHub](https://github.com/futbol4me) or star this repo to catch new lessons and updates.
- **Comments, bugs, and teaching ideas:** open a note on [GitHub Issues](https://github.com/futbol4me/matrix-chalk-talk/issues) (or click **Feedback ↗** right in the app header).
- **Want to collaborate?** Fork the repo, experiment, or drop an issue saying what you'd like to build together—especially around live iPad digital-ink practice. Until math tests go away, students still have to write clearly under time pressure, and building that physical writing fluency is half the battle.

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

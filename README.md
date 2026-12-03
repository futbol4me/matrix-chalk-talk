# Matrix Chalk Talk

An interactive page for an intro linear algebra class. Every idea is shown two ways at once:
typed matrices you can point at, and a black "chalkboard" that writes the same working out by hand.

It has four tabs:

- **Scaling**: a visual intro to scaling in a matrix multiply, built in Desmos and embedded in the page. It needs an internet connection.

- **Multiply**: the product AB, read three ways. By columns, AB mixes A's columns. By rows, AB mixes B's rows. By column × row, AB is a sum of simple pieces.
- **Equations**: a system of equations is one matrix equation, Ax = b. A row operation is also a matrix, E. Each E you apply is kept in a history, and when the system is solved, the product of all the E's is A⁻¹.
- **Picture**: Ax drawn as a walk along A's two columns, with draggable arrows.

## Running it

```
npm install          # once
npm run build        # writes dist/index.html
npm test             # runs the browser tests and saves screenshots to test/*.png
npm run format       # tidies all code with Prettier
```

Open `dist/index.html` in a browser to use the page. There is no server and no framework.

The tests drive the Google Chrome already installed on your computer. On a machine without Chrome,
run `npx playwright install chromium` once (about 600 MB, kept in a cache folder outside the project).

### What this installs, and how to remove it

Everything lives inside this project folder, in `node_modules` (about 27 MB). Nothing is installed system-wide.
Delete `node_modules` to remove it all; `npm install` brings it back. What is in there, and why:

| Package | Why the project needs it |
|---|---|
| @fontsource/patrick-hand | the chalkboard handwriting font; the build embeds it in the page |
| @fontsource-variable/instrument-sans, bricolage-grotesque | the two page fonts, served locally during tests so tests work offline |
| playwright | lets the tests open the page in Chrome, click around, and take screenshots |
| prettier | formats the code |
| katex, marked | render the Desmos teaching messages (LaTeX math and Markdown); the build pastes them into the page |

Node.js itself (which runs the build and the tests) is the one thing that must already be on the computer.

## How it works, in one picture

```
src/style.css ─┐
src/body.html ─┤
src/core.js ───┤                       ┌──────────────────────────────┐
src/multiply.js┼──► build.js ──► dist/index.html (one self-contained file)
src/equations.js                       └──────────────────────────────┘
src/picture.js ┤
src/main.js ───┘
```

**build.js** glues everything into one HTML file. The CSS goes in a `<style>` tag, the page skeleton in `<body>`,
and the five scripts are joined into one `<script>`. Because they are joined, the scripts share one global scope.
A later file can call anything an earlier file defined, so the order matters:

1. **core.js** is the toolbox every tab uses. It defines exact fractions, matrix math, the chalkboard, the flying-number animation, and the typed `A × B = C` row.
2. **multiply.js**, **equations.js** and **picture.js** are one file per tab. Each one uses the toolbox.
3. **desmos-graphs.js** lists the Scaling tab's buttons: each has a name, a teaching message and a Desmos link. **desmos.js** turns that list into buttons and a graph frame. To add a button, follow the steps at the top of desmos-graphs.js. Messages are written as Markdown with LaTeX math between `$` signs; KaTeX and marked render them.
4. **main.js** runs last. It switches tabs, handles the keyboard, and starts everything.

### Every tab follows the same pattern

Once you understand one tab, you can read the others. Each tab has:

| Piece | Multiply example | What it is |
|---|---|---|
| A **state object** | `multiplyTab` | Everything the tab remembers: the matrices, which view, what is in focus. |
| A **build** function | `buildMultiplyTab()` | Redraws the whole tab from the state. Used after big changes, like a new preset. |
| A **paint** function | `paintMultiplyTab()` | Updates only highlights, captions, flying numbers and the board. Used after small changes, like moving the pointer. |
| **Board lines** | `multiplyBoardLines()` | Returns the list of chalkboard lines for the current state. |
| An **init** function | `initMultiplyTab()` | Runs once at start-up and connects buttons and events to the state. |

Event handlers never draw anything themselves. They change the state, then call build or paint.
This one rule keeps the page and the state from drifting apart.

### The shared pieces in core.js

- **Fraction** does exact arithmetic. `0.1 + 0.2` is not exactly `0.3` for a computer, but `1/3` stays `1/3` here. Every matrix entry is a Fraction.
- **Matrix** holds plain functions for multiplying, comparing, and converting to and from text. A matrix is just an array of rows.
- **ProductView** draws a row of three bracketed matrices, A × B = C. It sizes the cells to fit the screen, highlights the focus, and reports what the viewer points at, clicks or types. Every tab uses it at least once.
- **Board** is the chalkboard. You give it a list of lines, and it replaces only the lines that changed, so highlights can move smoothly.
- **flyGhosts** draws the "weights fly into place" animation. Floating copies of numbers slide from where they come from to where they are used.

## Glossary

- **Weights**: the numbers that say how much of each column or row to take. In the Columns view, column j of B holds the weights for mixing A's columns.
- **Ghost**: a floating copy of a number that flies to where it is used.
- **Focus**: the row, column or piece the page is explaining right now. Pointing, clicking and the arrow keys move it.
- **Board line**: one line on the chalkboard, written as `{ html, classes, attribute }`.
- **k colors**: the colors `--k1` to `--k4` mark the summation index k. Numbers with matching colors are the ones that multiply together.
- **Preset**: a ready-made example from a drop-down or button group.

## Tricks worth learning

The code points out techniques that junior programmers should know, each marked with a `TRICK:` comment.
To list them all:

```
grep -n "TRICK:" src/*.js src/style.css build.js
```

Examples include event delegation, forcing a reflow to start a CSS animation, keeping fractions in a canonical form,
storing history instead of the current state ("event sourcing"), and skipping work with cache keys.

## Reading list, in order

Read in this order. Each file only depends on the ones before it.

1. **build.js**, about 60 lines. It shows how the pieces become one page.
2. **src/body.html**. This is the page skeleton. Notice the empty containers the code fills in, and the id prefixes.
3. **src/core.js**. Read it in these steps:
   1. `$`, `$$`, `range` (tiny helpers)
   2. `Fraction`, then `Matrix` and `determinant`
   3. `rowOperationLabel` and `recognizeSpecialMatrix`, which explain what a matrix does
   4. The chalk helpers (`chalkWord`, `chalkMatrix`, ...), then `Board`
   5. `flyGhosts`
   6. `ProductView`, the longest part. Read `build`, then `paint`.
4. **src/main.js**. Read it now, before the tabs, to see how everything starts: `start()` near the bottom, then `showTab()`.
5. **src/multiply.js** *(the Falk Crossroads + 90° Abacus studio — best place to learn callbacks & async timing)*. Read it in 4 short bites:
   1. **Sections 1–2 (`multiplyTab`, `stopMultiplySweep`, `loadMultiplyPreset`):** how one plain state object drives everything, and how `clearInterval` stops a timer.
   2. **Sections 3–4 (`renderCrossroadsGrid`, `fitCrossroads`, `drawCrossroadsBeams`):** how HTML is built from state, why `requestAnimationFrame` waits one frame before drawing SVG lines, and why `localBoxIn` walks `offsetParent` instead of using `getBoundingClientRect()` in 3D.
   3. **Sections 5–6 (`paintMultiplyTab`, `renderInlineSpines`, `renderAbacusConveyor`):** how highlighting works without rebuilding cells, and how the 4 small Abacus builders (`buildCrossroadsAbacusHTML`, etc.) stay short.
   4. **Section 9 (`handleCellClick`, `toggleSweepAnimation`, `initMultiplyTab`):** event delegation (`event.target.closest`), `ResizeObserver` callbacks, and `setInterval` timers.
6. **src/equations.js**. Start with the comment on `equationsTab` and with `systemAfterSteps`. They explain how history works. Then read `suggestNextStep`, which is Gauss–Jordan elimination one step at a time.
7. **src/picture.js**. This is the shortest tab. Read `drawPlot` for SVG drawing and the pointer handlers for dragging.
8. **src/desmos-graphs.js**, then **src/desmos.js**. The first is just a list you edit. The second is short: it builds the buttons, swaps the message and graph on a click, and only loads Desmos when the tab opens.
9. **src/style.css**. Read the header first for the color tokens, then skim by section.
10. **test/run.js**, then any test, to see how the page is driven by a script and checked with screenshots.

## Where things are published

The live page is a private claude.ai artifact. The plan is to also publish `dist/index.html` with GitHub Pages
(a workflow in `.github/workflows/pages.yml` builds and deploys it on every push to `main`).

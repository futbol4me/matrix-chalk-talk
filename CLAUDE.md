# Matrix Chalk Talk

An interactive teaching page for an intro college linear algebra class. Students start from a low base and rarely write by hand, so every idea is shown two ways: typed matrices you can point at, and a "chalkboard" panel that shows the same working the way a teacher would write it out.

The whole app ships as **one self-contained HTML file** (`dist/index.html`): inline CSS and JS, the handwriting font embedded as base64, and two Google Fonts loaded from fonts.googleapis.com. No framework, no bundler.

## Code style (keep it this way)

The owner is learning from this code, so it is written for a beginning coder (see README.md for the overview and reading order):

- Full-word names: verbs for functions (`buildMultiplyTab`), nouns for data, `isX` for booleans, UPPER_CASE for fixed tables. Math letters (`A`, `B`, `E`, `x`, `b`, `m`, `n`, `p`, `k`) stay when they match the textbook.
- Every file starts with a header comment; every function has a short comment saying what it returns and why. Comments explain why, not what.
- Techniques worth learning are marked with a `TRICK:` comment (2–4 lines). Add one when you use a new technique.
- CSS classes, ids and `data-*` attributes are full words (`chalk-result`, `#ops-apply`, `data-matrix`). Id prefixes: `mul-`, `sys-`, `ops-`, `history-`, `pic-`, `board-`.
- Prettier formats everything (`npm run format`; config in `.prettierrc`). Do not hand-format.
- Bugs found along the way get fixed and mentioned, not just reported.

## Build and test

```
npm install
npm run build          # writes dist/index.html from src/
npm test               # Playwright tests, run on the installed Google Chrome
npm run format         # Prettier
```

The owner does not want extra installs on their laptop: tests use the installed Google Chrome (`channel: 'chrome'` in `test/run.js`), so do not run `npx playwright install` here. `CHROME_PATH` overrides the browser; the bundled Chromium is only a fallback for machines without Chrome. Do not install anything globally. Tests write screenshots to `test/*.png` (gitignored); look at them, they are the main check that a layout or animation change worked. `test/old/` holds scripts from before the rename; they no longer run.

`build.js` concatenates, in this order: `core.js`, `multiply.js`, `equations.js`, `picture.js`, `desmos-graphs.js`, `desmos.js`, `main.js`. They share one global scope, so later files call functions from earlier ones directly. Before them it inlines two libraries from node_modules: KaTeX (its CSS with fonts as base64 woff2, plus `katex.min.js`) and marked (`marked.min.js`), used by the Scaling tab's messages.

## The tabs

Tabs are routed on the URL hash: `#scaling`, `#multiply`, `#equations`, `#picture` (a missing or unknown hash opens Multiply). Multiply, Equations and Picture follow this pattern: Each tab has a state object, a build function (redraw everything), a paint function (highlights, captions, ghosts, board only), a board-lines function, and an init function. Handlers change state, then call build or paint.

- **Multiply** (`multiply.js`, state `multiplyTab`): AB read three ways, views `'columns'`, `'rows'`, `'pieces'` (Column × row). Display `'numbers'` or `'symbols'`, editable entries, resizable shapes (1 to 4), presets, Practice mode (students type AB's entries). Clicking an entry of AB pins it and replays its dot-product flight.
- **Equations** (`equations.js`, state `equationsTab`): top half (`sys-`) shows Ax⃗ = b⃗ as a system of equations. Bottom half (`ops-`) is an editable matrix E acting on [A | b]; each row of E is read out as a row operation (R₂ → −2R₁ + 1R₂ + 0R₃) and as the equation it produces. Applying E adds to `steps`; the current system is always recomputed from the original plus `steps` (`systemAfterSteps`). The history (`history-`) shows the product of all the E's, which becomes A⁻¹ when the system is solved. Clicking a row replays its flight.
- **Scaling** (`body.html` section + `desmos.js`): the owner's Desmos graph, a visual intro to scaling in a matrix multiply, shown as an embed. The owner builds visuals in Desmos using embeds only (the Desmos API was considered and set aside: it needs a key from Desmos and breaks offline use). The tab shows named buttons, a teaching message and one smaller frame (`--desmos-frame-size` in style.css). Buttons are listed in `src/desmos-graphs.js` (`DESMOS_GRAPHS`, `{ tab, button, message, url }`; data only, written for a very junior coder to copy a block and paste a Desmos link). `src/desmos.js` holds the logic (`embedAddress` adds `?embed` to `/calculator/` links and leaves other Desmos links, like notebooks, as pasted; notebooks show Desmos's site header). Messages are `String.raw` template literals (LaTeX backslashes as written) in Markdown with `$…$` / `$$…$$` math; `renderMessage` pulls the math out, runs marked, then puts back KaTeX output (`throwOnError: false`, so typos show red); boxes are marked `data-desmos-tab`, and the frame gets its `src` only once its tab is first shown. Embeds cannot talk to the page, so they do not sync with matrices or boards. They need internet, and the claude.ai artifact likely blocks them.
- **Picture** (`picture.js`, state `pictureTab`): 2D plot of Ax⃗ as a tip-to-tail walk along A's columns, with draggable column tips.

## Core pieces (`core.js`)

- `Fraction`: exact fractions. All arithmetic is exact; never use floats for matrix entries (`toNumber()` is only for drawing the plot).
- `Matrix`: helpers (multiply, identity, equal, toStrings/fromStrings). `determinant`; `recognizeSpecialMatrix` recognizes elementary/permutation/diagonal matrices; row operations are `{ type, target, source, factor }`.
- `ProductView`: renders the typed `A × B = C` row (internally always 'A', 'B', 'C'), sizes cells to fit (`fit()`), paints focus (`paint({ view, row, column, term, entry })`). Spec options worth knowing: `cellText` (override what a matrix's cells show), `gutterBeforeB` (reserve a left gutter before B for flying labels), `roomBelow` (reserve space under the row), `dividerAfterColumn` (vertical bar for augmented matrices). Handlers: `onPoint`, `onLeave`, `onClick`, `onInput`, `onChange`, `onResize`.
- `Board`: the chalkboard. `write(lines)` only replaces lines whose content changed, so highlights can transition smoothly. Each line is `{ html, classes, attribute }`. The `chalkWord`, `chalkGroup`, `chalkSum`, `chalkMatrix`, `chalkColumn`, `chalkRow` helpers build chalk markup. `chalkMatrix` takes a highlight mode (`'row'`, `'col'`, `'entry'`) so matching entries can be highlighted in place (`markBoardEntries`, `markSystemBoard`).
- `flyGhosts(host, items, animate, options)`: the "weights fly into place" animation. Items are `{ from, to, text, colorClass, placement, gutterX, landingY, fontSize }`. `placement: 'right' | 'left'` squeezes beside a cell's number, `'gutter'` right-aligns at `gutterX`, anything else centers at `landingY` (`'below'`, `'above'`). Nothing flies until the viewer first hovers a workbench or presses a key (`flyingEnabled`, armed in `main.js`).

## Teaching rules the design follows (keep these)

- **The weights fly; what they mix stays put.** Columns view: column j of B drops under A's columns. Rows view: row i of A flies in front of B's rows. Pointing at one entry of AB: the weights land beside the exact cells they multiply. Column × row: column k of A lands down the side of piece k, row k of B across its top. Equations: x, y, z fly beside the coefficients of the row in focus; row i of E flies in front of the rows of [A | b].
- Colors encode the summation index k (`--k1`…`--k4` on the page, `.chalk-k1`… on the board), so matching colors are what multiply together.
- The board updates instantly (no write-on effect). Only highlights move. Keep highlights soft.
- Vectors get an arrow (`vectorName()` helper / `.vec` class) so the vector x⃗ is never confused with the number x.
- Default examples include negative numbers; the main 3 × 3 system eliminates in whole numbers.
- Wide screens (≥1060px) put the board beside the controls and pin it in view; narrower screens stack.

## State and hot reload

`main.js` exposes `snapshot()` / `restore()` for the claude.ai artifact viewer's hot reload (`window.claude.hot`). Outside that viewer they are unused. If you add state that should survive a republish, add it to both.

## Where it is published

The live page is a private claude.ai artifact: https://claude.ai/artifact/9LsUGF6RM4gMJNUbAD9A86 . A Claude Code session cannot update that artifact directly unless it has the claude.ai artifacts tools; otherwise build `dist/index.html` and either publish it from a claude.ai chat or host it anywhere static. A GitHub Pages workflow (`.github/workflows/pages.yml`) builds and deploys on every push to `main` once the repo is on GitHub.

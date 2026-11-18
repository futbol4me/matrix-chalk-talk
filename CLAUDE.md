# Matrix Chalk Talk

An interactive teaching page for an intro college linear algebra class. Students start from a low base and rarely write by hand, so every idea is shown two ways: typed matrices you can point at, and a "chalkboard" panel that shows the same working the way a teacher would write it out.

The whole app ships as **one self-contained HTML file** (`dist/index.html`): inline CSS and JS, the handwriting font embedded as base64, and two Google Fonts loaded from fonts.googleapis.com. No framework, no bundler.

## Build and test

```
npm install
npm run build          # writes dist/index.html from src/
npm test               # Playwright smoke tests; needs `npx playwright install chromium` once
```

Set `CHROME_PATH` to use an installed Chrome instead of Playwright's bundled one. Tests write screenshots to `test/*.png` (gitignored); look at them, they are the main check that a layout or animation change worked.

`build.js` concatenates, in this order: `core.js`, `multiply.js`, `eliminate.js`, `picture.js`, `main.js`. They share one global scope, so later files call functions from earlier ones directly.

## The three tabs

Tabs are routed on the URL hash: `#multiply`, `#equations`, `#picture`.

- **Multiply** (`multiply.js`, state object `mul`): AB read three ways: Columns, Rows, Column × row. Numbers or Symbols, editable entries, resizable shapes (1 to 4), presets, Practice mode (students type AB's entries).
- **Equations** (`eliminate.js`, state object `el`; the file name is historical): top half shows Ax⃗ = b⃗ as a system of equations. Bottom half is an editable matrix E acting on [A | b]; each row of E is read out as a row operation (R₂ → −2R₁ + 1R₂ + 0R₃) and as the equation it produces. Applying E builds a step history; stepping through it shows the product of all the E's, which becomes A⁻¹ when the system is solved.
- **Picture** (`picture.js`, state object `pic`): 2D plot of Ax⃗ as a tip-to-tail walk along A's columns, with draggable column tips.

## Core pieces (`core.js`)

- `F`: exact fractions. All arithmetic is exact; never use floats for matrix entries.
- `Mx`: matrix helpers (multiply, identity, compare, parse). `detF` for determinants, `describeElem` recognizes elementary/permutation/diagonal matrices.
- `ProductView`: renders the typed `X × Y = Z` row of three bracketed matrices, sizes cells to fit (`fit()`), paints focus rings (`paint()`). Options worth knowing: `text` (override what a matrix's cells show), `gutB` (reserve a left gutter before B for flying labels), `below` (reserve space under the row), `sep` (vertical bar for augmented matrices).
- `Board`: the chalkboard. `write(lines)` only replaces lines whose content changed, so highlights can transition smoothly. Each line is `{ html, cls, attr }`. The `W`, `G`, `sum`, `bm`, `colv`, `rowv` helpers build chalk markup. Board brackets accept a `hl` mode (`'r'`, `'c'`, `'rc'`) so matching entries can be highlighted in place (`mulMark`, `sysMark`).
- `flyGhosts(host, items, fly, opts)`: the "weights fly into place" animation. Copies of source cells travel to a target: `place: 'right' | 'left'` squeezes beside a cell's number, `'gutter'` right-aligns at a given x, anything else centers at a given y (`'below'`, `'above'`). Nothing flies until the viewer first hovers a panel or presses a key (`ghostsOn`, armed in `main.js`).

## Teaching rules the design follows (keep these)

- **The weights fly; what they mix stays put.** Columns view: column j of B drops under A's columns. Rows view: row i of A flies in front of B's rows. Pointing at one entry of AB: the weights land beside the exact cells they multiply. Column × row: column k of A lands down the side of piece k, row k of B across its top. Equations: x, y, z fly beside the coefficients of the row in focus; row i of E flies in front of the rows of [A | b].
- Colors encode the summation index k (`--k1`…`--k4` on the page, `.ck1`… on the board), so matching colors are what multiply together.
- The board updates instantly (no write-on effect). Only highlights move. Keep highlights soft.
- Vectors get an arrow (`vec()` helper / `.vec` class) so the vector x⃗ is never confused with the number x.
- Default examples include negative numbers; the main 3 × 3 system eliminates in whole numbers.
- Wide screens (≥1060px) put the board beside the controls and pin it in view; narrower screens stack.

## State and hot reload

`main.js` exposes `snapshot()` / `restore()` for the claude.ai artifact viewer's hot reload (`window.claude.hot`). Outside that viewer they are unused. If you add state that should survive a republish, add it to both.

## Where it is published

The live page is a private claude.ai artifact: https://claude.ai/artifact/9LsUGF6RM4gMJNUbAD9A86 . A Claude Code session cannot update that artifact directly unless it has the claude.ai artifacts tools; otherwise build `dist/index.html` and either publish it from a claude.ai chat or host it anywhere static (for example GitHub Pages).

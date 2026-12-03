/*
 * multiply.js — 3B1B Crossroads Stage + 90° Abacus Conveyor + Paper Drill.
 *
 * Instead of writing A × B = AB in a flat line where the eye has to jump and
 * mentally rotate B's columns mid-air, the Falk Crossroads places:
 *
 *                 [   B   ]  (n × p)
 *                     ↓
 *     [  A  ]  →  [  AB   ]  (m × p)
 *     (m × n)
 *
 * Row i of A shoots straight right; Column j of B drops straight down.
 * They intersect cleanly at entry (i, j) of AB — and the Live 90° Abacus
 * physically tips Column j of B by 90° onto Row i of A, pairs each color-coded
 * bead, multiplies, and sums into the golden crucible.
 *
 * Four lenses share ONE Crossroads geometry (no brain-break switching views):
 *   crossroads  entry (i, j) dot product + 90° Abacus (paper exam lock-in)
 *   columns     Scaling view: Column j of B scales A's columns
 *   rows        Equations view: Row i of A swings 90° beside B's rows
 *   pieces      Outer layers: sum of rank-1 slices (col k of A) × (row k of B)
 */

/* The coefficient matrix of the main Equations example; several presets reuse it. */
const EXAMPLE_MATRIX = [
  [1, 2, -1],
  [2, 5, -3],
  [-1, -3, 3],
];

const MULTIPLY_PRESETS = [
  {
    id: 'plain',
    label: 'Plain 3 × 3 product',
    A: [
      [1, -2, 0],
      [0, 1, 3],
      [2, 0, -1],
    ],
    B: [
      [2, 1, 0],
      [-1, 0, 2],
      [0, 3, 1],
    ],
    view: 'crossroads',
  },
  {
    id: 'scaling-bridge',
    label: 'From Scaling: 2 × 2 times 2 × 3',
    A: [
      [2, 1],
      [0, 1],
    ],
    B: [
      [3, -3, -1],
      [-1, 2, 1],
    ],
    view: 'columns',
    note: 'Same 2 × 2 shear from the Scaling tab acting on 3 point-columns at once: each column of B mixes A’s two basis columns.',
  },
  {
    id: 'rect-5',
    label: '5-bead Abacus: 2 × 5 times 5 × 3',
    A: [
      [1, 0, -2, 3, 1],
      [2, -1, 1, 0, 2],
    ],
    B: [
      [1, 2, 0],
      [0, -1, 3],
      [2, 1, -1],
      [-1, 0, 2],
      [3, 1, 1],
    ],
    view: 'crossroads',
    note: 'Notice why inner 5 collapses: A shoots 5 numbers across, B drops 5 numbers down, and all 5 pairs sum into one entry of the 2 × 3 result.',
  },
  {
    id: 'matrix-times-vector',
    label: 'Matrix times a vector (Ax)',
    A: [
      [1, -2, 0],
      [0, 1, 3],
      [2, 0, -1],
    ],
    B: [[2], [-1], [3]],
    view: 'columns',
    note: 'With one column in B, this is plain <b>Ax</b>: one mix of A’s columns. Adding more columns to B just runs more vectors through the same machine.',
  },
  {
    id: 'row-operation',
    label: 'Row operation (E on the left)',
    A: [
      [1, 0, 0],
      [-2, 1, 0],
      [0, 0, 1],
    ],
    B: EXAMPLE_MATRIX,
    view: 'rows',
  },
  {
    id: 'column-operation',
    label: 'Column operation (E on the right)',
    A: EXAMPLE_MATRIX,
    B: [
      [1, -2, 0],
      [0, 1, 0],
      [0, 0, 1],
    ],
    view: 'columns',
  },
  {
    id: 'swap-rows',
    label: 'Swap rows (permutation on the left)',
    A: [
      [0, 1, 0],
      [1, 0, 0],
      [0, 0, 1],
    ],
    B: EXAMPLE_MATRIX,
    view: 'rows',
  },
  {
    id: 'scale-rows',
    label: 'Scale rows (diagonal on the left)',
    A: [
      [2, 0, 0],
      [0, 1, 0],
      [0, 0, -1],
    ],
    B: EXAMPLE_MATRIX,
    view: 'rows',
  },
  {
    id: 'inverse',
    label: 'A matrix times its inverse',
    A: [
      [6, -3, -1],
      [-3, 2, 1],
      [-1, 1, 1],
    ],
    B: EXAMPLE_MATRIX,
    view: 'rows',
    note: 'The product is the identity I, so A here is the inverse of B. The Equations tab shows where this A comes from.',
  },
  {
    id: 'column-times-row',
    label: 'One column times one row (5 × 1 × 1 × 5)',
    A: [[1], [-2], [3], [0], [2]],
    B: [[2, 0, -1, 3, 1]],
    view: 'pieces',
    note: 'A single 5 × 1 column times a 1 × 5 row fills a whole 5 × 5 rank-1 sheet. Every row is a multiple of the same row.',
  },
];

/* Shared tab state (compatible with main.js snapshot/restore and equations.js). */
const multiplyTab = {
  A: null,
  B: null,
  AB: null,
  view: 'crossroads', // 'crossroads' | 'columns' | 'rows' | 'pieces'
  stageMode: 'flat', // 'flat' | '3d'
  display: 'numbers', // 'numbers' | 'symbols'
  focusRow: 0,
  focusColumn: 0,
  focusTerm: 0,
  hoveredEntry: null,
  pinnedEntry: null,
  isEditing: false,
  isPracticing: false,
  practiceGuide: true,
  answers: {},
  answersRevealed: false,
  note: '',
  preset: 'plain',
  lastFlightKey: null,
  sweepTimer: null,
  turnCounter: 0,
};

let multiplyBoard;
/* main.js calls multiplyView.fit() when switching tabs. */
const multiplyView = {
  fit() {
    fitCrossroads();
  },
};

const multiplySizes = () => ({
  m: multiplyTab.A.length,
  n: multiplyTab.B.length,
  p: multiplyTab.B[0].length,
});

function currentFocus() {
  const entry = multiplyTab.hoveredEntry || multiplyTab.pinnedEntry;
  return {
    row: entry ? entry[0] : multiplyTab.focusRow,
    column: entry ? entry[1] : multiplyTab.focusColumn,
    entry,
  };
}

function isEntrySolved(row, col) {
  if (!multiplyTab.isPracticing || multiplyTab.answersRevealed) return true;
  const typed = Fraction.parse(multiplyTab.answers[row + ',' + col] || '');
  return !!typed && typed.equals(multiplyTab.AB[row][col]);
}

function isFocusedGroupSolved() {
  const { m, p } = multiplySizes();
  const focus = currentFocus();
  if (multiplyTab.view === 'crossroads') return isEntrySolved(focus.row, focus.column);
  if (multiplyTab.view === 'columns') return range(m).every((r) => isEntrySolved(r, focus.column));
  if (multiplyTab.view === 'rows') return range(p).every((c) => isEntrySolved(focus.row, c));
  return range(m).every((r) => range(p).every((c) => isEntrySolved(r, c)));
}

function stopMultiplySweep() {
  if (multiplyTab.sweepTimer) {
    clearInterval(multiplyTab.sweepTimer);
    multiplyTab.sweepTimer = null;
  }
  const btn = $('#mul-play');
  if (btn) {
    btn.textContent = '▶ Animate';
    btn.setAttribute('aria-pressed', 'false');
  }
}

function loadMultiplyPreset(preset) {
  stopMultiplySweep();
  multiplyTab.A = Matrix.fromNumbers(preset.A);
  multiplyTab.B = Matrix.fromNumbers(preset.B);
  multiplyTab.view = preset.view || 'crossroads';
  multiplyTab.note = preset.note || '';
  multiplyTab.preset = preset.id || '';
  multiplyTab.focusRow = 0;
  multiplyTab.focusColumn = 0;
  multiplyTab.focusTerm = 0;
  multiplyTab.pinnedEntry = null;
  multiplyTab.hoveredEntry = null;
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
}

/* Live handoff from Scaling tab (desmos.js) into Multiply Crossroads. */
function loadMultiplyFromScaling(ux, uy, vx, vy) {
  stopMultiplySweep();
  const toNiceFraction = (val) => {
    const rounded = Math.round(val * 10) / 10;
    const f = Fraction.parse(String(rounded));
    return f || new Fraction(Math.round(val));
  };
  const isIdentityish =
    Math.abs(ux - 1) < 0.05 && Math.abs(uy) < 0.05 && Math.abs(vx) < 0.05 && Math.abs(vy - 1) < 0.05;
  const A = isIdentityish
    ? Matrix.fromNumbers([
        [2, 1],
        [0, 1],
      ])
    : [
        [toNiceFraction(ux), toNiceFraction(vx)],
        [toNiceFraction(uy), toNiceFraction(vy)],
      ];
  // Scene 2 & 3 points from Scaling: x1=(3,-1), x2=(-3,2), x3=(-2,1)
  const B = Matrix.fromNumbers([
    [3, -3, -2],
    [-1, 2, 1],
  ]);
  multiplyTab.A = A;
  multiplyTab.B = B;
  multiplyTab.view = 'columns';
  multiplyTab.display = 'numbers';
  multiplyTab.isEditing = false;
  multiplyTab.isPracticing = false;
  multiplyTab.preset = isIdentityish ? 'scaling-bridge' : '';
  multiplyTab.note = isIdentityish
    ? 'Brought from Scaling (loaded a 2 × 2 shear since A was still I). Click any cell in AB or switch to Crossroads to watch the 90° Abacus sum.'
    : 'Brought your live 2 × 2 matrix A straight from Scaling! Column 1 and Column 2 of A are your dragged basis vectors acting on 3 points in B.';
  multiplyTab.focusRow = 0;
  multiplyTab.focusColumn = 0;
  multiplyTab.focusTerm = 0;
  multiplyTab.pinnedEntry = null;
  multiplyTab.hoveredEntry = null;
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
  location.hash = '#multiply';
  showTab('multiply');
  buildMultiplyTab(true);
}

function forgetOldNumbers() {
  stopMultiplySweep();
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
  multiplyTab.pinnedEntry = null;
  multiplyTab.hoveredEntry = null;
  multiplyTab.note = '';
  multiplyTab.preset = '';
}

function resizeMatrix(M, rowCount, columnCount) {
  return range(rowCount).map((i) => range(columnCount).map((j) => (M[i] && M[i][j]) || randomEntry()));
}

/* Color class for inner index k (supports 1..5). */
const mulColorClass = (k) => 'mk' + ((k % 5) + 1);
const mulChalkColor = (k) => 'chalk-k' + ((k % 5) + 1);

/* ================================================================
 * Build the Falk Crossroads DOM
 * ================================================================ */
function buildMultiplyTab(animate = true) {
  const tab = multiplyTab;
  if (!['crossroads', 'columns', 'rows', 'pieces'].includes(tab.view)) tab.view = 'crossroads';
  tab.AB = Matrix.multiply(tab.A, tab.B);
  const { m, n, p } = multiplySizes();
  tab.focusRow = Math.min(tab.focusRow, m - 1);
  tab.focusColumn = Math.min(tab.focusColumn, p - 1);
  tab.focusTerm = Math.min(tab.focusTerm, n - 1);

  $$('#mul-view button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.choice === tab.view));
  $$('#mul-stage-mode button').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.choice === tab.stageMode),
  );
  $$('#mul-display button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.choice === tab.display));
  $('#mul-edit').setAttribute('aria-pressed', tab.isEditing);
  $('#mul-practice').setAttribute('aria-pressed', tab.isPracticing);
  $('#mul-swap').disabled = m !== p;
  $('#mul-swap').title = m !== p ? "BA needs B's columns to match A's rows" : 'Multiply in the other order';
  $('#mul-preset').value = tab.preset;

  const scene = $('#mul-scene');
  if (scene) {
    scene.classList.toggle('is-3d', tab.stageMode === '3d');
    scene.dataset.view = tab.view;
  }

  // Linked shape pickers (1..5), grouped so B never orphans on mobile.
  const stepper = (dimension, value, description, isLinked) =>
    `<span class="mul-stepper-box${isLinked ? ' linked' : ''}">` +
    `<button type="button" data-dimension="${dimension}" data-delta="-1" aria-label="Fewer ${description}" ${value <= 1 ? 'disabled' : ''}>${MINUS_SIGN}</button>` +
    `<output>${value}</output>` +
    `<button type="button" data-dimension="${dimension}" data-delta="1" aria-label="More ${description}" ${value >= 5 ? 'disabled' : ''}>+</button>` +
    '</span>';
  $('#mul-shape').innerHTML =
    `<span class="mul-shape-group"><b>A</b>${stepper('m', m, 'rows in A')}<i>×</i>${stepper('n', n, 'inner dimension n', true)}</span>` +
    `<span class="mul-shape-group"><b>B</b>${stepper('n', n, 'inner dimension n', true)}<i>×</i>${stepper('p', p, 'columns in B')}</span>`;

  renderCrossroadsGrid();
  renderPieces();
  fitCrossroads();
  paintMultiplyTab(animate);
}

/* Render the 2×2 Falk Crossroads matrix grid:
 *   [Corner Badge]  [  B (n×p)  ]
 *   [  A (m×n)   ]  [ AB (m×p)  ]
 */
function renderCrossroadsGrid() {
  const tab = multiplyTab;
  const host = $('#mul-product');
  const { m, n, p } = multiplySizes();
  const usesSymbols = tab.display === 'symbols';
  const hideAnswers = tab.isPracticing && !tab.answersRevealed;

  const sizeClass = (text) => {
    if (text.length > 5) return ' tiny-text';
    if (text.length > 3) return ' small-text';
    return '';
  };

  const makeMatrix = (which, M, symLetter, editable, isResult) => {
    const rows = M.length;
    const cols = M[0].length;
    let cells = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const k = which === 'A' ? c : which === 'B' ? r : -1;
        const text = usesSymbols ? symbolText(symLetter, r, c) : M[r][c].toDisplayText();
        const kClass = k >= 0 ? ' ' + mulColorClass(k) : '';
        const data = `data-matrix="${which}" data-row="${r}" data-col="${c}"`;
        const pos = `grid-area:${r + 1}/${c + 1}`;
        const label = `${which === 'C' ? 'AB' : which}, row ${r + 1}, column ${c + 1}`;

        if (isResult && hideAnswers) {
          const typed = tab.answers[r + ',' + c] || '';
          const parsed = Fraction.parse(typed);
          const isCorrect = parsed && parsed.equals(M[r][c]);
          cells +=
            `<input class="xcell result answer-box${isCorrect ? ' correct' : ''}" ${data} ` +
            `style="${pos}" value="${typed.replace(/"/g, '')}" ${isCorrect ? 'readonly' : ''} ` +
            `aria-label="${label}, your answer" autocomplete="off" inputmode="text" spellcheck="false" placeholder="·">`;
        } else if (editable && !usesSymbols) {
          cells +=
            `<input class="xcell editable${kClass}${sizeClass(text)}" ${data} ` +
            `style="${pos}" value="${M[r][c].toInputText()}" aria-label="${label}" ` +
            'autocomplete="off" autocapitalize="off" spellcheck="false">';
        } else {
          cells +=
            `<button type="button" class="xcell${isResult ? ' result' : ''}${kClass}${sizeClass(text)}" ` +
            `${data} style="${pos}" aria-label="${label}">${text}</button>`;
        }
      }
    }

    // Extra inline weight rails docked right next to A (for Column mix) or B (for Row mix)
    let railHTML = '';
    if (which === 'B') {
      railHTML = `<div class="mul-row-spine" id="mul-row-spine" aria-hidden="true"></div>`;
    } else if (which === 'A') {
      railHTML = `<div class="mul-col-spine" id="mul-col-spine" aria-hidden="true"></div>`;
    }

    return (
      `<div class="xmat-wrap" data-matrix="${which}">` +
      railHTML +
      `<div class="xmat-brackets" data-matrix="${which}">` +
      `<div class="xmat-grid" data-matrix="${which}" style="--rows:${rows};--cols:${cols}">${cells}</div>` +
      '</div></div>'
    );
  };

  // Top-left quadrant: crisp Falk blueprint badge showing dimensions & mental gesture
  const gestureMap = {
    crossroads: { icon: '↷ 90°', sub: 'Row × Col intersection' },
    columns: { icon: '↓ mix', sub: 'B scales A’s columns' },
    rows: { icon: '↱ 90°', sub: 'A swings beside B’s rows' },
    pieces: { icon: '◫ stack', sub: `${n} rank-1 layer${n > 1 ? 's' : ''}` },
  };
  const g = gestureMap[tab.view];

  host.innerHTML =
    `<div class="xquad xquad-corner">` +
    `  <div class="xcorner-card">` +
    `    <div class="xcorner-dims"><span class="xdim-a">${m}×<b>${n}</b></span><span class="xdim-dot">·</span><span class="xdim-b"><b>${n}</b>×${p}</span><span class="xdim-eq">→</span><span class="xdim-ab">${m}×${p}</span></div>` +
    `    <div class="xcorner-gesture"><span class="xgesture-pill">${g.icon}</span><small>${g.sub}</small></div>` +
    `  </div>` +
    `</div>` +
    `<div class="xquad xquad-b">` +
    `  <div class="xmat-label xmat-label-b"><b>B</b><span>${n} × ${p}</span><em>columns drop ↓</em></div>` +
    `  ${makeMatrix('B', tab.B, 'b', tab.isEditing, false)}` +
    `</div>` +
    `<div class="xquad xquad-a">` +
    `  ${makeMatrix('A', tab.A, 'a', tab.isEditing, false)}` +
    `  <div class="xmat-label xmat-label-a"><b>A</b><span>${m} × ${n}</span><em>rows shoot →</em></div>` +
    `</div>` +
    `<div class="xquad xquad-ab">` +
    `  ${makeMatrix('C', tab.AB, 'c', false, true)}` +
    `  <div class="xmat-label xmat-label-ab"><b>AB</b><span>${m} × ${p}</span><em>where row meets col</em></div>` +
    `</div>`;
}

/* Compute generous cell sizes for desktop (up to 58px!) and safe sizing for 390px mobile. */
function fitCrossroads() {
  const host = $('#mul-product');
  const viewport = $('#mul-viewport');
  if (!host || !viewport || !multiplyTab.A) return;
  const avail = viewport.clientWidth;
  if (!avail) return;
  const { m, n, p } = multiplySizes();
  const totalCols = n + p;
  const isNarrow = avail < 520;
  const gap = isNarrow ? 4 : totalCols >= 8 ? 6 : 8;
  const colGap = isNarrow ? 28 : multiplyTab.view === 'rows' ? 68 : 42;
  const rowGap = isNarrow ? 26 : 36;
  const fixed = (totalCols - 2) * gap + colGap + (isNarrow ? 54 : 110);
  const maxCell = isNarrow ? 42 : totalCols <= 5 ? 58 : totalCols <= 7 ? 52 : 44;
  const minCell = isNarrow ? 26 : 32;
  const cell = Math.max(minCell, Math.min(maxCell, Math.floor((avail - fixed) / totalCols)));

  host.style.setProperty('--xcell', cell + 'px');
  host.style.setProperty('--xgap', gap + 'px');
  host.style.setProperty('--xcol-gap', colGap + 'px');
  host.style.setProperty('--xrow-gap', rowGap + 'px');
  host.classList.toggle('is-narrow', isNarrow);
  requestAnimationFrame(() => drawCrossroadsBeams());
}

/* ================================================================
 * Local plane geometry (immune to 3D CSS transforms!)
 * ================================================================ */
function localCenterIn(el, ancestor) {
  let x = el.offsetWidth / 2;
  let y = el.offsetHeight / 2;
  let cur = el;
  while (cur && cur !== ancestor) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    cur = cur.offsetParent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function localBoxIn(el, ancestor) {
  let left = 0;
  let top = 0;
  let cur = el;
  while (cur && cur !== ancestor) {
    left += cur.offsetLeft;
    top += cur.offsetTop;
    cur = cur.offsetParent;
  }
  return {
    left,
    top,
    right: left + el.offsetWidth,
    bottom: top + el.offsetHeight,
    w: el.offsetWidth,
    h: el.offsetHeight,
  };
}

/* Draw glowing 3B1B laser tracks / intersection beams on the Crossroads plane. */
function drawCrossroadsBeams() {
  const scene = $('#mul-scene');
  const svg = $('#mul-beams');
  if (!scene || !svg || !multiplyTab.A) return;
  const w = scene.scrollWidth;
  const h = scene.scrollHeight;
  if (!w || !h) return;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.style.width = w + 'px';
  svg.style.height = h + 'px';

  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const r = focus.row;
  const c = focus.column;
  const k0 = tab.focusTerm;

  const cellEl = (which, row, col) =>
    $(`.xcell[data-matrix="${which}"][data-row="${row}"][data-col="${col}"]`, scene);
  const kColors = ['#58c4dd', '#83c167', '#ff862f', '#f472b6', '#a78bfa'];

  let out = `
    <defs>
      <filter id="beam-glow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="3.5" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>`;

  if (tab.view === 'crossroads') {
    const aStart = cellEl('A', r, 0);
    const aEnd = cellEl('A', r, n - 1);
    const bStart = cellEl('B', 0, c);
    const bEnd = cellEl('B', n - 1, c);
    const target = cellEl('C', r, c);
    if (aStart && aEnd && bStart && bEnd && target) {
      const aL = localBoxIn(aStart, scene);
      const aR = localBoxIn(aEnd, scene);
      const bT = localBoxIn(bStart, scene);
      const bB = localBoxIn(bEnd, scene);
      const tC = localCenterIn(target, scene);
      const tBox = localBoxIn(target, scene);

      // Horizontal energy track from Row r of A -> target AB[r,c]
      out += `<rect x="${aL.left - 5}" y="${aL.top - 4}" width="${tBox.right - aL.left + 10}" height="${aL.h + 8}" rx="10" fill="rgba(88,196,221,0.08)" stroke="rgba(88,196,221,0.38)" stroke-width="1.5"/>`;
      out += `<line x1="${aR.right + 6}" y1="${tC.y}" x2="${tBox.left - 4}" y2="${tC.y}" stroke="#58c4dd" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

      // Vertical energy track from Col c of B -> target AB[r,c]
      out += `<rect x="${bT.left - 4}" y="${bT.top - 5}" width="${bT.w + 8}" height="${tBox.bottom - bT.top + 10}" rx="10" fill="rgba(250,204,21,0.08)" stroke="rgba(250,204,21,0.40)" stroke-width="1.5"/>`;
      out += `<line x1="${tC.x}" y1="${bB.bottom + 6}" x2="${tC.x}" y2="${tBox.top - 4}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

      // Golden intersection crucible pulse
      out += `<rect x="${tBox.left - 5}" y="${tBox.top - 5}" width="${tBox.w + 10}" height="${tBox.h + 10}" rx="11" fill="none" stroke="#facc15" stroke-width="2.8" filter="url(#beam-glow)"/>`;
    }
  } else if (tab.view === 'columns') {
    const bTop = cellEl('B', 0, c);
    const bBot = cellEl('B', n - 1, c);
    const cTop = cellEl('C', 0, c);
    const cBot = cellEl('C', m - 1, c);
    if (bTop && bBot && cTop && cBot) {
      const bt = localBoxIn(bTop, scene);
      const bb = localBoxIn(bBot, scene);
      const ct = localBoxIn(cTop, scene);
      const cb = localBoxIn(cBot, scene);
      // Drop track from Col c of B straight into Col c of AB
      out += `<rect x="${bt.left - 4}" y="${bt.top - 4}" width="${bt.w + 8}" height="${cb.bottom - bt.top + 8}" rx="10" fill="rgba(250,204,21,0.06)" stroke="rgba(250,204,21,0.34)" stroke-width="1.5"/>`;
      out += `<line x1="${bt.left + bt.w / 2}" y1="${bb.bottom + 4}" x2="${ct.left + ct.w / 2}" y2="${ct.top - 4}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

      // Color-coded weight arcs from each b[k, c] over to top of Column k of A
      for (let k = 0; k < n; k++) {
        const bCell = cellEl('B', k, c);
        const aTop = cellEl('A', 0, k);
        if (!bCell || !aTop) continue;
        const bc = localBoxIn(bCell, scene);
        const ac = localBoxIn(aTop, scene);
        const col = kColors[k % 5];
        const x1 = bc.left - 4;
        const y1 = bc.top + bc.h / 2;
        const x2 = ac.left + ac.w / 2;
        const y2 = ac.top - 5;
        const cx = x2;
        const cy = y1;
        out += `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="1.8" opacity="0.72" stroke-dasharray="4 4"/>`;
        out += `<circle cx="${x2}" cy="${y2}" r="3.2" fill="${col}"/>`;
      }
    }
  } else if (tab.view === 'rows') {
    const aL = cellEl('A', r, 0);
    const aR = cellEl('A', r, n - 1);
    const cL = cellEl('C', r, 0);
    const cR = cellEl('C', r, p - 1);
    const bTop = cellEl('B', 0, 0);
    if (aL && aR && cL && cR && bTop) {
      const al = localBoxIn(aL, scene);
      const ar = localBoxIn(aR, scene);
      const cl = localBoxIn(cL, scene);
      const cr = localBoxIn(cR, scene);
      // Horizontal track from Row r of A across to Row r of AB
      out += `<rect x="${al.left - 4}" y="${al.top - 4}" width="${cr.right - al.left + 8}" height="${al.h + 8}" rx="10" fill="rgba(250,204,21,0.06)" stroke="rgba(250,204,21,0.34)" stroke-width="1.5"/>`;
      out += `<line x1="${ar.right + 4}" y1="${al.top + al.h / 2}" x2="${cl.left - 4}" y2="${cl.top + cl.h / 2}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

      // 90° up-swing arcs from Row r of A up to each Row k of B's spine!
      for (let k = 0; k < n; k++) {
        const aCell = cellEl('A', r, k);
        const bRow = cellEl('B', k, 0);
        if (!aCell || !bRow) continue;
        const ac = localBoxIn(aCell, scene);
        const bc = localBoxIn(bRow, scene);
        const col = kColors[k % 5];
        const x1 = ac.left + ac.w / 2;
        const y1 = ac.top - 4;
        const x2 = bc.left - 50;
        const y2 = bc.top + bc.h / 2;
        out += `<path d="M ${x1} ${y1} Q ${x1} ${y2} ${x2} ${y2}" fill="none" stroke="${col}" stroke-width="1.8" opacity="0.72" stroke-dasharray="4 4"/>`;
      }
    }
  } else if (tab.view === 'pieces') {
    const aTop = cellEl('A', 0, k0);
    const aBot = cellEl('A', m - 1, k0);
    const bL = cellEl('B', k0, 0);
    const bR = cellEl('B', k0, p - 1);
    const col = kColors[k0 % 5];
    if (aTop && aBot) {
      const at = localBoxIn(aTop, scene);
      const ab = localBoxIn(aBot, scene);
      out += `<rect x="${at.left - 5}" y="${at.top - 5}" width="${at.w + 10}" height="${ab.bottom - at.top + 10}" rx="10" fill="${col}18" stroke="${col}" stroke-width="2" filter="url(#beam-glow)"/>`;
    }
    if (bL && bR) {
      const bl = localBoxIn(bL, scene);
      const br = localBoxIn(bR, scene);
      out += `<rect x="${bl.left - 5}" y="${bl.top - 5}" width="${br.right - bl.left + 10}" height="${bl.h + 10}" rx="10" fill="${col}18" stroke="${col}" stroke-width="2" filter="url(#beam-glow)"/>`;
    }
  }

  svg.innerHTML = out;
}

/* ================================================================
 * Paint highlights, inline weight spines, Abacus Conveyor, & Board
 * ================================================================ */
function paintMultiplyTab(animate = true) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const r = focus.row;
  const c = focus.column;
  const k0 = tab.focusTerm;
  const usesSymbols = tab.display === 'symbols';

  // 1. Highlight cells on the Crossroads stage
  $$('#mul-product .xcell').forEach((cell) => {
    const which = cell.dataset.matrix;
    const cr = +cell.dataset.row;
    const cc = +cell.dataset.col;
    let isActive = false;
    let isDim = false;
    let isTarget = false;

    if (tab.view === 'crossroads') {
      if (which === 'A') {
        isActive = cr === r;
        isDim = !isActive;
      } else if (which === 'B') {
        isActive = cc === c;
        isDim = !isActive;
      } else {
        isTarget = cr === r && cc === c;
        isDim = !isTarget && !tab.isPracticing;
      }
    } else if (tab.view === 'columns') {
      if (which === 'A') {
        isActive = true;
      } else if (which === 'B') {
        isActive = cc === c;
        isDim = !isActive;
      } else {
        isActive = cc === c;
        isTarget = focus.entry ? cr === r && cc === c : false;
        isDim = !isActive && !tab.isPracticing;
      }
    } else if (tab.view === 'rows') {
      if (which === 'A') {
        isActive = cr === r;
        isDim = !isActive;
      } else if (which === 'B') {
        isActive = true;
      } else {
        isActive = cr === r;
        isTarget = focus.entry ? cr === r && cc === c : false;
        isDim = !isActive && !tab.isPracticing;
      }
    } else {
      // pieces / outer layers
      if (which === 'A') {
        isActive = cc === k0;
        isDim = !isActive;
      } else if (which === 'B') {
        isActive = cr === k0;
        isDim = !isActive;
      } else {
        isTarget = focus.entry ? cr === r && cc === c : false;
      }
    }

    cell.classList.toggle('is-active', isActive);
    cell.classList.toggle('is-dim', isDim);
    cell.classList.toggle('is-target', isTarget);
  });

  // 2. Populate inline spines (Row mix: swung weights beside B; Column mix: weights under A)
  const rowSpine = $('#mul-row-spine');
  const colSpine = $('#mul-col-spine');
  const textA = (row, col) =>
    usesSymbols ? symbolText('a', row, col) : tab.A[row][col].toDisplayTextWithParens();
  const textB = (row, col) =>
    usesSymbols ? symbolText('b', row, col) : tab.B[row][col].toDisplayTextWithParens();

  if (rowSpine) {
    if (tab.view === 'rows') {
      rowSpine.hidden = false;
      rowSpine.innerHTML = range(n)
        .map(
          (k) =>
            `<span class="mul-spine-pill ${mulColorClass(k)}">${k ? '+ ' : ''}${textA(r, k)}×</span>`,
        )
        .join('');
    } else {
      rowSpine.hidden = true;
      rowSpine.innerHTML = '';
    }
  }
  if (colSpine) {
    if (tab.view === 'columns') {
      colSpine.hidden = false;
      colSpine.innerHTML = range(n)
        .map(
          (k) =>
            `<span class="mul-spine-pill ${mulColorClass(k)}">${k ? '+ ' : ''}×${textB(k, c)}</span>`,
        )
        .join('');
    } else {
      colSpine.hidden = true;
      colSpine.innerHTML = '';
    }
  }

  // 3. Highlight outer-layer pieces
  $$('#mul-pieces .piece').forEach((piece) =>
    piece.classList.toggle('focused', +piece.dataset.term === k0),
  );
  $$('#mul-pieces .xcell').forEach((cell) =>
    cell.classList.toggle(
      'is-target',
      !!focus.entry && +cell.dataset.pieceRow === focus.entry[0] && +cell.dataset.pieceCol === focus.entry[1],
    ),
  );

  // 4. Stepper & concise 1-line caption
  const i = r + 1;
  const j = c + 1;
  const k1 = k0 + 1;
  let where;
  let caption;
  if (tab.view === 'crossroads') {
    where = `Entry (${i}, ${j})`;
    caption = `<b>On paper:</b> trace <b>Row ${i} of A</b> right and <b>Col ${j} of B</b> down — tip Col ${j} 90°, multiply pairs, sum into <b>(${i}, ${j})</b>.`;
  } else if (tab.view === 'columns') {
    where = `Column ${j} of ${p}`;
    caption = `<b>Scaling view:</b> Column ${j} of B supplies the weights that scale and sum <b>A’s ${n} columns</b> into Column ${j} of AB.`;
  } else if (tab.view === 'rows') {
    where = `Row ${i} of ${m}`;
    caption = `<b>Equations view:</b> Row ${i} of A swings 90° vertically beside B so each weight scales its matching <b>row of B</b>.`;
  } else {
    where = `Layer ${k1} of ${n}`;
    caption = `<b>Outer layer ${k1}:</b> (Column ${k1} of A) × (Row ${k1} of B) makes one rank-1 sheet. Stack & sum all ${n} layers to build AB.`;
  }
  $('#mul-where').textContent = where;
  $('#mul-caption').innerHTML = caption;

  const note = noticeText();
  $('#mul-note').hidden = !note;
  $('#mul-note').innerHTML = note;

  // 5. Practice bar
  $('#mul-practice-bar').hidden = !tab.isPracticing;
  if (tab.isPracticing) {
    let correctCount = 0;
    for (let rr = 0; rr < m; rr++) for (let cc = 0; cc < p; cc++) if (isEntrySolved(rr, cc)) correctCount++;
    const total = m * p;
    $('#mul-score').textContent = `${correctCount} / ${total} locked in`;
    $('#mul-meter').style.width = (100 * correctCount) / total + '%';
    let msg;
    if (tab.answersRevealed) msg = 'Answers revealed. Press New for a fresh sheet.';
    else if (correctCount === total) msg = 'Every entry locked in!';
    else msg = 'Click any cell, type the sum, hit Enter for the next cell.';
    $('#mul-practice-message').textContent = msg;
    $('#mul-reveal').hidden = tab.answersRevealed || correctCount === total;
    const guideBtn = $('#mul-guide-toggle');
    if (guideBtn) {
      guideBtn.setAttribute('aria-pressed', tab.practiceGuide);
      guideBtn.textContent = tab.practiceGuide ? 'Guide: On' : 'Guide: Off';
    }
  }

  // 6. Render the Live 90° Abacus Conveyor + Chalkboard + Laser Beams
  const flightKey = [tab.view, tab.display, r, c, k0, tab.isPracticing, tab.practiceGuide, tab.answersRevealed].join('|');
  const shouldReplay = animate && flightKey !== tab.lastFlightKey;
  tab.lastFlightKey = flightKey;
  renderAbacusConveyor(shouldReplay);
  multiplyBoard.write(multiplyBoardLines());
  requestAnimationFrame(() => drawCrossroadsBeams());
}

/* ================================================================
 * Live 90° Abacus Conveyor (Ed's mental movie, brought to life!)
 * ================================================================ */
function renderAbacusConveyor(animateTurn) {
  const host = $('#mul-abacus');
  const titleEl = $('#mul-abacus-title');
  const replayBtn = $('#mul-replay-turn');
  if (!host) return;

  const tab = multiplyTab;
  const { A, B, AB, view } = tab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const r = focus.row;
  const c = focus.column;
  const k0 = tab.focusTerm;
  const usesSymbols = tab.display === 'symbols';
  const hideAnswer = tab.isPracticing && !tab.answersRevealed && !isFocusedGroupSolved();

  const aHTML = (row, col) => (usesSymbols ? symbolHTML('a', row, col) : A[row][col].toHTML());
  const bHTML = (row, col) => (usesSymbols ? symbolHTML('b', row, col) : B[row][col].toHTML());
  const prodHTML = (row, k, col) =>
    usesSymbols ? symbolHTML('a', row, k) + symbolHTML('b', k, col) : A[row][k].times(B[k][col]).toHTML();
  const ansHTML = (row, col) => (usesSymbols ? symbolHTML('c', row, col) : AB[row][col].toHTML());

  if (animateTurn) tab.turnCounter++;
  const animClass = animateTurn ? ' is-turning' : '';

  if (view === 'crossroads') {
    titleEl.textContent = `90° Turn & Abacus Sum → AB(${r + 1}, ${c + 1})`;
    replayBtn.hidden = false;

    if (hideAnswer && !tab.practiceGuide) {
      host.innerHTML =
        `<div class="abacus-exam-blank">` +
        `  <span class="abacus-exam-badge">Exam mode (Guide off)</span>` +
        `  <p>Trace <b>Row ${r + 1} of A</b> across and <b>Col ${c + 1} of B</b> down, tip Col ${c + 1} by 90° in your head, and type the sum into <b>(${r + 1}, ${c + 1})</b>.</p>` +
        `</div>`;
      return;
    }

    const rails = range(n)
      .map((k) => {
        const kc = mulColorClass(k);
        const prodVal = hideAnswer ? '?' : prodHTML(r, k, c);
        return (
          `<div class="abacus-rail ${kc}" style="--k-idx:${k}">` +
          `  <div class="abacus-bead abacus-b">${bHTML(k, c)}</div>` +
          `  <div class="abacus-op">×</div>` +
          `  <div class="abacus-bead abacus-a">${aHTML(r, k)}</div>` +
          `  <div class="abacus-stem">↓</div>` +
          `  <div class="abacus-prod${hideAnswer ? ' is-hidden' : ''}">${prodVal}</div>` +
          `</div>`
        );
      })
      .join('<div class="abacus-plus">+</div>');

    host.innerHTML =
      `<div class="abacus-stage${animClass}" data-turn="${tab.turnCounter}">` +
      `  <div class="abacus-turn-bar">` +
      `    <span class="abacus-tag abacus-tag-b">Col ${c + 1} of B tipped 90°</span>` +
      `    <span class="abacus-turn-arrow">↷</span>` +
      `    <span class="abacus-tag abacus-tag-a">lined over Row ${r + 1} of A</span>` +
      `  </div>` +
      `  <div class="abacus-machine">` +
      `    <div class="abacus-rails">${rails}</div>` +
      `    <div class="abacus-sum-cap">` +
      `      <span class="abacus-eq">=</span>` +
      `      <div class="abacus-crucible${hideAnswer ? ' is-hidden' : ''}">${hideAnswer ? '?' : ansHTML(r, c)}</div>` +
      `    </div>` +
      `  </div>` +
      `</div>`;
  } else if (view === 'columns') {
    titleEl.textContent = `Spinning Column Scalers → Col ${c + 1} of AB`;
    replayBtn.hidden = false;

    const terms = range(n)
      .map((k) => {
        const kc = mulColorClass(k);
        const colEntries = range(m)
          .map((row) => `<span>${aHTML(row, k)}</span>`)
          .join('');
        return (
          `<div class="mix-term ${kc}" style="--k-idx:${k}">` +
          `  <span class="mix-scalar">${bHTML(k, c)}</span>` +
          `  <div class="mix-vec mix-col">${colEntries}</div>` +
          `</div>`
        );
      })
      .join('<span class="mix-plus">+</span>');

    const resEntries = range(m)
      .map((row) => `<span>${hideAnswer ? '?' : ansHTML(row, c)}</span>`)
      .join('');

    host.innerHTML =
      `<div class="abacus-stage${animClass}" data-turn="${tab.turnCounter}">` +
      `  <div class="abacus-turn-bar">` +
      `    <span class="abacus-tag abacus-tag-b">Col ${c + 1} of B = weights</span>` +
      `    <span class="abacus-turn-arrow">→</span>` +
      `    <span class="abacus-tag abacus-tag-a">scale A’s columns &amp; sum</span>` +
      `  </div>` +
      `  <div class="mix-flow">` +
      `    ${terms}` +
      `    <span class="mix-eq">=</span>` +
      `    <div class="mix-vec mix-col mix-res">${resEntries}</div>` +
      `  </div>` +
      `</div>`;
  } else if (view === 'rows') {
    titleEl.textContent = `90° Up-Swing → Row ${r + 1} of AB`;
    replayBtn.hidden = false;

    const rowsHTML = range(n)
      .map((k) => {
        const kc = mulColorClass(k);
        const entries = range(p)
          .map((col) => `<span>${bHTML(k, col)}</span>`)
          .join('');
        return (
          `<div class="rowmix-line ${kc}" style="--k-idx:${k}">` +
          `  <span class="rowmix-weight">${k ? '+ ' : ''}${aHTML(r, k)} ×</span>` +
          `  <div class="mix-vec mix-row">${entries}</div>` +
          `</div>`
        );
      })
      .join('');

    const resEntries = range(p)
      .map((col) => `<span>${hideAnswer ? '?' : ansHTML(r, col)}</span>`)
      .join('');

    host.innerHTML =
      `<div class="abacus-stage${animClass}" data-turn="${tab.turnCounter}">` +
      `  <div class="abacus-turn-bar">` +
      `    <span class="abacus-tag abacus-tag-a">Row ${r + 1} of A swung 90° vertical</span>` +
      `    <span class="abacus-turn-arrow">↱</span>` +
      `    <span class="abacus-tag abacus-tag-b">scales B’s rows</span>` +
      `  </div>` +
      `  <div class="rowmix-stack">` +
      `    ${rowsHTML}` +
      `    <div class="rowmix-divider"></div>` +
      `    <div class="rowmix-line is-result">` +
      `      <span class="rowmix-weight">Row ${r + 1} =</span>` +
      `      <div class="mix-vec mix-row mix-res">${resEntries}</div>` +
      `    </div>` +
      `  </div>` +
      `</div>`;
  } else {
    titleEl.textContent = `Outer Layer ${k0 + 1} of ${n}`;
    replayBtn.hidden = true;
    const kc = mulColorClass(k0);
    const colCells = range(m)
      .map((row) => `<span>${aHTML(row, k0)}</span>`)
      .join('');
    const rowCells = range(p)
      .map((col) => `<span>${bHTML(k0, col)}</span>`)
      .join('');
    const gridCells = range(m)
      .map((row) =>
        range(p)
          .map((col) => `<span>${hideAnswer ? '·' : prodHTML(row, k0, col)}</span>`)
          .join(''),
      )
      .join('');

    host.innerHTML =
      `<div class="abacus-stage">` +
      `  <div class="abacus-turn-bar">` +
      `    <span class="abacus-tag ${kc}">Col ${k0 + 1} of A × Row ${k0 + 1} of B</span>` +
      `    <span class="abacus-turn-arrow">=</span>` +
      `    <span class="abacus-tag abacus-tag-res">Rank-1 Layer ${k0 + 1}</span>` +
      `  </div>` +
      `  <div class="mix-flow">` +
      `    <div class="mix-vec mix-col ${kc}">${colCells}</div>` +
      `    <span class="mix-plus">×</span>` +
      `    <div class="mix-vec mix-row ${kc}">${rowCells}</div>` +
      `    <span class="mix-eq">=</span>` +
      `    <div class="mix-grid ${kc}" style="--gcols:${p}">${gridCells}</div>` +
      `  </div>` +
      `</div>`;
  }
}

/* ================================================================
 * Outer Layers (Rank-1 Deck — flat cards OR 3D stacked glass layers!)
 * ================================================================ */
function renderPieces() {
  const host = $('#mul-pieces');
  if (!host) return;
  if (multiplyTab.view !== 'pieces') {
    host.hidden = true;
    host.innerHTML = '';
    return;
  }
  const { A, B } = multiplyTab;
  const { m, n, p } = multiplySizes();
  const usesSymbols = multiplyTab.display === 'symbols';
  const hideAnswers = multiplyTab.isPracticing && !multiplyTab.answersRevealed;
  host.hidden = false;
  host.classList.toggle('is-3d-stack', multiplyTab.stageMode === '3d');

  const cards = range(n)
    .map((k) => {
      const kc = mulColorClass(k);
      const topRow = range(p)
        .map((c) => `<span>${usesSymbols ? symbolText('b', k, c) : B[k][c].toDisplayText()}</span>`)
        .join('');
      const leftCol = range(m)
        .map((r) => `<span>${usesSymbols ? symbolText('a', r, k) : A[r][k].toDisplayText()}</span>`)
        .join('');
      let cells = '';
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < p; c++) {
          const text = usesSymbols
            ? symbolText('a', r, k) + symbolText('b', k, c)
            : hideAnswers
              ? '·'
              : A[r][k].times(B[k][c]).toDisplayText();
          cells += `<span class="xcell ${kc}" data-piece-row="${r}" data-piece-col="${c}" style="grid-area:${r + 1}/${c + 1}">${text}</span>`;
        }
      }
      return (
        `<button type="button" class="piece ${kc}" data-term="${k}" style="--layer-idx:${k};--layer-count:${n}" aria-label="Layer ${k + 1}">` +
        `  <span class="piece-badge">Layer ${k + 1}</span>` +
        `  <span class="piece-inner">` +
        `    <span class="piece-top" style="--cols:${p}">${topRow}</span>` +
        `    <span class="piece-left" style="--rows:${m}">${leftCol}</span>` +
        `    <span class="piece-grid" style="--cols:${p};--rows:${m}">${cells}</span>` +
        `  </span>` +
        `</button>`
      );
    })
    .join('<span class="piece-plus" aria-hidden="true">+</span>');

  host.innerHTML =
    `<div class="pieces-head">AB = sum of ${n} rank-1 layer${n > 1 ? 's' : ''} <small>(click any layer to inspect)</small></div>` +
    `<div class="pieces-row">${cards}</div>`;
}

/* ================================================================
 * Special Matrix Notice (same smart recognizer from core.js)
 * ================================================================ */
function noticeText() {
  const tab = multiplyTab;
  if (tab.note) return '<b>Note:</b> ' + tab.note;
  if (tab.display === 'symbols') return '';
  const sentences = [];
  const left = recognizeSpecialMatrix(tab.A);
  const right = recognizeSpecialMatrix(tab.B);
  const rowName = (k) => `row ${k + 1}`;
  const columnName = (k) => `column ${k + 1}`;
  if (left) {
    if (left.kind === 'identity') sentences.push('A is the identity, so AB is just B.');
    if (left.kind === 'add')
      sentences.push(
        `A on the left performs the row operation <b>${rowOperationLabel({ type: 'add', ...left })}</b> on B. Switch to <b>Row mix</b> to watch Row ${left.target + 1} swing 90° beside B.`,
      );
    if (left.kind === 'scale')
      sentences.push(`A on the left performs <b>${rowOperationLabel({ type: 'scale', ...left })}</b> on B.`);
    if (left.kind === 'swap')
      sentences.push(
        `A swaps ${rowName(left.target)} and ${rowName(left.source)} of B: <b>${rowOperationLabel({ type: 'swap', ...left })}</b>.`,
      );
    if (left.kind === 'diagonal')
      sentences.push('A is diagonal: on the left it scales each row of B by its diagonal entry.');
    if (left.kind === 'permutation') sentences.push('A is a permutation matrix: it reorders the rows of B.');
  }
  if (right && right.kind !== 'identity') {
    sentences.push(...rightSideSentences(right, columnName));
  } else if (right && !left) {
    sentences.push('B is the identity, so AB is just A.');
  }
  if (!sentences.length) return '';
  if (left && left.kind !== 'identity' && tab.A.length === tab.B[0].length) {
    sentences.push('Press Swap to see the same matrix act on columns instead.');
  }
  return '<b>Notice:</b> ' + sentences.join(' ');
}

function columnOperationOf(special) {
  if (special.kind === 'add') {
    return { type: 'add', target: special.source, source: special.target, factor: special.factor };
  }
  return { type: special.kind, target: special.target, source: special.source, factor: special.factor };
}

function rightSideSentences(right, columnName) {
  const label = rowOperationLabel(columnOperationOf(right), 'C');
  if (right.kind === 'add')
    return [`B on the right performs the column operation <b>${label}</b> on A. Check <b>Column mix</b>.`];
  if (right.kind === 'scale') return [`B on the right performs <b>${label}</b> on A.`];
  if (right.kind === 'swap')
    return [`B swaps ${columnName(right.target)} and ${columnName(right.source)} of A: <b>${label}</b>.`];
  if (right.kind === 'diagonal')
    return ['B is diagonal: on the right it scales each column of A by its diagonal entry.'];
  if (right.kind === 'permutation') return ['B is a permutation matrix: it reorders the columns of A.'];
  return [];
}

/* ================================================================
 * "On Paper" Chalkboard (right-hand companion)
 * ================================================================ */
function markBoardEntries() {
  const body = multiplyBoard.body;
  const focus = currentFocus();
  $$('.highlighted', body).forEach((el) => el.classList.remove('highlighted'));
  if (multiplyTab.isPracticing && !multiplyTab.answersRevealed) return;
  const row = focus.row;
  const col = focus.column;
  $$(`.chalk-matrix[data-highlight="row"] [data-row="${row}"]`, body).forEach((el) =>
    el.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="col"] [data-col="${col}"]`, body).forEach((el) =>
    el.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="entry"] [data-row="${row}"][data-col="${col}"]`, body).forEach((el) =>
    el.classList.add('highlighted'),
  );
}

function multiplyBoardLines() {
  const { A, B, AB, view } = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const i = focus.row;
  const j = focus.column;
  const k0 = multiplyTab.focusTerm;
  const usesSymbols = multiplyTab.display === 'symbols';
  const a = (r, c) => (usesSymbols ? symbolHTML('a', r, c) : A[r][c].toHTML());
  const b = (r, c) => (usesSymbols ? symbolHTML('b', r, c) : B[r][c].toHTML());
  const aWithParens = (r, c) => (usesSymbols ? symbolHTML('a', r, c) : A[r][c].toHTMLWithParens());
  const bWithParens = (r, c) => (usesSymbols ? symbolHTML('b', r, c) : B[r][c].toHTMLWithParens());
  const equals = chalkWord('=');
  const hideAnswer = multiplyTab.isPracticing && !multiplyTab.answersRevealed && !isFocusedGroupSolved();
  const lines = [];

  if (view === 'crossroads') {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Entry (${i + 1}, ${j + 1})`, 'chalk-result underlined') +
        chalkWord(`= Row ${i + 1} of A · Col ${j + 1} of B`, 'chalk-aside'),
    });
    const pairTerms = range(n).map((k) =>
      chalkWord(usesSymbols ? aWithParens(i, k) + bWithParens(k, j) : `(${a(i, k)})(${b(k, j)})`, mulChalkColor(k)),
    );
    lines.push({
      html: chalkSum(pairTerms) + (hideAnswer ? chalkGroup(equals + chalkWord('?', 'chalk-result boxed')) : ''),
    });
    if (!hideAnswer && !usesSymbols) {
      const prodTerms = range(n).map((k) =>
        chalkWord(A[i][k].times(B[k][j]).toHTMLWithParens(), mulChalkColor(k)),
      );
      lines.push({
        classes: 'indented',
        html: chalkSum(prodTerms, equals) + chalkGroup(equals + chalkWord(AB[i][j].toHTML(), 'chalk-result boxed')),
      });
    } else if (!hideAnswer) {
      lines.push({
        classes: 'indented',
        html: equals + chalkWord(symbolHTML('c', i, j), 'chalk-result boxed'),
      });
    }
    lines.push({
      classes: 'small-text',
      html: chalkWord('Paper trick: draw B up-right, A down-left. Every answer lives where its row and column cross.', 'chalk-takeaway'),
    });
  } else if (view === 'columns') {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Col ${j + 1} of AB`, 'chalk-result underlined') +
        chalkWord(`is A times Col ${j + 1} of B:`, 'chalk-aside'),
    });
    lines.push({
      classes: 'wrap-indent',
      html: chalkSum(
        range(n).map(
          (k) =>
            chalkWord(bWithParens(k, j), mulChalkColor(k)) +
            chalkColumn(
              range(m).map((r) => a(r, k)),
              mulChalkColor(k),
              null,
              'row',
            ),
        ),
      ),
    });
    if (hideAnswer) {
      lines.push({
        classes: 'indented',
        html: equals + chalkWord('?', 'chalk-result boxed') + chalkWord(`fill in col ${j + 1}`, 'chalk-takeaway'),
      });
    } else if (usesSymbols) {
      const symCol = range(m).map((r) =>
        range(n)
          .map((k) => `<span class="${mulChalkColor(k)}">${symbolHTML('a', r, k)}${symbolHTML('b', k, j)}</span>`)
          .join(' + '),
      );
      lines.push({
        classes: 'indented',
        html: equals + chalkColumn(symCol, '', null, 'row'),
      });
    } else {
      lines.push({
        classes: 'indented wrap-indent',
        html: chalkSum(
          range(n).map((k) =>
            chalkColumn(
              range(m).map((r) => A[r][k].times(B[k][j]).toHTML()),
              mulChalkColor(k),
              null,
              'row',
            ),
          ),
          equals,
        ),
      });
      lines.push({
        classes: 'indented',
        html:
          equals +
          chalkColumn(
            range(m).map((r) => AB[r][j].toHTML()),
            'chalk-result',
            null,
            'row',
          ) +
          chalkWord(`← col ${j + 1} of AB`, 'chalk-result'),
      });
    }
    lines.push({
      classes: 'small-text',
      html: chalkWord('Same columns of A every time. Only B’s weights change.', 'chalk-takeaway'),
    });
  } else if (view === 'rows') {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Row ${i + 1} of AB`, 'chalk-result underlined') +
        chalkWord(`is Row ${i + 1} of A times B:`, 'chalk-aside'),
    });
    lines.push({
      classes: 'wrap-indent',
      html: chalkSum(
        range(n).map(
          (k) =>
            chalkWord(aWithParens(i, k), mulChalkColor(k)) +
            chalkRow(
              range(p).map((c) => b(k, c)),
              mulChalkColor(k),
              null,
              'col',
            ),
        ),
      ),
    });
    if (hideAnswer) {
      lines.push({
        classes: 'indented',
        html: equals + chalkWord('?', 'chalk-result boxed') + chalkWord(`fill in row ${i + 1}`, 'chalk-takeaway'),
      });
    } else if (!usesSymbols) {
      lines.push({
        classes: 'indented wrap-indent',
        html: chalkSum(
          range(n).map((k) =>
            chalkRow(
              range(p).map((c) => A[i][k].times(B[k][c]).toHTML()),
              mulChalkColor(k),
              null,
              'col',
            ),
          ),
          equals,
        ),
      });
      lines.push({
        classes: 'indented',
        html:
          equals +
          chalkRow(
            range(p).map((c) => AB[i][c].toHTML()),
            'chalk-result',
            null,
            'col',
          ) +
          chalkWord(`← row ${i + 1} of AB`, 'chalk-result'),
      });
    }
    lines.push({
      classes: 'small-text',
      html: chalkWord('Row i of A swings vertical beside B: each number says how much of that row to mix.', 'chalk-takeaway'),
    });
  } else {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Layer ${k0 + 1} of ${n}`, 'chalk-result underlined') +
        chalkWord(`= Col ${k0 + 1} of A × Row ${k0 + 1} of B`, 'chalk-aside'),
    });
    if (!hideAnswer && !usesSymbols) {
      const across = chalkSum(
        range(n).map((k) => chalkWord(A[i][k].times(B[k][j]).toHTMLWithParens(), mulChalkColor(k))),
      );
      lines.push({
        classes: 'small-text',
        html:
          chalkWord(`entry (${i + 1}, ${j + 1}) across layers:`, 'chalk-aside') +
          across +
          chalkGroup(equals + chalkWord(AB[i][j].toHTML(), 'chalk-result boxed')),
      });
    }
    lines.push({
      classes: 'small-text',
      html: chalkWord('Each layer is a rank-1 sheet. Stack and add all layers to get AB.', 'chalk-takeaway'),
    });
  }

  if (!usesSymbols) {
    const left = recognizeSpecialMatrix(A);
    const right = recognizeSpecialMatrix(B);
    const isElementary = (special) => special && ['add', 'scale', 'swap'].includes(special.kind);
    if (isElementary(left)) {
      lines.push({
        classes: 'small-text',
        html:
          chalkWord('A on the left does', 'chalk-operation') +
          chalkWord(rowOperationLabel({ type: left.kind, ...left }), 'chalk-operation boxed') +
          chalkWord('to B', 'chalk-operation'),
      });
    }
    if (isElementary(right)) {
      lines.push({
        classes: 'small-text',
        html:
          chalkWord('B on the right does', 'chalk-operation') +
          chalkWord(rowOperationLabel(columnOperationOf(right), 'C'), 'chalk-operation boxed') +
          chalkWord('to A', 'chalk-operation'),
      });
    }
  }
  return lines;
}

/* Step through entries / columns / rows / layers with ‹ › or arrow keys. */
function stepFocus(step) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  tab.pinnedEntry = null;
  tab.hoveredEntry = null;
  if (tab.view === 'crossroads') {
    const total = m * p;
    const idx = (tab.focusRow * p + tab.focusColumn + step + total) % total;
    tab.focusRow = Math.floor(idx / p);
    tab.focusColumn = idx % p;
  } else if (tab.view === 'columns') {
    tab.focusColumn = (tab.focusColumn + step + p) % p;
  } else if (tab.view === 'rows') {
    tab.focusRow = (tab.focusRow + step + m) % m;
  } else {
    tab.focusTerm = (tab.focusTerm + step + n) % n;
  }
  paintMultiplyTab(true);
}

/* ================================================================
 * Wire up all Multiply events (runs once at boot)
 * ================================================================ */
function initMultiplyTab() {
  const tab = multiplyTab;
  multiplyBoard = new Board($('#board-multiply'), 'on paper');
  multiplyBoard.afterWrite = markBoardEntries;

  $('#mul-preset').innerHTML =
    MULTIPLY_PRESETS.map((preset) => `<option value="${preset.id}">${preset.label}</option>`).join('') +
    '<option value="">Your own numbers</option>';

  const productHost = $('#mul-product');

  if (window.ResizeObserver) {
    new ResizeObserver(() => fitCrossroads()).observe($('#mul-viewport'));
  }

  // Hover / pointer over cells
  productHost.addEventListener('mouseover', (event) => {
    const cell = event.target.closest('.xcell');
    if (!cell || tab.sweepTimer) return;
    const which = cell.dataset.matrix;
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    if (tab.isPracticing && !tab.answersRevealed) return; // keep focus locked on the active answer box
    let changed = false;
    if (which === 'C') {
      if (tab.focusRow !== r || tab.focusColumn !== c || !tab.hoveredEntry) {
        tab.focusRow = r;
        tab.focusColumn = c;
        tab.hoveredEntry = [r, c];
        changed = true;
      }
    } else if (which === 'A') {
      if (tab.view === 'pieces' && tab.focusTerm !== c) {
        tab.focusTerm = c;
        changed = true;
      } else if (tab.view !== 'pieces' && tab.focusRow !== r) {
        tab.focusRow = r;
        tab.hoveredEntry = null;
        changed = true;
      }
    } else if (which === 'B') {
      if (tab.view === 'pieces' && tab.focusTerm !== r) {
        tab.focusTerm = r;
        changed = true;
      } else if (tab.view !== 'pieces' && tab.focusColumn !== c) {
        tab.focusColumn = c;
        tab.hoveredEntry = null;
        changed = true;
      }
    }
    if (changed) paintMultiplyTab(true);
  });

  productHost.addEventListener('mouseleave', () => {
    if (tab.hoveredEntry) {
      tab.hoveredEntry = null;
      paintMultiplyTab(false);
    }
  });

  // Focusin (for keyboard / practice input focus)
  productHost.addEventListener('focusin', (event) => {
    const cell = event.target.closest('.xcell');
    if (!cell) return;
    const which = cell.dataset.matrix;
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    if (which === 'C') {
      tab.focusRow = r;
      tab.focusColumn = c;
      tab.pinnedEntry = [r, c];
      paintMultiplyTab(true);
    }
  });

  // Click cell: pin & replay 90° turn
  productHost.addEventListener('click', (event) => {
    const cell = event.target.closest('.xcell');
    if (!cell) return;
    stopMultiplySweep();
    const which = cell.dataset.matrix;
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    if (which === 'C') {
      tab.focusRow = r;
      tab.focusColumn = c;
      tab.pinnedEntry = [r, c];
      tab.lastFlightKey = null;
      paintMultiplyTab(true);
    } else if (which === 'A') {
      if (tab.view === 'pieces') tab.focusTerm = c;
      else tab.focusRow = r;
      tab.pinnedEntry = null;
      tab.lastFlightKey = null;
      paintMultiplyTab(true);
    } else if (which === 'B') {
      if (tab.view === 'pieces') tab.focusTerm = r;
      else tab.focusColumn = c;
      tab.pinnedEntry = null;
      tab.lastFlightKey = null;
      paintMultiplyTab(true);
    }
  });

  // Input editing (A, B, or Practice answers in C)
  productHost.addEventListener('input', (event) => {
    const cell = event.target.closest('input.xcell');
    if (!cell) return;
    const which = cell.dataset.matrix;
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    const text = cell.value;

    if (which === 'C') {
      tab.answers[r + ',' + c] = text;
      const typed = Fraction.parse(text);
      cell.classList.remove('wrong');
      if (typed && typed.equals(tab.AB[r][c])) {
        cell.classList.add('correct');
        cell.readOnly = true;
      }
      paintMultiplyTab(false);
      return;
    }

    const value = Fraction.parse(text);
    if (!value) {
      cell.classList.add('invalid');
      return;
    }
    cell.classList.remove('invalid');
    (which === 'A' ? tab.A : tab.B)[r][c] = value;
    tab.AB = Matrix.multiply(tab.A, tab.B);
    tab.note = '';
    tab.preset = '';
    $('#mul-preset').value = '';
    // Update result cells in place
    $$('#mul-product .xcell[data-matrix="C"]').forEach((cCell) => {
      const rr = +cCell.dataset.row;
      const cc = +cCell.dataset.col;
      if (cCell.tagName !== 'INPUT') cCell.textContent = tab.AB[rr][cc].toDisplayText();
    });
    renderPieces();
    tab.lastFlightKey = null;
    paintMultiplyTab(false);
  });

  // Enter in practice mode jumps to next unsolved cell
  productHost.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const cell = event.target.closest('input.answer-box');
    if (!cell) return;
    event.preventDefault();
    const { m, p } = multiplySizes();
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    const typed = Fraction.parse(cell.value);
    if (cell.value.trim() && !(typed && typed.equals(tab.AB[r][c]))) {
      cell.classList.add('wrong');
      return;
    }
    // Find next unsolved cell
    const total = m * p;
    const start = r * p + c;
    for (let step = 1; step <= total; step++) {
      const idx = (start + step) % total;
      const nr = Math.floor(idx / p);
      const nc = idx % p;
      if (!isEntrySolved(nr, nc)) {
        const nextEl = $(`#mul-product input.answer-box[data-row="${nr}"][data-col="${nc}"]`);
        if (nextEl) nextEl.focus();
        break;
      }
    }
  });

  productHost.addEventListener('change', (event) => {
    const cell = event.target.closest('input.xcell');
    if (!cell) return;
    const which = cell.dataset.matrix;
    const r = +cell.dataset.row;
    const c = +cell.dataset.col;
    const text = cell.value;
    if (which === 'C') {
      const typed = Fraction.parse(text);
      if (text.trim() && !(typed && typed.equals(tab.AB[r][c]))) cell.classList.add('wrong');
      return;
    }
    if (!Fraction.parse(text)) {
      cell.value = (which === 'A' ? tab.A : tab.B)[r][c].toInputText();
      cell.classList.remove('invalid');
    }
  });

  // Toolbar controls
  $('#mul-view').addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    stopMultiplySweep();
    tab.view = b.dataset.choice;
    tab.pinnedEntry = null;
    tab.hoveredEntry = null;
    buildMultiplyTab(true);
  });

  $('#mul-stage-mode').addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    tab.stageMode = b.dataset.choice;
    $$('#mul-stage-mode button').forEach((btn) =>
      btn.setAttribute('aria-pressed', btn.dataset.choice === tab.stageMode),
    );
    $('#mul-scene').classList.toggle('is-3d', tab.stageMode === '3d');
    $('#mul-pieces').classList.toggle('is-3d-stack', tab.stageMode === '3d');
  });

  $('#mul-display').addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    tab.display = b.dataset.choice;
    if (tab.display === 'symbols') {
      tab.isEditing = false;
      tab.isPracticing = false;
    }
    buildMultiplyTab(false);
  });

  $('#mul-preset').addEventListener('change', (event) => {
    const preset = MULTIPLY_PRESETS.find((c) => c.id === event.target.value);
    if (preset) {
      loadMultiplyPreset(preset);
      buildMultiplyTab(true);
    }
  });

  $('#mul-shape').addEventListener('click', (event) => {
    const b = event.target.closest('button');
    if (!b) return;
    const sizes = multiplySizes();
    const dim = b.dataset.dimension;
    sizes[dim] = Math.max(1, Math.min(5, sizes[dim] + +b.dataset.delta));
    tab.A = resizeMatrix(tab.A, sizes.m, sizes.n);
    tab.B = resizeMatrix(tab.B, sizes.n, sizes.p);
    forgetOldNumbers();
    buildMultiplyTab(false);
  });

  $('#mul-edit').addEventListener('click', () => {
    stopMultiplySweep();
    tab.isEditing = !tab.isEditing;
    if (tab.isEditing) {
      tab.isPracticing = false;
      tab.display = 'numbers';
    }
    buildMultiplyTab(false);
  });

  $('#mul-random').addEventListener('click', () => {
    const sizes = multiplySizes();
    tab.A = resizeMatrix([], sizes.m, sizes.n);
    tab.B = resizeMatrix([], sizes.n, sizes.p);
    forgetOldNumbers();
    buildMultiplyTab(true);
  });

  $('#mul-swap').addEventListener('click', () => {
    [tab.A, tab.B] = [tab.B, tab.A];
    forgetOldNumbers();
    tab.focusRow = tab.focusColumn = tab.focusTerm = 0;
    buildMultiplyTab(true);
  });

  $('#mul-practice').addEventListener('click', () => {
    stopMultiplySweep();
    tab.isPracticing = !tab.isPracticing;
    tab.answers = {};
    tab.answersRevealed = false;
    tab.pinnedEntry = null;
    tab.hoveredEntry = null;
    if (tab.isPracticing) {
      tab.isEditing = false;
      tab.display = 'numbers';
      tab.view = 'crossroads';
    }
    buildMultiplyTab(true);
    if (tab.isPracticing) {
      const first = $('#mul-product input.answer-box');
      if (first) first.focus();
    }
  });

  $('#mul-guide-toggle').addEventListener('click', () => {
    tab.practiceGuide = !tab.practiceGuide;
    tab.lastFlightKey = null;
    paintMultiplyTab(true);
  });

  $('#mul-reveal').addEventListener('click', () => {
    tab.answersRevealed = true;
    buildMultiplyTab(false);
  });

  $('#mul-previous').addEventListener('click', () => {
    stopMultiplySweep();
    stepFocus(-1);
  });
  $('#mul-next').addEventListener('click', () => {
    stopMultiplySweep();
    stepFocus(1);
  });

  $('#mul-replay-turn').addEventListener('click', () => {
    tab.lastFlightKey = null;
    paintMultiplyTab(true);
  });

  // ▶ Animate sweep across the matrix
  $('#mul-play').addEventListener('click', () => {
    if (tab.sweepTimer) {
      stopMultiplySweep();
      return;
    }
    const btn = $('#mul-play');
    btn.textContent = '⏸ Pause';
    btn.setAttribute('aria-pressed', 'true');
    tab.lastFlightKey = null;
    paintMultiplyTab(true);
    tab.sweepTimer = setInterval(() => {
      if (currentTab !== 'multiply') {
        stopMultiplySweep();
        return;
      }
      stepFocus(1);
    }, 1550);
  });

  // Pieces interactions
  $('#mul-pieces').addEventListener('click', (event) => {
    const piece = event.target.closest('.piece');
    if (piece) {
      stopMultiplySweep();
      tab.focusTerm = +piece.dataset.term;
      paintMultiplyTab(true);
    }
  });
}

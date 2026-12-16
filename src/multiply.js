/*
 * multiply.js — the Multiply tab: Falk Crossroads Stage, 90° Abacus, and Paper Drill.
 *
 * Instead of writing A × B = AB in a flat horizontal line, the Falk Crossroads
 * arranges the three matrices like a street intersection:
 *
 *                 [   B   ]  (n × p)
 *                     ↓
 *     [  A  ]  →  [  AB   ]  (m × p)
 *     (m × n)
 *
 * Row i of A shoots straight right; Column j of B drops straight down.
 * They meet cleanly at entry (i, j) of AB. Four lenses share this one stage:
 *   crossroads  Entry (i, j) dot product + live 90° Abacus (paper exam skill)
 *   columns     Scaling view: Column j of B scales A's columns
 *   rows        Equations view: Row i of A swings 90° vertically beside B's rows
 *   pieces      Outer layers: sum of rank-1 slices (column k of A) × (row k of B)
 *
 * Uses from core.js: $, $$, range, MINUS_SIGN, Fraction, Matrix, symbolText,
 * symbolHTML, randomEntry, recognizeSpecialMatrix, rowOperationLabel, Board,
 * chalkWord, chalkGroup, chalkSum, chalkColumn, chalkRow.
 *
 * Reading order in this file:
 *   1. Presets and tab state
 *   2. State helpers and the live handoff from the Scaling tab
 *   3. Building the Falk Crossroads grid (HTML) and sizing its cells
 *   4. Measuring cell positions and drawing the SVG laser beams
 *   5. Painting highlights, floating weight spines, footer, and practice bar
 *   6. The Live 90° Abacus Conveyor (one small helper per lens)
 *   7. Outer-layers deck and special-matrix teaching notices
 *   8. The "on paper" chalkboard lines
 *   9. Event handlers (hover, click, typing, timers) and start-up wiring
 */

/* ================================================================
 * 1. Presets and tab state
 * ================================================================ */

/* The coefficient matrix of the main Equations example; several presets reuse it. */
const EXAMPLE_MATRIX = [
  [1, 2, -1],
  [2, 5, -3],
  [-1, -3, 3],
];

/* Five neon-chalk hex colors matching --studio-k1 … --studio-k5 in style.css (for SVG beams). */
const BEAM_COLORS = ['#58c4dd', '#83c167', '#ff862f', '#f472b6', '#a78bfa'];

/* The "Example" drop-down. Each preset picks matrices, a starting lens, and an optional note. */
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

/*
 * All state for the Multiply tab lives in one plain object.
 * Event handlers update fields here, then call buildMultiplyTab() or paintMultiplyTab()
 * so the screen always matches this object.
 */
const multiplyTab = {
  A: null, // left matrix (array of rows of Fractions)
  B: null, // top matrix
  AB: null, // product A × B, recomputed whenever A or B changes
  view: 'crossroads', // 'crossroads' | 'columns' | 'rows' | 'pieces'
  notation: 'ab', // 'ab' (A·B = AB) | 'axb' (A·X = B / A·x = b)
  display: 'numbers', // 'numbers' | 'symbols'
  focusRow: 0, // highlighted row index i (0-based)
  focusColumn: 0, // highlighted column index j (0-based)
  focusTerm: 0, // highlighted outer-layer index k (0-based)
  hoveredEntry: null, // [row, col] under the pointer, or null
  pinnedEntry: null, // [row, col] locked by a click, or null
  isEditing: false,
  isPracticing: false,
  isGuideShown: true, // in Paper drill, whether the 90° Abacus pair-up hint is visible
  answers: {}, // typed practice answers, keyed by "row,col"
  answersRevealed: false,
  note: '', // optional teaching note shown above the stage
  preset: 'plain', // id of the active preset, or '' for custom numbers
  lastFlightKey: null, // remembers what the Abacus showed last, to avoid re-animating unchanged views
  sweepTimerId: null, // ID returned by setInterval() while "▶ Animate" is running, or null
  turnCounter: 0, // incremented on each 90° turn replay
  hasPlayedIntro: false, // plays the flat A×B=AB -> Crossroads unfold once on first entry
  introTimers: [], // pending setTimeout IDs for the unfold intro
  danceTimers: [], // pending setTimeout IDs for the Dot Product Line Dance adder
};

/* Return the display names and symbol letters for the active A·B or A·X notation toggle. */
function matrixNames(p) {
  if (multiplyTab.notation === 'axb') {
    return {
      topName: p === 1 ? 'x' : 'X',
      resultName: p === 1 ? 'b' : 'B',
      topSym: 'x',
      resultSym: 'b',
    };
  }
  return { topName: 'B', resultName: 'AB', topSym: 'b', resultSym: 'c' };
}

let multiplyBoard; // the "on paper" chalkboard panel

/*
 * main.js calls `multiplyView.fit()` whenever the user switches back to this tab,
 * because a hidden tab has width 0 and cannot measure its cells until it is visible.
 */
const multiplyView = {
  fit() {
    fitCrossroads();
  },
};

/* ================================================================
 * 2. State helpers and the live handoff from the Scaling tab
 * ================================================================ */

/* Textbook dimensions: A is m × n, B is n × p, so AB is m × p. */
function multiplySizes() {
  return {
    m: multiplyTab.A.length,
    n: multiplyTab.B.length,
    p: multiplyTab.B[0].length,
  };
}

/* CSS class name for summation index k (cycles cleanly across the 5 neon-chalk colors). */
function colorClassForIndex(k) {
  return 'index-color-' + ((k % 5) + 1);
}

/* Chalkboard color class for summation index k. */
function chalkColorForIndex(k) {
  return 'chalk-k' + ((k % 5) + 1);
}

/* Which row, column, and specific entry (if any) are in focus right now. */
function currentFocus() {
  const entry = multiplyTab.hoveredEntry || multiplyTab.pinnedEntry;
  return {
    row: entry ? entry[0] : multiplyTab.focusRow,
    column: entry ? entry[1] : multiplyTab.focusColumn,
    entry,
  };
}

/* In Paper drill mode, has the student typed the exact answer for entry (row, col)? */
function isEntrySolved(row, column) {
  if (!multiplyTab.isPracticing || multiplyTab.answersRevealed) return true;
  const typed = Fraction.parse(multiplyTab.answers[row + ',' + column] || '');
  return !!typed && typed.equals(multiplyTab.AB[row][column]);
}

/* Is the whole entry / column / row / matrix currently in focus solved? */
function isFocusedGroupSolved() {
  const { m, p } = multiplySizes();
  const focus = currentFocus();
  if (multiplyTab.view === 'crossroads') return isEntrySolved(focus.row, focus.column);
  if (multiplyTab.view === 'columns') return range(m).every((row) => isEntrySolved(row, focus.column));
  if (multiplyTab.view === 'rows') return range(p).every((column) => isEntrySolved(focus.row, column));
  return range(m).every((row) => range(p).every((column) => isEntrySolved(row, column)));
}

/*
 * Cancel the automatic "▶ Animate" sweep if one is running.
 * TRICK: `setInterval(callback, ms)` returns a small numeric ticket ID. Passing that
 * ID to `clearInterval(id)` tells the browser to stop calling our callback forever.
 * Always clear old timers before starting a new one or switching tabs!
 */
function stopMultiplySweep() {
  if (multiplyTab.sweepTimerId !== null) {
    clearInterval(multiplyTab.sweepTimerId);
    multiplyTab.sweepTimerId = null;
  }
  if (multiplyTab.introTimers.length) cancelCrossroadsIntro();
  if (multiplyTab.danceTimers.length) stopLineDance();
  const playButton = $('#mul-play');
  if (playButton) {
    playButton.textContent = '▶ Animate';
    playButton.setAttribute('aria-pressed', 'false');
  }
}

/* Cancel any in-flight flat A×B=AB -> Crossroads unfold intro and lock matrices in place. */
function cancelCrossroadsIntro() {
  if (multiplyTab.introTimers.length) {
    multiplyTab.introTimers.forEach((id) => clearTimeout(id));
    multiplyTab.introTimers = [];
  }
  const scene = $('#mul-scene');
  if (!scene) return;
  scene.classList.remove('is-unfolding', 'is-lifting', 'is-locked');
  $$('.crossroads-flat-op', scene).forEach((el) => el.remove());
  $$('.quadrant-a, .quadrant-b, .quadrant-result', scene).forEach((el) => {
    el.style.transition = '';
    el.style.transform = '';
    el.style.transformOrigin = '';
  });
  drawCrossroadsBeams();
}

/*
 * Quick intro animation: start flat & horizontal (A × B = AB), lift B (x) up,
 * pull AB (b) inward underneath B, and lock the matrices into the Crossroads grid.
 */
function playCrossroadsIntro() {
  if (multiplyTab.view === 'pieces') return;
  const viewport = $('#mul-viewport');
  const scene = $('#mul-scene');
  const grid = $('#mul-product');
  if (!viewport || !scene || !grid || viewport.clientWidth === 0) return;

  stopMultiplySweep();
  cancelCrossroadsIntro();
  multiplyTab.hasPlayedIntro = true;

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    scene.classList.add('is-locked');
    multiplyTab.introTimers.push(setTimeout(() => scene.classList.remove('is-locked'), 480));
    return;
  }

  const quadA = $('.quadrant-a', grid);
  const quadB = $('.quadrant-b', grid);
  const quadC = $('.quadrant-result', grid);
  const wrapA = quadA && $('.crossroads-matrix-wrap', quadA);
  const wrapB = quadB && $('.crossroads-matrix-wrap', quadB);
  if (!quadA || !quadB || !quadC || !wrapA || !wrapB) return;

  const gridRect = grid.getBoundingClientRect();
  const aRect = quadA.getBoundingClientRect();
  const bRect = quadB.getBoundingClientRect();
  const cRect = quadC.getBoundingClientRect();
  const aWrapRect = wrapA.getBoundingClientRect();
  const bWrapRect = wrapB.getBoundingClientRect();
  const sceneRect = scene.getBoundingClientRect();

  // Horizontal spacing between A, B, and AB in the flat equation; scale slightly if needed on narrow screens.
  const isNarrow = viewport.clientWidth < 520;
  const opGap = isNarrow ? 22 : 34;
  const rawTotalWidth = aRect.width + opGap + bRect.width + opGap + cRect.width;
  const flatScale = Math.min(1, (viewport.clientWidth - 28) / rawTotalWidth);
  const scaledGap = opGap * flatScale;
  const scaledTotal = rawTotalWidth * flatScale;

  const gridCenterX = gridRect.left + gridRect.width / 2;
  const startLeft = gridCenterX - scaledTotal / 2;
  const aFlatLeft = startLeft;
  const bFlatLeft = aFlatLeft + aRect.width * flatScale + scaledGap;
  const cFlatLeft = bFlatLeft + bRect.width * flatScale + scaledGap;

  // Align B's matrix brackets vertically with A's matrix brackets on the flat baseline.
  const bDy = aWrapRect.top + aWrapRect.height / 2 - (bWrapRect.top + bWrapRect.height / 2);

  // Measure from each quadrant's top-left so scaling stays anchored cleanly.
  const aDx = aFlatLeft - aRect.left;
  const bDx = bFlatLeft - bRect.left;
  const cDx = cFlatLeft - cRect.left;

  [quadA, quadB, quadC].forEach((el) => {
    el.style.transformOrigin = 'top left';
    el.style.transition = 'none';
  });
  quadA.style.transform = `translate(${aDx}px, 0px) scale(${flatScale})`;
  quadB.style.transform = `translate(${bDx}px, ${bDy}px) scale(${flatScale})`;
  quadC.style.transform = `translate(${cDx}px, 0px) scale(${flatScale})`;
  scene.classList.add('is-unfolding');

  // Floating "×" and "=" badges in the flat equation row.
  const rowCenterY = aWrapRect.top + aWrapRect.height / 2 - sceneRect.top;
  const mulOp = document.createElement('span');
  mulOp.className = 'crossroads-flat-op';
  mulOp.textContent = '×';
  mulOp.style.left = aFlatLeft + aRect.width * flatScale + scaledGap / 2 - sceneRect.left + 'px';
  mulOp.style.top = rowCenterY + 'px';

  const eqOp = document.createElement('span');
  eqOp.className = 'crossroads-flat-op';
  eqOp.textContent = '=';
  eqOp.style.left = bFlatLeft + bRect.width * flatScale + scaledGap / 2 - sceneRect.left + 'px';
  eqOp.style.top = rowCenterY + 'px';

  scene.appendChild(mulOp);
  scene.appendChild(eqOp);

  // Force layout before enabling CSS transitions.
  void scene.offsetWidth;

  // Phase 1: Lift B (the "x") up out of the horizontal line into its top-right spot.
  multiplyTab.introTimers.push(
    setTimeout(() => {
      mulOp.classList.add('is-fading');
      eqOp.classList.add('is-fading');
      scene.classList.add('is-lifting');
      quadB.style.transition = 'transform 540ms cubic-bezier(0.22, 1, 0.36, 1)';
      quadB.style.transform = 'translate(0px, 0px) scale(1)';
    }, 620),
  );

  // Phase 2: Pull AB (the "b") inward underneath B while A settles left.
  multiplyTab.introTimers.push(
    setTimeout(() => {
      scene.classList.remove('is-lifting');
      const settleTransition = 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)';
      quadA.style.transition = settleTransition;
      quadC.style.transition = settleTransition;
      quadA.style.transform = 'translate(0px, 0px) scale(1)';
      quadC.style.transform = 'translate(0px, 0px) scale(1)';
    }, 1160),
  );

  // Phase 3: Lock matrices in position and reveal the corner blueprint + laser beams.
  multiplyTab.introTimers.push(
    setTimeout(() => {
      cancelCrossroadsIntro();
      scene.classList.add('is-locked');
      multiplyTab.introTimers.push(
        setTimeout(() => {
          scene.classList.remove('is-locked');
        }, 480),
      );
    }, 1700),
  );
}

/* Replace A and B with a chosen preset and reset focus and practice answers. */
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

/*
 * Live handoff called by desmos.js when the student clicks "Start Matrix Multiply →"
 * on the Scaling tab. Brings their dragged 2 × 2 basis matrix (ux, uy; vx, vy)
 * straight into Multiply so the geometry and the arithmetic feel like one story.
 */
function loadMultiplyFromScaling(ux, uy, vx, vy) {
  stopMultiplySweep();
  const toCleanFraction = (decimal) => {
    const rounded = Math.round(decimal * 10) / 10;
    return Fraction.parse(String(rounded)) || new Fraction(Math.round(decimal));
  };
  const isNearIdentity =
    Math.abs(ux - 1) < 0.05 && Math.abs(uy) < 0.05 && Math.abs(vx) < 0.05 && Math.abs(vy - 1) < 0.05;
  const matrixA = isNearIdentity
    ? Matrix.fromNumbers([
        [2, 1],
        [0, 1],
      ])
    : [
        [toCleanFraction(ux), toCleanFraction(vx)],
        [toCleanFraction(uy), toCleanFraction(vy)],
      ];
  // Three sample points from Scaling Scenes 2 & 3, stacked as columns of B:
  const matrixB = Matrix.fromNumbers([
    [3, -3, -2],
    [-1, 2, 1],
  ]);
  multiplyTab.A = matrixA;
  multiplyTab.B = matrixB;
  multiplyTab.view = 'columns';
  multiplyTab.display = 'numbers';
  multiplyTab.isEditing = false;
  multiplyTab.isPracticing = false;
  multiplyTab.preset = isNearIdentity ? 'scaling-bridge' : '';
  multiplyTab.note = isNearIdentity
    ? 'Brought from Scaling (loaded a 2 × 2 shear since A was still I). Switch to Crossroads to watch the 90° Abacus sum.'
    : 'Brought your live 2 × 2 matrix A straight from Scaling! Columns 1 and 2 of A are your dragged basis vectors acting on 3 points in B.';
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

/* Wipe practice progress and preset notes whenever the user changes numbers or dimensions. */
function forgetOldNumbers() {
  stopMultiplySweep();
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
  multiplyTab.pinnedEntry = null;
  multiplyTab.hoveredEntry = null;
  multiplyTab.note = '';
  multiplyTab.preset = '';
}

/* Return a resized copy of matrix M, keeping existing numbers and filling new slots randomly. */
function resizeMatrix(M, rowCount, columnCount) {
  return range(rowCount).map((row) =>
    range(columnCount).map((column) => (M[row] && M[row][column]) || randomEntry()),
  );
}

/* ================================================================
 * 3. Building the Falk Crossroads grid and sizing its cells
 * ================================================================ */

/* Redraw the entire Multiply tab from `multiplyTab`. Used after structural changes. */
function buildMultiplyTab(shouldAnimate = true) {
  const tab = multiplyTab;
  if (!['crossroads', 'columns', 'rows', 'pieces'].includes(tab.view)) tab.view = 'crossroads';
  tab.AB = Matrix.multiply(tab.A, tab.B);
  const { m, n, p } = multiplySizes();

  // Keep focus indices inside the new bounds if the matrix shrank.
  tab.focusRow = Math.min(tab.focusRow, m - 1);
  tab.focusColumn = Math.min(tab.focusColumn, p - 1);
  tab.focusTerm = Math.min(tab.focusTerm, n - 1);

  syncToolbarState(m, n, p);
  renderShapePicker(m, n, p);
  renderCrossroadsGrid();
  renderOuterLayersDeck();
  fitCrossroads();
  paintMultiplyTab(shouldAnimate);
}

/* Keep every toolbar toggle button and dropdown in sync with `multiplyTab`. */
function syncToolbarState(m, n, p) {
  const tab = multiplyTab;
  $$('#mul-view button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === tab.view),
  );
  $$('#mul-notation button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === tab.notation),
  );
  $$('#mul-display button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === tab.display),
  );
  const { topName } = matrixNames(p);
  $('#mul-edit').setAttribute('aria-pressed', tab.isEditing);
  $('#mul-practice').setAttribute('aria-pressed', tab.isPracticing);
  $('#mul-swap').disabled = m !== p;
  $('#mul-swap').title =
    m !== p ? `${topName}A needs ${topName}'s columns to match A's rows` : 'Multiply in the other order';
  $('#mul-preset').value = tab.preset;

  const scene = $('#mul-scene');
  if (scene) {
    scene.dataset.view = tab.view;
  }
}

/* Draw the linked dimension steppers: A [m] × [n]   B [n] × [p] (sizes 1 through 5). */
function renderShapePicker(m, n, p) {
  const buildStepper = (dimension, value, description, isLinked) =>
    `<span class="dimension-stepper${isLinked ? ' linked' : ''}">` +
    `<button type="button" data-dimension="${dimension}" data-delta="-1" aria-label="Fewer ${description}" ${value <= 1 ? 'disabled' : ''}>${MINUS_SIGN}</button>` +
    `<output>${value}</output>` +
    `<button type="button" data-dimension="${dimension}" data-delta="1" aria-label="More ${description}" ${value >= 5 ? 'disabled' : ''}>+</button>` +
    '</span>';

  const { topName } = matrixNames(p);
  $('#mul-shape').innerHTML =
    `<span class="shape-group"><b>A</b>${buildStepper('m', m, 'rows in A', false)}<i>×</i>${buildStepper('n', n, 'inner dimension n', true)}</span>` +
    `<span class="shape-group"><b>${topName}</b>${buildStepper('n', n, 'inner dimension n', true)}<i>×</i>${buildStepper('p', p, `columns in ${topName}`, false)}</span>`;
}

/* Pick a smaller font class for wide fractions or long symbols so they fit their square tile. */
function cellSizeClass(text) {
  if (text.length > 5) return ' tiny-text';
  if (text.length > 3) return ' small-text';
  return '';
}

/* Build the HTML for a single matrix cell: a practice box, an editable box, or a clickable button. */
function buildMatrixCellHTML(which, M, row, column, options) {
  const { symbolLetter, isEditable, isResult, usesSymbols, hideAnswers } = options;
  // In A, color follows column k; in B, color follows row k (matching colors multiply together!).
  const summationIndex = which === 'A' ? column : which === 'B' ? row : -1;
  const colorClass = summationIndex >= 0 ? ' ' + colorClassForIndex(summationIndex) : '';
  const text = usesSymbols ? symbolText(symbolLetter, row, column) : M[row][column].toDisplayText();
  const dataAttributes = `data-matrix="${which}" data-row="${row}" data-col="${column}"`;
  const gridPosition = `grid-area:${row + 1}/${column + 1}`;
  const ariaLabel = `${which === 'C' ? 'AB' : which}, row ${row + 1}, column ${column + 1}`;

  if (isResult && hideAnswers) {
    const typed = multiplyTab.answers[row + ',' + column] || '';
    const parsed = Fraction.parse(typed);
    const isCorrect = parsed && parsed.equals(M[row][column]);
    return (
      `<input class="crossroads-cell result answer-box${isCorrect ? ' correct' : ''}" ${dataAttributes} ` +
      `style="${gridPosition}" value="${typed.replace(/"/g, '')}" ${isCorrect ? 'readonly' : ''} ` +
      `aria-label="${ariaLabel}, your answer" autocomplete="off" inputmode="text" spellcheck="false" placeholder="·">`
    );
  }
  if (isEditable && !usesSymbols) {
    return (
      `<input class="crossroads-cell editable${colorClass}${cellSizeClass(text)}" ${dataAttributes} ` +
      `style="${gridPosition}" value="${M[row][column].toInputText()}" aria-label="${ariaLabel}" ` +
      'autocomplete="off" autocapitalize="off" spellcheck="false">'
    );
  }
  return (
    `<button type="button" class="crossroads-cell${isResult ? ' result' : ''}${colorClass}${cellSizeClass(text)}" ` +
    `${dataAttributes} style="${gridPosition}" aria-label="${ariaLabel}">${text}</button>`
  );
}

/* Build one bracketed matrix plus its optional floating weight spine (for Row mix or Column mix). */
function buildMatrixHTML(which, M, options) {
  const rowCount = M.length;
  const columnCount = M[0].length;
  let cellsHTML = '';
  for (let row = 0; row < rowCount; row++) {
    for (let column = 0; column < columnCount; column++) {
      cellsHTML += buildMatrixCellHTML(which, M, row, column, options);
    }
  }
  let spineHTML = '';
  if (which === 'B')
    spineHTML = '<div class="weight-spine-rows" id="mul-row-spine" aria-hidden="true"></div>';
  if (which === 'A')
    spineHTML = '<div class="weight-spine-columns" id="mul-col-spine" aria-hidden="true"></div>';

  return (
    `<div class="crossroads-matrix-wrap" data-matrix="${which}">` +
    spineHTML +
    `<div class="crossroads-brackets" data-matrix="${which}">` +
    `<div class="crossroads-matrix-grid" data-matrix="${which}" style="--rows:${rowCount};--columns:${columnCount}">${cellsHTML}</div>` +
    '</div></div>'
  );
}

/* Build the top-left blueprint badge showing how m × n and n × p collapse into m × p. */
function buildCornerCardHTML(m, n, p, view) {
  const gestures = {
    crossroads: { icon: '↷ 90°', subtitle: 'Row × Col intersection' },
    columns: { icon: '↓ mix', subtitle: 'B scales A’s columns' },
    rows: { icon: '↱ 90°', subtitle: 'A swings beside B’s rows' },
    pieces: { icon: '◫ stack', subtitle: `${n} rank-1 layer${n > 1 ? 's' : ''}` },
  };
  const gesture = gestures[view];
  return (
    '<div class="corner-card">' +
    `  <div class="corner-dimensions"><span>${m}×<b>${n}</b></span><span>·</span><span><b>${n}</b>×${p}</span><span>→</span><span class="dimension-result">${m}×${p}</span></div>` +
    `  <div class="corner-gesture"><span class="gesture-badge">${gesture.icon}</span><small>${gesture.subtitle}</small></div>` +
    '</div>'
  );
}

/* Draw all four quadrants of the 2 × 2 Falk Crossroads grid. */
function renderCrossroadsGrid() {
  const tab = multiplyTab;
  const host = $('#mul-product');
  const { m, n, p } = multiplySizes();
  const usesSymbols = tab.display === 'symbols';
  const hideAnswers = tab.isPracticing && !tab.answersRevealed;

  const { topName, resultName, topSym, resultSym } = matrixNames(p);
  const matrixBHTML = buildMatrixHTML('B', tab.B, {
    symbolLetter: topSym,
    isEditable: tab.isEditing,
    isResult: false,
    usesSymbols,
    hideAnswers,
  });
  const matrixAHTML = buildMatrixHTML('A', tab.A, {
    symbolLetter: 'a',
    isEditable: tab.isEditing,
    isResult: false,
    usesSymbols,
    hideAnswers,
  });
  const matrixABHTML = buildMatrixHTML('C', tab.AB, {
    symbolLetter: resultSym,
    isEditable: false,
    isResult: true,
    usesSymbols,
    hideAnswers,
  });

  // Notice that both A and the result matrix place their label BELOW the brackets, so their rows line up pixel-for-pixel.
  host.innerHTML =
    `<div class="crossroads-quadrant quadrant-corner">${buildCornerCardHTML(m, n, p, tab.view)}</div>` +
    `<div class="crossroads-quadrant quadrant-b">` +
    `  <div class="crossroads-matrix-label"><b>${topName}</b><span>${n} × ${p}</span><em>${p === 1 && tab.notation === 'axb' ? 'vector drops ↓' : 'columns drop ↓'}</em></div>` +
    `  ${matrixBHTML}` +
    '</div>' +
    `<div class="crossroads-quadrant quadrant-a">` +
    `  ${matrixAHTML}` +
    `  <div class="crossroads-matrix-label label-a"><b>A</b><span>${m} × ${n}</span><em>rows shoot →</em></div>` +
    '</div>' +
    `<div class="crossroads-quadrant quadrant-result">` +
    `  ${matrixABHTML}` +
    `  <div class="crossroads-matrix-label label-result"><b>${resultName}</b><span>${m} × ${p}</span><em>where row meets col</em></div>` +
    '</div>';
}

/*
 * Choose cell size and spacing so A and AB fit comfortably side by side on both
 * a wide monitor (up to 58 px cells) and a 390 px phone screen.
 */
function fitCrossroads() {
  const host = $('#mul-product');
  const viewport = $('#mul-viewport');
  if (!host || !viewport || !multiplyTab.A) return;
  const availableWidth = viewport.clientWidth;
  if (!availableWidth) return; // tab is currently hidden

  const { n, p } = multiplySizes();
  const totalHorizontalColumns = n + p;
  const isNarrow = availableWidth < 520;
  const cellGap = isNarrow ? 4 : totalHorizontalColumns >= 8 ? 6 : 8;
  const columnGap = isNarrow ? 28 : multiplyTab.view === 'rows' ? 76 : 42;
  const rowGap = isNarrow ? 34 : multiplyTab.view === 'columns' ? 50 : 36;
  const fixedPadding = (totalHorizontalColumns - 2) * cellGap + columnGap + (isNarrow ? 54 : 110);
  const maxCellSize = isNarrow
    ? 42
    : totalHorizontalColumns <= 5
      ? 58
      : totalHorizontalColumns <= 7
        ? 52
        : 44;
  const minCellSize = isNarrow ? 26 : 32;
  const cellSize = Math.max(
    minCellSize,
    Math.min(maxCellSize, Math.floor((availableWidth - fixedPadding) / totalHorizontalColumns)),
  );

  host.style.setProperty('--crossroads-cell', cellSize + 'px');
  host.style.setProperty('--crossroads-gap', cellGap + 'px');
  host.style.setProperty('--crossroads-column-gap', columnGap + 'px');
  host.style.setProperty('--crossroads-row-gap', rowGap + 'px');

  /*
   * TRICK (Async & Callbacks): `requestAnimationFrame(drawCrossroadsBeams)` asks the
   * browser: "finish laying out the new cell sizes first, then call `drawCrossroadsBeams`
   * right before you paint the next screen frame." Passing the function name without `()`
   * hands the recipe itself (a callback) instead of running it too early.
   */
  requestAnimationFrame(drawCrossroadsBeams);
}

/* ================================================================
 * 4. Measuring cell positions and drawing SVG laser beams
 * ================================================================ */

/*
 * Measure an element's box in the Crossroads plane's OWN flat coordinates.
 * TRICK: Why not `getBoundingClientRect()`? Because in 3D Stage mode the plane is
 * tilted with CSS `rotateX / rotateZ`, so screen rectangles look foreshortened.
 * Walking up `offsetParent` adds up flat layout offsets before any 3D tilt is applied,
 * so SVG beams drawn at these coordinates tilt smoothly WITH the 3D plane!
 */
function localBoxIn(element, ancestor) {
  let left = 0;
  let top = 0;
  let current = element;
  while (current && current !== ancestor) {
    left += current.offsetLeft;
    top += current.offsetTop;
    current = current.offsetParent;
  }
  return {
    left,
    top,
    right: left + element.offsetWidth,
    bottom: top + element.offsetHeight,
    centerX: left + element.offsetWidth / 2,
    centerY: top + element.offsetHeight / 2,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

/* SVG beams for Crossroads lens: Row i of A shoots right, Col j of B drops down to AB(i, j). */
function crossroadsBeamsSVG(cellAt, scene, row, column, n) {
  const rowStart = cellAt('A', row, 0);
  const rowEnd = cellAt('A', row, n - 1);
  const columnTop = cellAt('B', 0, column);
  const columnBottom = cellAt('B', n - 1, column);
  const targetCell = cellAt('C', row, column);
  if (!rowStart || !rowEnd || !columnTop || !columnBottom || !targetCell) return '';

  const leftBox = localBoxIn(rowStart, scene);
  const rightBox = localBoxIn(rowEnd, scene);
  const topBox = localBoxIn(columnTop, scene);
  const bottomBox = localBoxIn(columnBottom, scene);
  const targetBox = localBoxIn(targetCell, scene);

  return (
    // Horizontal track from Row i of A across to AB(i, j)
    `<rect x="${leftBox.left - 5}" y="${leftBox.top - 4}" width="${targetBox.right - leftBox.left + 10}" height="${leftBox.height + 8}" rx="10" fill="rgba(88,196,221,0.08)" stroke="rgba(88,196,221,0.38)" stroke-width="1.5"/>` +
    `<line x1="${rightBox.right + 6}" y1="${targetBox.centerY}" x2="${targetBox.left - 4}" y2="${targetBox.centerY}" stroke="#58c4dd" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>` +
    // Vertical track from Column j of B down into AB(i, j)
    `<rect x="${topBox.left - 4}" y="${topBox.top - 5}" width="${topBox.width + 8}" height="${targetBox.bottom - topBox.top + 10}" rx="10" fill="rgba(250,204,21,0.08)" stroke="rgba(250,204,21,0.40)" stroke-width="1.5"/>` +
    `<line x1="${targetBox.centerX}" y1="${bottomBox.bottom + 6}" x2="${targetBox.centerX}" y2="${targetBox.top - 4}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>` +
    // Golden intersection crucible outline around AB(i, j)
    `<rect x="${targetBox.left - 5}" y="${targetBox.top - 5}" width="${targetBox.width + 10}" height="${targetBox.height + 10}" rx="11" fill="none" stroke="#facc15" stroke-width="2.8" filter="url(#beam-glow)"/>`
  );
}

/* SVG beams for Column mix: Col j of B drops into AB, while dotted arcs + dots land right on each scalar pill above A's columns. */
function columnMixBeamsSVG(cellAt, scene, column, m, n) {
  const bTop = cellAt('B', 0, column);
  const bBottom = cellAt('B', n - 1, column);
  const resultTop = cellAt('C', 0, column);
  const resultBottom = cellAt('C', m - 1, column);
  if (!bTop || !bBottom || !resultTop || !resultBottom) return '';

  const topBox = localBoxIn(bTop, scene);
  const bottomBox = localBoxIn(bBottom, scene);
  const resTopBox = localBoxIn(resultTop, scene);
  const resBottomBox = localBoxIn(resultBottom, scene);
  const scalarPills = $$('#mul-col-spine .weight-spine-pill', scene);

  let svg =
    `<rect x="${topBox.left - 4}" y="${topBox.top - 4}" width="${topBox.width + 8}" height="${resBottomBox.bottom - topBox.top + 8}" rx="10" fill="rgba(250,204,21,0.06)" stroke="rgba(250,204,21,0.34)" stroke-width="1.5"/>` +
    `<line x1="${topBox.centerX}" y1="${bottomBox.bottom + 4}" x2="${resTopBox.centerX}" y2="${resTopBox.top - 4}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

  for (let k = 0; k < n; k++) {
    const weightCell = cellAt('B', k, column);
    const columnHead = cellAt('A', 0, k);
    if (!weightCell || !columnHead) continue;
    const weightBox = localBoxIn(weightCell, scene);
    const pillBox = scalarPills[k] ? localBoxIn(scalarPills[k], scene) : null;
    const headBox = localBoxIn(columnHead, scene);
    const color = BEAM_COLORS[k % 5];
    const startX = weightBox.left - 4;
    const startY = weightBox.centerY;
    // Aim each dotted arc and its glowing dot straight onto the top edge of its scalar pill.
    const endX = pillBox ? pillBox.centerX : headBox.centerX;
    const endY = pillBox ? pillBox.top - 3 : headBox.top - 5;
    svg += `<path d="M ${startX} ${startY} Q ${endX} ${startY} ${endX} ${endY}" fill="none" stroke="${color}" stroke-width="1.8" opacity="0.78" stroke-dasharray="4 4"/>`;
    svg += `<circle cx="${endX}" cy="${endY}" r="3.6" fill="${color}" filter="url(#beam-glow)"/>`;
  }
  return svg;
}

/* SVG beams for Row mix: Row i of A shoots across to AB, and dotted arcs + dots land right on each scalar pill beside B's rows. */
function rowMixBeamsSVG(cellAt, scene, row, n, p) {
  const aLeft = cellAt('A', row, 0);
  const aRight = cellAt('A', row, n - 1);
  const resultLeft = cellAt('C', row, 0);
  const resultRight = cellAt('C', row, p - 1);
  if (!aLeft || !aRight || !resultLeft || !resultRight) return '';

  const leftBox = localBoxIn(aLeft, scene);
  const rightBox = localBoxIn(aRight, scene);
  const resLeftBox = localBoxIn(resultLeft, scene);
  const resRightBox = localBoxIn(resultRight, scene);
  const scalarPills = $$('#mul-row-spine .weight-spine-pill', scene);

  let svg =
    `<rect x="${leftBox.left - 4}" y="${leftBox.top - 4}" width="${resRightBox.right - leftBox.left + 8}" height="${leftBox.height + 8}" rx="10" fill="rgba(250,204,21,0.06)" stroke="rgba(250,204,21,0.34)" stroke-width="1.5"/>` +
    `<line x1="${rightBox.right + 4}" y1="${leftBox.centerY}" x2="${resLeftBox.left - 4}" y2="${resLeftBox.centerY}" stroke="#facc15" stroke-width="2.5" stroke-dasharray="5 5" filter="url(#beam-glow)" class="beam-flow"/>`;

  for (let k = 0; k < n; k++) {
    const weightCell = cellAt('A', row, k);
    const targetRowHead = cellAt('B', k, 0);
    if (!weightCell || !targetRowHead) continue;
    const weightBox = localBoxIn(weightCell, scene);
    const pillBox = scalarPills[k] ? localBoxIn(scalarPills[k], scene) : null;
    const rowBox = localBoxIn(targetRowHead, scene);
    const color = BEAM_COLORS[k % 5];
    const startX = weightBox.centerX;
    const startY = weightBox.top - 4;
    // Aim each dotted arc and its glowing dot straight onto the left edge of its scalar pill.
    const endX = pillBox ? pillBox.left - 4 : rowBox.left - 50;
    const endY = pillBox ? pillBox.centerY : rowBox.centerY;
    svg += `<path d="M ${startX} ${startY} Q ${startX} ${endY} ${endX} ${endY}" fill="none" stroke="${color}" stroke-width="1.8" opacity="0.78" stroke-dasharray="4 4"/>`;
    svg += `<circle cx="${endX}" cy="${endY}" r="3.6" fill="${color}" filter="url(#beam-glow)"/>`;
  }
  return svg;
}

/* SVG highlights for Outer layers: outlines Column k of A and Row k of B in matching neon color. */
function outerLayersBeamsSVG(cellAt, scene, layerIndex, m, p) {
  const color = BEAM_COLORS[layerIndex % 5];
  let svg = '';
  const colTop = cellAt('A', 0, layerIndex);
  const colBottom = cellAt('A', m - 1, layerIndex);
  if (colTop && colBottom) {
    const topBox = localBoxIn(colTop, scene);
    const bottomBox = localBoxIn(colBottom, scene);
    svg += `<rect x="${topBox.left - 5}" y="${topBox.top - 5}" width="${topBox.width + 10}" height="${bottomBox.bottom - topBox.top + 10}" rx="10" fill="${color}18" stroke="${color}" stroke-width="2" filter="url(#beam-glow)"/>`;
  }
  const rowLeft = cellAt('B', layerIndex, 0);
  const rowRight = cellAt('B', layerIndex, p - 1);
  if (rowLeft && rowRight) {
    const leftBox = localBoxIn(rowLeft, scene);
    const rightBox = localBoxIn(rowRight, scene);
    svg += `<rect x="${leftBox.left - 5}" y="${leftBox.top - 5}" width="${rightBox.right - leftBox.left + 10}" height="${leftBox.height + 10}" rx="10" fill="${color}18" stroke="${color}" stroke-width="2" filter="url(#beam-glow)"/>`;
  }
  return svg;
}

/* Redraw the SVG laser-beam overlay inside `#mul-scene` for the current lens and focus. */
function drawCrossroadsBeams() {
  const scene = $('#mul-scene');
  const svg = $('#mul-beams');
  if (!scene || !svg || !multiplyTab.A) return;
  const width = scene.scrollWidth;
  const height = scene.scrollHeight;
  if (!width || !height) return;

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.style.width = width + 'px';
  svg.style.height = height + 'px';

  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  /*
   * TRICK (Closure): `cellAt` is a tiny function defined inside `drawCrossroadsBeams`.
   * Even when we pass `cellAt` down into `crossroadsBeamsSVG`, it still remembers
   * `scene` from this outer function! That "remembering" is called a closure.
   */
  const cellAt = (which, row, col) =>
    $(`.crossroads-cell[data-matrix="${which}"][data-row="${row}"][data-col="${col}"]`, scene);

  const glowFilter =
    '<defs><filter id="beam-glow" x="-30%" y="-30%" width="160%" height="160%">' +
    '<feGaussianBlur stdDeviation="3.5" result="blur"/>' +
    '<feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>' +
    '</filter></defs>';

  let beams = '';
  if (multiplyTab.view === 'crossroads')
    beams = crossroadsBeamsSVG(cellAt, scene, focus.row, focus.column, n);
  else if (multiplyTab.view === 'columns') beams = columnMixBeamsSVG(cellAt, scene, focus.column, m, n);
  else if (multiplyTab.view === 'rows') beams = rowMixBeamsSVG(cellAt, scene, focus.row, n, p);
  else beams = outerLayersBeamsSVG(cellAt, scene, multiplyTab.focusTerm, m, p);

  svg.innerHTML = glowFilter + beams;
}

/* ================================================================
 * 5. Painting highlights, spines, footer, and practice bar
 * ================================================================ */

/* Update highlights, spines, Abacus conveyor, chalkboard, and beams without rebuilding cells. */
function paintMultiplyTab(shouldAnimate = true) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();

  paintCrossroadsCells(focus);
  renderInlineSpines(focus, n);
  paintOuterLayersFocus(focus);
  updateStageFooter(focus, m, n, p);
  updatePracticeBar(m, p);

  // Only replay the 90° Abacus turn animation when what is shown actually changed.
  const flightKey = [
    tab.view,
    tab.display,
    focus.row,
    focus.column,
    tab.focusTerm,
    tab.isPracticing,
    tab.isGuideShown,
    tab.answersRevealed,
  ].join('|');
  const shouldReplayTurn = shouldAnimate && flightKey !== tab.lastFlightKey;
  tab.lastFlightKey = flightKey;

  renderAbacusConveyor(shouldReplayTurn);
  multiplyBoard.write(multiplyBoardLines());
  requestAnimationFrame(drawCrossroadsBeams);
}

/* Toggle active, dimmed, and golden-target classes on every cell of A, B, and AB. */
function paintCrossroadsCells(focus) {
  const tab = multiplyTab;
  const { row, column, entry } = focus;
  const layerIndex = tab.focusTerm;

  $$('#mul-product .crossroads-cell').forEach((cell) => {
    const which = cell.dataset.matrix;
    const cellRow = +cell.dataset.row;
    const cellCol = +cell.dataset.col;
    let isActive = false;
    let isDimmed = false;
    let isTarget = false;

    if (tab.view === 'crossroads') {
      if (which === 'A') {
        isActive = cellRow === row;
        isDimmed = !isActive;
      } else if (which === 'B') {
        isActive = cellCol === column;
        isDimmed = !isActive;
      } else {
        isTarget = cellRow === row && cellCol === column;
        isDimmed = !isTarget && !tab.isPracticing;
      }
    } else if (tab.view === 'columns') {
      if (which === 'A') {
        isActive = true;
      } else if (which === 'B') {
        isActive = cellCol === column;
        isDimmed = !isActive;
      } else {
        isActive = cellCol === column;
        isTarget = !!entry && cellRow === row && cellCol === column;
        isDimmed = !isActive && !tab.isPracticing;
      }
    } else if (tab.view === 'rows') {
      if (which === 'A') {
        isActive = cellRow === row;
        isDimmed = !isActive;
      } else if (which === 'B') {
        isActive = true;
      } else {
        isActive = cellRow === row;
        isTarget = !!entry && cellRow === row && cellCol === column;
        isDimmed = !isActive && !tab.isPracticing;
      }
    } else {
      if (which === 'A') {
        isActive = cellCol === layerIndex;
        isDimmed = !isActive;
      } else if (which === 'B') {
        isActive = cellRow === layerIndex;
        isDimmed = !isActive;
      } else {
        isTarget = !!entry && cellRow === row && cellCol === column;
      }
    }

    cell.classList.toggle('is-active', isActive);
    cell.classList.toggle('is-dimmed', isDimmed);
    cell.classList.toggle('is-target', isTarget);
  });
}

/* Show floating weight pills beside B (in Row mix) or under A (in Column mix). */
function renderInlineSpines(focus, n) {
  const tab = multiplyTab;
  const usesSymbols = tab.display === 'symbols';
  const rowSpine = $('#mul-row-spine');
  const columnSpine = $('#mul-col-spine');
  const textA = (row, col) =>
    usesSymbols ? symbolText('a', row, col) : tab.A[row][col].toDisplayTextWithParens();
  const textB = (row, col) =>
    usesSymbols ? symbolText('b', row, col) : tab.B[row][col].toDisplayTextWithParens();

  if (rowSpine) {
    rowSpine.hidden = tab.view !== 'rows';
    rowSpine.innerHTML =
      tab.view === 'rows'
        ? range(n)
            .map(
              (k) =>
                `<span class="weight-spine-pill ${colorClassForIndex(k)}">${k ? '+ ' : ''}${textA(focus.row, k)}×</span>`,
            )
            .join('')
        : '';
  }
  if (columnSpine) {
    columnSpine.hidden = tab.view !== 'columns';
    columnSpine.innerHTML =
      tab.view === 'columns'
        ? range(n)
            .map(
              (k) =>
                `<span class="weight-spine-pill ${colorClassForIndex(k)}">${k ? '+ ' : ''}×${textB(k, focus.column)}</span>`,
            )
            .join('')
        : '';
  }
}

/* Highlight the active rank-1 layer card and any pointed entry across layers. */
function paintOuterLayersFocus(focus) {
  $$('#mul-pieces .layer-card').forEach((card) =>
    card.classList.toggle('focused', +card.dataset.term === multiplyTab.focusTerm),
  );
  $$('#mul-pieces .crossroads-cell').forEach((cell) =>
    cell.classList.toggle(
      'is-target',
      !!focus.entry && +cell.dataset.pieceRow === focus.entry[0] && +cell.dataset.pieceCol === focus.entry[1],
    ),
  );
}

/* Update the ‹ Entry (2, 2) › stepper label, the one-line caption, and any special notice. */
function updateStageFooter(focus, m, n, p) {
  const tab = multiplyTab;
  const rowNumber = focus.row + 1;
  const columnNumber = focus.column + 1;
  const layerNumber = tab.focusTerm + 1;

  const { topName, resultName } = matrixNames(p);
  let whereText;
  let captionHTML;
  if (tab.view === 'crossroads') {
    whereText = `Entry (${rowNumber}, ${columnNumber})`;
    captionHTML = `<b>On paper:</b> trace <b>Row ${rowNumber} of A</b> right and <b>Col ${columnNumber} of ${topName}</b> down — tip Col ${columnNumber} 90°, multiply pairs, sum into <b>${resultName}(${rowNumber}, ${columnNumber})</b>.`;
  } else if (tab.view === 'columns') {
    whereText = `Column ${columnNumber} of ${p}`;
    captionHTML = `<b>Scaling view:</b> Column ${columnNumber} of ${topName} supplies the weights that scale and sum <b>A’s ${n} columns</b> into Column ${columnNumber} of ${resultName}.`;
  } else if (tab.view === 'rows') {
    whereText = `Row ${rowNumber} of ${m}`;
    captionHTML = `<b>Equations view:</b> Row ${rowNumber} of A swings 90° vertically beside ${topName} so each weight scales its matching <b>row of ${topName}</b>.`;
  } else {
    whereText = `Layer ${layerNumber} of ${n}`;
    captionHTML = `<b>Outer layer ${layerNumber}:</b> (Column ${layerNumber} of A) × (Row ${layerNumber} of ${topName}) makes one rank-1 sheet. Stack & sum all ${n} layers to build ${resultName}.`;
  }

  $('#mul-where').textContent = whereText;
  $('#mul-caption').innerHTML = captionHTML;

  const notice = noticeText();
  $('#mul-note').hidden = !notice;
  $('#mul-note').innerHTML = notice;
}

/* Update the Paper drill score, progress bar, Guide toggle, and Show answers button. */
function updatePracticeBar(m, p) {
  const tab = multiplyTab;
  $('#mul-practice-bar').hidden = !tab.isPracticing;
  if (!tab.isPracticing) return;

  let correctCount = 0;
  for (let row = 0; row < m; row++) {
    for (let column = 0; column < p; column++) {
      if (isEntrySolved(row, column)) correctCount++;
    }
  }
  const total = m * p;
  $('#mul-score').textContent = `${correctCount} / ${total} locked in`;
  $('#mul-meter').style.width = (100 * correctCount) / total + '%';

  let message;
  if (tab.answersRevealed) message = 'Answers revealed. Press New for a fresh sheet.';
  else if (correctCount === total) message = 'Every entry locked in!';
  else message = 'Click any cell, type the sum, hit Enter for the next cell.';
  $('#mul-practice-message').textContent = message;
  $('#mul-reveal').hidden = tab.answersRevealed || correctCount === total;

  const guideButton = $('#mul-guide-toggle');
  if (guideButton) {
    guideButton.setAttribute('aria-pressed', tab.isGuideShown);
    guideButton.textContent = tab.isGuideShown ? 'Guide: On' : 'Guide: Off';
  }
}

/* ================================================================
 * 6. Live 90° Abacus Conveyor (one focused builder per lens)
 * ================================================================ */

/* HTML for the Crossroads Abacus: B's column tipped 90° over A's row → paired products → sum. */
function buildCrossroadsAbacusHTML(context) {
  const { row, column, n, hideAnswer, turnClass, topName, aHTML, bHTML, productHTML, answerHTML } = context;
  if (hideAnswer && !multiplyTab.isGuideShown) {
    return (
      '<div class="abacus-exam-blank">' +
      '  <span class="abacus-exam-badge">Exam mode (Guide off)</span>' +
      `  <p>Trace <b>Row ${row + 1} of A</b> across and <b>Col ${column + 1} of B</b> down, tip Col ${column + 1} by 90° in your head, and type the sum into <b>(${row + 1}, ${column + 1})</b>.</p>` +
      '</div>'
    );
  }
  const railsHTML = range(n)
    .map((k) => {
      const colorClass = colorClassForIndex(k);
      const productText = hideAnswer ? '?' : productHTML(row, k, column);
      return (
        `<div class="abacus-rail ${colorClass}" style="--rail-index:${k}">` +
        `  <div class="abacus-bead abacus-bead-b">${bHTML(k, column)}</div>` +
        '  <div class="abacus-operator">×</div>' +
        `  <div class="abacus-bead abacus-bead-a">${aHTML(row, k)}</div>` +
        '  <div class="abacus-stem">↓</div>' +
        `  <div class="abacus-product${hideAnswer ? ' is-hidden' : ''}">${productText}</div>` +
        '</div>'
      );
    })
    .join('<div class="abacus-plus">+</div>');

  return (
    `<div class="abacus-stage${turnClass}" data-turn="${multiplyTab.turnCounter}">` +
    '  <div class="abacus-machine">' +
    `    <div class="abacus-rails">${railsHTML}</div>` +
    '    <div class="abacus-right-col">' +
    `      <span class="abacus-row-pill">Col ${column + 1} of ${topName} ↷ 90°</span>` +
    `      <span class="abacus-row-pill">Row ${row + 1} of A</span>` +
    '      <div class="abacus-sum-cap">' +
    '        <span class="abacus-equals">=</span>' +
    `        <div class="abacus-crucible${hideAnswer ? ' is-hidden' : ''}">${hideAnswer ? '?' : answerHTML(row, column)}</div>` +
    '      </div>' +
    '    </div>' +
    '  </div>' +
    '</div>'
  );
}

/* HTML for Column mix: B's weights scaling each column of A and summing into Col j of AB. */
function buildColumnMixAbacusHTML(context) {
  const { column, m, n, hideAnswer, turnClass, topName, aHTML, bHTML, answerHTML } = context;
  const termsHTML = range(n)
    .map((k) => {
      const colorClass = colorClassForIndex(k);
      const entries = range(m)
        .map((r) => `<span>${aHTML(r, k)}</span>`)
        .join('');
      return (
        `<div class="mix-term ${colorClass}" style="--rail-index:${k}">` +
        `  <span class="mix-scalar">${bHTML(k, column)}</span>` +
        `  <div class="mix-vector mix-column">${entries}</div>` +
        '</div>'
      );
    })
    .join('<span class="mix-plus">+</span>');

  const resultEntries = range(m)
    .map((r) => `<span>${hideAnswer ? '?' : answerHTML(r, column)}</span>`)
    .join('');

  return (
    `<div class="abacus-stage${turnClass}" data-turn="${multiplyTab.turnCounter}">` +
    '  <div class="abacus-turn-bar">' +
    `    <span class="abacus-tag abacus-tag-b">Col ${column + 1} of ${topName} = weights</span>` +
    '    <span class="abacus-turn-arrow">→</span>' +
    '    <span class="abacus-tag abacus-tag-a">scale A’s columns &amp; sum</span>' +
    '  </div>' +
    `  <div class="mix-flow">${termsHTML}<span class="mix-equals">=</span><div class="mix-vector mix-column mix-result">${resultEntries}</div></div>` +
    '</div>'
  );
}

/* HTML for Row mix: Row i of A swung vertical beside B's rows, summing into Row i of AB. */
function buildRowMixAbacusHTML(context) {
  const { row, n, p, hideAnswer, turnClass, aHTML, bHTML, answerHTML } = context;
  const linesHTML = range(n)
    .map((k) => {
      const colorClass = colorClassForIndex(k);
      const entries = range(p)
        .map((c) => `<span>${bHTML(k, c)}</span>`)
        .join('');
      return (
        `<div class="row-mix-line ${colorClass}" style="--rail-index:${k}">` +
        `  <span class="row-mix-weight">${k ? '+ ' : ''}${aHTML(row, k)} ×</span>` +
        `  <div class="mix-vector mix-row">${entries}</div>` +
        '</div>'
      );
    })
    .join('');

  const resultEntries = range(p)
    .map((c) => `<span>${hideAnswer ? '?' : answerHTML(row, c)}</span>`)
    .join('');

  return (
    `<div class="abacus-stage${turnClass}" data-turn="${multiplyTab.turnCounter}">` +
    '  <div class="abacus-turn-bar">' +
    `    <span class="abacus-tag abacus-tag-a">Row ${row + 1} of A swung 90° vertical</span>` +
    '    <span class="abacus-turn-arrow">↱</span>' +
    '    <span class="abacus-tag abacus-tag-b">scales B’s rows</span>' +
    '  </div>' +
    '  <div class="row-mix-stack">' +
    `    ${linesHTML}` +
    '    <div class="row-mix-divider"></div>' +
    `    <div class="row-mix-line is-result"><span class="row-mix-weight">Row ${row + 1} =</span><div class="mix-vector mix-row mix-result">${resultEntries}</div></div>` +
    '  </div>' +
    '</div>'
  );
}

/* HTML for Outer layers: Column k of A × Row k of B = rank-1 layer k. */
function buildOuterLayerAbacusHTML(context) {
  const { layerIndex, m, p, hideAnswer, topName, aHTML, bHTML, productHTML } = context;
  const colorClass = colorClassForIndex(layerIndex);
  const columnCells = range(m)
    .map((r) => `<span>${aHTML(r, layerIndex)}</span>`)
    .join('');
  const rowCells = range(p)
    .map((c) => `<span>${bHTML(layerIndex, c)}</span>`)
    .join('');
  const gridCells = range(m)
    .map((r) =>
      range(p)
        .map((c) => `<span>${hideAnswer ? '·' : productHTML(r, layerIndex, c)}</span>`)
        .join(''),
    )
    .join('');

  return (
    '<div class="abacus-stage">' +
    '  <div class="abacus-turn-bar">' +
    `    <span class="abacus-tag ${colorClass}">Col ${layerIndex + 1} of A × Row ${layerIndex + 1} of ${topName}</span>` +
    '    <span class="abacus-turn-arrow">=</span>' +
    `    <span class="abacus-tag abacus-tag-result">Rank-1 Layer ${layerIndex + 1}</span>` +
    '  </div>' +
    '  <div class="mix-flow">' +
    `    <div class="mix-vector mix-column ${colorClass}">${columnCells}</div>` +
    '    <span class="mix-plus">×</span>' +
    `    <div class="mix-vector mix-row ${colorClass}">${rowCells}</div>` +
    '    <span class="mix-equals">=</span>' +
    `    <div class="mix-grid ${colorClass}" style="--grid-columns:${p}">${gridCells}</div>` +
    '  </div>' +
    '</div>'
  );
}

/* Render the right-hand Abacus Conveyor card for whichever lens is active. */
function renderAbacusConveyor(shouldAnimateTurn) {
  stopLineDance();
  const host = $('#mul-abacus');
  const titleElement = $('#mul-abacus-title');
  const replayButton = $('#mul-replay-turn');
  const danceButton = $('#mul-line-dance');
  if (!host) return;

  const { A, B, AB, view, focusTerm } = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const usesSymbols = multiplyTab.display === 'symbols';
  const hideAnswer = multiplyTab.isPracticing && !multiplyTab.answersRevealed && !isFocusedGroupSolved();

  const { topName, resultName, topSym, resultSym } = matrixNames(p);
  if (shouldAnimateTurn) multiplyTab.turnCounter++;
  const context = {
    row: focus.row,
    column: focus.column,
    layerIndex: focusTerm,
    m,
    n,
    p,
    topName,
    resultName,
    hideAnswer,
    turnClass: shouldAnimateTurn ? ' is-turning' : '',
    aHTML: (r, c) => (usesSymbols ? symbolHTML('a', r, c) : A[r][c].toHTML()),
    bHTML: (r, c) => (usesSymbols ? symbolHTML(topSym, r, c) : B[r][c].toHTML()),
    productHTML: (r, k, c) =>
      usesSymbols ? symbolHTML('a', r, k) + symbolHTML(topSym, k, c) : A[r][k].times(B[k][c]).toHTML(),
    answerHTML: (r, c) => (usesSymbols ? symbolHTML(resultSym, r, c) : AB[r][c].toHTML()),
  };

  if (view === 'crossroads') {
    titleElement.textContent = `90° Turn & Abacus Sum → ${resultName}(${focus.row + 1}, ${focus.column + 1})`;
    replayButton.hidden = false;
    if (danceButton) danceButton.hidden = hideAnswer;
    host.innerHTML = buildCrossroadsAbacusHTML(context);
  } else if (view === 'columns') {
    titleElement.textContent = `Spinning Column Scalers → Col ${focus.column + 1} of ${resultName}`;
    replayButton.hidden = false;
    if (danceButton) danceButton.hidden = true;
    host.innerHTML = buildColumnMixAbacusHTML(context);
  } else if (view === 'rows') {
    titleElement.textContent = `90° Up-Swing → Row ${focus.row + 1} of ${resultName}`;
    replayButton.hidden = false;
    if (danceButton) danceButton.hidden = true;
    host.innerHTML = buildRowMixAbacusHTML(context);
  } else {
    titleElement.textContent = `Outer Layer ${focusTerm + 1} of ${n}`;
    replayButton.hidden = true;
    if (danceButton) danceButton.hidden = true;
    host.innerHTML = buildOuterLayerAbacusHTML(context);
  }
}

let hoedownAudioContext = null;

/* Synthesize a quick banjo/bell note with Web Audio API (offline-safe, zero audio assets). */
function playHoedownTone(frequency, durationSeconds, waveType, gainPeak) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!hoedownAudioContext) hoedownAudioContext = new AudioCtx();
    if (hoedownAudioContext.state === 'suspended') hoedownAudioContext.resume();

    const now = hoedownAudioContext.currentTime;
    const oscillator = hoedownAudioContext.createOscillator();
    const gain = hoedownAudioContext.createGain();
    oscillator.type = waveType || 'triangle';
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak || 0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSeconds);
    oscillator.connect(gain);
    gain.connect(hoedownAudioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + durationSeconds + 0.02);
  } catch {
    // Ignore audio errors when muted or blocked by browser policy.
  }
}

/* Cancel any running Dot Product Line Dance timers and clean up caller/sigma/rail classes. */
function stopLineDance() {
  if (multiplyTab.danceTimers.length) {
    multiplyTab.danceTimers.forEach((id) => clearTimeout(id));
    multiplyTab.danceTimers = [];
  }
  const scene = $('#mul-scene');
  if (scene) {
    scene.classList.remove('is-stage-dancing');
    $$('.stage-dance-layer', scene).forEach((el) => el.remove());
  }
}

/*
 * Dot Product Line Dance (left Crossroads stage only, in the open top-left gap):
 *   1. Glide Row i of A and Col j of B cleanly into the gap (clear origin, no bounce yet)
 *   2. Multiply time: do-si-do bounce & clamp into the product line
 *   3. Slow Σ sum showing k = 1..n and RC notation, then fly the sum into AB(i, j)
 */
function playLineDance() {
  if (multiplyTab.view !== 'crossroads') return;
  const scene = $('#mul-scene');
  const grid = $('#mul-product');
  const quadA = grid && $('.quadrant-a', grid);
  const quadB = grid && $('.quadrant-b', grid);
  const focus = currentFocus();
  const targetCell =
    scene &&
    $(`.crossroads-cell[data-matrix="C"][data-row="${focus.row}"][data-col="${focus.column}"]`, scene);
  if (!scene || !quadA || !quadB || !targetCell) return;

  stopLineDance();

  const { A, B, AB, display } = multiplyTab;
  const usesSymbols = display === 'symbols';
  const n = A[0].length;
  const p = B[0].length;
  const { topName, resultName, topSym, resultSym } = matrixNames(p);
  const rNum = focus.row + 1;
  const cNum = focus.column + 1;

  const sceneRect = scene.getBoundingClientRect();
  const aQuadRect = quadA.getBoundingClientRect();
  const bQuadRect = quadB.getBoundingClientRect();
  const targetRect = targetCell.getBoundingClientRect();

  // Keep everything inside the open top-left gap: right of left edge, left of B, above A.
  const gapLeft = 10;
  const gapRight = Math.max(220, bQuadRect.left - sceneRect.left - 14);
  const gapWidth = gapRight - gapLeft;
  const gapTop = Math.max(58, bQuadRect.top - sceneRect.top + 24);
  const gapBottom = Math.max(gapTop + 145, aQuadRect.top - sceneRect.top - 8);

  const tileGap = usesSymbols ? 10 : 6;
  const tileSize = Math.max(30, Math.min(42, Math.floor((gapWidth - (n - 1) * tileGap) / Math.max(n, 2))));
  const lineWidth = n * tileSize + (n - 1) * tileGap;
  const floorLeft = Math.max(gapLeft, gapLeft + (gapWidth - lineWidth) / 2);
  const topRowY = gapTop;
  const botRowY = topRowY + tileSize + 6;
  const prodRowY = botRowY + tileSize + 8;

  scene.classList.add('is-stage-dancing');
  const stageLayer = document.createElement('div');
  stageLayer.className = 'stage-dance-layer';

  const stageCaller = document.createElement('div');
  stageCaller.className = 'dance-caller stage-dance-caller';
  stageCaller.textContent = `R${rNum} of A & C${cNum} of ${topName} — gliding into the gap`;
  stageLayer.appendChild(stageCaller);

  const bTag = document.createElement('span');
  bTag.className = 'stage-dance-rc';
  bTag.textContent = `C${cNum} of ${topName} (turned 90°)`;
  bTag.style.left = floorLeft + 'px';
  bTag.style.top = topRowY - 22 + 'px';
  bTag.style.opacity = '0';

  const aTag = document.createElement('span');
  aTag.className = 'stage-dance-rc';
  aTag.textContent = `R${rNum} of A`;
  aTag.style.left = floorLeft + 'px';
  aTag.style.top = botRowY + tileSize + 4 + 'px';
  aTag.style.opacity = '0';

  stageLayer.appendChild(bTag);
  stageLayer.appendChild(aTag);

  const aDancers = [];
  const bDancers = [];
  const productDancers = [];

  for (let k = 0; k < n; k++) {
    const aCell = $(`.crossroads-cell[data-matrix="A"][data-row="${focus.row}"][data-col="${k}"]`, scene);
    const bCell = $(`.crossroads-cell[data-matrix="B"][data-row="${k}"][data-col="${focus.column}"]`, scene);
    if (!aCell || !bCell) continue;

    const aRect = aCell.getBoundingClientRect();
    const bRect = bCell.getBoundingClientRect();
    const colorClass = colorClassForIndex(k);

    const bTile = document.createElement('div');
    bTile.className = `stage-dancer ${colorClass}`;
    bTile.innerHTML = usesSymbols ? symbolHTML(topSym, k, focus.column) : B[k][focus.column].toHTML();
    bTile.style.width = bRect.width + 'px';
    bTile.style.height = bRect.height + 'px';
    bTile.style.left = bRect.left - sceneRect.left + 'px';
    bTile.style.top = bRect.top - sceneRect.top + 'px';

    const aTile = document.createElement('div');
    aTile.className = `stage-dancer ${colorClass}`;
    aTile.innerHTML = usesSymbols ? symbolHTML('a', focus.row, k) : A[focus.row][k].toHTML();
    aTile.style.width = aRect.width + 'px';
    aTile.style.height = aRect.height + 'px';
    aTile.style.left = aRect.left - sceneRect.left + 'px';
    aTile.style.top = aRect.top - sceneRect.top + 'px';

    stageLayer.appendChild(bTile);
    stageLayer.appendChild(aTile);
    bDancers.push({ el: bTile, k });
    aDancers.push({ el: aTile, k });
  }

  const stageSigmaBox = document.createElement('div');
  stageSigmaBox.className = 'stage-sigma-box';
  stageSigmaBox.style.opacity = '0';
  stageSigmaBox.style.left = floorLeft + 'px';
  stageSigmaBox.style.top = prodRowY + tileSize + 8 + 'px';
  stageSigmaBox.innerHTML =
    `<div class="sigma-gate">` +
    `  <span class="sigma-bound">n=${n}</span>` +
    `  <span class="sigma-symbol">Σ</span>` +
    `  <span class="sigma-bound" data-stage-k>k=1</span>` +
    `</div>` +
    `<div style="display:flex;flex-direction:column;gap:4px;">` +
    `  <span class="stage-dance-rc" style="position:static;" data-stage-rc>R${rNum} · C${cNum}</span>` +
    `  <div class="stage-sigma-total" data-stage-total>0</div>` +
    `</div>`;
  stageLayer.appendChild(stageSigmaBox);
  const stageSigmaGate = $('.sigma-gate', stageSigmaBox);
  const stageSigmaK = $('[data-stage-k]', stageSigmaBox);
  const stageSigmaRC = $('[data-stage-rc]', stageSigmaBox);
  const stageSigmaTotal = $('[data-stage-total]', stageSigmaBox);

  scene.appendChild(stageLayer);

  // Step 1 (0ms -> 1550ms): Graceful curved arc from A and B into the lineup (no bounce yet).
  bDancers.forEach(({ el }) => {
    el.style.transform = 'rotate(-22deg)';
  });
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      bDancers.forEach(({ el, k }) => {
        el.style.transitionDelay = k * 75 + 'ms';
        el.style.width = tileSize + 'px';
        el.style.height = tileSize + 'px';
        el.style.left = floorLeft + k * (tileSize + tileGap) + 'px';
        el.style.top = topRowY + 'px';
        el.style.transform = 'rotate(0deg)';
      });
      aDancers.forEach(({ el, k }) => {
        el.style.transitionDelay = k * 75 + 'ms';
        el.style.width = tileSize + 'px';
        el.style.height = tileSize + 'px';
        el.style.left = floorLeft + k * (tileSize + tileGap) + 'px';
        el.style.top = botRowY + 'px';
      });
    });
  });
  multiplyTab.danceTimers.push(
    setTimeout(() => {
      bTag.style.opacity = '1';
      aTag.style.opacity = '1';
      [...bDancers, ...aDancers].forEach(({ el }) => {
        el.style.transitionDelay = '0ms';
      });
    }, 1150),
  );

  // Step 2 (1550ms -> 2450ms): Spin partners 360° (no wiggle), then drop the Product Line below!
  multiplyTab.danceTimers.push(
    setTimeout(() => {
      stageCaller.textContent = '🌀 Spin & multiply — products drop below!';
      bDancers.forEach(({ el }) => {
        el.style.transition = 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'rotate(360deg) scale(1.06)';
      });
      aDancers.forEach(({ el }) => {
        el.style.transition = 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = 'rotate(-360deg) scale(1.06)';
      });
      playHoedownTone(392.0, 0.14, 'triangle', 0.07);
    }, 1550),
  );

  multiplyTab.danceTimers.push(
    setTimeout(() => {
      stageCaller.textContent = `🪡 Product line zips through Σ (k = 1..${n}) → ${resultName}(R${rNum}, C${cNum})`;
      bTag.style.opacity = '0';
      aTag.style.opacity = '0';
      bDancers.forEach(({ el }) => {
        el.style.transform = 'rotate(360deg) scale(1)';
      });
      aDancers.forEach(({ el }) => {
        el.style.transform = 'rotate(-360deg) scale(1)';
      });

      for (let k = 0; k < n; k++) {
        const pTile = document.createElement('div');
        pTile.className = `stage-dancer is-product ${colorClassForIndex(k)}`;
        pTile.innerHTML = usesSymbols
          ? symbolHTML('a', focus.row, k) + symbolHTML(topSym, k, focus.column)
          : A[focus.row][k].times(B[k][focus.column]).toHTML();
        pTile.style.height = tileSize + 'px';
        pTile.style.left = floorLeft + k * (tileSize + tileGap) + 'px';
        pTile.style.top = botRowY + 'px';
        pTile.style.opacity = '0';
        stageLayer.appendChild(pTile);
        productDancers[k] = pTile;
      }
      void stageLayer.offsetWidth;
      productDancers.forEach((pTile, k) => {
        pTile.style.transition =
          'top 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease, transform 260ms ease';
        pTile.style.transitionDelay = k * 45 + 'ms';
        pTile.style.top = prodRowY + 'px';
        pTile.style.opacity = '1';
      });
      stageSigmaBox.style.opacity = '1';
      playHoedownTone(523.25, 0.16, 'triangle', 0.08);
    }, 2200),
  );

  // Step 3 (2750ms+, 420ms per term): Σ glides across the Product Line (k = 1..n).
  const pentatonicHz = [392.0, 440.0, 523.25, 587.33, 659.25];
  const stepDelay = 420;
  const startAt = 2750;
  let runningTotal = new Fraction(0);
  const symbolParts = [];

  for (let k = 0; k < n; k++) {
    multiplyTab.danceTimers.push(
      setTimeout(
        () => {
          productDancers.forEach((pEl, idx) => {
            if (!pEl) return;
            pEl.style.transitionDelay = '0ms';
            if (idx < k) {
              pEl.style.opacity = '0.32';
              pEl.style.transform = 'scale(0.92)';
            } else if (idx === k) {
              pEl.style.transform = 'translateY(-4px) scale(1.1)';
            }
          });
          stageSigmaBox.style.left = Math.max(gapLeft, floorLeft + k * (tileSize + tileGap) - 18) + 'px';

          if (usesSymbols) {
            symbolParts.push(symbolHTML('a', focus.row, k) + symbolHTML(topSym, k, focus.column));
            stageSigmaTotal.style.fontSize = '13px';
            stageSigmaTotal.innerHTML =
              symbolParts.length <= 2 ? symbolParts.join(' + ') : `${symbolParts.length} terms`;
          } else {
            runningTotal = runningTotal.plus(A[focus.row][k].times(B[k][focus.column]));
            stageSigmaTotal.style.fontSize = '';
            stageSigmaTotal.innerHTML = runningTotal.toHTML();
          }

          stageSigmaK.textContent = `k=${k + 1}`;
          stageSigmaRC.textContent = `a(${rNum},${k + 1})·${topSym}(${k + 1},${cNum}) → R${rNum}C${cNum}`;
          stageSigmaGate.classList.remove('is-chomping');
          void stageSigmaGate.offsetWidth;
          stageSigmaGate.classList.add('is-chomping');
          playHoedownTone(pentatonicHz[k % pentatonicHz.length], 0.14, 'triangle', 0.07);
        },
        startAt + k * stepDelay,
      ),
    );
  }

  // Step 4: Arc the finished sum into AB(R, C).
  const finishAt = startAt + n * stepDelay + 240;
  multiplyTab.danceTimers.push(
    setTimeout(() => {
      stageCaller.textContent = `🔔 Landing in ${resultName}(R${rNum}, C${cNum})!`;
      stageSigmaGate.classList.remove('is-chomping');

      const finalSumHTML = usesSymbols
        ? symbolHTML(resultSym, focus.row, focus.column)
        : AB[focus.row][focus.column].toHTML();

      const totalRect = stageSigmaTotal.getBoundingClientRect();
      const flyer = document.createElement('div');
      flyer.className = 'stage-dancer is-product';
      flyer.innerHTML = finalSumHTML;
      flyer.style.left = totalRect.left - sceneRect.left + 'px';
      flyer.style.top = totalRect.top - sceneRect.top + 'px';
      flyer.style.width = totalRect.width + 'px';
      flyer.style.height = totalRect.height + 'px';
      stageLayer.appendChild(flyer);
      void flyer.offsetWidth;

      stageSigmaBox.style.opacity = '0.2';
      flyer.style.left = targetRect.left - sceneRect.left + 'px';
      flyer.style.top = targetRect.top - sceneRect.top + 'px';
      flyer.style.width = targetRect.width + 'px';
      flyer.style.height = targetRect.height + 'px';
      flyer.style.transform = 'scale(1.12)';

      playHoedownTone(1318.51, 0.25, 'sine', 0.07); // E6 cash-register bell
      setTimeout(() => playHoedownTone(1975.53, 0.32, 'sine', 0.06), 75); // B6
      multiplyTab.danceTimers.push(
        setTimeout(() => {
          stopLineDance();
        }, 1250),
      );
    }, finishAt),
  );
}

/* ================================================================
 * 7. Outer-layers deck and special-matrix teaching notices
 * ================================================================ */

/* Draw the n rank-1 layer cards below the Crossroads when Outer layers lens is active. */
function renderOuterLayersDeck() {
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

  const cardsHTML = range(n)
    .map((k) => {
      const colorClass = colorClassForIndex(k);
      const topRow = range(p)
        .map((c) => `<span>${usesSymbols ? symbolText('b', k, c) : B[k][c].toDisplayText()}</span>`)
        .join('');
      const leftColumn = range(m)
        .map((r) => `<span>${usesSymbols ? symbolText('a', r, k) : A[r][k].toDisplayText()}</span>`)
        .join('');
      let gridCells = '';
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < p; c++) {
          const text = usesSymbols
            ? symbolText('a', r, k) + symbolText('b', k, c)
            : hideAnswers
              ? '·'
              : A[r][k].times(B[k][c]).toDisplayText();
          gridCells += `<span class="crossroads-cell ${colorClass}" data-piece-row="${r}" data-piece-col="${c}" style="grid-area:${r + 1}/${c + 1}">${text}</span>`;
        }
      }
      return (
        `<button type="button" class="layer-card ${colorClass}" data-term="${k}" aria-label="Layer ${k + 1}">` +
        `  <span class="layer-badge">Layer ${k + 1}</span>` +
        '  <span class="layer-inner">' +
        `    <span class="layer-top-row" style="--columns:${p}">${topRow}</span>` +
        `    <span class="layer-left-column" style="--rows:${m}">${leftColumn}</span>` +
        `    <span class="layer-grid" style="--columns:${p};--rows:${m}">${gridCells}</span>` +
        '  </span>' +
        '</button>'
      );
    })
    .join('<span class="layer-plus" aria-hidden="true">+</span>');

  host.innerHTML =
    `<div class="outer-layers-heading">AB = sum of ${n} rank-1 layer${n > 1 ? 's' : ''} <small>(click any layer to inspect)</small></div>` +
    `<div class="outer-layers-row">${cardsHTML}</div>`;
}

/* Convert a special right-hand matrix B into the column operation it performs on A. */
function columnOperationOf(special) {
  if (special.kind === 'add') {
    return { type: 'add', target: special.source, source: special.target, factor: special.factor };
  }
  return { type: special.kind, target: special.target, source: special.source, factor: special.factor };
}

/* Teaching sentences when B on the right is a special (elementary/diagonal/permutation) matrix. */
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

/* Return the teaching notice banner text (from a preset note or recognized elementary matrices). */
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

/* ================================================================
 * 8. The "on paper" chalkboard companion
 * ================================================================ */

/* Highlight matching row/column/entry numbers inside the chalkboard without rewriting it. */
function markBoardEntries() {
  const body = multiplyBoard.body;
  const focus = currentFocus();
  $$('.highlighted', body).forEach((element) => element.classList.remove('highlighted'));
  if (multiplyTab.isPracticing && !multiplyTab.answersRevealed) return;

  const { row, column } = focus;
  $$(`.chalk-matrix[data-highlight="row"] [data-row="${row}"]`, body).forEach((element) =>
    element.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="col"] [data-col="${column}"]`, body).forEach((element) =>
    element.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="entry"] [data-row="${row}"][data-col="${column}"]`, body).forEach(
    (element) => element.classList.add('highlighted'),
  );
}

/* Chalkboard lines for Crossroads: one dot product written out step by step. */
function crossroadsBoardLines(boardContext) {
  const {
    A,
    B,
    AB,
    i,
    j,
    n,
    topName,
    resultSym,
    usesSymbols,
    hideAnswer,
    a,
    b,
    aWithParens,
    bWithParens,
    equals,
  } = boardContext;
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`Entry (${i + 1}, ${j + 1})`, 'chalk-result underlined') +
        chalkWord(`= Row ${i + 1} of A · Col ${j + 1} of ${topName}`, 'chalk-aside'),
    },
  ];
  const pairTerms = range(n).map((k) =>
    chalkWord(
      usesSymbols ? aWithParens(i, k) + bWithParens(k, j) : `(${a(i, k)})(${b(k, j)})`,
      chalkColorForIndex(k),
    ),
  );
  lines.push({
    html: chalkSum(pairTerms) + (hideAnswer ? chalkGroup(equals + chalkWord('?', 'chalk-result boxed')) : ''),
  });
  if (!hideAnswer && !usesSymbols) {
    const productTerms = range(n).map((k) =>
      chalkWord(A[i][k].times(B[k][j]).toHTMLWithParens(), chalkColorForIndex(k)),
    );
    lines.push({
      classes: 'indented',
      html:
        chalkSum(productTerms, equals) +
        chalkGroup(equals + chalkWord(AB[i][j].toHTML(), 'chalk-result boxed')),
    });
  } else if (!hideAnswer) {
    lines.push({
      classes: 'indented',
      html: equals + chalkWord(symbolHTML(resultSym, i, j), 'chalk-result boxed'),
    });
  }
  lines.push({
    classes: 'small-text',
    html: chalkWord(
      `Paper trick: draw ${topName} up-right, A down-left. Every answer lives where its row and column cross.`,
      'chalk-takeaway',
    ),
  });
  return lines;
}

/* Chalkboard lines for Column mix: Col j of B scaling A's columns into Col j of AB. */
function columnMixBoardLines(boardContext) {
  const { A, B, AB, j, m, n, topName, resultName, topSym, usesSymbols, hideAnswer, a, bWithParens, equals } =
    boardContext;
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`Col ${j + 1} of ${resultName}`, 'chalk-result underlined') +
        chalkWord(`is A times Col ${j + 1} of ${topName}:`, 'chalk-aside'),
    },
    {
      html: chalkSum(
        range(n).map(
          (k) =>
            chalkWord(bWithParens(k, j), chalkColorForIndex(k)) +
            chalkColumn(
              range(m).map((row) => a(row, k)),
              chalkColorForIndex(k),
              null,
              'row',
            ),
        ),
      ),
    },
  ];
  if (hideAnswer) {
    lines.push({
      classes: 'indented',
      html:
        equals + chalkWord('?', 'chalk-result boxed') + chalkWord(`fill in col ${j + 1}`, 'chalk-takeaway'),
    });
  } else if (usesSymbols) {
    const symbolicColumn = range(m).map((row) =>
      range(n)
        .map(
          (k) =>
            `<span class="${chalkColorForIndex(k)}">${symbolHTML('a', row, k)}${symbolHTML(topSym, k, j)}</span>`,
        )
        .join(' + '),
    );
    lines.push({ classes: 'indented', html: equals + chalkColumn(symbolicColumn, '', null, 'row') });
  } else {
    lines.push({
      classes: 'indented',
      html: chalkSum(
        range(n).map((k) =>
          chalkColumn(
            range(m).map((row) => A[row][k].times(B[k][j]).toHTML()),
            chalkColorForIndex(k),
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
          range(m).map((row) => AB[row][j].toHTML()),
          'chalk-result',
          null,
          'row',
        ) +
        chalkWord(`← col ${j + 1} of ${resultName}`, 'chalk-result'),
    });
  }
  lines.push({
    classes: 'small-text',
    html: chalkWord(`Same columns of A every time. Only ${topName}’s weights change.`, 'chalk-takeaway'),
  });
  return lines;
}

/* Chalkboard lines for Row mix: Row i of A scaling B's rows into Row i of AB. */
function rowMixBoardLines(boardContext) {
  const { A, B, AB, i, n, p, topName, resultName, usesSymbols, hideAnswer, b, aWithParens, equals } =
    boardContext;
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`Row ${i + 1} of ${resultName}`, 'chalk-result underlined') +
        chalkWord(`is Row ${i + 1} of A times ${topName}:`, 'chalk-aside'),
    },
    {
      html: chalkSum(
        range(n).map(
          (k) =>
            chalkWord(aWithParens(i, k), chalkColorForIndex(k)) +
            chalkRow(
              range(p).map((col) => b(k, col)),
              chalkColorForIndex(k),
              null,
              'col',
            ),
        ),
      ),
    },
  ];
  if (hideAnswer) {
    lines.push({
      classes: 'indented',
      html:
        equals + chalkWord('?', 'chalk-result boxed') + chalkWord(`fill in row ${i + 1}`, 'chalk-takeaway'),
    });
  } else if (!usesSymbols) {
    lines.push({
      classes: 'indented',
      html: chalkSum(
        range(n).map((k) =>
          chalkRow(
            range(p).map((col) => A[i][k].times(B[k][col]).toHTML()),
            chalkColorForIndex(k),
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
          range(p).map((col) => AB[i][col].toHTML()),
          'chalk-result',
          null,
          'col',
        ) +
        chalkWord(`← row ${i + 1} of ${resultName}`, 'chalk-result'),
    });
  }
  lines.push({
    classes: 'small-text',
    html: chalkWord(
      `Row i of A swings vertical beside ${topName}: each number says how much of that row to mix.`,
      'chalk-takeaway',
    ),
  });
  return lines;
}

/* Chalkboard lines for Outer layers: how one entry sums across the n rank-1 layers. */
function outerLayersBoardLines(boardContext) {
  const { A, B, AB, i, j, n, focusTerm, topName, usesSymbols, hideAnswer, equals } = boardContext;
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`Layer ${focusTerm + 1} of ${n}`, 'chalk-result underlined') +
        chalkWord(`= Col ${focusTerm + 1} of A × Row ${focusTerm + 1} of ${topName}`, 'chalk-aside'),
    },
  ];
  if (!hideAnswer && !usesSymbols) {
    const acrossLayers = chalkSum(
      range(n).map((k) => chalkWord(A[i][k].times(B[k][j]).toHTMLWithParens(), chalkColorForIndex(k))),
    );
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`entry (${i + 1}, ${j + 1}) across layers:`, 'chalk-aside') +
        acrossLayers +
        chalkGroup(equals + chalkWord(AB[i][j].toHTML(), 'chalk-result boxed')),
    });
  }
  lines.push({
    classes: 'small-text',
    html: chalkWord('Each layer is a rank-1 sheet. Stack and add all layers to get AB.', 'chalk-takeaway'),
  });
  return lines;
}

/* Extra blue chalkboard callout when A or B is an elementary row/column operation matrix. */
function elementaryOperationBoardLines(A, B, usesSymbols) {
  if (usesSymbols) return [];
  const lines = [];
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
  return lines;
}

/* Build the list of chalkboard lines matching the current lens and focused cell/column/row. */
function multiplyBoardLines() {
  const { A, B, AB, view, focusTerm } = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const { topName, resultName, topSym, resultSym } = matrixNames(p);
  const usesSymbols = multiplyTab.display === 'symbols';
  const boardContext = {
    A,
    B,
    AB,
    i: focus.row,
    j: focus.column,
    m,
    n,
    p,
    focusTerm,
    topName,
    resultName,
    topSym,
    resultSym,
    usesSymbols,
    hideAnswer: multiplyTab.isPracticing && !multiplyTab.answersRevealed && !isFocusedGroupSolved(),
    a: (row, col) => (usesSymbols ? symbolHTML('a', row, col) : A[row][col].toHTML()),
    b: (row, col) => (usesSymbols ? symbolHTML(topSym, row, col) : B[row][col].toHTML()),
    aWithParens: (row, col) => (usesSymbols ? symbolHTML('a', row, col) : A[row][col].toHTMLWithParens()),
    bWithParens: (row, col) => (usesSymbols ? symbolHTML(topSym, row, col) : B[row][col].toHTMLWithParens()),
    equals: chalkWord('='),
  };

  let lines;
  if (view === 'crossroads') lines = crossroadsBoardLines(boardContext);
  else if (view === 'columns') lines = columnMixBoardLines(boardContext);
  else if (view === 'rows') lines = rowMixBoardLines(boardContext);
  else lines = outerLayersBoardLines(boardContext);

  return lines.concat(elementaryOperationBoardLines(A, B, usesSymbols));
}

/* ================================================================
 * 9. Event handlers and start-up wiring
 * ================================================================ */

/*
 * Move focus forward (+1) or backward (−1), wrapping around at both ends.
 * TRICK: `(index + step + total) % total` always stays positive. In JavaScript,
 * `-1 % 3` is `-1` instead of `2`, so adding `total` before `%` fixes stepping left from 0.
 */
function stepFocus(step) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  tab.pinnedEntry = null;
  tab.hoveredEntry = null;
  if (tab.view === 'crossroads') {
    const total = m * p;
    const nextFlatIndex = (tab.focusRow * p + tab.focusColumn + step + total) % total;
    tab.focusRow = Math.floor(nextFlatIndex / p);
    tab.focusColumn = nextFlatIndex % p;
  } else if (tab.view === 'columns') {
    tab.focusColumn = (tab.focusColumn + step + p) % p;
  } else if (tab.view === 'rows') {
    tab.focusRow = (tab.focusRow + step + m) % m;
  } else {
    tab.focusTerm = (tab.focusTerm + step + n) % n;
  }
  paintMultiplyTab(true);
}

/* Move focus when the pointer slides over a cell (disabled while animating or practicing). */
function handleCellHover(event) {
  const cell = event.target.closest('.crossroads-cell');
  if (!cell || multiplyTab.sweepTimerId !== null) return;
  if (multiplyTab.isPracticing && !multiplyTab.answersRevealed) return;

  const which = cell.dataset.matrix;
  const row = +cell.dataset.row;
  const column = +cell.dataset.col;
  let changed = false;

  if (which === 'C') {
    if (multiplyTab.focusRow !== row || multiplyTab.focusColumn !== column || !multiplyTab.hoveredEntry) {
      multiplyTab.focusRow = row;
      multiplyTab.focusColumn = column;
      multiplyTab.hoveredEntry = [row, column];
      changed = true;
    }
  } else if (which === 'A') {
    if (multiplyTab.view === 'pieces' && multiplyTab.focusTerm !== column) {
      multiplyTab.focusTerm = column;
      changed = true;
    } else if (multiplyTab.view !== 'pieces' && multiplyTab.focusRow !== row) {
      multiplyTab.focusRow = row;
      multiplyTab.hoveredEntry = null;
      changed = true;
    }
  } else if (which === 'B') {
    if (multiplyTab.view === 'pieces' && multiplyTab.focusTerm !== row) {
      multiplyTab.focusTerm = row;
      changed = true;
    } else if (multiplyTab.view !== 'pieces' && multiplyTab.focusColumn !== column) {
      multiplyTab.focusColumn = column;
      multiplyTab.hoveredEntry = null;
      changed = true;
    }
  }
  if (changed) paintMultiplyTab(true);
}

/* Clicking any cell locks focus there and replays the 90° Abacus turn. */
function handleCellClick(event) {
  const cell = event.target.closest('.crossroads-cell');
  if (!cell) return;
  stopMultiplySweep();

  const which = cell.dataset.matrix;
  const row = +cell.dataset.row;
  const column = +cell.dataset.col;
  if (which === 'C') {
    multiplyTab.focusRow = row;
    multiplyTab.focusColumn = column;
    multiplyTab.pinnedEntry = [row, column];
  } else if (which === 'A') {
    if (multiplyTab.view === 'pieces') multiplyTab.focusTerm = column;
    else multiplyTab.focusRow = row;
    multiplyTab.pinnedEntry = null;
  } else if (which === 'B') {
    if (multiplyTab.view === 'pieces') multiplyTab.focusTerm = row;
    else multiplyTab.focusColumn = column;
    multiplyTab.pinnedEntry = null;
  }
  multiplyTab.lastFlightKey = null; // force the 90° turn animation to replay
  paintMultiplyTab(true);
}

/* Handle live typing into either a Paper drill answer box (C) or an editable matrix cell (A/B). */
function handleCellInput(event) {
  const input = event.target.closest('input.crossroads-cell');
  if (!input) return;
  const which = input.dataset.matrix;
  const row = +input.dataset.row;
  const column = +input.dataset.col;
  const text = input.value;

  if (which === 'C') {
    multiplyTab.answers[row + ',' + column] = text;
    const typed = Fraction.parse(text);
    input.classList.remove('wrong');
    if (typed && typed.equals(multiplyTab.AB[row][column])) {
      input.classList.add('correct');
      input.readOnly = true;
      const { m, n, p } = multiplySizes();
      if (typeof trackEvent === 'function') {
        trackEvent('drill_answer', {
          correct: true,
          guide: multiplyTab.isGuideShown,
          shape: `${m}x${n}x${p}`,
          cell: `${row + 1},${column + 1}`,
        });
      }
    }
    paintMultiplyTab(false);
    return;
  }

  // Editing A or B: wait while a student is mid-fraction (like "3/"), flag red until valid.
  const value = Fraction.parse(text);
  if (!value) {
    input.classList.add('invalid');
    return;
  }
  input.classList.remove('invalid');
  (which === 'A' ? multiplyTab.A : multiplyTab.B)[row][column] = value;
  multiplyTab.AB = Matrix.multiply(multiplyTab.A, multiplyTab.B);
  multiplyTab.note = '';
  multiplyTab.preset = '';
  $('#mul-preset').value = '';

  // Refresh the result numbers in place so the student keeps their typing cursor in A or B.
  $$('#mul-product .crossroads-cell[data-matrix="C"]').forEach((resultCell) => {
    const r = +resultCell.dataset.row;
    const c = +resultCell.dataset.col;
    if (resultCell.tagName !== 'INPUT') resultCell.textContent = multiplyTab.AB[r][c].toDisplayText();
  });
  renderOuterLayersDeck();
  multiplyTab.lastFlightKey = null;
  paintMultiplyTab(false);
}

/* Move keyboard focus to the next unsolved answer box when pressing Enter in Paper drill. */
function focusNextUnsolvedCell(startRow, startColumn) {
  const { m, p } = multiplySizes();
  const total = m * p;
  const startIndex = startRow * p + startColumn;
  for (let offset = 1; offset <= total; offset++) {
    const index = (startIndex + offset) % total;
    const nextRow = Math.floor(index / p);
    const nextColumn = index % p;
    if (!isEntrySolved(nextRow, nextColumn)) {
      const nextInput = $(`#mul-product input.answer-box[data-row="${nextRow}"][data-col="${nextColumn}"]`);
      if (nextInput) nextInput.focus();
      return;
    }
  }
}

/* Pressing Enter in Paper drill checks the cell and jumps to the next blank one. */
function handlePracticeEnterKey(event) {
  if (event.key !== 'Enter') return;
  const answerInput = event.target.closest('input.answer-box');
  if (!answerInput) return;
  event.preventDefault();

  const row = +answerInput.dataset.row;
  const column = +answerInput.dataset.col;
  const typed = Fraction.parse(answerInput.value);
  if (answerInput.value.trim() && !(typed && typed.equals(multiplyTab.AB[row][column]))) {
    answerInput.classList.add('wrong');
    return;
  }
  focusNextUnsolvedCell(row, column);
}

/* When the student leaves an input with invalid text, shake a wrong answer or restore the old value. */
function handleCellChange(event) {
  const input = event.target.closest('input.crossroads-cell');
  if (!input) return;
  const which = input.dataset.matrix;
  const row = +input.dataset.row;
  const column = +input.dataset.col;
  const text = input.value;

  if (which === 'C') {
    const typed = Fraction.parse(text);
    if (text.trim() && !(typed && typed.equals(multiplyTab.AB[row][column]))) {
      input.classList.add('wrong');
      if (typeof trackEvent === 'function') {
        trackEvent('drill_answer', {
          correct: false,
          guide: multiplyTab.isGuideShown,
          cell: `${row + 1},${column + 1}`,
        });
      }
    }
    return;
  }
  if (!Fraction.parse(text)) {
    input.value = (which === 'A' ? multiplyTab.A : multiplyTab.B)[row][column].toInputText();
    input.classList.remove('invalid');
  }
}

/*
 * Start or pause the "▶ Animate" automatic sweep across the matrix.
 * TRICK (Async timer + callback): `setInterval(callback, 1550)` does NOT pause JavaScript.
 * Instead, it hands our small arrow function `() => { ... }` to the browser's clock.
 * Every 1,550 milliseconds the browser wakes up and runs that function until we call
 * `stopMultiplySweep()`.
 */
function toggleSweepAnimation() {
  if (multiplyTab.sweepTimerId !== null) {
    stopMultiplySweep();
    return;
  }
  const playButton = $('#mul-play');
  playButton.textContent = '⏸ Pause';
  playButton.setAttribute('aria-pressed', 'true');
  multiplyTab.lastFlightKey = null;
  paintMultiplyTab(true);

  multiplyTab.sweepTimerId = setInterval(() => {
    if (currentTab !== 'multiply') {
      stopMultiplySweep();
      return;
    }
    stepFocus(1);
  }, 1550);
}

/* Connect every button, input, resize watcher, and chalkboard once at page start-up. */
function initMultiplyTab() {
  const tab = multiplyTab;
  multiplyBoard = new Board($('#board-multiply'), 'on paper');
  multiplyBoard.afterWrite = markBoardEntries;

  $('#mul-preset').innerHTML =
    MULTIPLY_PRESETS.map((preset) => `<option value="${preset.id}">${preset.label}</option>`).join('') +
    '<option value="">Your own numbers</option>';

  /*
   * TRICK (Async observer callback): `ResizeObserver` watches `#mul-viewport` and calls
   * our callback `() => fitCrossroads()` whenever that box changes width (window resize,
   * phone rotation, or side panel opening) — without us polling on a timer.
   */
  if (window.ResizeObserver) {
    new ResizeObserver(() => fitCrossroads()).observe($('#mul-viewport'));
  }

  /*
   * TRICK (Event delegation): Instead of attaching separate listeners to every cell
   * (and re-attaching them every time we rebuild the matrices), we attach ONE listener
   * per event type to `#mul-product`. Each callback calls `event.target.closest(...)`
   * to find which cell was touched.
   */
  const productHost = $('#mul-product');
  productHost.addEventListener('mouseover', handleCellHover);
  productHost.addEventListener('click', handleCellClick);
  productHost.addEventListener('input', handleCellInput);
  productHost.addEventListener('keydown', handlePracticeEnterKey);
  productHost.addEventListener('change', handleCellChange);
  productHost.addEventListener('mouseleave', () => {
    if (tab.hoveredEntry) {
      tab.hoveredEntry = null;
      paintMultiplyTab(false);
    }
  });
  productHost.addEventListener('focusin', (event) => {
    const cell = event.target.closest('.crossroads-cell');
    if (cell && cell.dataset.matrix === 'C') {
      tab.focusRow = +cell.dataset.row;
      tab.focusColumn = +cell.dataset.col;
      tab.pinnedEntry = [tab.focusRow, tab.focusColumn];
      paintMultiplyTab(true);
    }
  });

  // Lens switcher: Crossroads | Column mix | Row mix | Outer layers
  $('#mul-view').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    stopMultiplySweep();
    tab.view = button.dataset.choice;
    tab.pinnedEntry = null;
    tab.hoveredEntry = null;
    if (typeof trackEvent === 'function') trackEvent('multiply_lens', { lens: tab.view });
    buildMultiplyTab(true);
  });

  // Notation mode: A·B (= AB) | A·X (= B / Ax = b)
  $('#mul-notation').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    tab.notation = button.dataset.choice;
    buildMultiplyTab(false);
  });

  // Display mode: Numbers | Symbols
  $('#mul-display').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    tab.display = button.dataset.choice;
    if (tab.display === 'symbols') {
      tab.isEditing = false;
      tab.isPracticing = false;
    }
    if (typeof trackEvent === 'function') trackEvent('multiply_display', { display: tab.display });
    buildMultiplyTab(false);
  });

  $('#mul-preset').addEventListener('change', (event) => {
    const preset = MULTIPLY_PRESETS.find((candidate) => candidate.id === event.target.value);
    if (preset) {
      loadMultiplyPreset(preset);
      if (typeof trackEvent === 'function') trackEvent('multiply_preset', { preset: preset.id });
      buildMultiplyTab(true);
    }
  });

  $('#mul-shape').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const sizes = multiplySizes();
    const dimension = button.dataset.dimension; // 'm', 'n', or 'p'
    sizes[dimension] = Math.max(1, Math.min(5, sizes[dimension] + +button.dataset.delta));
    tab.A = resizeMatrix(tab.A, sizes.m, sizes.n);
    tab.B = resizeMatrix(tab.B, sizes.n, sizes.p);
    forgetOldNumbers();
    if (typeof trackEvent === 'function') {
      trackEvent('multiply_shape', { shape: `${sizes.m}x${sizes.n}x${sizes.p}` });
    }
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
    // TRICK: Array destructuring swaps two variables in one line without a temporary variable.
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
      const { m, n, p } = multiplySizes();
      if (typeof trackEvent === 'function') trackEvent('drill_start', { shape: `${m}x${n}x${p}` });
      const firstBox = $('#mul-product input.answer-box');
      if (firstBox) firstBox.focus();
    }
  });

  $('#mul-guide-toggle').addEventListener('click', () => {
    tab.isGuideShown = !tab.isGuideShown;
    tab.lastFlightKey = null;
    if (typeof trackEvent === 'function') trackEvent('drill_guide', { guide: tab.isGuideShown });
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
  $('#mul-line-dance').addEventListener('click', playLineDance);

  $('#mul-play').addEventListener('click', toggleSweepAnimation);
  $('#mul-unfold').addEventListener('click', () => {
    if (multiplyTab.view === 'pieces') {
      multiplyTab.view = 'crossroads';
      buildMultiplyTab(true);
    }
    requestAnimationFrame(playCrossroadsIntro);
  });

  $('#mul-pieces').addEventListener('click', (event) => {
    const card = event.target.closest('.layer-card');
    if (card) {
      stopMultiplySweep();
      tab.focusTerm = +card.dataset.term;
      paintMultiplyTab(true);
    }
  });
}

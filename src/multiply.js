/*
 * multiply.js — the Multiply tab: three ways to read the product AB.
 *
 *   Columns        column j of AB = A × (column j of B): B's column supplies weights that mix A's columns
 *   Rows           row i of AB = (row i of A) × B: A's row supplies weights that mix B's rows
 *   Column × row   AB = sum over k of (column k of A) × (row k of B): one "piece" per k
 *
 * Uses from core.js: Fraction, Matrix, ProductView, Board, flyGhosts, the chalk helpers.
 * Used by main.js (start-up, tab switching, saving state) and by equations.js
 * (its "Check it in Multiply" button loads A⁻¹ and A into this tab).
 *
 * How this tab works (the other two tabs follow the same pattern):
 *   1. All state lives in one object, `multiplyTab`.
 *   2. buildMultiplyTab() redraws everything from that state (used after big changes).
 *   3. paintMultiplyTab() only updates highlights, captions, ghosts and the
 *      board (used after small changes like moving the pointer).
 *   4. Event handlers change the state, then call build or paint.
 *
 * Size names follow the textbook: A is m × n, B is n × p, so AB is m × p.
 */

/* The coefficient matrix of the main Equations example; several presets reuse it. */
const EXAMPLE_MATRIX = [
  [1, 2, -1],
  [2, 5, -3],
  [-1, -3, 3],
];

/* The "Example" drop-down. Each preset may pick a starting view and add a teaching note. */
const MULTIPLY_PRESETS = [
  {
    id: 'plain',
    label: 'A plain 3 × 3 product',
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
    view: 'columns',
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
    note: "With one column in B, this is plain <b>Ax</b>: one mix of A's columns. A bigger B just repeats this once per column.",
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
    note: 'The product is the identity, so A here is the inverse of B. The Equations tab shows where this A comes from.',
  },
  {
    id: 'column-times-row',
    label: 'One column times one row',
    A: [[1], [-2], [3]],
    B: [[2, 0, -1]],
    view: 'pieces',
    note: 'A single column times a single row fills a whole matrix. Every row is a multiple of the same row, and every column a multiple of the same column.',
  },
  {
    id: 'not-square',
    label: 'Not square: 2 × 3 times 3 × 4',
    A: [
      [1, 0, 2],
      [-1, 3, 1],
    ],
    B: [
      [3, -1, 0, 2],
      [2, 1, -1, 0],
      [1, 0, 2, -1],
    ],
    view: 'columns',
    note: 'A has 3 columns, so each column of B must supply exactly 3 weights. The result takes its height from A and its width from B.',
  },
];

/* Everything the Multiply tab needs to remember. */
const multiplyTab = {
  A: null, // left matrix (array of rows of Fractions)
  B: null, // right matrix
  AB: null, // their product, recomputed whenever A or B changes
  view: 'columns', // 'columns', 'rows' or 'pieces'
  display: 'numbers', // 'numbers' or 'symbols'
  focusRow: 0, // the row of AB in focus (Rows view)
  focusColumn: 0, // the column of AB in focus (Columns view)
  focusTerm: 0, // the piece k in focus (Column × row view)
  hoveredEntry: null, // [row, col] of the AB entry under the pointer, or null
  pinnedEntry: null, // [row, col] of the AB entry the viewer clicked, or null
  isEditing: false,
  isPracticing: false,
  answers: {}, // practice answers typed so far, keyed "row,col"
  answersRevealed: false,
  note: '', // a teaching note from the preset
  preset: 'plain', // id of the loaded preset, or '' for "your own numbers"
  lastFlightKey: null, // describes what the ghosts currently show (see paintMultiplyTab)
};
let multiplyView; // the ProductView for A × B = AB
let multiplyBoard; // the chalkboard

/* m, n, p as in "A is m × n, B is n × p". */
const multiplySizes = () => ({
  m: multiplyTab.A.length,
  n: multiplyTab.B.length,
  p: multiplyTab.B[0].length,
});

/* What is in focus right now. A pointed entry (hovered beats pinned) also moves the row and column. */
function currentFocus() {
  const entry = multiplyTab.hoveredEntry || multiplyTab.pinnedEntry;
  return {
    row: entry ? entry[0] : multiplyTab.focusRow,
    column: entry ? entry[1] : multiplyTab.focusColumn,
    entry,
  };
}

/* In practice mode, has the student typed the right value for this entry? (Outside practice: always yes.) */
function isEntrySolved(row, col) {
  if (!multiplyTab.isPracticing || multiplyTab.answersRevealed) return true;
  const typed = Fraction.parse(multiplyTab.answers[row + ',' + col] || '');
  return !!typed && typed.equals(multiplyTab.AB[row][col]);
}

/* Is the whole column / row / matrix in focus solved? The board hides its answer until it is. */
function isFocusedGroupSolved() {
  const { m, p } = multiplySizes();
  const focus = currentFocus();
  if (multiplyTab.view === 'columns') return range(m).every((r) => isEntrySolved(r, focus.column));
  if (multiplyTab.view === 'rows') return range(p).every((c) => isEntrySolved(focus.row, c));
  return range(m).every((r) => range(p).every((c) => isEntrySolved(r, c)));
}

function loadMultiplyPreset(preset) {
  multiplyTab.A = Matrix.fromNumbers(preset.A);
  multiplyTab.B = Matrix.fromNumbers(preset.B);
  multiplyTab.view = preset.view || multiplyTab.view;
  multiplyTab.note = preset.note || '';
  multiplyTab.preset = preset.id || '';
  multiplyTab.focusRow = multiplyTab.focusColumn = multiplyTab.focusTerm = 0;
  multiplyTab.pinnedEntry = multiplyTab.hoveredEntry = null;
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
}

/* Clear everything that belonged to the old numbers (answers, pins, the preset's note). */
function forgetOldNumbers() {
  multiplyTab.answers = {};
  multiplyTab.answersRevealed = false;
  multiplyTab.pinnedEntry = multiplyTab.hoveredEntry = null;
  multiplyTab.note = '';
  multiplyTab.preset = '';
}

/* A copy of M with a new shape: existing entries kept, new spots filled with random small numbers. */
function resizeMatrix(M, rowCount, columnCount) {
  return range(rowCount).map((i) => range(columnCount).map((j) => (M[i] && M[i][j]) || randomEntry()));
}

/* Redraw the whole tab from multiplyTab. */
function buildMultiplyTab(animate = true) {
  const tab = multiplyTab;
  tab.AB = Matrix.multiply(tab.A, tab.B);
  const { m, n, p } = multiplySizes();
  // A shape change can leave the focus pointing past the edge; pull it back in.
  tab.focusRow = Math.min(tab.focusRow, m - 1);
  tab.focusColumn = Math.min(tab.focusColumn, p - 1);
  tab.focusTerm = Math.min(tab.focusTerm, n - 1);

  // Toolbar buttons show their on/off state with aria-pressed (CSS styles it, screen readers announce it).
  $$('#mul-view button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === tab.view),
  );
  $$('#mul-display button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === tab.display),
  );
  $('#mul-edit').setAttribute('aria-pressed', tab.isEditing);
  $('#mul-practice').setAttribute('aria-pressed', tab.isPracticing);
  // BA only makes sense when B's column count matches A's row count.
  $('#mul-swap').disabled = m !== p;
  $('#mul-swap').title = m !== p ? "BA needs B's columns to match A's rows" : 'Multiply in the other order';
  $('#mul-preset').value = tab.preset;

  // The shape picker: "A [−3+] × [−3+]   B [−3+] × [−4+]". The two n steppers are linked.
  const stepper = (dimension, value, description, isLinked) =>
    `<span class="size-stepper${isLinked ? ' linked' : ''}">` +
    `<button type="button" data-dimension="${dimension}" data-delta="-1" aria-label="Fewer ${description}" ${value <= 1 ? 'disabled' : ''}>${MINUS_SIGN}</button>` +
    `<output>${value}</output>` +
    `<button type="button" data-dimension="${dimension}" data-delta="1" aria-label="More ${description}" ${value >= 4 ? 'disabled' : ''}>+</button>` +
    '</span>';
  $('#mul-shape').innerHTML =
    '<span title="The two blue numbers must match"><b>A</b></span>' +
    stepper('m', m, 'rows in A') +
    '<span>×</span>' +
    stepper('n', n, 'columns in A and rows in B', true) +
    '<span><b>B</b></span>' +
    stepper('n', n, 'columns in A and rows in B', true) +
    '<span>×</span>' +
    stepper('p', p, 'columns in B');

  const isPhoneWidth = multiplyView.host.parentElement.clientWidth < 540;
  multiplyView.build({
    A: tab.A,
    B: tab.B,
    C: tab.AB,
    display: tab.display,
    editA: tab.isEditing,
    editB: tab.isEditing,
    practice: tab.isPracticing && !tab.answersRevealed,
    answers: tab.answers,
    titles: [
      ['A', `${m} × ${n}`],
      ['B', `${n} × ${p}`],
      ['AB', `${m} × ${p}`],
    ],
    symbolLetters: ['a', 'b', 'c'],
    gap: 13,
    gapNarrow: 6,
    gutterBeforeB: tab.view === 'rows' ? (isPhoneWidth ? 50 : 60) : 0, // room for row i of A to fly into
    roomBelow: tab.view === 'columns', // room for column j of B to drop under A
  });
  tab.lastFlightKey = null; // the old ghosts were wiped with the old cells
  renderPieces();
  paintMultiplyTab(animate);
}

/* Column × row view: draw the n small "piece" matrices under the product. */
function renderPieces() {
  const host = $('#mul-pieces');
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
  host.classList.toggle('symbols', usesSymbols);
  let html = `<span class="lead">AB is the sum of ${n === 1 ? 'this one piece' : 'these ' + n + ' pieces'}: (column k of A) × (row k of B)</span>`;
  range(n).forEach((k) => {
    if (k) html += '<span class="operator" aria-hidden="true">+</span>';
    let cells = '';
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < p; c++) {
        let text;
        if (usesSymbols) text = symbolText('a', r, k) + symbolText('b', k, c);
        else if (hideAnswers) text = '·';
        else text = A[r][k].times(B[k][c]).toDisplayText();
        const sizeClass = usesSymbols ? '' : ProductView.sizeClass(text);
        cells += `<div class="cell focused${sizeClass}" data-piece-row="${r}" data-piece-col="${c}" style="grid-area:${r + 1}/${c + 1};--cell-color:var(--k${k + 1})">${text}</div>`;
      }
    }
    html +=
      `<button type="button" class="piece" data-term="${k}" style="--cell-color:var(--k${k + 1})" aria-label="Piece ${k + 1}">` +
      '<span class="matrix-brackets" style="display:block">' +
      `<span class="matrix-grid" style="--columns:${p};--rows:${m}">${cells}</span>` +
      '</span></button>';
  });
  host.innerHTML = html;
}

/* The "Notice:" box: say what is special about A or B, if anything. */
function noticeText() {
  const tab = multiplyTab;
  if (tab.note) return '<b>Notice:</b> ' + tab.note;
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
        `A is the identity with one extra entry. On the left it does the row operation <b>${rowOperationLabel({ type: 'add', ...left })}</b> to B. The Rows view shows why.`,
      );
    if (left.kind === 'scale')
      sentences.push(
        `A is the identity with one changed diagonal entry. On the left it does <b>${rowOperationLabel({ type: 'scale', ...left })}</b> to B.`,
      );
    if (left.kind === 'swap')
      sentences.push(
        `A is the identity with ${rowName(left.target)} and ${rowName(left.source)} swapped. On the left it does <b>${rowOperationLabel({ type: 'swap', ...left })}</b> to B.`,
      );
    if (left.kind === 'diagonal')
      sentences.push('A is diagonal. On the left it scales each row of B by the matching diagonal entry.');
    if (left.kind === 'permutation')
      sentences.push('A is a permutation matrix. On the left it reorders the rows of B.');
  }
  if (right && right.kind !== 'identity') {
    sentences.push(...rightSideSentences(right, columnName));
  } else if (right && !left) {
    sentences.push('B is the identity, so AB is just A.');
  }
  if (!sentences.length) return '';
  if (left && left.kind !== 'identity' && tab.A.length === tab.B[0].length) {
    sentences.push('Press Swap A and B to see the same matrix act on columns instead.');
  }
  return '<b>Notice:</b> ' + sentences.join(' ');
}

/*
 * The column operation a special B performs on the right of A.
 * Careful with "add": B = I + c·e(target, source) on the RIGHT adds c × column `target`
 * to column `source`, so the roles flip compared with a row operation.
 */
function columnOperationOf(special) {
  if (special.kind === 'add') {
    return { type: 'add', target: special.source, source: special.target, factor: special.factor };
  }
  return { type: special.kind, target: special.target, source: special.source, factor: special.factor };
}

function rightSideSentences(right, columnName) {
  const label = rowOperationLabel(columnOperationOf(right), 'C');
  if (right.kind === 'add')
    return [
      `B is the identity with one extra entry. On the right it does the column operation <b>${label}</b> to A. The Columns view shows why.`,
    ];
  if (right.kind === 'scale')
    return [`B is the identity with one changed diagonal entry. On the right it does <b>${label}</b> to A.`];
  if (right.kind === 'swap')
    return [
      `B is the identity with ${columnName(right.target)} and ${columnName(right.source)} swapped. On the right it does <b>${label}</b> to A.`,
    ];
  if (right.kind === 'diagonal')
    return ['B is diagonal. On the right it scales each column of A by the matching diagonal entry.'];
  if (right.kind === 'permutation')
    return ['B is a permutation matrix. On the right it reorders the columns of A.'];
  return [];
}

/* Update highlights, captions, ghosts and the board for the current focus. */
function paintMultiplyTab(animate = true) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  multiplyView.paint({
    view: tab.view,
    row: focus.row,
    column: focus.column,
    term: tab.focusTerm,
    entry: focus.entry,
  });
  $$('#mul-pieces .piece').forEach((piece) =>
    piece.classList.toggle('focused', +piece.dataset.term === tab.focusTerm),
  );
  $$('#mul-pieces .cell').forEach((cell) =>
    cell.classList.toggle(
      'pointed',
      !!focus.entry && +cell.dataset.pieceRow === focus.entry[0] && +cell.dataset.pieceCol === focus.entry[1],
    ),
  );

  // The stepper label ("Column 2 of 3") and the caption under it.
  const i = focus.row + 1;
  const j = focus.column + 1;
  const k = tab.focusTerm + 1;
  let where;
  let caption;
  if (tab.view === 'columns') {
    where = `Column ${j} of ${p}`;
    caption = `<b>Column ${j} of AB</b> = A × (column ${j} of B). That column of B supplies the weights: its numbers drop under A's columns, which are what gets mixed.`;
    if (focus.entry)
      caption += ` For entry (${i}, ${j}), column ${j} of B has flown in beside row ${i} of A: multiply each pair and add.`;
  } else if (tab.view === 'rows') {
    where = `Row ${i} of ${m}`;
    caption = `<b>Row ${i} of AB</b> = (row ${i} of A) × B. That row of A supplies the weights: its numbers fly over in front of B's rows, which are what gets mixed.`;
    if (focus.entry)
      caption += ` For entry (${i}, ${j}), row ${i} of A has flown in beside column ${j} of B: multiply each pair and add.`;
  } else {
    where = `Piece ${k} of ${n}`;
    caption = `<b>Piece ${k}</b> = (column ${k} of A) × (row ${k} of B). Column ${k} of A lands down the side of the piece and row ${k} of B across its top: each entry is its row number times its column number. Add all ${n} piece${n > 1 ? 's' : ''} and you get AB.`;
  }
  $('#mul-where').textContent = where;
  $('#mul-caption').innerHTML = caption;
  const note = noticeText();
  $('#mul-note').hidden = !note;
  $('#mul-note').innerHTML = note;

  // Practice bar: score, progress meter, message.
  $('#mul-practice-bar').hidden = !tab.isPracticing;
  if (tab.isPracticing) {
    let correctCount = 0;
    for (let r = 0; r < m; r++) for (let c = 0; c < p; c++) if (isEntrySolved(r, c)) correctCount++;
    const total = m * p;
    $('#mul-score').textContent = `${correctCount} of ${total} entries correct`;
    $('#mul-meter').style.width = (100 * correctCount) / total + '%';
    let message;
    if (tab.answersRevealed) message = 'Answers shown. Press New numbers for a fresh one.';
    else if (correctCount === total) message = 'All correct.';
    else message = 'Type each entry of AB. The board shows the recipe, not the answer.';
    $('#mul-practice-message').textContent = message;
    $('#mul-reveal').hidden = tab.answersRevealed || correctCount === total;
  }

  /*
   * TRICK: a "key" string that describes what the ghosts should show. If it is
   * the same as last time, the ghosts are already right and we leave them
   * alone, so moving the pointer within the same column does not restart the
   * animation. Only the parts that matter for each view go into the key.
   * (Setting lastFlightKey to null forces the next paint to fly again.)
   */
  const flightKey =
    tab.view === 'pieces'
      ? ['pieces', tab.display, tab.focusTerm].join('|')
      : [
          tab.view,
          tab.display,
          tab.view === 'columns' ? '' : focus.row,
          tab.view === 'rows' ? '' : focus.column,
          focus.entry ? focus.entry.join(':') : '',
        ].join('|');
  const ghostHost = tab.view === 'pieces' ? '#mul-pieces' : '#mul-product';
  const ghostsMissing = !$(ghostHost + ' .ghost');
  if (flightKey !== tab.lastFlightKey || ghostsMissing) {
    flyMultiplyWeights(flightKey !== tab.lastFlightKey && animate);
  }
  tab.lastFlightKey = flightKey;
  multiplyBoard.write(multiplyBoardLines());
}

/*
 * Teaching rule: the weights fly; what they mix stays put.
 *   Columns view: column j of B drops under A's columns.
 *   Rows view: row i of A flies in front of B's rows.
 *   Pointing at one entry: the weights land beside the exact cells they multiply.
 *   Column × row: column k of A lands down the side of piece k, row k of B across its top.
 */
function flyMultiplyWeights(animate) {
  const tab = multiplyTab;
  const host = $('#mul-product');
  const focus = currentFocus();
  const n = tab.B.length;
  const usesSymbols = tab.display === 'symbols';
  const cellOf = (which, r, c) => $(`.cell[data-matrix="${which}"][data-row="${r}"][data-col="${c}"]`, host);
  const textOfA = (r, k) => (usesSymbols ? symbolText('a', r, k) : tab.A[r][k].toDisplayTextWithParens());
  const textOfB = (k, c) => (usesSymbols ? symbolText('b', k, c) : tab.B[k][c].toDisplayTextWithParens());
  const fontSize = host.parentElement.clientWidth < 540 ? 12 : 15;
  const colorOf = (k) => 'k' + (k + 1);

  if (tab.view === 'pieces') {
    flyGhosts(host, [], false); // clear any ghosts left in the main row
    const piecesHost = $('#mul-pieces');
    const k = tab.focusTerm;
    const piece = $(`.piece[data-term="${k}"]`, piecesHost);
    if (!piece) return;
    const box = $('.matrix-brackets', piece).getBoundingClientRect();
    const pieceCell = (r, c) => $(`.cell[data-piece-row="${r}"][data-piece-col="${c}"]`, piece);
    const m = tab.A.length;
    const p = tab.B[0].length;
    flyGhosts(
      piecesHost,
      [
        // column k of A: down the left side, level with each row of the piece
        ...range(m).map((r) => ({
          from: cellOf('A', r, k),
          to: pieceCell(r, 0),
          text: textOfA(r, k),
          placement: 'gutter',
          gutterX: box.left - 4,
          fontSize: 13,
          colorClass: colorOf(k),
        })),
        // row k of B: across the top, above each column of the piece
        ...range(p).map((c) => ({
          from: cellOf('B', k, c),
          to: pieceCell(0, c),
          text: textOfB(k, c),
          placement: 'above',
          landingY: box.top - 10,
          fontSize: 13,
          colorClass: colorOf(k),
        })),
      ],
      animate,
    );
    return;
  }

  let items;
  let showPlusSigns = true;
  if (tab.view === 'rows' && focus.entry) {
    // Row i of A squeezes in to the left of each entry of column j of B.
    const [i, j] = focus.entry;
    items = range(n).map((k) => ({
      from: cellOf('A', i, k),
      to: cellOf('B', k, j),
      text: textOfA(i, k) + '×',
      placement: 'left',
      colorClass: colorOf(k),
    }));
  } else if (tab.view === 'rows') {
    // Row i of A parks in the gutter in front of B's rows: "2 ×", "+ (−1) ×", ...
    const boxOfB = matrixBox(host, 'B');
    items = range(n).map((k) => ({
      from: cellOf('A', focus.row, k),
      to: cellOf('B', k, 0),
      text: (k ? '+ ' : '') + textOfA(focus.row, k) + ' ×',
      placement: 'gutter',
      gutterX: boxOfB.left - 3,
      fontSize,
      colorClass: colorOf(k),
    }));
    showPlusSigns = false; // the "+" is already part of each label
  } else if (!focus.entry) {
    // Columns view: column j of B drops under A's columns.
    const boxOfA = matrixBox(host, 'A');
    items = range(n).map((k) => ({
      from: cellOf('B', k, focus.column),
      to: cellOf('A', tab.A.length - 1, k),
      text: '×' + textOfB(k, focus.column),
      placement: 'below',
      landingY: boxOfA.bottom + 14,
      fontSize,
      colorClass: colorOf(k),
    }));
  } else {
    // Columns view, one entry pointed at: column j of B squeezes in beside row i of A.
    const [i, j] = focus.entry;
    items = range(n).map((k) => ({
      from: cellOf('B', k, j),
      to: cellOf('A', i, k),
      text: '×' + textOfB(k, j),
      placement: 'right',
      colorClass: colorOf(k),
    }));
  }
  flyGhosts(host, items, animate, { plus: showPlusSigns });
}

/* Light up, on the board, the entries that feed the pointed entry of AB. Nothing is rewritten. */
function markBoardEntries() {
  const body = multiplyBoard.body;
  const entry = currentFocus().entry;
  $$('.highlighted', body).forEach((element) => element.classList.remove('highlighted'));
  if (!entry || (multiplyTab.isPracticing && !multiplyTab.answersRevealed)) return;
  const [row, col] = entry;
  // Each board matrix said how it lights up (data-highlight, set by chalkMatrix).
  $$(`.chalk-matrix[data-highlight="row"] [data-row="${row}"]`, body).forEach((element) =>
    element.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="col"] [data-col="${col}"]`, body).forEach((element) =>
    element.classList.add('highlighted'),
  );
  $$(`.chalk-matrix[data-highlight="entry"] [data-row="${row}"][data-col="${col}"]`, body).forEach(
    (element) => element.classList.add('highlighted'),
  );
}

/* The chalkboard lines for the current view and focus. See Board in core.js for the line format. */
function multiplyBoardLines() {
  const { A, B, AB, view } = multiplyTab;
  const { m, n, p } = multiplySizes();
  const focus = currentFocus();
  const i = focus.row;
  const j = focus.column;
  const k0 = multiplyTab.focusTerm;
  const usesSymbols = multiplyTab.display === 'symbols';
  // Entry writers: a(r, c) is A's entry as board HTML; the "WithParens" versions follow a × sign.
  const a = (r, c) => (usesSymbols ? symbolHTML('a', r, c) : A[r][c].toHTML());
  const b = (r, c) => (usesSymbols ? symbolHTML('b', r, c) : B[r][c].toHTML());
  const aWithParens = (r, c) => (usesSymbols ? symbolHTML('a', r, c) : A[r][c].toHTMLWithParens());
  const bWithParens = (r, c) => (usesSymbols ? symbolHTML('b', r, c) : B[r][c].toHTMLWithParens());
  const chalkColor = (k) => 'chalk-k' + (k + 1);
  const equals = chalkWord('=');
  // In practice mode the board shows the recipe but hides the answer until the student has it.
  const hideAnswer = multiplyTab.isPracticing && !multiplyTab.answersRevealed && !isFocusedGroupSolved();
  const lines = [];

  /* The dot-product line for the pointed entry: "entry (2, 3): (0)(0) + (1)(2) + (3)(1) = 5". */
  const addDotProductLine = () => {
    if (hideAnswer) return;
    if (!focus.entry) {
      lines.push({
        classes: 'small-text',
        html: chalkWord('Point at one entry of AB and its dot product is written here.', 'chalk-aside'),
      });
      return;
    }
    const products = range(n).map((k) =>
      chalkWord(
        usesSymbols ? aWithParens(i, k) + bWithParens(k, j) : `(${a(i, k)})(${b(k, j)})`,
        chalkColor(k),
      ),
    );
    const answer = usesSymbols ? symbolHTML('c', i, j) : AB[i][j].toHTML();
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`entry (${i + 1}, ${j + 1}):`, 'chalk-aside') +
        chalkSum(products) +
        chalkGroup(equals + chalkWord(answer, 'chalk-result boxed')),
    });
  };

  if (view === 'columns') {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Column ${j + 1} of AB`, 'chalk-result underlined') +
        chalkWord(`is A times column ${j + 1} of B:`, 'chalk-aside'),
    });
    // A × (column j of B) = b1j·(column 1 of A) + b2j·(column 2 of A) + ...
    let html = chalkGroup(
      chalkMatrix(
        A.map((row, r) => row.map((_, c) => a(r, c))),
        '',
        (r, c) => chalkColor(c),
        'row',
      ) +
        chalkColumn(
          range(n).map((k) => b(k, j)),
          '',
          (r) => chalkColor(r),
        ),
    );
    html += chalkSum(
      range(n).map(
        (k) =>
          chalkWord(bWithParens(k, j), chalkColor(k)) +
          chalkColumn(
            range(m).map((r) => a(r, k)),
            chalkColor(k),
            null,
            'row',
          ),
      ),
      equals,
    );
    lines.push({ html });
    if (hideAnswer) {
      lines.push({
        classes: 'indented',
        html:
          equals +
          chalkWord('?', 'chalk-result boxed') +
          chalkWord(`your turn: fill in column ${j + 1} of AB`, 'chalk-takeaway'),
      });
    } else if (usesSymbols) {
      const symbolicColumn = range(m).map((r) =>
        range(n)
          .map(
            (k) => `<span class="${chalkColor(k)}">${symbolHTML('a', r, k)}${symbolHTML('b', k, j)}</span>`,
          )
          .join(' + '),
      );
      lines.push({
        classes: 'indented',
        html:
          equals +
          chalkColumn(symbolicColumn, '', null, 'row') +
          chalkWord(`← column ${j + 1} of AB`, 'chalk-result'),
      });
    } else {
      lines.push({
        classes: 'indented',
        html: chalkSum(
          range(n).map((k) =>
            chalkColumn(
              range(m).map((r) => A[r][k].times(B[k][j]).toHTML()),
              chalkColor(k),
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
          chalkWord(`← column ${j + 1} of AB`, 'chalk-result'),
      });
    }
    addDotProductLine();
    lines.push({
      classes: 'small-text',
      html: chalkWord('Same columns of A every time. Only the weights change.', 'chalk-takeaway'),
    });
  } else if (view === 'rows') {
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`Row ${i + 1} of AB`, 'chalk-result underlined') +
        chalkWord(`is row ${i + 1} of A times B:`, 'chalk-aside'),
    });
    // (row i of A) × B = ai1·(row 1 of B) + ai2·(row 2 of B) + ...
    let html = chalkGroup(
      chalkRow(
        range(n).map((k) => a(i, k)),
        '',
        (r, c) => chalkColor(c),
      ) +
        chalkMatrix(
          B.map((row, r) => row.map((_, c) => b(r, c))),
          '',
          (r) => chalkColor(r),
          'col',
        ),
    );
    html += chalkSum(
      range(n).map(
        (k) =>
          chalkWord(aWithParens(i, k), chalkColor(k)) +
          chalkRow(
            range(p).map((c) => b(k, c)),
            chalkColor(k),
            null,
            'col',
          ),
      ),
      equals,
    );
    lines.push({ html });
    if (hideAnswer) {
      lines.push({
        classes: 'indented',
        html:
          equals +
          chalkWord('?', 'chalk-result boxed') +
          chalkWord(`your turn: fill in row ${i + 1} of AB`, 'chalk-takeaway'),
      });
    } else if (usesSymbols) {
      range(p).forEach((c) => {
        lines.push({
          classes: 'indented small-text',
          html: chalkSum(
            range(n).map((k) => chalkWord(symbolHTML('a', i, k) + symbolHTML('b', k, c), chalkColor(k))),
            chalkWord(symbolHTML('c', i, c), 'chalk-result') + equals,
          ),
        });
      });
    } else {
      lines.push({
        classes: 'indented',
        html: chalkSum(
          range(n).map((k) =>
            chalkRow(
              range(p).map((c) => A[i][k].times(B[k][c]).toHTML()),
              chalkColor(k),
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
    addDotProductLine();
    lines.push({
      classes: 'small-text',
      html: chalkWord('Same rows of B every time. Each row of A is a different recipe.', 'chalk-takeaway'),
    });
  } else {
    // Column × row: piece k is (column k of A) × (row k of B); AB is the sum of the pieces.
    const pieceOf = (k) =>
      A.map((row, r) =>
        range(p).map((c) =>
          usesSymbols ? symbolHTML('a', r, k) + symbolHTML('b', k, c) : A[r][k].times(B[k][c]).toHTML(),
        ),
      );
    lines.push({
      classes: 'small-text',
      html:
        chalkWord('AB, one piece at a time', 'chalk-result underlined') +
        chalkWord(`piece ${k0 + 1} is column ${k0 + 1} of A times row ${k0 + 1} of B:`, 'chalk-aside'),
    });
    const columnTimesRow = chalkGroup(
      chalkColumn(
        range(m).map((r) => a(r, k0)),
        chalkColor(k0),
      ) +
        chalkRow(
          range(p).map((c) => b(k0, c)),
          chalkColor(k0),
        ),
    );
    const pieceResult = hideAnswer
      ? chalkGroup(equals + chalkWord('?', 'chalk-result boxed')) +
        chalkWord('each entry: column number × row number', 'chalk-takeaway')
      : chalkGroup(equals + chalkMatrix(pieceOf(k0), chalkColor(k0)));
    lines.push({ html: columnTimesRow + pieceResult });
    if (!hideAnswer && !usesSymbols) {
      const allPieces = chalkSum(
        range(n).map((k) => chalkMatrix(pieceOf(k), chalkColor(k), null, 'entry')),
        chalkWord('AB', 'chalk-result') + equals,
      );
      lines.push({
        html:
          allPieces +
          chalkGroup(
            equals +
              chalkMatrix(
                AB.map((row) => row.map((value) => value.toHTML())),
                'chalk-result',
                null,
                'entry',
              ),
          ),
      });
      if (focus.entry) {
        const acrossPieces = chalkSum(
          range(n).map((k) => chalkWord(A[i][k].times(B[k][j]).toHTMLWithParens(), chalkColor(k))),
        );
        lines.push({
          classes: 'small-text',
          html:
            chalkWord(`entry (${i + 1}, ${j + 1}):`, 'chalk-aside') +
            acrossPieces +
            chalkGroup(equals + chalkWord(AB[i][j].toHTML(), 'chalk-result boxed')),
        });
      } else {
        lines.push({
          classes: 'small-text',
          html: chalkWord('Point at one entry of AB to see it as a sum across the pieces.', 'chalk-aside'),
        });
      }
    } else if (!hideAnswer) {
      const symbolicEntry = chalkSum(
        range(n).map((k) => chalkWord(symbolHTML('a', i, k) + symbolHTML('b', k, j), chalkColor(k))),
        chalkWord(symbolHTML('c', i, j), 'chalk-result') + equals,
      );
      lines.push({
        classes: 'small-text',
        html: chalkWord('add the pieces entry by entry:', 'chalk-aside') + symbolicEntry,
      });
    }
    lines.push({
      classes: 'small-text',
      html: chalkWord('Each piece is one column times one row. Add the pieces to get AB.', 'chalk-takeaway'),
    });
  }

  // If A or B is an elementary matrix, name the operation it performs.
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

/*
 * Move the focus one step forward (+1) or back (−1), as the ‹ › buttons and arrow keys do.
 * TRICK: `(value + step + count) % count` wraps around in both directions:
 * stepping forward from the last column lands on the first, and stepping
 * back from the first lands on the last. Adding `count` first keeps the
 * number positive, because in JavaScript −1 % 3 is −1, not 2.
 */
function stepFocus(step) {
  const tab = multiplyTab;
  const { m, n, p } = multiplySizes();
  tab.pinnedEntry = tab.hoveredEntry = null;
  if (tab.view === 'columns') tab.focusColumn = (tab.focusColumn + step + p) % p;
  else if (tab.view === 'rows') tab.focusRow = (tab.focusRow + step + m) % m;
  else tab.focusTerm = (tab.focusTerm + step + n) % n;
  paintMultiplyTab();
}

/* Wire up the tab's buttons and the product view. Runs once at start-up. */
function initMultiplyTab() {
  const tab = multiplyTab;
  multiplyBoard = new Board($('#board-multiply'), 'by hand');
  multiplyBoard.afterWrite = markBoardEntries;
  $('#mul-preset').innerHTML =
    MULTIPLY_PRESETS.map((preset) => `<option value="${preset.id}">${preset.label}</option>`).join('') +
    '<option value="">Your own numbers</option>';

  multiplyView = new ProductView($('#mul-product'), {
    onResize() {
      if (tab.A) flyMultiplyWeights(false); // cells moved: put the ghosts back beside them
    },
    onPoint(which, r, c) {
      // Work out what the pointer means in this view; repaint only if something changed.
      let changed = false;
      if (which === 'C') {
        if (!tab.hoveredEntry || tab.hoveredEntry[0] !== r || tab.hoveredEntry[1] !== c) {
          tab.hoveredEntry = [r, c];
          changed = true;
        }
        if (tab.focusRow !== r || tab.focusColumn !== c) {
          tab.focusRow = r;
          tab.focusColumn = c;
          changed = true;
        }
      } else {
        if (tab.hoveredEntry) {
          tab.hoveredEntry = null;
          changed = true;
        }
        if (which === 'A') {
          if (tab.view === 'rows' && tab.focusRow !== r) {
            tab.focusRow = r;
            changed = true;
          }
          if (tab.view === 'pieces' && tab.focusTerm !== c) {
            tab.focusTerm = c;
            changed = true;
          }
        }
        if (which === 'B') {
          if (tab.view === 'columns' && tab.focusColumn !== c) {
            tab.focusColumn = c;
            changed = true;
          }
          if (tab.view === 'pieces' && tab.focusTerm !== r) {
            tab.focusTerm = r;
            changed = true;
          }
        }
      }
      if (changed) paintMultiplyTab();
    },
    onLeave() {
      if (tab.hoveredEntry) {
        tab.hoveredEntry = null;
        paintMultiplyTab();
      }
    },
    onClick(which, r, c) {
      // Clicking A or B lets go of a pinned entry.
      if (which !== 'C') {
        if (tab.pinnedEntry) {
          tab.pinnedEntry = null;
          paintMultiplyTab();
        }
        return;
      }
      if (tab.isPracticing && !tab.answersRevealed) return; // the click is for typing an answer
      // Clicking an entry of AB pins it, and every click replays its dot product flying in.
      tab.pinnedEntry = [r, c];
      tab.focusRow = r;
      tab.focusColumn = c;
      tab.lastFlightKey = null; // forget what is showing, so the ghosts fly again
      paintMultiplyTab();
    },
    onInput(which, r, c, text, cell) {
      if (which === 'C') {
        // A practice answer: lock the box once it is right.
        tab.answers[r + ',' + c] = text;
        const typed = Fraction.parse(text);
        cell.classList.remove('wrong');
        if (typed && typed.equals(tab.AB[r][c])) {
          cell.classList.add('correct');
          cell.readOnly = true;
        }
        paintMultiplyTab();
        return;
      }
      // Editing A or B: ignore half-typed numbers like "3/" until they parse.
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
      multiplyView.setValues('C', tab.AB);
      renderPieces();
      tab.lastFlightKey = null;
      paintMultiplyTab(false);
    },
    onChange(which, r, c, text, cell) {
      if (which === 'C') {
        // Shake a wrong practice answer once the student leaves the box.
        const typed = Fraction.parse(text);
        if (text.trim() && !(typed && typed.equals(tab.AB[r][c]))) cell.classList.add('wrong');
        return;
      }
      // Leaving an edited cell with junk in it puts the last good number back.
      if (!Fraction.parse(text)) {
        cell.value = (which === 'A' ? tab.A : tab.B)[r][c].toInputText();
        cell.classList.remove('invalid');
      }
    },
  });

  $('#mul-view').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    tab.view = button.dataset.choice;
    tab.pinnedEntry = tab.hoveredEntry = null;
    buildMultiplyTab();
  });
  $('#mul-display').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    tab.display = button.dataset.choice;
    if (tab.display === 'symbols') {
      tab.isEditing = false; // symbols cannot be edited or practiced
      tab.isPracticing = false;
    }
    buildMultiplyTab();
  });
  $('#mul-preset').addEventListener('change', (event) => {
    const preset = MULTIPLY_PRESETS.find((candidate) => candidate.id === event.target.value);
    if (preset) {
      loadMultiplyPreset(preset);
      buildMultiplyTab();
    }
  });
  $('#mul-shape').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const sizes = multiplySizes();
    const dimension = button.dataset.dimension; // 'm', 'n' or 'p'
    sizes[dimension] = Math.max(1, Math.min(4, sizes[dimension] + +button.dataset.delta));
    tab.A = resizeMatrix(tab.A, sizes.m, sizes.n);
    tab.B = resizeMatrix(tab.B, sizes.n, sizes.p);
    forgetOldNumbers();
    buildMultiplyTab();
  });
  $('#mul-edit').addEventListener('click', () => {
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
    buildMultiplyTab();
  });
  $('#mul-swap').addEventListener('click', () => {
    [tab.A, tab.B] = [tab.B, tab.A]; // TRICK: swap two variables with array destructuring, no temporary needed
    forgetOldNumbers();
    tab.focusRow = tab.focusColumn = tab.focusTerm = 0;
    buildMultiplyTab();
  });
  $('#mul-practice').addEventListener('click', () => {
    tab.isPracticing = !tab.isPracticing;
    tab.answers = {};
    tab.answersRevealed = false;
    tab.pinnedEntry = tab.hoveredEntry = null;
    if (tab.isPracticing) {
      tab.isEditing = false;
      tab.display = 'numbers';
    }
    buildMultiplyTab();
  });
  $('#mul-reveal').addEventListener('click', () => {
    tab.answersRevealed = true;
    buildMultiplyTab();
  });
  $('#mul-previous').addEventListener('click', () => stepFocus(-1));
  $('#mul-next').addEventListener('click', () => stepFocus(1));
  $('#mul-pieces').addEventListener('mouseover', (event) => {
    const piece = event.target.closest('.piece');
    if (piece && tab.focusTerm !== +piece.dataset.term) {
      tab.focusTerm = +piece.dataset.term;
      paintMultiplyTab();
    }
  });
  $('#mul-pieces').addEventListener('click', (event) => {
    const piece = event.target.closest('.piece');
    if (piece) {
      tab.focusTerm = +piece.dataset.term;
      paintMultiplyTab();
    }
  });
}

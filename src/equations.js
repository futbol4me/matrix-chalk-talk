/*
 * equations.js — the Equations tab: a system of equations is one matrix
 * equation, and a row operation is a matrix.
 *
 * The tab has three parts, top to bottom:
 *   System      A × x = b, shown as typed matrices. Pointing at a row turns it
 *               into its ordinary equation ("2x − y = 7").            (ids sys-…)
 *   Operations  E × [A | b] = new system. The student types E; each row of E
 *               is read out as a row operation (R₂ → −2R₁ + 1R₂ + 0R₃)
 *               and as the new equation it produces.                    (ids ops-…)
 *   History     every E applied so far, and their product. When the
 *               system is solved, that product is A⁻¹.                 (ids history-…)
 *
 * Uses from core.js: Fraction, Matrix, ProductView, Board, flyGhosts, chalk helpers,
 * operationMatrix, recognizeSpecialMatrix, determinant, equationHTML.
 * Uses from multiply.js: multiplyTab and buildMultiplyTab (for "Check it in Multiply").
 * Used by main.js (start-up, tab switching, saving state).
 */

/* The "System" drop-down. A is the coefficient matrix, b the right-hand sides. */
const EQUATIONS_PRESETS = [
  {
    id: 'whole-numbers',
    label: '3 equations, whole numbers',
    A: [
      [1, 2, -1],
      [2, 5, -3],
      [-1, -3, 3],
    ],
    b: [-1, -4, 4],
  },
  {
    id: 'warm-up',
    label: '2 equations warm-up',
    A: [
      [2, -1],
      [-5, 3],
    ],
    b: [7, -18],
  },
  {
    id: 'fractions',
    label: '3 equations, fractions appear',
    A: [
      [2, -1, 0],
      [-1, 2, -1],
      [0, -1, 2],
    ],
    b: [3, -4, 5],
  },
  {
    id: 'needs-swap',
    label: '3 equations, needs a row swap',
    A: [
      [0, 1, 2],
      [1, 0, 3],
      [4, -3, 8],
    ],
    b: [4, 4, 6],
  },
  {
    id: 'no-solution',
    label: '3 equations with no solution',
    A: [
      [1, 2, -3],
      [2, 4, -6],
      [1, 0, 1],
    ],
    b: [1, 3, 2],
  },
  {
    id: 'redundant',
    label: '3 equations, one is redundant',
    A: [
      [1, 2, -3],
      [2, 4, -6],
      [1, 0, 1],
    ],
    b: [1, 2, 2],
  },
];

/*
 * Everything the Equations tab remembers.
 *
 * TRICK: the tab never stores "the system as it is now". It stores the
 * ORIGINAL system plus the LIST of E's applied to it, and recomputes the
 * current system whenever it is needed (see systemAfterSteps). That makes
 * undo, stepping back through history, and "redo from here" almost free:
 * they just change the list or which step is in view. Programmers call this
 * idea "event sourcing": keep the history, derive the present.
 */
const equationsTab = {
  originalA: null, // coefficient matrix as first loaded or typed
  originalB: null, // right-hand sides (an array of Fractions)
  steps: [], // every E applied so far, in order
  viewingStep: 0, // 0 … steps.length − 1: looking back at that step; steps.length: choosing the next E
  draftE: null, // the E being typed for the next step
  isEditing: false, // the student is typing a new system
  focusRow: 0, // the row in focus (shared by all three parts)
  hint: '', // the message under the operations table
  preset: 'whole-numbers',
  playTimer: null, // the interval timer while "Play to the end" runs
};
let systemView; // ProductView for A × x = b
let systemBoard;
let operationView; // ProductView for E × [A | b]
let operationBoard;

const isLookingBack = () => equationsTab.viewingStep < equationsTab.steps.length;
/* The E shown in the operations row: an old step when looking back, otherwise the draft. */
const eInView = () => (isLookingBack() ? equationsTab.steps[equationsTab.viewingStep] : equationsTab.draftE);
const variableNames = (size) => (size === 2 ? ['x', 'y'] : ['x', 'y', 'z']);

/*
 * The system after the first `stepCount` steps (by default: the step in view).
 * Returns { size, augmented, product, A, b, variables }, where
 *   augmented  [A | b] as one matrix (b is the last column)
 *   product    all those E's multiplied together (the identity for zero steps)
 */
function systemAfterSteps(stepCount = equationsTab.viewingStep) {
  const size = equationsTab.originalA.length;
  let augmented = equationsTab.originalA.map((row, i) => [...row, equationsTab.originalB[i]]);
  let product = Matrix.identity(size);
  for (const E of equationsTab.steps.slice(0, stepCount)) {
    augmented = Matrix.multiply(E, augmented);
    product = Matrix.multiply(E, product); // each later E multiplies on the LEFT
  }
  return {
    size,
    augmented,
    product,
    A: augmented.map((row) => row.slice(0, size)),
    b: augmented.map((row) => row[size]),
    variables: variableNames(size),
  };
}

/*
 * Gauss–Jordan elimination, one step at a time: what should the next E do?
 * Works column by column, left to right: get a nonzero pivot on the
 * diagonal (swap if needed), scale it to 1, then clear the rest of its column.
 * Returns one of:
 *   { step: <row operation>, reason: '...' }
 *   { done: true }     A is already the identity
 *   { stuck: true }    no E can finish (a zero row, or no pivot available)
 */
function suggestNextStep(A) {
  const size = A.length;
  if (A.some((row) => row.every((value) => value.isZero))) return { stuck: true };
  for (let c = 0; c < size; c++) {
    // Skip columns that already look like the identity's column.
    if (range(size).every((r) => A[r][c].equals(r === c ? 1 : 0))) continue;
    if (A[c][c].isZero) {
      let r = c + 1;
      while (r < size && A[r][c].isZero) r++;
      if (r === size) return { stuck: true };
      return {
        step: { type: 'swap', target: c, source: r },
        reason: `Row ${c + 1} has 0 in column ${c + 1}, where a pivot should go. This E swaps it with row ${r + 1}.`,
      };
    }
    if (!A[c][c].isOne) {
      return {
        step: { type: 'scale', target: c, factor: new Fraction(1).dividedBy(A[c][c]) },
        reason: `This E divides row ${c + 1} by ${A[c][c].toDisplayText()} so its pivot becomes 1.`,
      };
    }
    for (let r = 0; r < size; r++) {
      if (r !== c && !A[r][c].isZero) {
        return {
          step: { type: 'add', target: r, source: c, factor: A[r][c].negated() },
          reason: `This E clears the ${A[r][c].toDisplayText()} in row ${r + 1}, column ${c + 1}, using row ${c + 1}.`,
        };
      }
    }
  }
  return { done: true };
}

/* "E₃E₂E₁": the product of the first `count` steps, written right to left. Long chains are shortened with ⋯. */
function stepChainName(count) {
  if (count === 0) return 'I';
  if (count <= 4)
    return range(count)
      .map((t) => 'E' + SUBSCRIPT_DIGITS[count - t])
      .join('');
  return `E${subscript(count)}⋯E₂E₁`;
}

/*
 * Row i of E as a row operation, every weight shown and colored like its column of E:
 * "R₂ → −2R₁ + 1R₂ + 0R₃". colorPrefix is 'k' on the page and 'chalk-k' on the board.
 */
function rowOperationHTML(E, i, colorPrefix = 'k') {
  return (
    `R<sub>${i + 1}</sub> → ` +
    E[i]
      .map((weight, k) => {
        const size = weight.absoluteValue();
        const number = size.denominator === 1 ? size.toDisplayText() : size.toHTML();
        let sign;
        if (k === 0) sign = weight.isNegative ? MINUS_SIGN : '';
        else sign = weight.isNegative ? ` ${MINUS_SIGN} ` : ' + ';
        return `<span class="${colorPrefix}${k + 1}${weight.isZero ? ' zero-term' : ''}">${sign}<b>${number}</b>R<sub>${k + 1}</sub></span>`;
      })
      .join('')
  );
}

/* Row i of E in plain words: "subtracts 2 × row 1 from row 2". */
function describeRowInWords(E, i) {
  const row = E[i];
  const nonzero = range(row.length).filter((k) => !row[k].isZero);
  if (!nonzero.length) return 'wipes this row out';
  if (nonzero.length === 1) {
    const k = nonzero[0];
    if (k === i)
      return row[k].isOne ? 'leaves this row alone' : `multiplies row ${i + 1} by ${row[k].toDisplayText()}`;
    return row[k].isOne ? `puts row ${k + 1} here` : `puts ${row[k].toDisplayText()} × row ${k + 1} here`;
  }
  if (row[i].isOne && nonzero.length === 2) {
    const k = nonzero.find((t) => t !== i);
    const weight = row[k];
    const size = weight.absoluteValue();
    const times = size.isOne ? '' : size.toDisplayText() + ' × ';
    return weight.isNegative
      ? `subtracts ${times}row ${k + 1} from row ${i + 1}`
      : `adds ${times}row ${k + 1} to row ${i + 1}`;
  }
  return `mixes ${nonzero.length} rows`;
}

/* A short name for an applied step, for the history chips: "R₂ → R₂ − 2R₁". */
function stepName(E) {
  const special = recognizeSpecialMatrix(E);
  if (special && ['add', 'scale', 'swap'].includes(special.kind)) {
    return rowOperationLabel({ type: special.kind, ...special });
  }
  return 'several rows at once';
}

/* Can the draft E be applied? Returns { error } (a message, or '') and isIdentity. */
function checkDraftE() {
  if (Matrix.isIdentity(equationsTab.draftE)) return { error: '', isIdentity: true };
  // A matrix with determinant 0 has no inverse: applying it would lose information for good.
  if (determinant(equationsTab.draftE).isZero) {
    return {
      error:
        'This E cannot be undone: one of its rows is only a mix of its other rows, so applying it would throw an equation away. Give every row something the others do not have.',
    };
  }
  return { error: '' };
}

function loadEquationsPreset(preset) {
  const tab = equationsTab;
  tab.originalA = Matrix.fromNumbers(preset.A);
  tab.originalB = preset.b.map(Fraction.from);
  tab.steps = [];
  tab.viewingStep = 0;
  tab.draftE = Matrix.identity(tab.originalA.length);
  tab.preset = preset.id || '';
  tab.focusRow = 0;
  tab.hint = '';
}

/* Throw away all steps and start with a fresh identity E. */
function clearSteps() {
  equationsTab.steps = [];
  equationsTab.viewingStep = 0;
  equationsTab.draftE = Matrix.identity(equationsTab.originalA.length);
  equationsTab.hint = '';
}

/* Redraw the whole tab. flashSystem briefly outlines the system's cells (after a step is applied). */
function buildEquationsTab(flashSystem = false) {
  const tab = equationsTab;
  tab.viewingStep = Math.max(0, Math.min(tab.viewingStep, tab.steps.length));
  const system = systemAfterSteps();
  const size = system.size;
  const stepCount = tab.steps.length;
  const lookingBack = isLookingBack();
  tab.focusRow = Math.min(tab.focusRow, size - 1);
  if (!tab.draftE || tab.draftE.length !== size) tab.draftE = Matrix.identity(size);
  const E = eInView();
  $('#sys-preset').value = tab.preset;
  $('#sys-edit').setAttribute('aria-pressed', tab.isEditing);

  // A × x = b. x shows letters, so its "matrix" is a dummy column with custom text.
  systemView.build({
    A: system.A,
    B: system.variables.map(() => [new Fraction(0)]),
    C: system.b.map((value) => [value]),
    display: 'numbers',
    editA: tab.isEditing,
    editB: false,
    editC: tab.isEditing,
    cellText: { B: (r) => system.variables[r] },
    titles: [
      ['A', 'coefficients'],
      [vectorName('x'), `the vector (${system.variables.join(', ')})`],
      [vectorName('b'), 'right sides'],
    ],
    symbolLetters: ['a', 'x', 'b'],
    names: ['A', 'vector of unknowns', 'right-side vector'],
    maxCell: 52,
    gap: 18,
    gapNarrow: 5,
  });

  // E × [A | b] = new system.
  const stepLabel = `E${subscript(tab.viewingStep + 1)}`;
  let systemTitle;
  if (lookingBack) systemTitle = 'the system before it';
  else systemTitle = stepCount ? 'the system now' : 'the system';
  operationView.build({
    A: E,
    B: system.augmented,
    C: Matrix.multiply(E, system.augmented),
    display: 'numbers',
    editA: !lookingBack, // old steps are read-only
    editB: false,
    dividerAfterColumn: { B: size, C: size },
    gutterBeforeB: operationView.host.parentElement.clientWidth < 540 ? 36 : 60,
    titles: [
      [stepLabel, lookingBack ? 'applied earlier' : 'type in here'],
      ['[ A | b ]', systemTitle],
      [`${stepLabel} · [ A | b ]`, 'the system after it'],
    ],
    symbolLetters: ['e', 'a', 'c'],
    names: ['E', 'System', 'New system'],
    maxCell: 44,
  });
  if (flashSystem) $$('#sys-product .cell').forEach((cell) => cell.classList.add('flash'));
  renderHistory();
  paintEquationsFocus(system, false);
  renderOperationTable(system);
  renderStatus(system);
  systemBoard.write(systemBoardLines(system));
  operationBoard.write(operationBoardLines(system));
}

/* Every applied E, in order, and the one matrix they multiply out to. Stepping back and forth shows that product pick up one E at a time. */
function renderHistory() {
  const tab = equationsTab;
  const stepCount = tab.steps.length;
  const lookingBack = isLookingBack();
  const size = tab.originalA.length;
  const miniMatrix = (M, isHighlighted) =>
    '<span class="matrix-brackets" style="display:block">' +
    `<span class="matrix-grid" style="--columns:${size};--rows:${size}">` +
    M.map((row, i) =>
      row
        .map((value, j) => {
          const text = value.toDisplayText();
          const style = `grid-area:${i + 1}/${j + 1}${isHighlighted ? ';--cell-color:var(--res)' : ''}`;
          return `<span class="cell ${isHighlighted ? 'focused' : 'plain'}${ProductView.sizeClass(text)}" style="${style}">${text}</span>`;
        })
        .join(''),
    ).join('') +
    '</span></span>';

  $('#history-back').disabled = tab.viewingStep === 0;
  $('#history-forward').disabled = tab.viewingStep >= stepCount;
  let position;
  if (stepCount === 0) position = 'No steps yet';
  else if (lookingBack) position = `Looking back at step ${tab.viewingStep + 1} of ${stepCount}`;
  else
    position = `${stepCount} step${stepCount === 1 ? '' : 's'} applied. Now choosing step ${stepCount + 1}`;
  $('#history-position').textContent = position;

  $('#history-chips').innerHTML =
    tab.steps
      .map(
        (E, t) =>
          `<button type="button" class="history-chip${t === tab.viewingStep ? ' focused' : ''}" data-step="${t}"><b>E${subscript(t + 1)}</b> ${stepName(E)}</button>`,
      )
      .join('') +
    `<button type="button" class="history-chip next${!lookingBack ? ' focused' : ''}" data-step="${stepCount}"><b>E${subscript(stepCount + 1)}</b> next, not applied yet</button>`;

  // The product of the steps up to the one in view.
  const shownCount = lookingBack ? tab.viewingStep + 1 : stepCount;
  const product = systemAfterSteps(shownCount).product;
  const isSolved =
    shownCount === stepCount && stepCount > 0 && Matrix.isIdentity(systemAfterSteps(stepCount).A);
  let html = '';
  if (!shownCount) {
    html =
      '<p class="history-note">Nothing applied yet, so the product of the steps is still the identity. Apply an E and it shows up here.</p>';
  } else {
    // Written right to left (E₃ · E₂ · E₁), the order they multiply in.
    for (let t = shownCount - 1; t >= 0; t--) {
      html +=
        `<button type="button" class="history-matrix${t === tab.viewingStep ? ' focused' : ''}" data-step="${t}" aria-label="Look at step ${t + 1}">` +
        `<small>E${subscript(t + 1)}</small>${miniMatrix(tab.steps[t])}</button>` +
        (t ? '<span class="history-operator">·</span>' : '');
    }
    let productLabel;
    if (isSolved) productLabel = 'A⁻¹';
    else productLabel = shownCount === 1 ? 'one step so far' : 'all ' + shownCount + ' as one matrix';
    html += `<span class="history-operator">=</span><span class="history-matrix product${isSolved ? ' inverse' : ''}"><small>${productLabel}</small>${miniMatrix(product, true)}</span>`;
    html += `<p class="history-note">${isSolved ? 'These steps turned A into I, so their product is the inverse of A. ' : ''}Read it right to left: E₁ acts first, and each later E multiplies on the left. Step back and forth to watch the product pick up one E at a time.</p>`;
  }
  $('#history-product').innerHTML = html;
  $('#history-redo').hidden = !lookingBack;
  $('#history-undo').disabled = !stepCount;
  $('#history-start-over').disabled = !stepCount;
}

/* Teaching rule: row i of E flies over and parks its numbers in front of the rows of [A | b]. The row operation, happening. */
function flyRowOfE(animate) {
  const host = $('#ops-product');
  const E = eInView();
  const i = equationsTab.focusRow;
  const boxOfB = matrixBox(host, 'B');
  if (!boxOfB) return;
  const fontSize = host.parentElement.clientWidth < 540 ? 12 : 15;
  flyGhosts(
    host,
    range(E.length).map((k) => ({
      from: $(`.cell[data-matrix="A"][data-row="${i}"][data-col="${k}"]`, host),
      to: $(`.cell[data-matrix="B"][data-row="${k}"][data-col="0"]`, host),
      text: (k ? '+ ' : '') + E[i][k].toDisplayTextWithParens() + ' ×',
      placement: 'gutter',
      gutterX: boxOfB.left - 3,
      fontSize,
      colorClass: 'k' + (k + 1),
    })),
    animate,
  );
}

/* Teaching rule: the unknowns leave their column and land beside the coefficients of the row in focus. */
function flyUnknowns(animate) {
  const host = $('#sys-product');
  const system = systemAfterSteps();
  const r = equationsTab.focusRow;
  flyGhosts(
    host,
    range(system.size).map((k) => ({
      from: $(`.cell[data-matrix="B"][data-row="${k}"]`, host),
      to: $(`.cell[data-matrix="A"][data-row="${r}"][data-col="${k}"]`, host),
      text: system.variables[k],
      colorClass: 'k' + (k + 1),
    })),
    animate,
  );
}

/* Highlight the focused row everywhere, write its equation, and fly the ghosts. */
function paintEquationsFocus(system, animate) {
  system = system || systemAfterSteps();
  const r = equationsTab.focusRow;
  systemView.paint({ view: 'dotProduct', row: r, column: 0, term: 0, entry: null });
  operationView.paint({ view: 'rows', row: r, column: 0, term: 0, entry: null });
  $$('#ops-table .table-row').forEach((tableRow) =>
    tableRow.classList.toggle('focused', +tableRow.dataset.row === r),
  );
  $('#sys-caption').innerHTML =
    `<b>Row ${r + 1} of A</b> meets (${system.variables.join(', ')}): multiply each pair, add, and the total must be entry ${r + 1} of b.`;
  const coloredEquation = equationHTML(
    system.A[r],
    system.b[r],
    system.variables,
    (k, html) => `<span class="k${k + 1}">${html}</span>`,
  );
  // When the ghosts fly, the equation fades in after them (the fade-in class has a 1 s delay).
  $('#sys-equation').innerHTML =
    `<span class="${animate ? 'fade-in' : ''}"><small>equation ${r + 1}</small><span>${coloredEquation}</span></span>`;
  flyUnknowns(animate);
  flyRowOfE(animate);
  markSystemBoard();
}

/* On the system board, brighten the focused row's line and its entries. */
function markSystemBoard() {
  const body = systemBoard.body;
  const r = equationsTab.focusRow;
  $$('.highlighted', body).forEach((element) => element.classList.remove('highlighted'));
  $$('.board-line[data-equation]', body).forEach((line) =>
    line.classList.toggle('current', +line.dataset.equation === r),
  );
  $$(`.chalk-matrix[data-highlight="row"] [data-row="${r}"]`, body).forEach((element) =>
    element.classList.add('highlighted'),
  );
}

/* The table under E: each row as a row operation, in words, and the equation it produces. Also the buttons' enabled state. */
function renderOperationTable(system) {
  system = system || systemAfterSteps();
  const size = system.size;
  const E = eInView();
  const lookingBack = isLookingBack();
  const newSystem = Matrix.multiply(E, system.augmented);
  const check = lookingBack ? { error: '', isIdentity: true } : checkDraftE();
  $('#ops-table').innerHTML =
    '<div class="table-head"><span>Row of E</span><span>read as a row operation</span><span>the equation it produces</span></div>' +
    range(size)
      .map(
        (i) =>
          `<button type="button" class="table-row${i === equationsTab.focusRow ? ' focused' : ''}" data-row="${i}">` +
          `<span class="row-label">Row ${i + 1}</span>` +
          `<span class="row-operation">${rowOperationHTML(E, i)}<small>${describeRowInWords(E, i)}</small></span>` +
          `<span class="new-equation">${equationHTML(newSystem[i].slice(0, size), newSystem[i][size], system.variables)}</span>` +
          '</button>',
      )
      .join('');
  $('#ops-error').textContent = check.error;
  $('#ops-apply').disabled = !!check.error || !!check.isIdentity;
  $('#ops-reset-e').disabled = !!check.isIdentity;
  $('#ops-suggest').disabled = lookingBack;
  let hint;
  if (lookingBack) {
    hint = `<b>Looking back.</b> This is step ${equationsTab.viewingStep + 1} as it was applied, so it cannot be edited here. Use the arrows to move through the steps.`;
  } else {
    hint =
      equationsTab.hint ||
      (check.isIdentity
        ? 'This E is the identity right now, so it changes nothing. Change a number in it, or ask for a suggestion.'
        : '');
  }
  $('#ops-hint').innerHTML = hint;
}

/* The status box: solved, stuck (no solution or not one solution), or the goal. */
function renderStatus(system) {
  const status = $('#ops-status');
  const stepCount = equationsTab.steps.length;
  status.className = 'status';
  status.hidden = isLookingBack();
  const zeroRow = range(system.size).find((r) => system.A[r].every((value) => value.isZero));
  if (Matrix.isIdentity(system.A)) {
    status.classList.add('solved');
    const answers = system.variables.map((name, i) => `${name} = ${system.b[i].toHTML()}`).join(', ');
    status.innerHTML =
      `<b>Solved: ${answers}.</b> The left block is I, so each equation names one unknown.` +
      (stepCount
        ? ` Your ${stepCount} step${stepCount === 1 ? '' : 's'} multiplied together, ${stepChainName(stepCount)}, turned A into I. That one matrix is A⁻¹: see it in the history below.<br><button type="button" class="btn" id="ops-check">Check it in Multiply: A⁻¹ × A</button>`
        : '');
  } else if (zeroRow !== undefined) {
    status.classList.add('stuck');
    status.innerHTML = system.b[zeroRow].isZero
      ? `<b>Row ${zeroRow + 1} now reads 0 = 0.</b> That equation was only a mix of the others, so it adds no information. The left block can never become I: there is not one single solution.`
      : `<b>Row ${zeroRow + 1} now reads 0 = ${system.b[zeroRow].toHTML()}.</b> No ${system.variables.join(', ')} can make that true, so the system has no solution.`;
  } else if (suggestNextStep(system.A).stuck) {
    status.classList.add('stuck');
    status.innerHTML =
      '<b>No pivot is available</b> in the next column, so the left block can never become I. There is not one single solution.';
  } else {
    status.innerHTML = `<b>Goal:</b> apply E after E until the left block is I. Then the equations read ${system.variables.map((name) => name + ' = a number').join(', ')}.`;
  }
}

/* Board 1: the matrix equation becomes equations, one dot product per row. */
function systemBoardLines(system) {
  const size = system.size;
  const chalkColor = (k) => 'chalk-k' + (k + 1);
  const equals = chalkWord('=');
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`A${vectorName('x')} = ${vectorName('b')}`, 'chalk-result underlined') +
        chalkWord(
          `, where ${vectorName('x')} = (${system.variables.join(', ')}), is one dot product per row`,
          'chalk-aside',
        ),
    },
  ];
  lines.push({
    html:
      chalkGroup(
        chalkMatrix(
          system.A.map((row) => row.map((value) => value.toHTML())),
          '',
          (r, c) => chalkColor(c),
          'row',
        ) + chalkColumn(system.variables, '', (r) => chalkColor(r)),
      ) +
      chalkGroup(
        equals +
          chalkColumn(
            system.b.map((value) => value.toHTML()),
            'chalk-result',
            null,
            'row',
          ),
      ),
  });
  range(size).forEach((r) => {
    const dotProduct = chalkSum(
      range(size).map((k) =>
        chalkWord(`(${system.A[r][k].toHTML()})(${system.variables[k]})`, chalkColor(k)),
      ),
    );
    const written = equationHTML(
      system.A[r],
      system.b[r],
      system.variables,
      (k, html) => `<span class="${chalkColor(k)}">${html}</span>`,
    );
    lines.push({
      classes: 'small-text equation-line',
      attribute: `data-equation="${r}"`, // markSystemBoard uses this to brighten the focused row
      html:
        chalkWord(`row ${r + 1}:`, 'chalk-aside') +
        dotProduct +
        chalkGroup(equals + chalkWord(system.b[r].toHTML(), 'chalk-result')) +
        chalkGroup(chalkWord('→', 'chalk-aside') + chalkWord(written, 'boxed')),
    });
  });
  const countWord = size === 2 ? 'two' : 'three';
  lines.push({
    classes: 'small-text',
    html: chalkWord(
      `${size === 2 ? 'Two' : 'Three'} dot products, ${countWord} equations. Same information, written two ways.`,
      'chalk-takeaway',
    ),
  });
  return lines;
}

/* Board 2: the row of E in focus, done the old way, by scaling and adding equations. */
function operationBoardLines(system) {
  const size = system.size;
  const i = equationsTab.focusRow;
  const E = eInView();
  const weights = E[i];
  const chalkColor = (k) => 'chalk-k' + (k + 1);
  const newSystem = Matrix.multiply(E, system.augmented);
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`Row ${i + 1} of E<sub>${equationsTab.viewingStep + 1}</sub>`, 'chalk-result underlined') +
        chalkRow(
          weights.map((value) => value.toHTML()),
          '',
          (r, c) => chalkColor(c),
        ) +
        chalkWord('says', 'chalk-aside') +
        chalkWord(rowOperationHTML(E, i, 'chalk-k'), ''),
    },
  ];
  const nonzero = range(size).filter((k) => !weights[k].isZero);

  /*
   * One equation written into the columns of a grid, so the x's, y's and z's line up:
   *   label | x term | y term | z term | = | right side
   * showZeros writes "+ 0y" for missing terms (used on the sum line).
   */
  const equationRow = (label, colorClass, coefficients, rightSide, showZeros) => {
    let anyTermWritten = false;
    let html = chalkWord(label, colorClass + ' label');
    coefficients.forEach((coefficient, v) => {
      if (coefficient.isZero) {
        html += showZeros
          ? chalkWord((v ? '+ ' : '') + '0' + system.variables[v], 'chalk-aside')
          : chalkWord('', '');
        if (showZeros) anyTermWritten = true;
        return;
      }
      html += chalkWord(equationTermHTML(coefficient, system.variables[v], !anyTermWritten), colorClass);
      anyTermWritten = true;
    });
    // All zero: write a single 0 in the last column instead of an empty left side.
    if (!anyTermWritten) {
      html =
        chalkWord(label, colorClass + ' label') +
        coefficients.map((_, v) => chalkWord(v === size - 1 ? '0' : '', colorClass)).join('');
    }
    return html + chalkWord('=', colorClass) + chalkWord(rightSide.toHTML(), colorClass);
  };

  if (nonzero.length === 1 && nonzero[0] === i && weights[i].isOne) {
    lines.push({
      classes: 'small-text',
      html: chalkWord(
        `A 1 in its own spot and 0 everywhere else: equation ${i + 1} is left alone.`,
        'chalk-takeaway',
      ),
    });
    lines.push({
      html: chalkWord(equationHTML(system.A[i], system.b[i], system.variables), 'chalk-result boxed'),
    });
  } else if (!nonzero.length) {
    lines.push({
      classes: 'small-text',
      html: chalkWord(
        'Every weight is 0, so this row would be wiped out. That can never be undone.',
        'chalk-k3',
      ),
    });
  } else {
    let grid = '';
    nonzero.forEach((k) => {
      const scaledA = system.A[k].map((value) => value.times(weights[k]));
      grid += equationRow(
        `${weights[k].toHTMLWithParens()} × eq ${k + 1}:`,
        chalkColor(k),
        scaledA,
        system.b[k].times(weights[k]),
        false,
      );
    });
    grid += '<span class="chalk-word rule"></span>'; // the line drawn under a sum
    grid += equationRow(
      nonzero.length > 1 ? 'add them up:' : `new eq ${i + 1}:`,
      'chalk-result',
      newSystem[i].slice(0, size),
      newSystem[i][size],
      true,
    );
    lines.push({
      html: `<span class="equation-grid" style="grid-template-columns:auto repeat(${size},auto) auto auto">${grid}</span>`,
    });
    lines.push({
      classes: 'small-text',
      html:
        chalkWord(`so equation ${i + 1} becomes`, 'chalk-aside') +
        chalkWord(
          equationHTML(newSystem[i].slice(0, size), newSystem[i][size], system.variables),
          'chalk-result boxed',
        ),
    });
    const zeroWeights = range(size).filter((k) => weights[k].isZero);
    if (zeroWeights.length) {
      const plural = zeroWeights.length > 1;
      lines.push({
        classes: 'small-text',
        html: chalkWord(
          `Weight 0 on equation${plural ? 's' : ''} ${zeroWeights.map((k) => k + 1).join(' and ')}: ${plural ? 'they sit' : 'it sits'} this one out.`,
          'chalk-aside',
        ),
      });
    }
  }
  lines.push({
    classes: 'small-text',
    html: chalkWord(
      'Scaling and adding equations never changes the solution. E just writes down how much of each.',
      'chalk-takeaway',
    ),
  });
  return lines;
}

/* After a keystroke in E: update the new system, the table and the board, without rebuilding E (the student is typing in it). */
function refreshAfterEditingE() {
  const system = systemAfterSteps();
  operationView.setValues('C', Matrix.multiply(eInView(), system.augmented));
  renderOperationTable(system);
  operationBoard.write(operationBoardLines(system));
}

function stopPlaying() {
  if (equationsTab.playTimer) {
    clearInterval(equationsTab.playTimer);
    equationsTab.playTimer = null;
  }
  const button = $('#ops-play');
  if (button) button.textContent = 'Play to the end';
}

/* Apply the draft E: add it to the step list and start a fresh identity E. */
function applyDraftE() {
  const tab = equationsTab;
  if (isLookingBack() || checkDraftE().error || Matrix.isIdentity(tab.draftE)) return;
  tab.steps.push(tab.draftE.map((row) => row.slice())); // store a copy, so later typing cannot change history
  tab.viewingStep = tab.steps.length;
  tab.draftE = Matrix.identity(tab.originalA.length);
  tab.isEditing = false;
  tab.hint = '';
  if (typeof trackEvent === 'function') {
    const after = systemAfterSteps();
    const isSolved = Matrix.isIdentity(after.A);
    trackEvent(isSolved ? 'equations_solved' : 'equations_apply', {
      steps: tab.steps.length,
      preset: tab.preset || 'custom',
    });
  }
  buildEquationsTab(true);
}

/* Wire up the tab's buttons and both product views. Runs once at start-up. */
function initEquationsTab() {
  const tab = equationsTab;
  systemBoard = new Board($('#board-system'), 'by hand');
  systemBoard.afterWrite = markSystemBoard;
  operationBoard = new Board($('#board-operations'), 'by hand');
  $('#sys-preset').innerHTML =
    EQUATIONS_PRESETS.map((preset) => `<option value="${preset.id}">${preset.label}</option>`).join('') +
    '<option value="">Your own system</option>';

  /* Point at a row: move the focus there (and fly the ghosts) if it is a new row. */
  const focusOnRow = (r) => {
    if (tab.focusRow !== r) {
      tab.focusRow = r;
      const system = systemAfterSteps();
      paintEquationsFocus(system, true);
      operationBoard.write(operationBoardLines(system));
    }
  };
  /* Click a row: focus it, and replay the flying weights even if it was already in focus. */
  const clickRow = (r) => {
    if (tab.focusRow !== r) focusOnRow(r);
    else paintEquationsFocus(null, true);
  };

  systemView = new ProductView($('#sys-product'), {
    onResize() {
      flyUnknowns(false);
    },
    onPoint: (which, r) => focusOnRow(r),
    onClick: (which, r) => (tab.isEditing ? focusOnRow(r) : clickRow(r)), // no replay while typing a new system
    onInput(which, r, c, text, cell) {
      // Editing the system itself (only in "Edit the numbers" mode).
      const value = Fraction.parse(text);
      if (!value) {
        cell.classList.add('invalid');
        return;
      }
      cell.classList.remove('invalid');
      if (which === 'A') tab.originalA[r][c] = value;
      else tab.originalB[r] = value;
      tab.preset = '';
      $('#sys-preset').value = '';
      const system = systemAfterSteps();
      operationView.setValues('B', system.augmented);
      operationView.setValues('C', Matrix.multiply(eInView(), system.augmented));
      paintEquationsFocus(system, false);
      renderOperationTable(system);
      renderStatus(system);
      systemBoard.write(systemBoardLines(system));
      operationBoard.write(operationBoardLines(system));
    },
    onChange(which, r, c, text, cell) {
      if (!Fraction.parse(text)) {
        cell.value = (which === 'A' ? tab.originalA[r][c] : tab.originalB[r]).toInputText();
        cell.classList.remove('invalid');
      }
    },
  });

  operationView = new ProductView($('#ops-product'), {
    onResize() {
      if (tab.originalA) flyRowOfE(false);
    },
    onPoint: (which, r) => focusOnRow(r),
    // Clicking into the draft E to type in it should not replay the animation every time.
    onClick: (which, r) => (which === 'A' && !isLookingBack() ? focusOnRow(r) : clickRow(r)),
    onInput(which, r, c, text, cell) {
      if (which !== 'A' || isLookingBack()) return; // only E is editable, and only the draft
      const value = Fraction.parse(text);
      if (!value) {
        cell.classList.add('invalid');
        return;
      }
      cell.classList.remove('invalid');
      tab.draftE[r][c] = value;
      tab.hint = '';
      const rowChanged = tab.focusRow !== r;
      tab.focusRow = r;
      paintEquationsFocus(null, rowChanged);
      refreshAfterEditingE();
    },
    onChange(which, r, c, text, cell) {
      if (which === 'A' && !Fraction.parse(text)) {
        cell.value = tab.draftE[r][c].toInputText();
        cell.classList.remove('invalid');
      }
    },
  });

  $('#ops-table').addEventListener('mouseover', (event) => {
    const tableRow = event.target.closest('.table-row');
    if (tableRow) focusOnRow(+tableRow.dataset.row);
  });
  $('#ops-table').addEventListener('click', (event) => {
    const tableRow = event.target.closest('.table-row');
    if (tableRow) clickRow(+tableRow.dataset.row);
  });
  $('#sys-preset').addEventListener('change', (event) => {
    const preset = EQUATIONS_PRESETS.find((candidate) => candidate.id === event.target.value);
    if (preset) {
      stopPlaying();
      tab.isEditing = false;
      loadEquationsPreset(preset);
      buildEquationsTab();
    }
  });
  $('#sys-edit').addEventListener('click', () => {
    stopPlaying();
    tab.isEditing = !tab.isEditing;
    if (tab.isEditing) clearSteps(); // old steps belong to the old system
    buildEquationsTab();
  });
  // Let students tuck away the top Ax = b intro so E × [A | b] and History fit on one screen.
  const collapseButton = $('#sys-collapse');
  if (collapseButton) {
    collapseButton.addEventListener('click', () => {
      const systemSection = $('#sys-section');
      const isNowHidden = !systemSection.hidden;
      systemSection.hidden = isNowHidden;
      collapseButton.setAttribute('aria-expanded', String(!isNowHidden));
      collapseButton.innerHTML = isNowHidden
        ? 'Show A<span class="vec">x</span> = <span class="vec">b</span> intro'
        : 'Hide A<span class="vec">x</span> = <span class="vec">b</span> intro';
      if (!isNowHidden) {
        systemView.fit();
        flyUnknowns(false);
      }
    });
  }
  $('#history-undo').addEventListener('click', () => {
    stopPlaying();
    tab.steps.pop();
    tab.viewingStep = tab.steps.length;
    tab.hint = '';
    buildEquationsTab();
  });
  const goToStep = (step) => {
    stopPlaying();
    tab.viewingStep = Math.max(0, Math.min(tab.steps.length, step));
    tab.hint = '';
    buildEquationsTab();
    paintEquationsFocus(null, true);
  };
  $('#history-back').addEventListener('click', () => goToStep(tab.viewingStep - 1));
  $('#history-forward').addEventListener('click', () => goToStep(tab.viewingStep + 1));
  $('#history').addEventListener('click', (event) => {
    const button = event.target.closest('[data-step]');
    if (button) goToStep(+button.dataset.step);
  });
  $('#history-redo').addEventListener('click', () => {
    // Drop the steps after the one in view and make it the draft again.
    stopPlaying();
    tab.draftE = tab.steps[tab.viewingStep].map((row) => row.slice());
    tab.steps = tab.steps.slice(0, tab.viewingStep);
    tab.viewingStep = tab.steps.length;
    tab.hint = 'The later steps are gone. This E is the old step, ready to edit or apply again.';
    buildEquationsTab();
  });
  $('#history-start-over').addEventListener('click', () => {
    stopPlaying();
    clearSteps();
    buildEquationsTab();
  });
  $('#ops-reset-e').addEventListener('click', () => {
    stopPlaying();
    tab.draftE = Matrix.identity(tab.originalA.length);
    tab.hint = '';
    buildEquationsTab();
  });
  $('#ops-apply').addEventListener('click', () => {
    stopPlaying();
    tab.hint = '';
    applyDraftE();
  });

  /* Put the suggested E into the draft (without applying it). Returns the suggestion. */
  const fillSuggestion = () => {
    if (isLookingBack()) {
      tab.viewingStep = tab.steps.length;
      buildEquationsTab();
    }
    const system = systemAfterSteps();
    const suggestion = suggestNextStep(system.A);
    if (suggestion.step) {
      tab.draftE = operationMatrix(suggestion.step, system.size);
      tab.focusRow = suggestion.step.target;
      tab.hint = '<b>Suggested:</b> ' + suggestion.reason + ' Read its rows below, then apply it.';
      operationView.setValues('A', tab.draftE);
      operationView.setValues('C', Matrix.multiply(tab.draftE, system.augmented));
      paintEquationsFocus(system, true);
      renderOperationTable(system);
      operationBoard.write(operationBoardLines(system));
    } else {
      tab.hint = suggestion.done
        ? '<b>Nothing left to do.</b> The left block is already I.'
        : '<b>No E can finish this.</b> See the note above the table.';
      renderOperationTable(system);
    }
    return suggestion;
  };
  $('#ops-suggest').addEventListener('click', () => {
    stopPlaying();
    fillSuggestion();
  });

  /* "Play to the end": every 1.5 s, alternately suggest an E and apply it, until done or stuck. */
  $('#ops-play').addEventListener('click', () => {
    if (tab.playTimer) {
      stopPlaying(); // the button reads "Pause" while playing
      return;
    }
    if (isLookingBack()) {
      tab.viewingStep = tab.steps.length;
      buildEquationsTab();
    }
    // If the student already typed a usable E, the first tick applies it.
    let readyToApply = !Matrix.isIdentity(tab.draftE) && !checkDraftE().error;
    const tick = () => {
      if (readyToApply) {
        readyToApply = false;
        applyDraftE();
        if (!suggestNextStep(systemAfterSteps().A).step) stopPlaying();
        return;
      }
      const suggestion = fillSuggestion();
      if (!suggestion.step) {
        stopPlaying();
        return;
      }
      readyToApply = true;
    };
    tick();
    tab.playTimer = setInterval(tick, 1500);
    $('#ops-play').textContent = 'Pause';
  });

  // "Check it in Multiply": load (all the E's multiplied) × (original A) into the Multiply tab.
  $('#ops-status').addEventListener('click', (event) => {
    if (event.target.id !== 'ops-check') return;
    const system = systemAfterSteps(tab.steps.length);
    Object.assign(multiplyTab, {
      A: system.product,
      B: tab.originalA.map((row) => row.slice()),
      view: 'rows',
      display: 'numbers',
      isEditing: false,
      isPracticing: false,
      preset: '',
      note: 'This A is every E from the Equations tab multiplied together. Times the original coefficient matrix, it gives the identity.',
      focusRow: 0,
      focusColumn: 0,
      focusTerm: 0,
      pinnedEntry: null,
      hoveredEntry: null,
    });
    location.hash = '#multiply';
    showTab('multiply');
    buildMultiplyTab(false);
  });
}

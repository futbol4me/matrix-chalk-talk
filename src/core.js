/*
 * core.js — the shared toolbox every tab uses.
 *
 * build.js glues the five script files together, in this order:
 *   core.js → multiply.js → equations.js → picture.js → main.js
 * They all end up inside one <script> tag, so they share one global scope.
 * That means anything defined here (Fraction, Matrix, Board, ProductView...)
 * can be used directly by the files that come after it.
 *
 * What lives here, top to bottom:
 *   1. Tiny DOM helpers ($, $$, range)
 *   2. Fraction: exact arithmetic, so 1/3 never turns into 0.333333
 *   3. Matrix: multiply, identity, compare, convert to and from text
 *   4. Math-notation helpers (subscripts, symbols, vector arrows)
 *   5. Row operations and recognizing "special" matrices
 *   6. Chalk helpers: small functions that build the chalkboard's HTML
 *   7. Board: the chalkboard panel itself
 *   8. flyGhosts: the "numbers fly into place" animation
 *   9. ProductView: the typed  A × B = AB  row of three matrices
 */
'use strict';

/* ================================================================
 * 1. Tiny DOM helpers
 * ================================================================ */

/*
 * TRICK: `$` and `$$` are short names for the two ways of finding elements.
 * `$('#mul-cap')` returns the first match; `$$('.cell')` returns all matches
 * as a real array (so .map / .forEach / .filter all work on it).
 * The optional second argument searches inside one element instead of the
 * whole page, which keeps lookups fast and avoids matching the wrong panel.
 * jQuery made the `$` name famous; browsers' dev tools use the same names.
 */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

/*
 * range(4) → [0, 1, 2, 3]
 * TRICK: `Array.from({ length: n }, fn)` makes an array of n slots and fills
 * each one by calling fn(value, index). Here we ignore the value (it is
 * undefined, so we name it `_`) and keep the index. It replaces a
 * for-loop that pushes into an array, and it is used all over this app.
 */
const range = (count) => Array.from({ length: count }, (_, index) => index);

/* The real minus sign (U+2212). It is wider than a hyphen "-" and lines up with "+". */
const MINUS_SIGN = '−';

/* ================================================================
 * 2. Fraction: exact arithmetic
 * ================================================================
 * Computers store decimals in binary, so 0.1 + 0.2 gives 0.30000000000000004.
 * For a math class that is unacceptable: dividing a row by 3 must give
 * exactly 1/3. So every matrix entry in this app is a Fraction.
 */

/* Euclid's algorithm: the largest whole number that divides both a and b. */
function greatestCommonDivisor(a, b) {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }
  return a || 1; // gcd(0, 0) would be 0; returning 1 avoids dividing by zero below
}

class Fraction {
  /*
   * TRICK: the constructor always stores the fraction in lowest terms with a
   * positive denominator (so 2/-4 is stored as -1/2). Because every Fraction
   * has exactly one way of being stored, checking equality is just comparing
   * two pairs of numbers; no cross-multiplying needed. This "canonical form"
   * idea is worth remembering whenever a value has many spellings.
   */
  constructor(numerator, denominator = 1) {
    if (denominator < 0) {
      numerator = -numerator;
      denominator = -denominator;
    }
    const divisor = greatestCommonDivisor(numerator, denominator);
    this.numerator = numerator / divisor;
    this.denominator = denominator / divisor;
  }

  /* Accept either a Fraction or a plain number and always hand back a Fraction. */
  static from(value) {
    return value instanceof Fraction ? value : new Fraction(value, 1);
  }

  /*
   * Read what a student typed: "3", "-2", "−2", "3/4", "0.25", ".5".
   * Returns null for anything else (letters, "1/0", numbers that are too long),
   * and the callers treat null as "show a red border and wait".
   */
  static parse(text) {
    text = String(text)
      .trim()
      .replace(/−/g, '-') // accept the real minus sign as well as a hyphen
      .replace(/\s+/g, '');
    let match;
    // A whole number, up to 4 digits: "12", "-7"
    if ((match = /^(-?\d{1,4})$/.exec(text))) {
      return new Fraction(+match[1], 1);
    }
    // A fraction: "3/4", "-10/3" (a zero denominator is rejected)
    if ((match = /^(-?\d{1,4})\/(\d{1,4})$/.exec(text))) {
      return +match[2] === 0 ? null : new Fraction(+match[1], +match[2]);
    }
    // A decimal with up to 3 places: "0.25", "-.5". Turned into 25/100, which the constructor reduces to 1/4.
    if ((match = /^(-?)(\d{0,3})\.(\d{1,3})$/.exec(text))) {
      const [, sign, wholePart, decimalDigits] = match;
      const denominator = 10 ** decimalDigits.length;
      const numerator = +(wholePart || 0) * denominator + +decimalDigits;
      return new Fraction(sign ? -numerator : numerator, denominator);
    }
    return null;
  }

  // ---- arithmetic: each returns a NEW Fraction and never changes `this` ----
  plus(other) {
    other = Fraction.from(other);
    return new Fraction(
      this.numerator * other.denominator + other.numerator * this.denominator,
      this.denominator * other.denominator,
    );
  }
  minus(other) {
    other = Fraction.from(other);
    return new Fraction(
      this.numerator * other.denominator - other.numerator * this.denominator,
      this.denominator * other.denominator,
    );
  }
  times(other) {
    other = Fraction.from(other);
    return new Fraction(this.numerator * other.numerator, this.denominator * other.denominator);
  }
  dividedBy(other) {
    other = Fraction.from(other);
    return new Fraction(this.numerator * other.denominator, this.denominator * other.numerator);
  }
  negated() {
    return new Fraction(-this.numerator, this.denominator);
  }
  absoluteValue() {
    return new Fraction(Math.abs(this.numerator), this.denominator);
  }
  equals(other) {
    other = Fraction.from(other);
    return this.numerator === other.numerator && this.denominator === other.denominator;
  }

  /*
   * TRICK: `get` makes these read like properties: `value.isZero`, with no ().
   * Use a getter when the answer is a quick yes/no about the object itself.
   */
  get isZero() {
    return this.numerator === 0;
  }
  get isOne() {
    return this.numerator === 1 && this.denominator === 1;
  }
  get isNegative() {
    return this.numerator < 0;
  }

  // ---- ways to show a fraction ----
  /* An ordinary JavaScript number, only for drawing the plot (never for math). */
  toNumber() {
    return this.numerator / this.denominator;
  }
  /* Plain keyboard text for an editable input box: "-3/2". */
  toInputText() {
    return this.denominator === 1 ? '' + this.numerator : this.numerator + '/' + this.denominator;
  }
  /* The same, with a proper minus sign for display: "−3/2". */
  toDisplayText() {
    return this.toInputText().replace('-', MINUS_SIGN);
  }
  /* Display text, wrapped in parentheses when negative: "(−3)". Used when a number follows "×". */
  toDisplayTextWithParens() {
    return this.isNegative ? '(' + this.toDisplayText() + ')' : this.toDisplayText();
  }
  /* HTML that stacks a fraction vertically (numerator over denominator), as written by hand. */
  toHTML() {
    if (this.denominator === 1) return this.toDisplayText();
    const sign = this.numerator < 0 ? MINUS_SIGN : '';
    return (
      sign + `<span class="fraction"><b>${Math.abs(this.numerator)}</b><b>${this.denominator}</b></span>`
    );
  }
  /* toHTML, wrapped in parentheses when negative. */
  toHTMLWithParens() {
    return this.isNegative ? '(' + this.toHTML() + ')' : this.toHTML();
  }
}

/* ================================================================
 * 3. Matrix helpers
 * ================================================================
 * A matrix is stored as an array of rows, and each row is an array of
 * Fractions. So M[i][j] is the entry in row i, column j (both counted from 0).
 * These are plain functions grouped in one object, not a class: a matrix
 * here is just data, and anything that can read arrays can read it.
 */
const Matrix = {
  /* [[1, 2], [3, 4]] → the same shape filled with Fractions. */
  fromNumbers: (rows) => rows.map((row) => row.map(Fraction.from)),

  /* The size × size identity: 1 on the diagonal, 0 everywhere else. */
  identity: (size) => range(size).map((i) => range(size).map((j) => new Fraction(i === j ? 1 : 0))),

  /*
   * The textbook rule: entry (i, j) of AB is row i of A dotted with column j of B.
   * `inner` is the shared size: A's column count, which must equal B's row count.
   */
  multiply(A, B) {
    const inner = B.length;
    const columnsOfB = B[0].length;
    return A.map((rowOfA) =>
      range(columnsOfB).map((j) => {
        let total = new Fraction(0);
        for (let k = 0; k < inner; k++) total = total.plus(rowOfA[k].times(B[k][j]));
        return total;
      }),
    );
  },

  /* Same shape and every entry equal. */
  equal: (A, B) =>
    A.length === B.length &&
    A[0].length === B[0].length &&
    A.every((row, i) => row.every((value, j) => value.equals(B[i][j]))),

  isIdentity: (A) => A.length === A[0].length && Matrix.equal(A, Matrix.identity(A.length)),

  /* To and from plain strings, used when saving and restoring the page state. */
  toStrings: (A) => A.map((row) => row.map((value) => value.toInputText())),
  fromStrings: (rows) => rows.map((row) => row.map((text) => Fraction.parse(text) || new Fraction(0))),
};

/*
 * Determinant, by expanding along the first row (cofactor expansion).
 * TRICK: this is recursion. A 3 × 3 determinant is built from three 2 × 2
 * determinants, each of which this same function computes. The 1 × 1 and
 * 2 × 2 cases stop the recursion. Fine for the small matrices here; big
 * matrices need a faster method because the work grows like n!.
 */
function determinant(M) {
  if (M.length === 1) return M[0][0];
  if (M.length === 2) return M[0][0].times(M[1][1]).minus(M[0][1].times(M[1][0]));
  let total = new Fraction(0);
  for (let j = 0; j < M.length; j++) {
    // The minor: M without row 0 and without column j.
    const minor = M.slice(1).map((row) => row.filter((_, column) => column !== j));
    const term = M[0][j].times(determinant(minor));
    total = j % 2 ? total.minus(term) : total.plus(term); // signs alternate + − + ...
  }
  return total;
}

/* ================================================================
 * 4. Math-notation helpers
 * ================================================================ */
const SUBSCRIPT_DIGITS = '₀₁₂₃₄₅₆₇₈₉';

/* A vector's name with an arrow drawn over it (by the .vec CSS class), so the vector x is never confused with the number x. */
const vectorName = (letter) => `<span class="vec">${letter}</span>`;

/* 12 → "₁₂" */
const subscript = (number) =>
  String(number)
    .split('')
    .map((digit) => SUBSCRIPT_DIGITS[+digit])
    .join('');

/* A symbolic entry such as "a₂₃". Rows and columns are stored from 0 but written from 1. */
const symbolText = (letter, row, column) => letter + SUBSCRIPT_DIGITS[row + 1] + SUBSCRIPT_DIGITS[column + 1];
/* The same entry as HTML, for the chalkboard: a<sub>23</sub>. */
const symbolHTML = (letter, row, column) => `${letter}<sub>${row + 1}${column + 1}</sub>`;

/* "New numbers" picks entries from this list. Repeats make 1 and 2 more likely, and the range keeps mental arithmetic easy. */
const RANDOM_ENTRY_CHOICES = [-2, -1, 0, 1, 1, 2, 2, 3, 4];
const randomEntry = () =>
  new Fraction(RANDOM_ENTRY_CHOICES[Math.floor(Math.random() * RANDOM_ENTRY_CHOICES.length)]);

/* ================================================================
 * 5. Row operations and special matrices
 * ================================================================
 * A row operation is described by a small object:
 *   { type: 'add',   target, source, factor }  row `target` += factor × row `source`
 *   { type: 'scale', target, factor }          row `target` ×= factor
 *   { type: 'swap',  target, source }          rows `target` and `source` trade places
 * Rows are numbered from 0 in the code and from 1 on screen.
 */

/* The matrix that performs a row operation when multiplied on the left: the identity with one change. */
function operationMatrix(operation, size) {
  const E = Matrix.identity(size);
  if (operation.type === 'add') {
    E[operation.target][operation.source] = operation.factor;
  } else if (operation.type === 'scale') {
    E[operation.target][operation.target] = operation.factor;
  } else {
    // swap: exchange two rows of the identity
    const saved = E[operation.target];
    E[operation.target] = E[operation.source];
    E[operation.source] = saved;
  }
  return E;
}

/*
 * HTML for the operation the way a teacher writes it: "R₂ → R₂ − 2R₁".
 * `letter` is 'R' for rows; Multiply passes 'C' for column operations.
 */
function rowOperationLabel(operation, letter = 'R') {
  const name = (index) => `${letter}<sub>${index + 1}</sub>`;
  const { type, target, source, factor } = operation;
  if (type === 'swap') return `${name(target)} ↔ ${name(source)}`;
  if (type === 'scale') {
    let multiplier;
    if (factor.equals(-1))
      multiplier = MINUS_SIGN; // write "−R₁", not "−1R₁"
    else if (factor.denominator === 1) multiplier = factor.toDisplayText();
    else multiplier = '(' + factor.toHTML() + ')';
    return `${name(target)} → ${multiplier}${name(target)}`;
  }
  // add: the sign goes between the two rows, and a factor of 1 is not written
  const size = factor.absoluteValue();
  let multiplier;
  if (size.isOne) multiplier = '';
  else if (size.denominator === 1) multiplier = size.toDisplayText();
  else multiplier = '(' + size.toHTML() + ')';
  const sign = factor.isNegative ? MINUS_SIGN : '+';
  return `${name(target)} → ${name(target)} ${sign} ${multiplier}${name(source)}`;
}

/*
 * Look at a square matrix and say what kind of "special" matrix it is, if any:
 *   { kind: 'identity' }
 *   { kind: 'swap', target, source }      identity with two rows swapped
 *   { kind: 'permutation' }               identity with rows reordered some other way
 *   { kind: 'scale', target, factor }     identity with one diagonal entry changed
 *   { kind: 'diagonal' }                  zeros off the diagonal, several entries changed
 *   { kind: 'add', target, source, factor } identity plus one off-diagonal entry
 * Returns null for anything else. Multiply uses this to explain a product
 * ("A on the left swaps rows 1 and 2"); Equations uses it to name each step.
 */
function recognizeSpecialMatrix(M) {
  const size = M.length;
  if (size !== M[0].length || size < 2) return null;
  if (Matrix.isIdentity(M)) return { kind: 'identity' };

  // Permutation check: every row has exactly one 1 and zeros elsewhere, each in a different column.
  const columnOfOne = [];
  let isPermutation = true;
  for (let i = 0; i < size && isPermutation; i++) {
    const ones = range(size).filter((j) => M[i][j].isOne);
    const zeros = range(size).filter((j) => M[i][j].isZero);
    if (ones.length === 1 && zeros.length === size - 1) columnOfOne.push(ones[0]);
    else isPermutation = false;
  }
  // TRICK: a Set drops duplicates, so "Set size equals size" means no two rows chose the same column.
  if (isPermutation && new Set(columnOfOne).size === size) {
    const movedRows = range(size).filter((i) => columnOfOne[i] !== i);
    return movedRows.length === 2
      ? { kind: 'swap', target: movedRows[0], source: movedRows[1] }
      : { kind: 'permutation' };
  }

  const offDiagonalNonzeros = [];
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < size; j++) {
      if (i !== j && !M[i][j].isZero) offDiagonalNonzeros.push([i, j]);
    }
  }
  const diagonal = range(size).map((i) => M[i][i]);
  if (offDiagonalNonzeros.length === 0) {
    const changed = range(size).filter((i) => !diagonal[i].isOne);
    const onlyOneChanged = changed.length === 1 && !diagonal[changed[0]].isZero;
    return onlyOneChanged
      ? { kind: 'scale', target: changed[0], factor: diagonal[changed[0]] }
      : { kind: 'diagonal' };
  }
  if (offDiagonalNonzeros.length === 1 && diagonal.every((entry) => entry.isOne)) {
    const [target, source] = offDiagonalNonzeros[0];
    return { kind: 'add', target, source, factor: M[target][source] };
  }
  return null;
}

/*
 * One signed term of an equation, e.g. "− 4y" or "+ x".
 * isFirst: the first term drops a leading "+" and hugs its minus sign ("−4y").
 * keepOne: write "1x" instead of "x" (not used by default).
 */
function equationTermHTML(coefficient, variable, isFirst, keepOne) {
  const size = coefficient.absoluteValue();
  let number;
  if (size.isOne && !keepOne) number = '';
  else if (size.denominator === 1) number = size.toDisplayText();
  else number = size.toHTML();
  let sign;
  if (isFirst) sign = coefficient.isNegative ? MINUS_SIGN : '';
  else sign = coefficient.isNegative ? MINUS_SIGN + ' ' : '+ ';
  return sign + number + variable;
}

/*
 * A whole equation, written the way people write it: "2x − y = 7".
 * Terms with a zero coefficient are left out. `wrapTerm(k, html)` lets the
 * caller wrap each term, for example to color it by its column.
 */
function equationHTML(coefficients, rightSide, variables, wrapTerm = (k, html) => html) {
  const nonzero = range(coefficients.length).filter((k) => !coefficients[k].isZero);
  const leftSide = nonzero.length
    ? nonzero
        .map((k, position) => wrapTerm(k, equationTermHTML(coefficients[k], variables[k], position === 0)))
        .join(' ')
    : '0';
  return leftSide + ' = ' + rightSide.toHTML();
}

/* ================================================================
 * 6. Chalk helpers: build the chalkboard's HTML
 * ================================================================
 * The board is written as HTML strings. These helpers keep that readable.
 * Chalk color classes (defined in style.css):
 *   chalk-k1 … chalk-k4  the color of summation index k (matches --k1 … --k4 on the page)
 *   chalk-result         yellow: the answer
 *   chalk-aside          grey: a side remark ("is A times column 2 of B:")
 *   chalk-takeaway       green: the lesson of the line
 *   chalk-operation      blue: a row or column operation
 *   boxed / underlined   hand-drawn box or underline around the word
 */

/* One chalk word: never broken across lines. */
const chalkWord = (html, classes = '') => `<span class="chalk-word ${classes}">${html}</span>`;
/* Several words that must stay together on one line (a term and its sign). */
const chalkGroup = (html) => `<span class="chalk-group">${html}</span>`;
/*
 * Terms joined by "+". Each term is grouped with the "+" in front of it so a
 * line break never leaves a "+" dangling. `lead` goes in front of the first
 * term (usually an "=" sign).
 */
const chalkSum = (terms, lead = '') =>
  terms.map((term, k) => chalkGroup((k ? chalkWord('+') : lead) + term)).join('');

/*
 * A hand-drawn bracketed matrix.
 *   rows          array of rows of HTML strings
 *   classes       classes for the whole matrix (usually a chalk color)
 *   cellClassFor  optional function (row, column) → class for one entry
 *   highlightMode how this matrix lights up when the viewer points at an entry of the result:
 *                 'row' (light the pointed row), 'col' (the column), 'entry' (one cell), or ''.
 * Each entry carries data-row / data-col so the highlight code can find it later.
 */
function chalkMatrix(rows, classes = '', cellClassFor, highlightMode = '') {
  const columnCount = rows[0].length;
  const highlightAttribute = highlightMode ? ` data-highlight="${highlightMode}"` : '';
  const cells = rows
    .map((row, i) =>
      row
        .map((html, j) => {
          const cellClass = cellClassFor ? cellClassFor(i, j) : '';
          return `<span data-row="${i}" data-col="${j}" class="${cellClass}">${html}</span>`;
        })
        .join(''),
    )
    .join('');
  return (
    `<span class="chalk-word chalk-matrix ${classes}"${highlightAttribute}>` +
    `<span class="chalk-matrix-grid" style="grid-template-columns:repeat(${columnCount},auto)">` +
    cells +
    '</span></span>'
  );
}
/* A column vector and a row vector are just one-column and one-row matrices. */
const chalkColumn = (values, classes, cellClassFor, highlightMode) =>
  chalkMatrix(
    values.map((value) => [value]),
    classes,
    cellClassFor,
    highlightMode,
  );
const chalkRow = (values, classes, cellClassFor, highlightMode) =>
  chalkMatrix([values], classes, cellClassFor, highlightMode);

/* ================================================================
 * 7. Board: the chalkboard panel
 * ================================================================
 * A board shows a list of lines. Each line is a plain object:
 *   { html, classes, attribute }
 *     html       what to write (built with the chalk helpers above)
 *     classes    optional: 'small-text', 'indented', ...
 *     attribute  optional single attribute such as 'data-equation="2"'
 * The tab code builds the full list of lines and calls board.write(lines).
 */
class Board {
  constructor(container, title, options = {}) {
    this.container = container;
    this.afterWrite = null; // optional function, called after every write (used to re-apply highlights)
    this.lines = [];
    this.oneLineAtATime = false;
    this.shownCount = 0; // in one-line-at-a-time mode, how many lines are visible

    const stepButtons =
      options.steps === false
        ? ''
        : '<button type="button" data-action="step" aria-pressed="false">One line at a time</button>' +
          '<button type="button" data-action="next" hidden>Next line</button>';
    container.innerHTML =
      `<div class="board-head"><span class="board-title">${title}</span>` +
      `<div class="board-controls">${stepButtons}</div></div>` +
      '<div class="board-body"></div>';
    this.body = $('.board-body', container);

    /*
     * TRICK: event delegation. Instead of one listener per button, one listener
     * sits on the whole board. `event.target.closest('button[data-action]')`
     * walks up from whatever was clicked to the nearest such button. This also
     * works for buttons created later, after the listener was added.
     */
    container.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      if (button.dataset.action === 'step') {
        this.oneLineAtATime = !this.oneLineAtATime;
        button.setAttribute('aria-pressed', this.oneLineAtATime);
        $('[data-action=next]', container).hidden = !this.oneLineAtATime;
        this.shownCount = this.oneLineAtATime ? 1 : this.lines.length;
      } else if (this.shownCount < this.lines.length) {
        this.shownCount++;
      }
      this.revealLines();
    });
  }

  /* A string that is the same for two lines exactly when they would look the same. */
  static lineKey(line) {
    return (line.classes || '') + '|' + (line.attribute || '') + '|' + line.html;
  }

  static makeLineElement(line) {
    const element = document.createElement('div');
    element.className = 'board-line ' + (line.classes || '');
    const match = line.attribute && /^([\w-]+)="([^"]*)"$/.exec(line.attribute);
    if (match) element.setAttribute(match[1], match[2]);
    element.innerHTML = line.html;
    return element;
  }

  /*
   * Show a new list of lines.
   * TRICK: only lines whose content changed are replaced. Unchanged lines stay
   * the very same DOM elements, so a highlight sliding from one entry to the
   * next can animate smoothly instead of the whole board flashing. Frameworks
   * like React do the same thing on a larger scale ("diffing").
   */
  write(lines) {
    const oldLines = this.lines;
    const elements = this.body.children;
    if (oldLines.length === lines.length && elements.length === lines.length) {
      lines.forEach((line, i) => {
        if (Board.lineKey(line) !== Board.lineKey(oldLines[i])) {
          this.body.replaceChild(Board.makeLineElement(line), elements[i]);
        }
      });
    } else {
      this.body.replaceChildren(...lines.map(Board.makeLineElement));
    }
    this.lines = lines;
    this.shownCount = this.oneLineAtATime
      ? Math.max(1, Math.min(this.shownCount, lines.length))
      : lines.length;
    this.revealLines();
    if (this.afterWrite) this.afterWrite();
  }

  /* Hide the lines past shownCount (they keep their space, so nothing jumps). */
  revealLines() {
    Array.from(this.body.children).forEach((element, i) =>
      element.classList.toggle('hidden-line', i >= this.shownCount),
    );
    const nextButton = $('[data-action=next]', this.container);
    if (nextButton) nextButton.disabled = this.shownCount >= this.lines.length;
  }
}

/* ================================================================
 * 8. flyGhosts: the "weights fly into place" animation
 * ================================================================
 * A "ghost" is a floating copy of a number. It starts on top of a source
 * cell and slides to a target, so students see where each weight goes.
 *
 * flyGhosts(host, items, animate, options)
 *   host     the element the ghosts are drawn inside (position: relative)
 *   items    one object per ghost:
 *              from        the cell the number comes from
 *              to          the cell it lands at or beside
 *              text        what the ghost shows ("×2", "+ (−1) ×")
 *              colorClass  'k1' … 'k4', the summation-index color
 *              placement   where to land:
 *                'right' / 'left'  squeeze into the target cell beside its own number
 *                'gutter'          right-aligned at x = gutterX, level with the target
 *                anything else     centered on the target column at y = landingY
 *              gutterX, landingY, fontSize (for the non-squeeze placements)
 *   animate  true: slide from the source. false: appear in place at once.
 *   options.plus  draw a small "+" between consecutive ghosts.
 */

/* Nothing flies until the viewer first points at a panel or presses a key: see armFlying in main.js. */
let flyingEnabled = false;

function flyGhosts(host, items, animate, options = {}) {
  // Remove the previous ghosts and undo the room we made inside squeezed cells.
  $$('.ghost, .ghost-plus', host).forEach((ghost) => ghost.remove());
  $$('.has-ghost', host).forEach((cell) => {
    cell.classList.remove('has-ghost');
    cell.style.paddingRight = cell.style.paddingLeft = cell.style.fontSize = '';
  });
  if (!flyingEnabled) return;
  items = items.filter((item) => item.from && item.to);
  if (!items.length || !host.offsetWidth) return; // offsetWidth is 0 while the tab is hidden

  // Respect the "reduce motion" accessibility setting: ghosts still appear, but do not slide.
  const prefersStill =
    !animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // Pass 1: create each ghost and, for squeeze placements, make room inside the target cell.
  items.forEach((item) => {
    item.placement = item.placement || 'right';
    const ghost = document.createElement('span');
    ghost.className = 'ghost ' + (item.colorClass || '');
    ghost.textContent = item.text;
    ghost.setAttribute('aria-hidden', 'true'); // screen readers already hear the real numbers
    host.appendChild(ghost);
    item.ghost = ghost;

    if (item.placement === 'right' || item.placement === 'left') {
      const cellWidth = item.to.getBoundingClientRect().width;
      const ownText = (item.to.value !== undefined ? item.to.value : item.to.textContent) || '';
      // Shrink both the cell's number and the ghost so the two fit side by side.
      const fontSize = Math.max(
        8,
        Math.min(cellWidth * 0.38, (cellWidth * 1.7) / (ownText.length + item.text.length)),
      );
      ghost.style.fontSize = fontSize + 'px';
      item.ghostWidth = ghost.offsetWidth;
      item.ownTextWidth = ownText.length * fontSize * 0.57; // rough width of the cell's own number
      item.padding = item.ghostWidth + 4;
      item.to.classList.add('has-ghost');
      item.to.style.fontSize = fontSize + 'px';
      item.to.style[item.placement === 'right' ? 'paddingRight' : 'paddingLeft'] = item.padding + 'px';
    } else {
      ghost.style.fontSize = (item.fontSize || 14) + 'px';
      item.ghostWidth = ghost.offsetWidth;
    }
  });

  // Positions come from getBoundingClientRect (relative to the window); make them relative to host.
  const hostBox = host.getBoundingClientRect();
  const transformAt = (x, y, align) =>
    `translate(${x - hostBox.left}px,${y - hostBox.top}px) ` +
    `translate(${align === 'right' ? '-100%' : '-50%'},-50%)`;

  // Pass 2: work out where each ghost lands, then move it there.
  items.forEach((item, index) => {
    const fromBox = item.from.getBoundingClientRect();
    const toBox = item.to.getBoundingClientRect();
    let x;
    let y = toBox.top + toBox.height / 2;
    let align = 'center';
    if (item.placement === 'right') {
      x = Math.min(
        toBox.right - item.ghostWidth / 2 - 2,
        toBox.left + (toBox.width - item.padding) / 2 + item.ownTextWidth / 2 + 3 + item.ghostWidth / 2,
      );
    } else if (item.placement === 'left') {
      x = Math.max(
        toBox.left + item.ghostWidth / 2 + 2,
        toBox.left +
          item.padding +
          (toBox.width - item.padding) / 2 -
          item.ownTextWidth / 2 -
          3 -
          item.ghostWidth / 2,
      );
    } else if (item.placement === 'gutter') {
      x = item.gutterX;
      align = 'right';
    } else {
      x = toBox.left + toBox.width / 2;
      y = item.landingY;
    }
    item.x = x;
    item.y = y;
    const destination = transformAt(x, y, align);

    if (prefersStill) {
      item.ghost.style.transform = destination;
    } else {
      // Start on top of the source cell...
      item.ghost.style.transform = transformAt(
        fromBox.left + fromBox.width / 2,
        fromBox.top + fromBox.height / 2,
        'center',
      );
      /*
       * TRICK: reading offsetWidth forces the browser to lay the page out right
       * now, so it "sees" the start position. Without this line the browser
       * would batch both transform changes together and the ghost would just
       * appear at the end, with no slide. `void` says "we only want the side
       * effect, not the value".
       */
      void item.ghost.offsetWidth;
      // ...then slide to the destination. Each ghost leaves 130 ms after the previous one.
      item.ghost.style.transition = `transform .84s cubic-bezier(.4,.1,.25,1) ${index * 130}ms`;
      item.ghost.style.transform = destination;
    }
  });

  if (options.plus) {
    items.slice(0, -1).forEach((item, k) => {
      const box = item.to.getBoundingClientRect();
      const nextBox = items[k + 1].to.getBoundingClientRect();
      // Ghosts stacked vertically get the "+" between them vertically, otherwise horizontally.
      const stackedVertically = Math.abs(nextBox.top - box.top) > Math.abs(nextBox.left - box.left);
      const plusX = stackedVertically ? box.left + box.width / 2 : (box.right + nextBox.left) / 2;
      const plusY = stackedVertically ? (box.bottom + nextBox.top) / 2 : item.y;
      const plus = document.createElement('span');
      plus.className = 'ghost-plus' + (prefersStill ? '' : ' fade-in');
      plus.textContent = '+';
      plus.setAttribute('aria-hidden', 'true');
      plus.style.transform = transformAt(plusX, plusY, 'center');
      host.appendChild(plus);
    });
  }
}

/* The on-screen box (brackets included) of matrix 'A', 'B' or 'C' inside a ProductView. */
const matrixBox = (host, which) => {
  const grid = $(`.matrix-grid[data-matrix="${which}"]`, host);
  return grid ? grid.parentElement.getBoundingClientRect() : null;
};

/* ================================================================
 * 9. ProductView: the typed row  A × B = C
 * ================================================================
 * Every tab shows at least one row of three bracketed matrices. In Multiply
 * they are A × B = AB; in Equations they are A × x = b and E × [A | b] = new
 * system; in Picture, A × x = Ax. ProductView draws that row, sizes the
 * cells to fit the screen, paints the focus highlights, and reports what the
 * viewer points at, clicks or types, to the tab's own code.
 *
 * Inside the code the three matrices are always called 'A', 'B' and 'C'
 * (left, right, result), whatever the tab calls them on screen.
 */
class ProductView {
  /*
   * handlers: functions the tab supplies, all optional:
   *   onPoint(matrix, row, col)        pointer moved onto a cell (or a cell got keyboard focus)
   *   onLeave()                        pointer left the whole row
   *   onClick(matrix, row, col)
   *   onInput(matrix, row, col, text, cell)    every keystroke in an editable cell
   *   onChange(matrix, row, col, text, cell)   the cell lost focus after editing
   *   onResize()                       cell size changed (ghost positions need redoing)
   */
  constructor(host, handlers = {}) {
    this.host = host;
    this.handlers = handlers;
    this.spec = null;

    // Event delegation again: one listener per event type for every cell, now and later.
    const cellOf = (event) => {
      const cell = event.target.closest('.cell');
      return cell && host.contains(cell) ? cell : null;
    };
    /*
     * TRICK: data-* attributes are how the page and the code talk. Each cell
     * was written with data-matrix="B" data-row="1" data-col="2", and here we
     * read them back with cell.dataset.matrix / .row / .col. The `+` in front
     * turns the text "1" into the number 1.
     */
    const report = (handlerName, event, extra) => {
      const cell = cellOf(event);
      const handler = handlers[handlerName];
      if (cell && handler) handler(cell.dataset.matrix, +cell.dataset.row, +cell.dataset.col, ...extra(cell));
    };
    const nothingExtra = () => [];
    const textAndCell = (cell) => [cell.value, cell];
    host.addEventListener('mouseover', (event) => report('onPoint', event, nothingExtra));
    host.addEventListener('focusin', (event) => report('onPoint', event, nothingExtra));
    host.addEventListener('mouseleave', () => handlers.onLeave && handlers.onLeave());
    host.addEventListener('click', (event) => report('onClick', event, nothingExtra));
    host.addEventListener('input', (event) => report('onInput', event, textAndCell));
    host.addEventListener('change', (event) => report('onChange', event, textAndCell));

    /* TRICK: a ResizeObserver calls us whenever the container changes width (window resize, rotating a phone, the board column appearing), which window 'resize' events alone would miss. */
    if (window.ResizeObserver) new ResizeObserver(() => this.fit()).observe(host.parentElement);
  }

  /* Long numbers get a smaller font so they still fit their square cell. */
  static sizeClass(text) {
    if (text.length > 5) return ' tiny-text';
    if (text.length > 3) return ' small-text';
    return '';
  }

  /*
   * Draw the three matrices from a "spec" object:
   *   A, B, C            the matrices (arrays of rows of Fractions)
   *   display            'numbers' or 'symbols' (a₁₁, b₁₂ ... instead of values)
   *   symbolLetters      letters for symbols mode, e.g. ['a', 'b', 'c']
   *   titles             [[big, small], ...] heading for each matrix, e.g. ['A', '3 × 3']
   *   names              spoken names for screen readers (default 'A', 'B', 'AB')
   *   cellText           optional { A: (row, col) → text, ... } to override what a matrix shows
   *   editA, editB, editC    which matrices the student may type into
   *   practice, answers  practice mode: C becomes empty boxes; answers holds what was typed so far
   *   gap, gapNarrow, maxCell   spacing and the largest cell size, in pixels
   *   gutterBeforeB      reserve this many pixels left of B for flying labels
   *   roomBelow          reserve space under the row for flying labels
   *   dividerAfterColumn e.g. { B: 3 } draws the vertical bar of an augmented matrix [A | b]
   */
  build(spec) {
    this.spec = spec;
    const usesSymbols = spec.display === 'symbols';
    const names = spec.names || ['A', 'B', 'AB'];

    const matrixHTML = (which, M, index) => {
      const rowCount = M.length;
      const columnCount = M[0].length;
      const customText = spec.cellText && spec.cellText[which];
      let cells = '';
      for (let r = 0; r < rowCount; r++) {
        for (let c = 0; c < columnCount; c++) {
          /*
           * The summation index k of this cell, which picks its color:
           * in A it is the column, in B it is the row. (Entry (i, j) of AB adds
           * up A[i][k] × B[k][j] over k, so matching colors multiply together.)
           */
          const k = which === 'A' ? c : which === 'B' ? r : -1;
          let text;
          if (customText) text = customText(r, c);
          else if (usesSymbols) text = symbolText(spec.symbolLetters[index], r, c);
          else text = M[r][c].toDisplayText();
          const position = `grid-area:${r + 1}/${c + 1}`;
          const label = `${names[index]}, row ${r + 1}, column ${c + 1}`;
          const data = `data-matrix="${which}" data-row="${r}" data-col="${c}"`;

          if (which !== 'C' || spec.editC) {
            // An <input> for A and B (and C when editable). Read-only inputs still get keyboard focus styling.
            const editable =
              (which === 'A' ? spec.editA : which === 'B' ? spec.editB : spec.editC) &&
              !usesSymbols &&
              !customText;
            const color = which === 'C' ? '' : `;--cell-color:var(--k${k + 1})`;
            cells +=
              `<input class="cell${which === 'C' ? ' result' : ''}${ProductView.sizeClass(text)}" ${data} ` +
              `style="${position}${color}" value="${editable ? M[r][c].toInputText() : text}" ` +
              `${editable ? '' : 'readonly tabindex="-1"'} aria-label="${label}" ` +
              'autocomplete="off" autocapitalize="off" spellcheck="false">';
          } else if (spec.practice) {
            // Practice mode: an empty box for the student's answer, locked once it is right.
            const typed = (spec.answers && spec.answers[r + ',' + c]) || '';
            const parsed = Fraction.parse(typed);
            const isCorrect = parsed && parsed.equals(M[r][c]);
            cells +=
              `<input class="cell result answer-box${isCorrect ? ' correct' : ''}" ${data} ` +
              `style="${position}" value="${typed.replace(/"/g, '')}" ${isCorrect ? 'readonly' : ''} ` +
              `aria-label="${label}, your answer" autocomplete="off" inputmode="text" spellcheck="false">`;
          } else {
            cells += `<div class="cell result${ProductView.sizeClass(text)}" ${data} style="${position}" aria-label="${label}">${text}</div>`;
          }
        }
      }
      const [bigTitle, smallTitle] = spec.titles[index];
      const divider = spec.dividerAfterColumn && spec.dividerAfterColumn[which];
      if (divider != null) {
        cells += `<i class="augment-bar" style="grid-area:1/${divider + 1}/${rowCount + 1}/${divider + 2}"></i>`;
      }
      return (
        `<div class="matrix-block" data-matrix="${which}">` +
        `<div class="matrix-title"><b>${bigTitle}</b><span>${smallTitle}</span></div>` +
        '<div class="matrix-brackets">' +
        `<div class="matrix-grid" data-matrix="${which}" style="--columns:${columnCount};--rows:${rowCount}">${cells}</div>` +
        '</div></div>'
      );
    };

    /* TRICK: CSS custom properties (--rows, --gutter...) set from JavaScript. The stylesheet does the layout math with calc(); the code only supplies the numbers. */
    const tallest = Math.max(spec.A.length, spec.B.length);
    this.host.style.setProperty('--rows', tallest);
    this.host.classList.toggle('gutter-before-b', !!spec.gutterBeforeB);
    this.host.classList.toggle('room-below', !!spec.roomBelow);
    this.host.style.setProperty('--gutter', (spec.gutterBeforeB || 0) + 'px');
    this.host.innerHTML =
      matrixHTML('A', spec.A, 0) +
      '<div class="operator" aria-hidden="true">×</div>' +
      matrixHTML('B', spec.B, 1) +
      '<div class="operator" aria-hidden="true">=</div>' +
      matrixHTML('C', spec.C, 2);
    this.fit();
  }

  /* Choose a cell size so all three matrices fit the available width. */
  fit() {
    const spec = this.spec;
    if (!spec) return;
    const availableWidth = this.host.parentElement.clientWidth;
    if (!availableWidth) return; // hidden tab: try again when it is shown
    const totalColumns = spec.A[0].length + spec.B[0].length + spec.C[0].length;
    const isNarrow = availableWidth < 540;
    const gap = isNarrow ? spec.gapNarrow || 3 : spec.gap || 6;
    const operatorGap = isNarrow ? 3 : 10;
    // Everything that is not a cell: gaps between cells, bracket padding, the × and = signs.
    let fixedWidth = isNarrow
      ? (totalColumns - 3) * gap + 3 * 14 + 2 * 11 + 4 * operatorGap + 6
      : (totalColumns - 3) * gap + 3 * 24 + 2 * 14 + 4 * operatorGap + 8;
    fixedWidth += (spec.gutterBeforeB || 0) + (spec.gutterBeforeB && isNarrow ? 16 : 0);
    const minCell = isNarrow && totalColumns >= 9 ? 18 : 22;
    const cellSize = Math.max(
      minCell,
      Math.min(spec.maxCell || 46, Math.floor((availableWidth - fixedWidth) / totalColumns)),
    );
    this.host.classList.toggle('narrow', isNarrow);
    this.host.style.setProperty('--cell', cellSize + 'px');
    this.host.style.setProperty('--gap', gap + 'px');
    this.host.style.setProperty('--operator-gap', operatorGap + 'px');
    /*
     * TRICK: remember the last layout as a short "signature" string and only
     * tell the tab when it changes. A ResizeObserver can fire many times a
     * second; this keeps the ghosts from being rebuilt when nothing moved.
     */
    const signature = cellSize + '/' + gap + '/' + isNarrow;
    if (signature !== this.lastSignature) {
      this.lastSignature = signature;
      if (this.handlers.onResize) this.handlers.onResize();
    }
  }

  /*
   * Change the numbers shown in one matrix without rebuilding the row.
   * skipCell: the input the student is typing into, so we do not overwrite it mid-word.
   */
  setValues(which, M, skipCell) {
    const spec = this.spec;
    const index = which === 'A' ? 0 : which === 'B' ? 1 : 2;
    spec[which] = M;
    $$(`.cell[data-matrix="${which}"]`, this.host).forEach((cell) => {
      if (cell === skipCell || cell.classList.contains('answer-box')) return;
      const r = +cell.dataset.row;
      const c = +cell.dataset.col;
      const value = M[r][c];
      let text;
      if (spec.cellText && spec.cellText[which]) text = spec.cellText[which](r, c);
      else if (spec.display === 'symbols') text = symbolText(spec.symbolLetters[index], r, c);
      else text = value.toDisplayText();
      if (cell.tagName === 'INPUT') cell.value = cell.readOnly ? text : value.toInputText();
      else cell.textContent = text;
      cell.classList.remove('small-text', 'tiny-text', 'invalid');
      const sizeClass = ProductView.sizeClass(text).trim();
      if (sizeClass) cell.classList.add(sizeClass);
    });
  }

  /*
   * Highlight what is in focus. `focus` is:
   *   view    'columns'    one column of C is A times one column of B
   *           'rows'       one row of C is one row of A times B
   *           'pieces'     C as a sum of (column k of A) × (row k of B)
   *           'dotProduct' one entry: one row of A against one column of B
   *   row, column, term   which row / column / k is in focus
   *   entry   [row, col] of C being pointed at, or null
   * Cells get classes: 'focused' (strong tint), 'ingredient' (light tint),
   * 'dimmed', and 'pointed' (the lifted cells of the pointed entry). Rings are
   * drawn around whole rows or columns.
   */
  paint(focus) {
    $$('.focus-ring', this.host).forEach((ring) => ring.remove());
    const { view, row, column, term, entry } = focus;
    for (const cell of $$('.cell', this.host)) {
      const which = cell.dataset.matrix;
      const r = +cell.dataset.row;
      const c = +cell.dataset.col;
      let isFocused = false;
      let isIngredient = false;
      let isDimmed = false;
      if (which === 'A') {
        if (view === 'columns') isIngredient = true;
        else if (view === 'pieces') {
          isFocused = c === term;
          isDimmed = !isFocused;
        } else isFocused = r === row;
      } else if (which === 'B') {
        if (view === 'rows') isIngredient = true;
        else if (view === 'pieces') {
          isFocused = r === term;
          isDimmed = !isFocused;
        } else isFocused = c === column;
      } else {
        if (view === 'columns') isFocused = c === column;
        else if (view === 'rows') isFocused = r === row;
        else if (view === 'dotProduct') isFocused = r === row && c === column;
        else isIngredient = true;
      }
      const isPointed =
        !!entry &&
        ((which === 'A' && r === entry[0]) ||
          (which === 'B' && c === entry[1]) ||
          (which === 'C' && r === entry[0] && c === entry[1]));
      cell.classList.toggle('focused', isFocused);
      cell.classList.toggle('ingredient', isIngredient);
      cell.classList.toggle('dimmed', isDimmed);
      cell.classList.toggle('pointed', isPointed);
    }

    const spec = this.spec;
    const rowsOfA = spec.A.length;
    const inner = spec.B.length;
    const columnsOfB = spec.B[0].length;
    /* A ring is an <i> placed on the grid over a rectangle of cells, from (row1, col1) to (row2, col2). */
    const drawRing = (which, row1, col1, row2, col2, color, isThin) => {
      const ring = document.createElement('i');
      ring.className = 'focus-ring' + (isThin ? ' thin' : '');
      ring.style.gridArea = `${row1 + 1}/${col1 + 1}/${row2 + 2}/${col2 + 2}`;
      ring.style.setProperty('--ring-color', color);
      $(`.matrix-grid[data-matrix="${which}"]`, this.host).appendChild(ring);
    };
    const termColor = (k) => `var(--k${k + 1})`;
    if (view === 'columns') {
      range(inner).forEach((k) => drawRing('A', 0, k, rowsOfA - 1, k, termColor(k), true));
      drawRing('B', 0, column, inner - 1, column, 'var(--res)');
      drawRing('C', 0, column, rowsOfA - 1, column, 'var(--res)');
    } else if (view === 'rows') {
      range(inner).forEach((k) => drawRing('B', k, 0, k, columnsOfB - 1, termColor(k), true));
      drawRing('A', row, 0, row, inner - 1, 'var(--res)');
      drawRing('C', row, 0, row, columnsOfB - 1, 'var(--res)');
    } else if (view === 'dotProduct') {
      drawRing('A', row, 0, row, inner - 1, 'var(--ink)');
      drawRing('B', 0, column, inner - 1, column, 'var(--ink)');
      drawRing('C', row, column, row, column, 'var(--res)');
    } else {
      drawRing('A', 0, term, rowsOfA - 1, term, termColor(term));
      drawRing('B', term, 0, term, columnsOfB - 1, termColor(term));
    }
  }
}

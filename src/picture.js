/*
 * picture.js — the Picture tab: Ax drawn as a walk along A's columns.
 *
 * A is 2 × 2, so its two columns are arrows in the plane. Ax means
 * "go x₁ of column 1, then x₂ of column 2"; the plot draws that walk
 * tip to tail and where it ends. The student can drag the column tips,
 * slide the weights, type into the matrices, or pick a preset.
 *
 * Uses from core.js: Fraction, Matrix, ProductView, Board, chalk helpers.
 * Used by main.js (start-up, tab switching, saving state).
 *
 * The plot is an SVG drawn as one HTML string. Plot coordinates: the SVG is
 * 460 × 460 units with the origin in the middle; `plotRadius` is the largest
 * coordinate that fits, and it zooms out when arrows get long.
 */

/* n/2 as a Fraction. The sliders and dragging move in half steps. */
const half = (n) => new Fraction(n, 2);

/* The preset buttons: [column 1, column 2] for each. */
const PICTURE_PRESETS = {
  mix: [
    [2, 1],
    [-1, 1],
  ],
  stretch: [
    [2, 0],
    [0, 1],
  ],
  shear: [
    [1, 0],
    [1, 1],
  ],
  turn: [
    [0, 1],
    [-1, 0],
  ],
  flat: [
    [2, 1],
    [4, 2],
  ], // column 2 = 2 × column 1, so the columns share a line
};

const pictureTab = {
  column1: [new Fraction(2), new Fraction(1)], // first column of A, as (x, y)
  column2: [new Fraction(-1), new Fraction(1)],
  weights: [half(3), new Fraction(2)], // x = (x₁, x₂)
  plotRadius: 6, // the plot shows −plotRadius … plotRadius on both axes
  draggingColumn: null, // 0 or 1 while a column tip is being dragged, otherwise null
  preset: 'mix',
};
let pictureView; // ProductView for A × x = Ax
let pictureBoard;

/* Zoom levels, smallest first. The plot picks the first one that fits everything. */
const PLOT_RADIUS_STEPS = [4, 6, 8, 12, 16, 24, 32, 48, 64, 100];
const PLOT_SIZE = 460; // the SVG viewBox is PLOT_SIZE × PLOT_SIZE

/*
 * The walk, in ordinary numbers (fine here: these are only for drawing).
 *   firstLeg   x₁ × column 1
 *   secondLeg  x₂ × column 2
 *   end        firstLeg + secondLeg = Ax
 */
function plotGeometry() {
  const column1 = pictureTab.column1.map((value) => value.toNumber());
  const column2 = pictureTab.column2.map((value) => value.toNumber());
  const x1 = pictureTab.weights[0].toNumber();
  const x2 = pictureTab.weights[1].toNumber();
  const firstLeg = [x1 * column1[0], x1 * column1[1]];
  const secondLeg = [x2 * column2[0], x2 * column2[1]];
  return {
    column1,
    column2,
    firstLeg,
    secondLeg,
    end: [firstLeg[0] + secondLeg[0], firstLeg[1] + secondLeg[1]],
  };
}

/* The exact matrices for the typed row and the board: A (columns side by side), x, and Ax. */
const pictureMatrices = () => {
  const { column1, column2, weights } = pictureTab;
  const A = [
    [column1[0], column2[0]],
    [column1[1], column2[1]],
  ];
  const x = [[weights[0]], [weights[1]]];
  return { A, x, Ax: Matrix.multiply(A, x) };
};

/* The smallest zoom level that shows every arrow with a little margin. */
function radiusNeeded() {
  const g = plotGeometry();
  const largest = Math.max(...[g.column1, g.column2, g.firstLeg, g.secondLeg, g.end].flat().map(Math.abs));
  return PLOT_RADIUS_STEPS.find((radius) => radius >= largest + 0.6) || 100;
}

/* SVG for an arrow from (x1, y1) to (x2, y2), in SVG units. Very short arrows are skipped. */
function arrowSVG(x1, y1, x2, y2, color, width, extraAttributes = '') {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy);
  if (length < 4) return '';
  // Unit vector along the arrow, used to place the arrowhead's three corners.
  const ux = dx / length;
  const uy = dy / length;
  const headSize = 7 + width * 1.5;
  const baseX = x2 - ux * headSize;
  const baseY = y2 - uy * headSize;
  const spread = headSize * 0.45;
  const headPoints = `${x2},${y2} ${baseX - uy * spread},${baseY + ux * spread} ${baseX + uy * spread},${baseY - ux * spread}`;
  return (
    `<g style="stroke:${color};fill:${color}" ${extraAttributes}>` +
    `<line x1="${x1}" y1="${y1}" x2="${baseX + ux * 2}" y2="${baseY + uy * 2}" stroke-width="${width}" stroke-linecap="round"/>` +
    `<polygon points="${headPoints}" stroke="none"/></g>`
  );
}

/* Draw the whole plot. */
function drawPlot() {
  const center = PLOT_SIZE / 2;
  const radius = pictureTab.plotRadius;
  const unit = (center - 20) / radius; // SVG units per plot unit (20 units of margin)
  // Plot coordinates → SVG coordinates. SVG's y grows downward, so y is flipped.
  const toX = (x) => center + x * unit;
  const toY = (y) => center - y * unit;
  const g = plotGeometry();
  let svg = '';

  // Grid lines every `gridStep`, numbers every second grid line.
  const gridStep = radius <= 8 ? 1 : radius <= 16 ? 2 : radius <= 32 ? 4 : 10;
  const labelStep = gridStep * 2;
  for (let t = -Math.floor(radius / gridStep) * gridStep; t <= radius; t += gridStep) {
    if (t === 0) continue;
    svg += `<line x1="${toX(t)}" y1="${toY(-radius)}" x2="${toX(t)}" y2="${toY(radius)}" style="stroke:var(--line)" stroke-width="1" opacity=".7"/>`;
    svg += `<line x1="${toX(-radius)}" y1="${toY(t)}" x2="${toX(radius)}" y2="${toY(t)}" style="stroke:var(--line)" stroke-width="1" opacity=".7"/>`;
    if (t % labelStep === 0) {
      svg += `<text x="${toX(t)}" y="${toY(0) + 15}" text-anchor="middle">${t}</text>`;
      svg += `<text x="${toX(0) - 7}" y="${toY(t) + 4}" text-anchor="end">${t}</text>`;
    }
  }
  // Axes.
  svg += `<line x1="${toX(-radius)}" y1="${toY(0)}" x2="${toX(radius)}" y2="${toY(0)}" style="stroke:var(--ink2)" stroke-width="1.3"/>`;
  svg += `<line x1="${toX(0)}" y1="${toY(-radius)}" x2="${toX(0)}" y2="${toY(radius)}" style="stroke:var(--ink2)" stroke-width="1.3"/>`;

  // Columns on one line (determinant 0): draw that line, since every mix lands on it.
  const det = g.column1[0] * g.column2[1] - g.column2[0] * g.column1[1];
  if (det === 0) {
    const direction = g.column1[0] || g.column1[1] ? g.column1 : g.column2;
    const length = Math.hypot(direction[0], direction[1]);
    if (length) {
      const reach = (radius * 1.5) / length; // long enough to cross the whole plot
      svg += `<line x1="${toX(-direction[0] * reach)}" y1="${toY(-direction[1] * reach)}" x2="${toX(direction[0] * reach)}" y2="${toY(direction[1] * reach)}" style="stroke:var(--bad)" stroke-width="2" stroke-dasharray="7 6" opacity=".7"/>`;
    }
  }

  // A dot at every whole-number mix i × column 1 + j × column 2 that is inside the plot.
  for (let i = -12; i <= 12; i++) {
    for (let j = -12; j <= 12; j++) {
      const px = i * g.column1[0] + j * g.column2[0];
      const py = i * g.column1[1] + j * g.column2[1];
      if (Math.abs(px) <= radius && Math.abs(py) <= radius) {
        svg += `<circle cx="${toX(px)}" cy="${toY(py)}" r="2.3" style="fill:var(--ink2)" opacity=".38"/>`;
      }
    }
  }

  const color1 = 'var(--k1)';
  const color2 = 'var(--k2)';
  const resultColor = 'var(--res)';
  const faint = 'opacity=".35" stroke-dasharray="5 5"';
  // The faint dashed walk in the other order (column 2 first): it ends at the same point.
  svg += arrowSVG(toX(0), toY(0), toX(g.secondLeg[0]), toY(g.secondLeg[1]), color2, 2, faint);
  svg += arrowSVG(toX(g.secondLeg[0]), toY(g.secondLeg[1]), toX(g.end[0]), toY(g.end[1]), color1, 2, faint);
  // The main walk: x₁ of column 1, then x₂ of column 2 from its tip.
  svg += arrowSVG(toX(0), toY(0), toX(g.firstLeg[0]), toY(g.firstLeg[1]), color1, 5, 'opacity=".9"');
  svg += arrowSVG(
    toX(g.firstLeg[0]),
    toY(g.firstLeg[1]),
    toX(g.end[0]),
    toY(g.end[1]),
    color2,
    5,
    'opacity=".9"',
  );
  // The columns themselves.
  svg += arrowSVG(toX(0), toY(0), toX(g.column1[0]), toY(g.column1[1]), color1, 2);
  svg += arrowSVG(toX(0), toY(0), toX(g.column2[0]), toY(g.column2[1]), color2, 2);
  // A dotted line straight to where the walk ends, and a dot there.
  svg += `<line x1="${toX(0)}" y1="${toY(0)}" x2="${toX(g.end[0])}" y2="${toY(g.end[1])}" style="stroke:${resultColor}" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  svg += `<circle cx="${toX(g.end[0])}" cy="${toY(g.end[1])}" r="7" style="fill:${resultColor};stroke:var(--panel)" stroke-width="2"/>`;

  /*
   * A text label near the tip of vector v, pushed `offset` units away.
   * besideArrow: push sideways (away from the result point) instead of along the arrow.
   * Labels are kept inside the plot's edges.
   */
  const label = (v, text, color, offset, besideArrow) => {
    const length = Math.hypot(v[0], v[1]) || 1;
    let offsetX = (v[0] / length) * offset;
    let offsetY = (v[1] / length) * offset;
    if (besideArrow) {
      const side = v[0] * g.end[1] - v[1] * g.end[0] > 0 ? -1 : 1; // which side of the arrow the result is on
      offsetX = (-v[1] / length) * offset * side;
      offsetY = (v[0] / length) * offset * side;
    }
    let textX = toX(v[0]) + offsetX;
    let anchor = 'middle';
    const textY = Math.max(14, Math.min(PLOT_SIZE - 8, toY(v[1]) - offsetY + 4));
    const halfWidth = text.length * 3.6; // rough half-width of the text
    if (textX + halfWidth > PLOT_SIZE - 6) {
      textX = PLOT_SIZE - 6;
      anchor = 'end';
    } else if (textX - halfWidth < 6) {
      textX = 6;
      anchor = 'start';
    }
    return `<text x="${textX}" y="${textY}" text-anchor="${anchor}" style="fill:${color};font-weight:700;paint-order:stroke;stroke:var(--panel);stroke-width:4px">${text}</text>`;
  };
  const rounded = (value) => Math.round(value * 100) / 100;
  svg += label(
    g.end,
    `Ax = (${rounded(g.end[0])}, ${rounded(g.end[1])})`.replace(/-/g, MINUS_SIGN),
    'var(--ink)',
    24,
  );
  [
    [g.column1, color1, 0, 'column 1'],
    [g.column2, color2, 1, 'column 2'],
  ].forEach(([v, color, index, name]) => {
    svg += label(v, name, color, 26, true);
    // The drag handle: a big invisible circle (easy to grab) around a small visible one.
    svg +=
      `<g class="drag-handle" data-handle="${index}">` +
      `<circle cx="${toX(v[0])}" cy="${toY(v[1])}" r="20" fill="transparent"/>` +
      `<circle cx="${toX(v[0])}" cy="${toY(v[1])}" r="8" style="fill:${color};stroke:var(--panel)" stroke-width="2.5"/></g>`;
  });
  $('#pic-plot').innerHTML = svg;
}

/* The chalkboard: Ax written out as a mix of the columns. */
function pictureBoardLines() {
  const { A, x, Ax } = pictureMatrices();
  const chalkColor = (k) => 'chalk-k' + (k + 1);
  const equals = chalkWord('=');
  const det = A[0][0].times(A[1][1]).minus(A[0][1].times(A[1][0]));
  const columnOfA = (k) => [A[0][k].toHTML(), A[1][k].toHTML()];
  const lines = [
    {
      classes: 'small-text',
      html:
        chalkWord(`A${vectorName('x')}`, 'chalk-result underlined') +
        chalkWord(
          `means: mix the columns of A, using the entries of ${vectorName('x')} as the weights`,
          'chalk-aside',
        ),
    },
  ];
  let html = chalkGroup(
    chalkMatrix(
      A.map((row) => row.map((value) => value.toHTML())),
      '',
      (r, c) => chalkColor(c),
    ) + chalkColumn([x[0][0].toHTML(), x[1][0].toHTML()], '', (r) => chalkColor(r)),
  );
  html += chalkSum(
    range(2).map(
      (k) => chalkWord(x[k][0].toHTMLWithParens(), chalkColor(k)) + chalkColumn(columnOfA(k), chalkColor(k)),
    ),
    equals,
  );
  lines.push({ html });
  lines.push({
    classes: 'indented',
    html: chalkSum(
      range(2).map((k) =>
        chalkColumn([A[0][k].times(x[k][0]).toHTML(), A[1][k].times(x[k][0]).toHTML()], chalkColor(k)),
      ),
      equals,
    ),
  });
  lines.push({
    classes: 'indented',
    html:
      equals +
      chalkColumn([Ax[0][0].toHTML(), Ax[1][0].toHTML()], 'chalk-result') +
      chalkWord('← where the walk ends', 'chalk-result'),
  });
  lines.push(
    det.isZero
      ? {
          classes: 'small-text',
          html: chalkWord(
            'Both columns lie on one line, so every mix lands on that line. No inverse.',
            'chalk-k3',
          ),
        }
      : {
          classes: 'small-text',
          html: chalkWord(
            `Every point has exactly one pair of weights that reaches it. Finding them is what A<sup>${MINUS_SIGN}1</sup> does.`,
            'chalk-takeaway',
          ),
        },
  );
  return lines;
}

/*
 * Redraw everything after a change.
 * isDragging: while dragging, the plot may zoom out but never in, so the
 *   point under the pointer does not jump around.
 * skipCell: the input being typed into (left alone).
 */
function updatePicture(isDragging, skipCell) {
  const needed = radiusNeeded();
  pictureTab.plotRadius = isDragging ? Math.max(pictureTab.plotRadius, needed) : needed;
  const { A, x, Ax } = pictureMatrices();
  drawPlot();
  pictureView.setValues('A', A, skipCell);
  pictureView.setValues('B', x, skipCell);
  pictureView.setValues('C', Ax);
  // The sliders count half steps, from −6 (= −3) to 6 (= 3).
  const sliderValue = (weight) => Math.max(-6, Math.min(6, Math.round(weight.toNumber() * 2)));
  $('#pic-x1').value = sliderValue(pictureTab.weights[0]);
  $('#pic-x2').value = sliderValue(pictureTab.weights[1]);
  $('#pic-x1-value').textContent = pictureTab.weights[0].toDisplayText();
  $('#pic-x2-value').textContent = pictureTab.weights[1].toDisplayText();
  const det = A[0][0].times(A[1][1]).minus(A[0][1].times(A[1][0]));
  const chip = $('#pic-invertible');
  chip.classList.toggle('not-invertible', det.isZero);
  chip.textContent = det.isZero
    ? 'No inverse: the columns share one line'
    : 'Invertible: the columns point different ways';
  $$('#pic-preset button').forEach((button) =>
    button.setAttribute('aria-pressed', button.dataset.choice === pictureTab.preset),
  );
  $('#pic-caption').innerHTML =
    `Go <b class="k1">${pictureTab.weights[0].toDisplayText()}</b> of column 1, then <b class="k2">${pictureTab.weights[1].toDisplayText()}</b> of column 2. The faint dashed path takes them in the other order and ends at the same point. AB does this once for each column of B.`;
  pictureBoard.write(pictureBoardLines());
}

/* Wire up the plot, sliders, presets and typed matrices. Runs once at start-up. */
function initPictureTab() {
  const tab = pictureTab;
  pictureBoard = new Board($('#board-picture'), 'by hand');
  /* Typed values must be numbers between −8 and 8, so the plot stays readable. */
  const parseInRange = (text) => {
    const value = Fraction.parse(text);
    return value && Math.abs(value.toNumber()) <= 8 ? value : null;
  };
  pictureView = new ProductView($('#pic-product'), {
    onInput(which, r, c, text, cell) {
      const value = parseInRange(text);
      if (!value) {
        cell.classList.add('invalid');
        return;
      }
      cell.classList.remove('invalid');
      tab.preset = '';
      if (which === 'A') (c === 0 ? tab.column1 : tab.column2)[r] = value;
      else tab.weights[r] = value;
      updatePicture(false, cell);
    },
    onChange(which, r, c, text, cell) {
      // Leaving a cell with junk in it: redraw, which puts the last good value back.
      if (!parseInRange(text)) {
        cell.classList.remove('invalid');
        updatePicture(false);
      }
    },
  });
  const { A, x, Ax } = pictureMatrices();
  pictureView.build({
    A,
    B: x,
    C: Ax,
    display: 'numbers',
    editA: true,
    editB: true,
    practice: false,
    titles: [
      ['A', 'its columns are the arrows'],
      [vectorName('x'), 'weights (x₁, x₂)'],
      [`A${vectorName('x')}`, 'where you land'],
    ],
    symbolLetters: ['a', 'x', 'c'],
    names: ['A', 'x', 'Ax'],
    maxCell: 46,
  });
  pictureView.paint({ view: 'columns', row: 0, column: 0, term: 0, entry: null });

  // Dragging a column tip. Pointer events cover mouse, pen and touch with one set of handlers.
  const plot = $('#pic-plot');
  plot.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-handle]');
    if (!handle) return;
    tab.draggingColumn = +handle.dataset.handle;
    /* TRICK: pointer capture keeps sending pointermove to the plot even if the pointer slides off its edge mid-drag. */
    try {
      plot.setPointerCapture(event.pointerId);
    } catch (_) {
      // Some older browsers throw here; dragging still works while the pointer stays on the plot.
    }
    event.preventDefault(); // stop the page from scrolling or selecting text
  });
  plot.addEventListener('pointermove', (event) => {
    if (tab.draggingColumn === null) return;
    // Screen pixels → SVG units → plot coordinates (the inverse of toX / toY in drawPlot).
    const box = plot.getBoundingClientRect();
    const center = PLOT_SIZE / 2;
    const unit = (center - 20) / tab.plotRadius;
    const x = (((event.clientX - box.left) / box.width) * PLOT_SIZE - center) / unit;
    const y = -(((event.clientY - box.top) / box.height) * PLOT_SIZE - center) / unit;
    // Snap to half steps, within −4 … 4.
    const snap = (value) => half(Math.max(-8, Math.min(8, Math.round(value * 2))));
    const tip = [snap(x), snap(y)];
    const current = tab.draggingColumn ? tab.column2 : tab.column1;
    if (tip[0].equals(current[0]) && tip[1].equals(current[1])) return; // still on the same snap point
    if (tab.draggingColumn) tab.column2 = tip;
    else tab.column1 = tip;
    tab.preset = '';
    updatePicture(true);
  });
  const endDrag = () => {
    if (tab.draggingColumn !== null) {
      tab.draggingColumn = null;
      updatePicture(false); // now the plot may zoom back in
    }
  };
  plot.addEventListener('pointerup', endDrag);
  plot.addEventListener('pointercancel', endDrag);

  ['pic-x1', 'pic-x2'].forEach((id, k) =>
    $('#' + id).addEventListener('input', (event) => {
      tab.weights[k] = half(+event.target.value);
      updatePicture(false);
    }),
  );
  $('#pic-preset').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const [column1, column2] = PICTURE_PRESETS[button.dataset.choice];
    tab.column1 = column1.map(Fraction.from);
    tab.column2 = column2.map(Fraction.from);
    tab.preset = button.dataset.choice;
    updatePicture(false);
  });
  // Bug fix: this used to pass the string 'instant', which counted as "dragging" (any non-empty string is truthy).
  updatePicture(false);
}

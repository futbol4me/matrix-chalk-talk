/* ---------- Multiply tab ---------- */
const GEN = [[1, 2, -1], [2, 5, -3], [-1, -3, 3]];
const MUL_PRESETS = [
  { id: 'plain', label: 'A plain 3 × 3 product', A: [[1, -2, 0], [0, 1, 3], [2, 0, -1]], B: [[2, 1, 0], [-1, 0, 2], [0, 3, 1]], view: 'col' },
  { id: 'ax', label: 'Matrix times a vector (Ax)', A: [[1, -2, 0], [0, 1, 3], [2, 0, -1]], B: [[2], [-1], [3]], view: 'col', note: 'With one column in B, this is plain <b>Ax</b>: one mix of A\'s columns. A bigger B just repeats this once per column.' },
  { id: 'rowop', label: 'Row operation (E on the left)', A: [[1, 0, 0], [-2, 1, 0], [0, 0, 1]], B: GEN, view: 'row' },
  { id: 'colop', label: 'Column operation (E on the right)', A: GEN, B: [[1, -2, 0], [0, 1, 0], [0, 0, 1]], view: 'col' },
  { id: 'perm', label: 'Swap rows (permutation on the left)', A: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], B: GEN, view: 'row' },
  { id: 'diag', label: 'Scale rows (diagonal on the left)', A: [[2, 0, 0], [0, 1, 0], [0, 0, -1]], B: GEN, view: 'row' },
  { id: 'inv', label: 'A matrix times its inverse', A: [[6, -3, -1], [-3, 2, 1], [-1, 1, 1]], B: GEN, view: 'row', note: 'The product is the identity, so A here is the inverse of B. The Equations tab shows where this A comes from.' },
  { id: 'rank1', label: 'One column times one row', A: [[1], [-2], [3]], B: [[2, 0, -1]], view: 'outer', note: 'A single column times a single row fills a whole matrix. Every row is a multiple of the same row, and every column a multiple of the same column.' },
  { id: 'nonsq', label: 'Not square: 2 × 3 times 3 × 4', A: [[1, 0, 2], [-1, 3, 1]], B: [[3, -1, 0, 2], [2, 1, -1, 0], [1, 0, 2, -1]], view: 'col', note: 'A has 3 columns, so each column of B must supply exactly 3 weights. The result takes its height from A and its width from B.' },
];
const mul = { A: null, B: null, C: null, view: 'col', disp: 'num', fr: 0, fc: 0, fk: 0, hover: null, pin: null, edit: false, practice: false, ans: {}, revealed: false, note: '', preset: 'plain' };
let mulPV, mulBoard, mulTimer;

const mulDims = () => ({ m: mul.A.length, n: mul.B.length, p: mul.B[0].length });
function mulEff() {
  const d = (mul.view !== 'entry') ? (mul.hover || mul.pin) : null;
  return { fr: d ? d[0] : mul.fr, fc: d ? d[1] : mul.fc, dot: d };
}
function mulSolved(r, c) { if (!mul.practice || mul.revealed) return true; const f = F.parse(mul.ans[r + ',' + c] || ''); return !!f && f.eq(mul.C[r][c]); }
function mulGroupSolved() {
  const { m, p } = mulDims(), e = mulEff();
  if (mul.view === 'col') return range(m).every(r => mulSolved(r, e.fc));
  if (mul.view === 'row') return range(p).every(c => mulSolved(e.fr, c));
  if (mul.view === 'entry') return mulSolved(e.fr, e.fc);
  return range(m).every(r => range(p).every(c => mulSolved(r, c)));
}

function mulLoad(p) {
  mul.A = Mx.of(p.A); mul.B = Mx.of(p.B); mul.view = p.view || mul.view; mul.note = p.note || ''; mul.preset = p.id || '';
  mul.fr = mul.fc = mul.fk = 0; mul.pin = mul.hover = null; mul.ans = {}; mul.revealed = false;
}
function mulResize(M, r, c) { return range(r).map(i => range(c).map(j => (M[i] && M[i][j]) || rnd())); }

function mulBuild(mode = 'fast') {
  mul.C = Mx.mul(mul.A, mul.B);
  const { m, n, p } = mulDims();
  mul.fr = Math.min(mul.fr, m - 1); mul.fc = Math.min(mul.fc, p - 1); mul.fk = Math.min(mul.fk, n - 1);
  $$('#mul-view button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mul.view));
  $$('#mul-disp button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === mul.disp));
  $('#mul-edit').setAttribute('aria-pressed', mul.edit);
  $('#mul-prac').setAttribute('aria-pressed', mul.practice);
  $('#mul-swap').disabled = m !== p;
  $('#mul-swap').title = m !== p ? 'BA needs B\'s columns to match A\'s rows' : 'Multiply in the other order';
  $('#mul-preset').value = mul.preset;
  const st = (k, v, lab, link) => `<span class="st${link ? ' link' : ''}"><button type="button" data-k="${k}" data-d="-1" aria-label="Fewer ${lab}" ${v <= 1 ? 'disabled' : ''}>${MINUS}</button><output>${v}</output><button type="button" data-k="${k}" data-d="1" aria-label="More ${lab}" ${v >= 4 ? 'disabled' : ''}>+</button></span>`;
  $('#mul-shape').innerHTML = `<span title="The two blue numbers must match"><b>A</b></span>${st('m', m, 'rows in A')}<span>×</span>${st('n', n, 'columns in A and rows in B', true)}<span><b>B</b></span>${st('n', n, 'columns in A and rows in B', true)}<span>×</span>${st('p', p, 'columns in B')}`;
  mulPV.build({
    A: mul.A, B: mul.B, C: mul.C, disp: mul.disp, editA: mul.edit, editB: mul.edit, ask: mul.practice && !mul.revealed, ans: mul.ans,
    titles: [['A', `${m} × ${n}`], ['B', `${n} × ${p}`], ['AB', `${m} × ${p}`]], syms: ['a', 'b', 'c'], gap: 13, gapNarrow: 6,
    gutB: mul.view === 'row' ? (mulPV.host.parentElement.clientWidth < 540 ? 50 : 60) : 0, below: mul.view === 'col',
  });
  mul.flyKey = null;
  mulPieces();
  mulPaint(mode);
}

function mulPieces() {
  const host = $('#mul-pieces');
  if (mul.view !== 'outer') { host.hidden = true; host.innerHTML = ''; return; }
  const { m, n, p } = mulDims(), sym = mul.disp === 'sym';
  host.hidden = false; host.classList.toggle('sym', sym);
  const hide = mul.practice && !mul.revealed;
  let h = `<span class="lead">AB is the sum of ${n === 1 ? 'this one piece' : 'these ' + n + ' pieces'}: (column k of A) × (row k of B)</span>`;
  range(n).forEach(k => {
    if (k) h += `<span class="op" aria-hidden="true">+</span>`;
    let cells = '';
    for (let r = 0; r < m; r++) for (let c = 0; c < p; c++) {
      const t = sym ? symT('a', r, k) + symT('b', k, c) : (hide ? '·' : mul.A[r][k].mul(mul.B[k][c]).txt());
      cells += `<div class="cell on${sym ? '' : ProductView.sz(t)}" data-pr="${r}" data-pc="${c}" style="grid-area:${r + 1}/${c + 1};--kc:var(--k${k + 1})">${t}</div>`;
    }
    h += `<button type="button" class="piece" data-k="${k}" style="--kc:var(--k${k + 1})" aria-label="Piece ${k + 1}"><span class="mw" style="display:block"><span class="mat" style="--c:${p};--r:${m}">${cells}</span></span></button>`;
  });
  host.innerHTML = h;
}

function mulNotice() {
  if (mul.note) return '<b>Notice:</b> ' + mul.note;
  if (mul.disp === 'sym') return '';
  const out = [];
  const L = describeElem(mul.A), R = describeElem(mul.B);
  const rn = k => `row ${k + 1}`, cn = k => `column ${k + 1}`;
  if (L) {
    if (L.kind === 'identity') out.push('A is the identity, so AB is just B.');
    if (L.kind === 'add') out.push(`A is the identity with one extra entry. On the left it does the row operation <b>${opNote({ type: 'add', i: L.i, j: L.j, c: L.c })}</b> to B. The Rows view shows why.`);
    if (L.kind === 'scale') out.push(`A is the identity with one changed diagonal entry. On the left it does <b>${opNote({ type: 'scale', i: L.i, c: L.c })}</b> to B.`);
    if (L.kind === 'swap') out.push(`A is the identity with ${rn(L.i)} and ${rn(L.j)} swapped. On the left it does <b>${opNote({ type: 'swap', i: L.i, j: L.j })}</b> to B.`);
    if (L.kind === 'diag') out.push('A is diagonal. On the left it scales each row of B by the matching diagonal entry.');
    if (L.kind === 'perm') out.push('A is a permutation matrix. On the left it reorders the rows of B.');
  }
  if (R && R.kind !== 'identity') {
    if (R.kind === 'add') out.push(`B is the identity with one extra entry. On the right it does the column operation <b>${opNote({ type: 'add', i: R.j, j: R.i, c: R.c }, 'C')}</b> to A. The Columns view shows why.`);
    if (R.kind === 'scale') out.push(`B is the identity with one changed diagonal entry. On the right it does <b>${opNote({ type: 'scale', i: R.i, c: R.c }, 'C')}</b> to A.`);
    if (R.kind === 'swap') out.push(`B is the identity with ${cn(R.i)} and ${cn(R.j)} swapped. On the right it does <b>${opNote({ type: 'swap', i: R.i, j: R.j }, 'C')}</b> to A.`);
    if (R.kind === 'diag') out.push('B is diagonal. On the right it scales each column of A by the matching diagonal entry.');
    if (R.kind === 'perm') out.push('B is a permutation matrix. On the right it reorders the columns of A.');
  } else if (R && !L) out.push('B is the identity, so AB is just A.');
  if (!out.length) return '';
  if (L && L.kind !== 'identity' && mul.A.length === mul.B[0].length) out.push('Press Swap A and B to see the same matrix act on columns instead.');
  return '<b>Notice:</b> ' + out.join(' ');
}

function mulPaint(mode = 'fast') {
  const { m, n, p } = mulDims(), e = mulEff();
  mulPV.paint({ view: mul.view, fr: e.fr, fc: e.fc, fk: mul.fk, dot: e.dot });
  $$('#mul-pieces .piece').forEach(b => b.classList.toggle('on', +b.dataset.k === mul.fk));
  $$('#mul-pieces .cell').forEach(c => c.classList.toggle('dot', !!e.dot && +c.dataset.pr === e.dot[0] && +c.dataset.pc === e.dot[1]));
  const i = e.fr + 1, j = e.fc + 1, k = mul.fk + 1;
  let where, cap;
  if (mul.view === 'col') { where = `Column ${j} of ${p}`; cap = `<b>Column ${j} of AB</b> = A × (column ${j} of B). That column of B supplies the weights: its numbers drop under A's columns, which are what gets mixed.`; }
  else if (mul.view === 'row') { where = `Row ${i} of ${m}`; cap = `<b>Row ${i} of AB</b> = (row ${i} of A) × B. That row of A supplies the weights: its numbers fly over in front of B's rows, which are what gets mixed.`; }
  else if (mul.view === 'entry') { where = `Entry (${i}, ${j})`; cap = `<b>Entry (${i}, ${j}) of AB</b> = (row ${i} of A) · (column ${j} of B). The column flies in beside the row: multiply each pair, then add.`; }
  else { where = `Piece ${k} of ${n}`; cap = `<b>Piece ${k}</b> = (column ${k} of A) × (row ${k} of B). Column ${k} of A lands down the side of the piece and row ${k} of B across its top: each entry is its row number times its column number. Add all ${n} piece${n > 1 ? 's' : ''} and you get AB.`; }
  if (e.dot && mul.view === 'col') cap += ` For entry (${i}, ${j}), column ${j} of B has flown in beside row ${i} of A: multiply each pair and add.`;
  if (e.dot && mul.view === 'row') cap += ` For entry (${i}, ${j}), row ${i} of A has flown in beside column ${j} of B: multiply each pair and add.`;
  $('#mul-where').textContent = where;
  $('#mul-cap').innerHTML = cap;
  const note = mulNotice(); $('#mul-note').hidden = !note; $('#mul-note').innerHTML = note;
  const pb = $('#mul-pracbar'); pb.hidden = !mul.practice;
  if (mul.practice) {
    let ok = 0; for (let r = 0; r < m; r++) for (let c = 0; c < p; c++) if (mulSolved(r, c)) ok++;
    $('#mul-score').textContent = `${ok} of ${m * p} entries correct`;
    $('#mul-meter').style.width = (100 * ok / (m * p)) + '%';
    $('#mul-pracmsg').textContent = mul.revealed ? 'Answers shown. Press New numbers for a fresh one.' : ok === m * p ? 'All correct.' : 'Type each entry of AB. The board shows the recipe, not the answer.';
    $('#mul-reveal').hidden = mul.revealed || ok === m * p;
  }
  const key = mul.view === 'outer' ? ['outer', mul.disp, mul.fk].join('|') : [mul.view, mul.disp, mul.view === 'col' ? '' : e.fr, mul.view === 'row' ? '' : e.fc, e.dot ? e.dot.join(':') : ''].join('|');
  if (key !== mul.flyKey || !$(mul.view === 'outer' ? '#mul-pieces .ghost' : '#mul-eq .ghost')) mulGhosts(key !== mul.flyKey && mode !== 'instant');
  mul.flyKey = key;
  mulBoard.write(mulLines());
}
/* The weights fly; what they mix stays put.
   Columns view: column j of B drops under A's columns.  Rows view: row i of A flies in front of B's rows.
   Pointing at one entry: the weights land beside the very cells they multiply. */
function mulGhosts(fly) {
  const host = $('#mul-eq'), e = mulEff(), n = mul.B.length, S = mul.disp === 'sym';
  const cell = (M, r, c) => $(`.cell[data-m="${M}"][data-r="${r}"][data-c="${c}"]`, host);
  const av = (r, k) => S ? symT('a', r, k) : parTxt(mul.A[r][k]), bv = (k, c) => S ? symT('b', k, c) : parTxt(mul.B[k][c]);
  const narrow = host.parentElement.clientWidth < 540, fs = narrow ? 12 : 15;
  let items = [], plus = true;
  if (mul.view === 'outer') {
    /* piece k: column k of A flies down beside the piece's rows, row k of B flies down above its columns */
    flyGhosts(host, [], false);
    const ph = $('#mul-pieces'), k = mul.fk, pc = $(`.piece[data-k="${k}"]`, ph); if (!pc) return;
    const box = $('.mw', pc).getBoundingClientRect(), pcell = (r, c) => $(`.cell[data-pr="${r}"][data-pc="${c}"]`, pc);
    const cls = 'k' + (k + 1), m = mul.A.length, p = mul.B[0].length;
    flyGhosts(ph, [
      ...range(m).map(r => ({ src: cell('A', r, k), dst: pcell(r, 0), text: av(r, k), place: 'gutter', gx: box.left - 4, fs: 13, cls })),
      ...range(p).map(c => ({ src: cell('B', k, c), dst: pcell(0, c), text: bv(k, c), place: 'above', gy: box.top - 10, fs: 13, cls })),
    ], fly);
    return;
  }
  else if (mul.view === 'row' && e.dot) items = range(n).map(k => ({ src: cell('A', e.dot[0], k), dst: cell('B', k, e.dot[1]), text: av(e.dot[0], k) + '×', place: 'left', cls: 'k' + (k + 1) }));
  else if (mul.view === 'row') {
    const bx = pvBox(host, 'B');
    items = range(n).map(k => ({ src: cell('A', e.fr, k), dst: cell('B', k, 0), text: (k ? '+ ' : '') + av(e.fr, k) + ' ×', place: 'gutter', gx: bx.left - 3, fs, cls: 'k' + (k + 1) }));
    plus = false;
  } else if (mul.view === 'col' && !e.dot) {
    const ax = pvBox(host, 'A');
    items = range(n).map(k => ({ src: cell('B', k, e.fc), dst: cell('A', mul.A.length - 1, k), text: '×' + bv(k, e.fc), place: 'below', gy: ax.bottom + 14, fs, cls: 'k' + (k + 1) }));
  } else {
    const i = e.fr, j = e.fc;
    items = range(n).map(k => ({ src: cell('B', k, j), dst: cell('A', i, k), text: '×' + bv(k, j), place: 'right', cls: 'k' + (k + 1) }));
  }
  flyGhosts(host, items, fly, { plus });
}

/* circle the entries on the board that feed the entry of AB being pointed at; nothing is rewritten */
function mulMark() {
  const body = mulBoard.body, d = mulEff().dot;
  $$('.hl', body).forEach(x => x.classList.remove('hl'));
  if (!d || (mul.practice && !mul.revealed)) return;
  $$('.bm[data-hl="r"] [data-r="' + d[0] + '"]', body).forEach(x => x.classList.add('hl'));
  $$('.bm[data-hl="c"] [data-c="' + d[1] + '"]', body).forEach(x => x.classList.add('hl'));
  $$('.bm[data-hl="rc"] [data-r="' + d[0] + '"][data-c="' + d[1] + '"]', body).forEach(x => x.classList.add('hl'));
}

function mulLines() {
  const { A, B, C, view } = mul, { m, n, p } = mulDims(), e = mulEff(), i = e.fr, j = e.fc, k0 = mul.fk;
  const S = mul.disp === 'sym';
  const a = (r, c) => S ? symH('a', r, c) : A[r][c].html(), b = (r, c) => S ? symH('b', r, c) : B[r][c].html();
  const ap = (r, c) => S ? symH('a', r, c) : A[r][c].par(), bp = (r, c) => S ? symH('b', r, c) : B[r][c].par();
  const ck = k => 'ck' + (k + 1), eqs = W('='), plus = W('+');
  const hide = mul.practice && !mul.revealed && !mulGroupSolved();
  const L = [];
  const dotLine = () => {
    if (hide) return;
    if (!e.dot) { L.push({ cls: 'sm', html: W('Point at one entry of AB and its dot product is written here.', 'cd') }); return; }
    const h = W(`entry (${i + 1}, ${j + 1}):`, 'cd') + sum(range(n).map(k => W(S ? ap(i, k) + bp(k, j) : `(${a(i, k)})(${b(k, j)})`, ck(k))));
    L.push({ cls: 'sm', html: h + G(eqs + W(S ? symH('c', i, j) : C[i][j].html(), 'cy box')) });
  };
  if (view === 'col') {
    L.push({ cls: 'sm', html: W(`Column ${j + 1} of AB`, 'cy ul') + W(`is A times column ${j + 1} of B:`, 'cd') });
    let h = G(bm(A.map((r, ri) => r.map((_, ci) => a(ri, ci))), '', (r, c) => ck(c), 'r') + colv(range(n).map(k => b(k, j)), '', r => ck(r)));
    h += sum(range(n).map(k => W(bp(k, j), ck(k)) + colv(range(m).map(r => a(r, k)), ck(k), null, 'r')), eqs);
    L.push({ html: h });
    if (hide) L.push({ cls: 'in', html: eqs + W('?', 'cy box') + W(`your turn: fill in column ${j + 1} of AB`, 'cg') });
    else if (S) {
      L.push({ cls: 'in', html: eqs + colv(range(m).map(r => range(n).map(k => `<span class="${ck(k)}">${symH('a', r, k)}${symH('b', k, j)}</span>`).join(' + ')), '', null, 'r') + W(`← column ${j + 1} of AB`, 'cy') });
    } else {
      L.push({ cls: 'in', html: sum(range(n).map(k => colv(range(m).map(r => A[r][k].mul(B[k][j]).html()), ck(k), null, 'r')), eqs) });
      L.push({ cls: 'in', html: eqs + colv(range(m).map(r => C[r][j].html()), 'cy', null, 'r') + W(`← column ${j + 1} of AB`, 'cy') });
    }
    dotLine();
    L.push({ cls: 'sm', html: W('Same columns of A every time. Only the weights change.', 'cg') });
  } else if (view === 'row') {
    L.push({ cls: 'sm', html: W(`Row ${i + 1} of AB`, 'cy ul') + W(`is row ${i + 1} of A times B:`, 'cd') });
    let h = G(rowv(range(n).map(k => a(i, k)), '', (r, c) => ck(c)) + bm(B.map((r, ri) => r.map((_, ci) => b(ri, ci))), '', r => ck(r), 'c'));
    h += sum(range(n).map(k => W(ap(i, k), ck(k)) + rowv(range(p).map(c => b(k, c)), ck(k), null, 'c')), eqs);
    L.push({ html: h });
    if (hide) L.push({ cls: 'in', html: eqs + W('?', 'cy box') + W(`your turn: fill in row ${i + 1} of AB`, 'cg') });
    else if (S) {
      range(p).forEach(c => {
        L.push({ cls: 'in sm', html: sum(range(n).map(k => W(symH('a', i, k) + symH('b', k, c), ck(k))), W(symH('c', i, c), 'cy') + eqs) });
      });
    } else {
      L.push({ cls: 'in', html: sum(range(n).map(k => rowv(range(p).map(c => A[i][k].mul(B[k][c]).html()), ck(k), null, 'c')), eqs) });
      L.push({ cls: 'in', html: eqs + rowv(range(p).map(c => C[i][c].html()), 'cy', null, 'c') + W(`← row ${i + 1} of AB`, 'cy') });
    }
    dotLine();
    L.push({ cls: 'sm', html: W('Same rows of B every time. Each row of A is a different recipe.', 'cg') });
  } else if (view === 'entry') {
    L.push({ cls: 'sm', html: W(`Entry (${i + 1}, ${j + 1}) of AB`, 'cy ul') + W(`is row ${i + 1} of A dotted with column ${j + 1} of B:`, 'cd') });
    let h = G(rowv(range(n).map(k => a(i, k)), '', (r, c) => ck(c)) + colv(range(n).map(k => b(k, j)), '', r => ck(r)));
    h += sum(range(n).map(k => W(S ? ap(i, k) + bp(k, j) : `(${a(i, k)})(${b(k, j)})`, ck(k))), eqs);
    L.push({ html: h });
    if (hide) L.push({ cls: 'in', html: eqs + W('?', 'cy box') + W('your turn: multiply the pairs, then add', 'cg') });
    else if (S) L.push({ cls: 'in', html: eqs + W(symH('c', i, j), 'cy box') });
    else {
      L.push({ cls: 'in', html: sum(range(n).map(k => W(A[i][k].mul(B[k][j]).par(), ck(k))), eqs) });
      L.push({ cls: 'in', html: eqs + W(C[i][j].html(), 'cy box') + W(`← entry (${i + 1}, ${j + 1}) of AB`, 'cy') });
    }
    L.push({ cls: 'sm', html: W('The rule most people memorize. It gives one entry of the bigger picture.', 'cg') });
  } else {
    const piece = k => A.map((r, ri) => range(p).map(c => S ? symH('a', ri, k) + symH('b', k, c) : A[ri][k].mul(B[k][c]).html()));
    L.push({ cls: 'sm', html: W('AB, one piece at a time', 'cy ul') + W(`piece ${k0 + 1} is column ${k0 + 1} of A times row ${k0 + 1} of B:`, 'cd') });
    let h = G(colv(range(m).map(r => a(r, k0)), ck(k0)) + rowv(range(p).map(c => b(k0, c)), ck(k0)));
    L.push({ html: h + (hide ? G(eqs + W('?', 'cy box')) + W('each entry: column number × row number', 'cg') : G(eqs + bm(piece(k0), ck(k0)))) });
    if (!hide && !S) {
      h = sum(range(n).map(k => bm(piece(k), ck(k), null, 'rc')), W('AB', 'cy') + eqs);
      L.push({ html: h + G(eqs + bm(C.map(r => r.map(v => v.html())), 'cy', null, 'rc')) });
      if (e.dot) {
        const t = W(`entry (${i + 1}, ${j + 1}):`, 'cd') + sum(range(n).map(k => W(A[i][k].mul(B[k][j]).par(), ck(k))));
        L.push({ cls: 'sm', html: t + G(eqs + W(C[i][j].html(), 'cy box')) });
      } else L.push({ cls: 'sm', html: W('Point at one entry of AB to see it as a sum across the pieces.', 'cd') });
    } else if (!hide) {
      const t = W('add the pieces entry by entry:', 'cd') + sum(range(n).map(k => W(symH('a', i, k) + symH('b', k, j), ck(k))), W(symH('c', i, j), 'cy') + eqs);
      L.push({ cls: 'sm', html: t });
    }
    L.push({ cls: 'sm', html: W('Each piece is one column times one row. Add the pieces to get AB.', 'cg') });
  }
  if (!S) {
    const El = describeElem(A), Er = describeElem(B);
    if (El && ['add', 'scale', 'swap'].includes(El.kind)) L.push({ cls: 'sm', html: W('A on the left does', 'cc') + W(opNote({ type: El.kind, i: El.i, j: El.j, c: El.c }), 'cc box') + W('to B', 'cc') });
    if (Er && ['add', 'scale', 'swap'].includes(Er.kind)) {
      const s = Er.kind === 'add' ? { type: 'add', i: Er.j, j: Er.i, c: Er.c } : { type: Er.kind, i: Er.i, j: Er.j, c: Er.c };
      L.push({ cls: 'sm', html: W('B on the right does', 'cc') + W(opNote(s, 'C'), 'cc box') + W('to A', 'cc') });
    }
  }
  return L;
}

function mulStep(d) {
  const { m, n, p } = mulDims(); mul.pin = mul.hover = null;
  if (mul.view === 'col') mul.fc = (mul.fc + d + p) % p;
  else if (mul.view === 'row') mul.fr = (mul.fr + d + m) % m;
  else if (mul.view === 'outer') mul.fk = (mul.fk + d + n) % n;
  else { const t = (mul.fr * p + mul.fc + d + m * p) % (m * p); mul.fr = Math.floor(t / p); mul.fc = t % p; }
  mulPaint();
}

function mulInit() {
  mulBoard = new Board($('#bd-mul'), 'by hand'); mulBoard.after = mulMark;
  $('#mul-preset').innerHTML = MUL_PRESETS.map(p => `<option value="${p.id}">${p.label}</option>`).join('') + '<option value="">Your own numbers</option>';
  mulPV = new ProductView($('#mul-eq'), {
    fit() { if (mul.A) mulGhosts(false); },
    hover(m, r, c) {
      let ch = false;
      if (m === 'C') { if (!mul.hover || mul.hover[0] !== r || mul.hover[1] !== c) { mul.hover = [r, c]; ch = true; } if (mul.fr !== r || mul.fc !== c) { mul.fr = r; mul.fc = c; ch = true; } }
      else {
        if (mul.hover) { mul.hover = null; ch = true; }
        if (m === 'A') { if ((mul.view === 'row' || mul.view === 'entry') && mul.fr !== r) { mul.fr = r; ch = true; } if (mul.view === 'outer' && mul.fk !== c) { mul.fk = c; ch = true; } }
        if (m === 'B') { if ((mul.view === 'col' || mul.view === 'entry') && mul.fc !== c) { mul.fc = c; ch = true; } if (mul.view === 'outer' && mul.fk !== r) { mul.fk = r; ch = true; } }
      }
      if (ch) mulPaint();
    },
    leave() { if (mul.hover) { mul.hover = null; mulPaint(); } },
    click(m, r, c) {
      if (m !== 'C') { if (mul.pin) { mul.pin = null; mulPaint(); } return; }
      if (mul.practice && !mul.revealed) return;
      mul.pin = (mul.pin && mul.pin[0] === r && mul.pin[1] === c) ? null : [r, c]; mul.fr = r; mul.fc = c; mulPaint();
    },
    input(m, r, c, val, el) {
      if (m === 'C') {
        mul.ans[r + ',' + c] = val; const f = F.parse(val);
        el.classList.remove('wrong');
        if (f && f.eq(mul.C[r][c])) { el.classList.add('good'); el.readOnly = true; }
        mulPaint(); return;
      }
      const f = F.parse(val);
      if (!f) { el.classList.add('bad'); return; }
      el.classList.remove('bad');
      (m === 'A' ? mul.A : mul.B)[r][c] = f; mul.C = Mx.mul(mul.A, mul.B); mul.note = ''; mul.preset = ''; $('#mul-preset').value = '';
      mulPV.setValues('C', mul.C); mulPieces(); mul.flyKey = null; mulPaint('instant');
    },
    change(m, r, c, val, el) {
      if (m === 'C') { const f = F.parse(val); if (val.trim() && !(f && f.eq(mul.C[r][c]))) el.classList.add('wrong'); return; }
      if (!F.parse(val)) { el.value = (m === 'A' ? mul.A : mul.B)[r][c].str(); el.classList.remove('bad'); }
    },
  });
  $('#mul-view').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mul.view = b.dataset.v; mul.pin = mul.hover = null; mulBuild(); });
  $('#mul-disp').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mul.disp = b.dataset.v; if (mul.disp === 'sym') { mul.edit = false; mul.practice = false; } mulBuild(); });
  $('#mul-preset').addEventListener('change', e => { const p = MUL_PRESETS.find(x => x.id === e.target.value); if (p) { mulLoad(p); mulBuild(); } });
  $('#mul-shape').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = mulDims(); d[b.dataset.k] = Math.max(1, Math.min(4, d[b.dataset.k] + +b.dataset.d));
    mul.A = mulResize(mul.A, d.m, d.n); mul.B = mulResize(mul.B, d.n, d.p);
    mul.ans = {}; mul.revealed = false; mul.pin = mul.hover = null; mul.note = ''; mul.preset = ''; mulBuild();
  });
  $('#mul-edit').addEventListener('click', () => { mul.edit = !mul.edit; if (mul.edit) { mul.practice = false; mul.disp = 'num'; } mulBuild('instant'); });
  $('#mul-rand').addEventListener('click', () => {
    const d = mulDims(); mul.A = mulResize([], d.m, d.n); mul.B = mulResize([], d.n, d.p);
    mul.ans = {}; mul.revealed = false; mul.pin = mul.hover = null; mul.note = ''; mul.preset = ''; mulBuild();
  });
  $('#mul-swap').addEventListener('click', () => { const t = mul.A; mul.A = mul.B; mul.B = t; mul.ans = {}; mul.revealed = false; mul.pin = mul.hover = null; mul.note = ''; mul.preset = ''; mul.fr = mul.fc = mul.fk = 0; mulBuild(); });
  $('#mul-prac').addEventListener('click', () => { mul.practice = !mul.practice; mul.ans = {}; mul.revealed = false; mul.pin = mul.hover = null; if (mul.practice) { mul.edit = false; mul.disp = 'num'; } mulBuild(); });
  $('#mul-reveal').addEventListener('click', () => { mul.revealed = true; mulBuild(); });
  $('#mul-prev').addEventListener('click', () => mulStep(-1));
  $('#mul-next').addEventListener('click', () => mulStep(1));
  $('#mul-pieces').addEventListener('mouseover', e => { const b = e.target.closest('.piece'); if (b && mul.fk !== +b.dataset.k) { mul.fk = +b.dataset.k; mulPaint(); } });
  $('#mul-pieces').addEventListener('click', e => { const b = e.target.closest('.piece'); if (b) { mul.fk = +b.dataset.k; mulPaint(); } });
}

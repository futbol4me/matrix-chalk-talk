/* ---------- Picture tab ---------- */
const H2 = h => new F(h, 2);
const PIC_PRESETS = {
  mix: [[2, 1], [-1, 1]], stretch: [[2, 0], [0, 1]], shear: [[1, 0], [1, 1]], turn: [[0, 1], [-1, 0]], flat: [[2, 1], [4, 2]],
};
const pic = { a1: [new F(2), new F(1)], a2: [new F(-1), new F(1)], x: [H2(3), new F(2)], R: 6, drag: null, preset: 'mix' };
let picPV, picBoard, picTimer;
const PIC_R = [4, 6, 8, 12, 16, 24, 32, 48, 64, 100];

function picGeo() {
  const a1 = pic.a1.map(f => f.num()), a2 = pic.a2.map(f => f.num()), x1 = pic.x[0].num(), x2 = pic.x[1].num();
  const p = [x1 * a1[0], x1 * a1[1]], q = [x2 * a2[0], x2 * a2[1]];
  return { a1, a2, x1, x2, p, q, P: [p[0] + q[0], p[1] + q[1]] };
}
const picMats = () => {
  const A = [[pic.a1[0], pic.a2[0]], [pic.a1[1], pic.a2[1]]], B = [[pic.x[0]], [pic.x[1]]];
  return { A, B, C: Mx.mul(A, B) };
};
function picNeedR() {
  const g = picGeo(), mx = Math.max(...[g.a1, g.a2, g.p, g.q, g.P].flat().map(Math.abs));
  return PIC_R.find(r => r >= mx + 0.6) || 100;
}
function picArrow(x1, y1, x2, y2, color, w, extra = '') {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  if (len < 4) return '';
  const ux = dx / len, uy = dy / len, hs = 7 + w * 1.5, bx = x2 - ux * hs, by = y2 - uy * hs;
  const pts = `${x2},${y2} ${bx - uy * hs * .45},${by + ux * hs * .45} ${bx + uy * hs * .45},${by - ux * hs * .45}`;
  return `<g style="stroke:${color};fill:${color}" ${extra}><line x1="${x1}" y1="${y1}" x2="${bx + ux * 2}" y2="${by + uy * 2}" stroke-width="${w}" stroke-linecap="round"/><polygon points="${pts}" stroke="none"/></g>`;
}
function picDraw() {
  const S = 460, c = S / 2, R = pic.R, u = (c - 20) / R, X = x => c + x * u, Y = y => c - y * u;
  const g = picGeo(); let h = '';
  const gs = R <= 8 ? 1 : R <= 16 ? 2 : R <= 32 ? 4 : 10, ls = gs * 2;
  for (let t = -Math.floor(R / gs) * gs; t <= R; t += gs) {
    if (t === 0) continue;
    h += `<line x1="${X(t)}" y1="${Y(-R)}" x2="${X(t)}" y2="${Y(R)}" style="stroke:var(--line)" stroke-width="1" opacity=".7"/><line x1="${X(-R)}" y1="${Y(t)}" x2="${X(R)}" y2="${Y(t)}" style="stroke:var(--line)" stroke-width="1" opacity=".7"/>`;
    if (t % ls === 0) h += `<text x="${X(t)}" y="${Y(0) + 15}" text-anchor="middle">${t}</text><text x="${X(0) - 7}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`;
  }
  h += `<line x1="${X(-R)}" y1="${Y(0)}" x2="${X(R)}" y2="${Y(0)}" style="stroke:var(--ink2)" stroke-width="1.3"/><line x1="${X(0)}" y1="${Y(-R)}" x2="${X(0)}" y2="${Y(R)}" style="stroke:var(--ink2)" stroke-width="1.3"/>`;
  const det = g.a1[0] * g.a2[1] - g.a2[0] * g.a1[1];
  if (det === 0) {
    const d = (g.a1[0] || g.a1[1]) ? g.a1 : g.a2, len = Math.hypot(d[0], d[1]);
    if (len) { const k = R * 1.5 / len; h += `<line x1="${X(-d[0] * k)}" y1="${Y(-d[1] * k)}" x2="${X(d[0] * k)}" y2="${Y(d[1] * k)}" style="stroke:var(--bad)" stroke-width="2" stroke-dasharray="7 6" opacity=".7"/>`; }
  }
  for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
    const px = i * g.a1[0] + j * g.a2[0], py = i * g.a1[1] + j * g.a2[1];
    if (Math.abs(px) <= R && Math.abs(py) <= R) h += `<circle cx="${X(px)}" cy="${Y(py)}" r="2.3" style="fill:var(--ink2)" opacity=".38"/>`;
  }
  const k1 = 'var(--k1)', k2 = 'var(--k2)', res = 'var(--res)';
  h += picArrow(X(0), Y(0), X(g.q[0]), Y(g.q[1]), k2, 2, 'opacity=".35" stroke-dasharray="5 5"') + picArrow(X(g.q[0]), Y(g.q[1]), X(g.P[0]), Y(g.P[1]), k1, 2, 'opacity=".35" stroke-dasharray="5 5"');
  h += picArrow(X(0), Y(0), X(g.p[0]), Y(g.p[1]), k1, 5, 'opacity=".9"') + picArrow(X(g.p[0]), Y(g.p[1]), X(g.P[0]), Y(g.P[1]), k2, 5, 'opacity=".9"');
  h += picArrow(X(0), Y(0), X(g.a1[0]), Y(g.a1[1]), k1, 2) + picArrow(X(0), Y(0), X(g.a2[0]), Y(g.a2[1]), k2, 2);
  h += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(g.P[0])}" y2="${Y(g.P[1])}" style="stroke:${res}" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  h += `<circle cx="${X(g.P[0])}" cy="${Y(g.P[1])}" r="7" style="fill:${res};stroke:var(--panel)" stroke-width="2"/>`;
  const lab = (v, text, color, off, side) => {
    const len = Math.hypot(v[0], v[1]) || 1;
    let ox = v[0] / len * off, oy = v[1] / len * off;
    if (side) { const s = (v[0] * g.P[1] - v[1] * g.P[0]) > 0 ? -1 : 1; ox = -v[1] / len * off * s; oy = v[0] / len * off * s; }
    let tx = X(v[0]) + ox, anchor = 'middle';
    const ty = Math.max(14, Math.min(S - 8, Y(v[1]) - oy + 4)), half = text.length * 3.6;
    if (tx + half > S - 6) { tx = S - 6; anchor = 'end'; } else if (tx - half < 6) { tx = 6; anchor = 'start'; }
    return `<text x="${tx}" y="${ty}" text-anchor="${anchor}" style="fill:${color};font-weight:700;paint-order:stroke;stroke:var(--panel);stroke-width:4px">${text}</text>`;
  };
  const f = v => Math.round(v * 100) / 100;
  h += lab(g.P, `Ax = (${f(g.P[0])}, ${f(g.P[1])})`.replace(/-/g, MINUS), 'var(--ink)', 24);
  [[g.a1, k1, 0, 'column 1'], [g.a2, k2, 1, 'column 2']].forEach(([v, col, idx, name]) => {
    h += lab(v, name, col, 26, true);
    h += `<g class="hd" data-h="${idx}"><circle cx="${X(v[0])}" cy="${Y(v[1])}" r="20" fill="transparent"/><circle cx="${X(v[0])}" cy="${Y(v[1])}" r="8" style="fill:${col};stroke:var(--panel)" stroke-width="2.5"/></g>`;
  });
  $('#pic-svg').innerHTML = h;
}
function picLines() {
  const { A, B, C } = picMats(), ck = k => 'ck' + (k + 1), eqs = W('='), plus = W('+');
  const det = A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0]));
  const L = [{ cls: 'sm', html: W(`A${vec('x')}`, 'cy ul') + W(`means: mix the columns of A, using the entries of ${vec('x')} as the weights`, 'cd') }];
  let h = G(bm(A.map(r => r.map(v => v.html())), '', (r, c) => ck(c)) + colv([B[0][0].html(), B[1][0].html()], '', r => ck(r)));
  h += sum(range(2).map(k => W(B[k][0].par(), ck(k)) + colv([A[0][k].html(), A[1][k].html()], ck(k))), eqs);
  L.push({ html: h });
  L.push({ cls: 'in', html: sum(range(2).map(k => colv([A[0][k].mul(B[k][0]).html(), A[1][k].mul(B[k][0]).html()], ck(k))), eqs) });
  L.push({ cls: 'in', html: eqs + colv([C[0][0].html(), C[1][0].html()], 'cy') + W('← where the walk ends', 'cy') });
  L.push(det.zero
    ? { cls: 'sm', html: W('Both columns lie on one line, so every mix lands on that line. No inverse.', 'ck3') }
    : { cls: 'sm', html: W(`Every point has exactly one pair of weights that reaches it. Finding them is what A<sup>${MINUS}1</sup> does.`, 'cg') });
  return L;
}
function picUpdate(dragging, skip) {
  const need = picNeedR(); pic.R = dragging ? Math.max(pic.R, need) : need;
  const { A, B, C } = picMats();
  picDraw();
  picPV.setValues('A', A, skip); picPV.setValues('B', B, skip); picPV.setValues('C', C);
  const sv = f => Math.max(-6, Math.min(6, Math.round(f.num() * 2)));
  $('#pic-x1').value = sv(pic.x[0]); $('#pic-x2').value = sv(pic.x[1]);
  $('#pic-x1o').textContent = pic.x[0].txt(); $('#pic-x2o').textContent = pic.x[1].txt();
  const det = A[0][0].mul(A[1][1]).sub(A[0][1].mul(A[1][0])), chip = $('#pic-chip');
  chip.classList.toggle('no', det.zero);
  chip.textContent = det.zero ? 'No inverse: the columns share one line' : 'Invertible: the columns point different ways';
  $$('#pic-preset button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === pic.preset));
  $('#pic-cap').innerHTML = `Go <b class="k1">${pic.x[0].txt()}</b> of column 1, then <b class="k2">${pic.x[1].txt()}</b> of column 2. The faint dashed path takes them in the other order and ends at the same point. AB does this once for each column of B.`;
  picBoard.write(picLines());
}
function picInit() {
  picBoard = new Board($('#bd-pic'), 'by hand');
  const { A, B, C } = picMats();
  picPV = new ProductView($('#pic-eq'), {
    input(m, r, c, val, cell) {
      const f = F.parse(val);
      if (!f || Math.abs(f.num()) > 8) { cell.classList.add('bad'); return; }
      cell.classList.remove('bad'); pic.preset = '';
      if (m === 'A') (c === 0 ? pic.a1 : pic.a2)[r] = f; else pic.x[r] = f;
      picUpdate(false, cell);
    },
    change(m, r, c, val, cell) { const f = F.parse(val); if (!f || Math.abs(f.num()) > 8) { cell.classList.remove('bad'); picUpdate(false); } },
  });
  picPV.build({ A, B, C, disp: 'num', editA: true, editB: true, ask: false, titles: [['A', 'its columns are the arrows'], [vec('x'), 'weights (x₁, x₂)'], [`A${vec('x')}`, 'where you land']], syms: ['a', 'x', 'c'], names: ['A', 'x', 'Ax'], maxCell: 46 });
  picPV.paint({ view: 'col', fr: 0, fc: 0, fk: 0, dot: null });
  const svg = $('#pic-svg');
  svg.addEventListener('pointerdown', e => { const hd = e.target.closest('[data-h]'); if (!hd) return; pic.drag = +hd.dataset.h; try { svg.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  svg.addEventListener('pointermove', e => {
    if (pic.drag === null) return;
    const r = svg.getBoundingClientRect(), S = 460, c = S / 2, u = (c - 20) / pic.R;
    const x = ((e.clientX - r.left) / r.width * S - c) / u, y = -((e.clientY - r.top) / r.height * S - c) / u;
    const sn = v => H2(Math.max(-8, Math.min(8, Math.round(v * 2)))), t = [sn(x), sn(y)], cur = pic.drag ? pic.a2 : pic.a1;
    if (t[0].eq(cur[0]) && t[1].eq(cur[1])) return;
    if (pic.drag) pic.a2 = t; else pic.a1 = t;
    pic.preset = ''; picUpdate(true);
  });
  const end = () => { if (pic.drag !== null) { pic.drag = null; picUpdate(false); } };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  ['pic-x1', 'pic-x2'].forEach((id, k) => $('#' + id).addEventListener('input', e => { pic.x[k] = H2(+e.target.value); picUpdate(false); }));
  $('#pic-preset').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const P = PIC_PRESETS[b.dataset.v]; pic.a1 = P[0].map(F.of); pic.a2 = P[1].map(F.of); pic.preset = b.dataset.v; picUpdate(false); });
  picUpdate('instant');
}

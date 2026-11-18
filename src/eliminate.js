/* ---------- Equations tab: Ax = b, and row operations as a matrix E ---------- */
const EL_PRESETS = [
  { id: 'w3', label: '3 equations, whole numbers', A: [[1, 2, -1], [2, 5, -3], [-1, -3, 3]], b: [-1, -4, 4] },
  { id: 'w2', label: '2 equations warm-up', A: [[2, -1], [-5, 3]], b: [7, -18] },
  { id: 'f3', label: '3 equations, fractions appear', A: [[2, -1, 0], [-1, 2, -1], [0, -1, 2]], b: [3, -4, 5] },
  { id: 's3', label: '3 equations, needs a row swap', A: [[0, 1, 2], [1, 0, 3], [4, -3, 8]], b: [4, 4, 6] },
  { id: 'x3', label: '3 equations with no solution', A: [[1, 2, -3], [2, 4, -6], [1, 0, 1]], b: [1, 3, 2] },
  { id: 'i3', label: '3 equations, one is redundant', A: [[1, 2, -3], [2, 4, -6], [1, 0, 1]], b: [1, 2, 2] },
];
const el = { A0: null, b0: null, steps: [], at: 0, E: null, edit: false, hov: 0, hint: '', preset: 'w3', timer: null };
/* el.at is the step in view: 0..k-1 looks back at an applied step, k (the number of steps) is the new E being typed */
const elPast = () => el.at < el.steps.length;
const elCurE = () => elPast() ? el.steps[el.at] : el.E;
let sysPV, sysBoard, elPV, elBoard, elTimer;
const elVars = n => n === 2 ? ['x', 'y'] : ['x', 'y', 'z'];

function elDerive(upto = el.at) {
  const n = el.A0.length; let aug = el.A0.map((r, i) => [...r, el.b0[i]]), R = Mx.I(n);
  for (const E of el.steps.slice(0, upto)) { aug = Mx.mul(E, aug); R = Mx.mul(E, R); }
  return { n, aug, R, A: aug.map(r => r.slice(0, n)), b: aug.map(r => r[n]), vars: elVars(n) };
}
function elSuggest(L) {
  const n = L.length;
  if (L.some(row => row.every(v => v.zero))) return { stuck: true };
  for (let c = 0; c < n; c++) {
    if (range(n).every(r => L[r][c].eq(r === c ? 1 : 0))) continue;
    if (L[c][c].zero) {
      let r = c + 1; while (r < n && L[r][c].zero) r++;
      if (r === n) return { stuck: true };
      return { step: { type: 'swap', i: c, j: r }, why: `Row ${c + 1} has 0 in column ${c + 1}, where a pivot should go. This E swaps it with row ${r + 1}.` };
    }
    if (!L[c][c].one) return { step: { type: 'scale', i: c, c: new F(1).div(L[c][c]) }, why: `This E divides row ${c + 1} by ${L[c][c].txt()} so its pivot becomes 1.` };
    for (let r = 0; r < n; r++) if (r !== c && !L[r][c].zero) return { step: { type: 'add', i: r, j: c, c: L[r][c].neg() }, why: `This E clears the ${L[r][c].txt()} in row ${r + 1}, column ${c + 1}, using row ${c + 1}.` };
  }
  return { done: true };
}
const elChain = k => k === 0 ? 'I' : k <= 4 ? range(k).map(t => 'E' + SUB[k - t]).join('') : `E${subN(k)}⋯E₂E₁`;

/* "R₂ → −2R₁ + 1R₂ + 0R₃": every weight shown, colored like its column of E */
function rowOpH(E, i, cls = 'k') {
  return `R<sub>${i + 1}</sub> → ` + E[i].map((c, k) => {
    const a = c.abs(), co = a.d === 1 ? a.txt() : a.html();
    const sign = k === 0 ? (c.negative ? MINUS : '') : (c.negative ? ` ${MINUS} ` : ' + ');
    return `${sign}<span class="${cls}${k + 1}"><b>${co}</b>R<sub>${k + 1}</sub></span>`;
  }).join('');
}
function rowPlain(E, i) {
  const row = E[i], nz = range(row.length).filter(k => !row[k].zero);
  if (!nz.length) return 'wipes this row out';
  if (nz.length === 1) {
    const k = nz[0];
    if (k === i) return row[k].one ? 'leaves this row alone' : `multiplies row ${i + 1} by ${row[k].txt()}`;
    return row[k].one ? `puts row ${k + 1} here` : `puts ${row[k].txt()} × row ${k + 1} here`;
  }
  if (row[i].one && nz.length === 2) {
    const k = nz.find(t => t !== i), c = row[k], a = c.abs();
    return c.negative ? `subtracts ${a.one ? '' : a.txt() + ' × '}row ${k + 1} from row ${i + 1}` : `adds ${a.one ? '' : a.txt() + ' × '}row ${k + 1} to row ${i + 1}`;
  }
  return `mixes ${nz.length} rows`;
}
function elStepName(E) {
  const d = describeElem(E);
  if (d && d.kind === 'add') return opNote({ type: 'add', i: d.i, j: d.j, c: d.c });
  if (d && d.kind === 'scale') return opNote({ type: 'scale', i: d.i, c: d.c });
  if (d && d.kind === 'swap') return opNote({ type: 'swap', i: d.i, j: d.j });
  return 'several rows at once';
}
function elCheckE() {
  if (Mx.isI(el.E)) return { err: '', idle: true };
  if (detF(el.E).zero) return { err: 'This E cannot be undone: one of its rows is only a mix of its other rows, so applying it would throw an equation away. Give every row something the others do not have.' };
  return { err: '' };
}

function elLoad(p) { el.A0 = Mx.of(p.A); el.b0 = p.b.map(F.of); el.steps = []; el.at = 0; el.E = Mx.I(el.A0.length); el.preset = p.id || ''; el.hov = 0; el.hint = ''; }

function elBuild(mode = 'instant', flash) {
  el.at = Math.max(0, Math.min(el.at, el.steps.length));
  const d = elDerive(), n = d.n, k = el.steps.length, past = elPast();
  el.hov = Math.min(el.hov, n - 1);
  if (!el.E || el.E.length !== n) el.E = Mx.I(n);
  const E = elCurE();
  $('#el-preset').value = el.preset;
  $('#el-edit').setAttribute('aria-pressed', el.edit);
  $('#el-undo').disabled = !k; $('#el-reset').disabled = !k;
  sysPV.build({
    A: d.A, B: d.vars.map(v => [new F(0)]), C: d.b.map(v => [v]), disp: 'num', editA: el.edit, editB: false, editC: el.edit,
    text: { B: r => d.vars[r] }, titles: [['A', 'coefficients'], [vec('x'), `the vector (${d.vars.join(', ')})`], [vec('b'), 'right sides']], syms: ['a', 'x', 'b'], names: ['A', 'vector of unknowns', 'right-side vector'], maxCell: 52, gap: 18, gapNarrow: 12,
  });
  elPV.build({
    A: E, B: d.aug, C: Mx.mul(E, d.aug), disp: 'num', editA: !past, editB: false, sep: { B: n, C: n },
    gutB: elPV.host.parentElement.clientWidth < 540 ? 50 : 60,
    titles: [[`E${subN(el.at + 1)}`, past ? 'applied earlier' : 'type in here'], ['[ A | b ]', past ? 'the system before it' : k ? 'the system now' : 'the system'], [`E${subN(el.at + 1)} · [ A | b ]`, 'the system after it']], syms: ['e', 'a', 'c'], names: ['E', 'System', 'New system'], maxCell: 44,
  });
  if (flash) $$('#sys-eq .cell').forEach(c => c.classList.add('flash'));
  elHistory();
  elPaint(d, false); elTable(d); elStatus(d);
  sysBoard.write(sysLines(d));
  elBoard.write(elLines(d));
}
/* Every applied E, in order, with the one matrix they multiply out to. Stepping back and forth shows that product pick up one E at a time. */
function elHistory() {
  const k = el.steps.length, past = elPast(), n = el.A0.length;
  const mini = (M, hi) => `<span class="mw" style="display:block"><span class="mat" style="--c:${n};--r:${n}">` + M.map((r, i) => r.map((v, j) => `<span class="cell ${hi ? 'on' : 'plain'}${ProductView.sz(v.txt())}" style="grid-area:${i + 1}/${j + 1}${hi ? ';--kc:var(--res)' : ''}">${v.txt()}</span>`).join('')).join('') + '</span></span>';
  $('#el-back').disabled = el.at === 0; $('#el-fwd').disabled = el.at >= k;
  $('#el-pos').textContent = k === 0 ? 'No steps yet' : past ? `Looking back at step ${el.at + 1} of ${k}` : `${k} step${k === 1 ? '' : 's'} applied. Now choosing step ${k + 1}`;
  $('#el-chips').innerHTML = el.steps.map((E, t) => `<button type="button" class="hchip${t === el.at ? ' on' : ''}" data-at="${t}"><b>E${subN(t + 1)}</b> ${elStepName(E)}</button>`).join('') +
    `<button type="button" class="hchip next${!past ? ' on' : ''}" data-at="${k}"><b>E${subN(k + 1)}</b> next, not applied yet</button>`;
  const shown = past ? el.at + 1 : k, P = elDerive(shown).R, solved = shown === k && k > 0 && Mx.isI(elDerive(k).A);
  let h = '';
  if (!shown) h = '<p class="hnote">Nothing applied yet, so the product of the steps is still the identity. Apply an E and it shows up here.</p>';
  else {
    for (let t = shown - 1; t >= 0; t--) h += `<button type="button" class="hmini${t === el.at ? ' on' : ''}" data-at="${t}" aria-label="Look at step ${t + 1}"><small>E${subN(t + 1)}</small>${mini(el.steps[t])}</button>` + (t ? '<span class="hop">·</span>' : '');
    h += `<span class="hop">=</span><span class="hmini prod${solved ? ' inv' : ''}"><small>${solved ? 'A⁻¹' : shown === 1 ? 'one step so far' : 'all ' + shown + ' as one matrix'}</small>${mini(P, true)}</span>`;
    h += `<p class="hnote">${solved ? 'These steps turned A into I, so their product is the inverse of A. ' : ''}Read it right to left: E₁ acts first, and each later E multiplies on the left. Step back and forth to watch the product pick up one E at a time.</p>`;
  }
  $('#el-prod').innerHTML = h;
  $('#el-branch').hidden = !past; $('#el-undo').disabled = !k; $('#el-reset').disabled = !k;
}
/* The unknowns leave their column, turn into a row, and land beside the coefficients of the row in focus. */
/* Row i of E flies over and parks its numbers in front of the rows of [A | b]: the row operation, happening. */
function elGhosts(fly) {
  const host = $('#el-eq'), E = elCurE(), i = el.hov, bx = pvBox(host, 'B'); if (!bx) return;
  const fs = host.parentElement.clientWidth < 540 ? 12 : 15;
  flyGhosts(host, range(E.length).map(k => ({
    src: $(`.cell[data-m="A"][data-r="${i}"][data-c="${k}"]`, host), dst: $(`.cell[data-m="B"][data-r="${k}"][data-c="0"]`, host),
    text: (k ? '+ ' : '') + parTxt(E[i][k]) + ' ×', place: 'gutter', gx: bx.left - 3, fs, cls: 'k' + (k + 1),
  })), fly);
}
function sysGhosts(fly) {
  const host = $('#sys-eq'), d = elDerive(), r = el.hov;
  flyGhosts(host, range(d.n).map(k => ({ src: $(`.cell[data-m="B"][data-r="${k}"]`, host), dst: $(`.cell[data-m="A"][data-r="${r}"][data-c="${k}"]`, host), text: d.vars[k], cls: 'k' + (k + 1) })), fly);
}
function elPaint(d, fly) {
  d = d || elDerive();
  sysPV.paint({ view: 'entry', fr: el.hov, fc: 0, fk: 0, dot: null });
  elPV.paint({ view: 'row', fr: el.hov, fc: 0, fk: 0, dot: null });
  $$('#el-table .trow').forEach(t => t.classList.toggle('on', +t.dataset.r === el.hov));
  const r = el.hov;
  $('#sys-cap').innerHTML = `<b>Row ${r + 1} of A</b> meets (${d.vars.join(', ')}): multiply each pair, add, and the total must be entry ${r + 1} of b.`;
  $('#sys-formed').innerHTML = `<span class="${fly ? 'in' : ''}"><small>equation ${r + 1}</small><span>${eqPretty(d.A[r], d.b[r], d.vars, (k, h) => `<span class="k${k + 1}">${h}</span>`)}</span></span>`;
  sysGhosts(fly); elGhosts(fly);
  sysMark();
}
function sysMark() {
  const body = sysBoard.body;
  $$('.hl', body).forEach(x => x.classList.remove('hl'));
  $$('.bl[data-row]', body).forEach(x => x.classList.toggle('cur', +x.dataset.row === el.hov));
  $$('.bm[data-hl="r"] [data-r="' + el.hov + '"]', body).forEach(x => x.classList.add('hl'));
}
function elTable(d) {
  d = d || elDerive(); const n = d.n, E = elCurE(), past = elPast(), N = Mx.mul(E, d.aug), chk = past ? { err: '', idle: true } : elCheckE();
  $('#el-table').innerHTML = `<div class="thead"><span>Row of E</span><span>read as a row operation</span><span>the equation it produces</span></div>` + range(n).map(i =>
    `<button type="button" class="trow${i === el.hov ? ' on' : ''}" data-r="${i}"><span class="tl">Row ${i + 1}</span><span class="rop">${rowOpH(E, i)}<small>${rowPlain(E, i)}</small></span><span class="neq">${eqPretty(N[i].slice(0, n), N[i][n], d.vars)}</span></button>`).join('');
  $('#el-err').textContent = chk.err;
  $('#el-apply').disabled = !!chk.err || !!chk.idle;
  $('#el-ident').disabled = !!chk.idle; $('#el-suggest').disabled = past;
  $('#el-hint').innerHTML = past ? `<b>Looking back.</b> This is step ${el.at + 1} as it was applied, so it cannot be edited here. Use the arrows to move through the steps.` : el.hint || (chk.idle ? 'This E is the identity right now, so it changes nothing. Change a number in it, or ask for a suggestion.' : '');
}
function elStatus(d) {
  const st = $('#el-status'), n = d.n, k = el.steps.length; st.className = 'status'; st.hidden = elPast();
  const zr = range(n).find(r => d.A[r].every(v => v.zero));
  if (Mx.isI(d.A)) {
    st.classList.add('win');
    st.innerHTML = `<b>Solved: ${d.vars.map((v, i) => `${v} = ${d.b[i].html()}`).join(', ')}.</b> The left block is I, so each equation names one unknown.` +
      (k ? ` Your ${k} step${k === 1 ? '' : 's'} multiplied together, ${elChain(k)}, turned A into I. That one matrix is A⁻¹: see it in the history above.<br><button type="button" class="btn" id="el-check">Check it in Multiply: A⁻¹ × A</button>` : '');
  } else if (zr !== undefined) {
    st.classList.add('stuck');
    st.innerHTML = d.b[zr].zero
      ? `<b>Row ${zr + 1} now reads 0 = 0.</b> That equation was only a mix of the others, so it adds no information. The left block can never become I: there is not one single solution.`
      : `<b>Row ${zr + 1} now reads 0 = ${d.b[zr].html()}.</b> No ${d.vars.join(', ')} can make that true, so the system has no solution.`;
  } else if (elSuggest(d.A).stuck) {
    st.classList.add('stuck');
    st.innerHTML = '<b>No pivot is available</b> in the next column, so the left block can never become I. There is not one single solution.';
  } else {
    st.innerHTML = `<b>Goal:</b> apply E after E until the left block is I. Then the equations read ${d.vars.map(v => v + ' = a number').join(', ')}.`;
  }
}
/* board 1: the matrix equation becomes equations, one dot product per row */
function sysLines(d) {
  const n = d.n, ck = k => 'ck' + (k + 1), eqs = W('=');
  const L = [{ cls: 'sm', html: W(`A${vec('x')} = ${vec('b')}`, 'cy ul') + W(`, where ${vec('x')} = (${d.vars.join(', ')}), is one dot product per row`, 'cd') }];
  L.push({ html: G(bm(d.A.map(r => r.map(v => v.html())), '', (r, c) => ck(c), 'r') + colv(d.vars, '', r => ck(r))) + G(eqs + colv(d.b.map(v => v.html()), 'cy', null, 'r')) });
  range(n).forEach(r => {
    const dotp = sum(range(n).map(k => W(`(${d.A[r][k].html()})(${d.vars[k]})`, ck(k))));
    const pretty = eqPretty(d.A[r], d.b[r], d.vars, (k, h) => `<span class="${ck(k)}">${h}</span>`);
    L.push({ cls: 'sm row', attr: `data-row="${r}"`, html: W(`row ${r + 1}:`, 'cd') + dotp + G(eqs + W(d.b[r].html(), 'cy')) + G(W('→', 'cd') + W(pretty, 'box')) });
  });
  L.push({ cls: 'sm', html: W(`${n === 2 ? 'Two' : 'Three'} dot products, ${n === 2 ? 'two' : 'three'} equations. Same information, written two ways.`, 'cg') });
  return L;
}
/* board 2: the row of E in focus, done the old way by scaling and adding equations */
function elLines(d) {
  const n = d.n, i = el.hov, E = elCurE(), w = E[i], ck = k => 'ck' + (k + 1), N = Mx.mul(E, d.aug);
  const L = [{ cls: 'sm', html: W(`Row ${i + 1} of E<sub>${el.at + 1}</sub>`, 'cy ul') + rowv(w.map(v => v.html()), '', (r, c) => ck(c)) + W('says', 'cd') + W(rowOpH(E, i, 'ck'), '') }];
  const nz = range(n).filter(k => !w[k].zero);
  const row = (label, cls, coefs, rhs, showZero) => {
    let seen = false, h = W(label, cls + ' lab');
    coefs.forEach((c, v) => {
      if (c.zero) { h += showZero ? W((v ? '+ ' : '') + '0' + d.vars[v], 'cd') : W('', ''); if (showZero) seen = true; return; }
      h += W(termH(c, d.vars[v], !seen), cls); seen = true;
    });
    if (!seen) h = W(label, cls + ' lab') + coefs.map((c, v) => W(v === n - 1 ? '0' : '', cls)).join('');
    return h + W('=', cls) + W(rhs.html(), cls);
  };
  if (nz.length === 1 && nz[0] === i && w[i].one) {
    L.push({ cls: 'sm', html: W(`A 1 in its own spot and 0 everywhere else: equation ${i + 1} is left alone.`, 'cg') });
    L.push({ html: W(eqPretty(d.A[i], d.b[i], d.vars), 'cy box') });
  } else if (!nz.length) {
    L.push({ cls: 'sm', html: W('Every weight is 0, so this row would be wiped out. That can never be undone.', 'ck3') });
  } else {
    let g = '';
    nz.forEach(k => { g += row(`${w[k].par()} × eq ${k + 1}:`, ck(k), d.A[k].map(v => v.mul(w[k])), d.b[k].mul(w[k]), false); });
    g += `<span class="w rule"></span>` + row(nz.length > 1 ? 'add them up:' : `new eq ${i + 1}:`, 'cy', N[i].slice(0, n), N[i][n], true);
    L.push({ html: `<span class="eg" style="grid-template-columns:auto repeat(${n},auto) auto auto">${g}</span>` });
    L.push({ cls: 'sm', html: W(`so equation ${i + 1} becomes`, 'cd') + W(eqPretty(N[i].slice(0, n), N[i][n], d.vars), 'cy box') });
    const zeros = range(n).filter(k => w[k].zero);
    if (zeros.length) L.push({ cls: 'sm', html: W(`Weight 0 on equation${zeros.length > 1 ? 's' : ''} ${zeros.map(k => k + 1).join(' and ')}: ${zeros.length > 1 ? 'they sit' : 'it sits'} this one out.`, 'cd') });
  }
  L.push({ cls: 'sm', html: W('Scaling and adding equations never changes the solution. E just writes down how much of each.', 'cg') });
  return L;
}
function elRefreshE(mode = 'fast') {
  const d = elDerive();
  elPV.setValues('C', Mx.mul(elCurE(), d.aug)); elTable(d);
  elBoard.write(elLines(d));
}
function elStopPlay() { if (el.timer) { clearInterval(el.timer); el.timer = null; } const b = $('#el-play'); if (b) b.textContent = 'Play to the end'; }
function elApply() {
  if (elPast() || elCheckE().err || Mx.isI(el.E)) return;
  el.steps.push(el.E.map(r => r.slice())); el.at = el.steps.length; el.E = Mx.I(el.A0.length); el.edit = false; el.hint = '';
  elBuild('fast', true);
}

function elInit() {
  sysBoard = new Board($('#bd-sys'), 'by hand'); sysBoard.after = sysMark;
  elBoard = new Board($('#bd-el'), 'by hand');
  $('#el-preset').innerHTML = EL_PRESETS.map(p => `<option value="${p.id}">${p.label}</option>`).join('') + '<option value="">Your own system</option>';
  const focus = r => { if (el.hov !== r) { el.hov = r; const d = elDerive(); elPaint(d, true); elBoard.write(elLines(d)); } };
  sysPV = new ProductView($('#sys-eq'), {
    fit() { sysGhosts(false); },
    hover(m, r) { focus(r); }, click(m, r) { focus(r); },
    input(m, r, c, val, cell) {
      const f = F.parse(val); if (!f) { cell.classList.add('bad'); return; }
      cell.classList.remove('bad'); if (m === 'A') el.A0[r][c] = f; else el.b0[r] = f;
      el.preset = ''; $('#el-preset').value = '';
      const d = elDerive(); elPV.setValues('B', d.aug); elPV.setValues('C', Mx.mul(elCurE(), d.aug));
      elPaint(d, false); elTable(d); elStatus(d); sysBoard.write(sysLines(d)); elBoard.write(elLines(d));
    },
    change(m, r, c, val, cell) { if (!F.parse(val)) { cell.value = (m === 'A' ? el.A0[r][c] : el.b0[r]).str(); cell.classList.remove('bad'); } },
  });
  elPV = new ProductView($('#el-eq'), {
    fit() { if (el.A0) elGhosts(false); },
    hover(m, r) { focus(r); }, click(m, r) { focus(r); },
    input(m, r, c, val, cell) {
      if (m !== 'A' || elPast()) return;
      const f = F.parse(val); if (!f) { cell.classList.add('bad'); return; }
      cell.classList.remove('bad'); el.E[r][c] = f; el.hint = ''; const moved = el.hov !== r; el.hov = r; elPaint(null, moved); elRefreshE();
    },
    change(m, r, c, val, cell) { if (m === 'A' && !F.parse(val)) { cell.value = el.E[r][c].str(); cell.classList.remove('bad'); } },
  });
  $('#el-table').addEventListener('mouseover', e => { const t = e.target.closest('.trow'); if (t) focus(+t.dataset.r); });
  $('#el-table').addEventListener('click', e => { const t = e.target.closest('.trow'); if (t) focus(+t.dataset.r); });
  $('#el-preset').addEventListener('change', e => { const p = EL_PRESETS.find(x => x.id === e.target.value); if (p) { elStopPlay(); el.edit = false; elLoad(p); elBuild(); } });
  $('#el-edit').addEventListener('click', () => { elStopPlay(); el.edit = !el.edit; if (el.edit) { el.steps = []; el.at = 0; el.E = Mx.I(el.A0.length); el.hint = ''; } elBuild(); });
  $('#el-undo').addEventListener('click', () => { elStopPlay(); el.steps.pop(); el.at = el.steps.length; el.hint = ''; elBuild(); });
  const go = t => { elStopPlay(); el.at = Math.max(0, Math.min(el.steps.length, t)); el.hint = ''; elBuild(); elPaint(null, true); };
  $('#el-back').addEventListener('click', () => go(el.at - 1));
  $('#el-fwd').addEventListener('click', () => go(el.at + 1));
  $('#el-hist').addEventListener('click', e => { const b = e.target.closest('[data-at]'); if (b) go(+b.dataset.at); });
  $('#el-branch').addEventListener('click', () => { elStopPlay(); el.E = el.steps[el.at].map(r => r.slice()); el.steps = el.steps.slice(0, el.at); el.at = el.steps.length; el.hint = 'The later steps are gone. This E is the old step, ready to edit or apply again.'; elBuild(); });
  $('#el-reset').addEventListener('click', () => { elStopPlay(); el.steps = []; el.at = 0; el.E = Mx.I(el.A0.length); el.hint = ''; elBuild(); });
  $('#el-ident').addEventListener('click', () => { elStopPlay(); el.E = Mx.I(el.A0.length); el.hint = ''; elBuild(); });
  $('#el-apply').addEventListener('click', () => { elStopPlay(); el.hint = ''; elApply(); });
  const fill = () => {
    if (elPast()) { el.at = el.steps.length; elBuild(); }
    const d = elDerive(), s = elSuggest(d.A);
    if (s.step) {
      el.E = elemMatrix(s.step, d.n); el.hov = s.step.i; el.hint = '<b>Suggested:</b> ' + s.why + ' Read its rows below, then apply it.';
      elPV.setValues('A', el.E); elPV.setValues('C', Mx.mul(el.E, d.aug)); elPaint(d, true); elTable(d); elBoard.write(elLines(d));
    } else { el.hint = s.done ? '<b>Nothing left to do.</b> The left block is already I.' : '<b>No E can finish this.</b> See the note above the table.'; elTable(d); }
    return s;
  };
  $('#el-suggest').addEventListener('click', () => { elStopPlay(); fill(); });
  $('#el-play').addEventListener('click', () => {
    if (el.timer) { elStopPlay(); return; }
    if (elPast()) { el.at = el.steps.length; elBuild(); }
    let armed = !Mx.isI(el.E) && !elCheckE().err;
    const tick = () => {
      if (armed) { armed = false; elApply(); if (!elSuggest(elDerive().A).step) elStopPlay(); return; }
      const s = fill(); if (!s.step) { elStopPlay(); return; } armed = true;
    };
    tick(); el.timer = setInterval(tick, 1500); $('#el-play').textContent = 'Pause';
  });
  $('#el-status').addEventListener('click', e => {
    if (e.target.id !== 'el-check') return;
    const d = elDerive(el.steps.length);
    mul.A = d.R; mul.B = el.A0.map(r => r.slice()); mul.view = 'row'; mul.disp = 'num'; mul.edit = false; mul.practice = false; mul.preset = '';
    mul.note = 'This A is every E from the Equations tab multiplied together. Times the original coefficient matrix, it gives the identity.';
    mul.fr = mul.fc = mul.fk = 0; mul.pin = mul.hover = null;
    location.hash = '#multiply'; showTab('multiply'); mulBuild('instant');
  });
}

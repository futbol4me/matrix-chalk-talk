'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const range = n => Array.from({ length: n }, (_, i) => i);
const MINUS = '−';

/* ---------- exact fractions ---------- */
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }
class F {
  constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); this.n = n / g; this.d = d / g; }
  static of(x) { return x instanceof F ? x : new F(x, 1); }
  static parse(s) {
    s = String(s).trim().replace(/−/g, '-').replace(/\s+/g, '');
    let m;
    if ((m = /^(-?\d{1,4})$/.exec(s))) return new F(+m[1], 1);
    if ((m = /^(-?\d{1,4})\/(\d{1,4})$/.exec(s))) return +m[2] === 0 ? null : new F(+m[1], +m[2]);
    if ((m = /^(-?)(\d{0,3})\.(\d{1,3})$/.exec(s))) { const d = 10 ** m[3].length; const n = (+(m[2] || 0)) * d + +m[3]; return new F(m[1] ? -n : n, d); }
    return null;
  }
  add(o) { o = F.of(o); return new F(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = F.of(o); return new F(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = F.of(o); return new F(this.n * o.n, this.d * o.d); }
  div(o) { o = F.of(o); return new F(this.n * o.d, this.d * o.n); }
  neg() { return new F(-this.n, this.d); }
  abs() { return new F(Math.abs(this.n), this.d); }
  eq(o) { o = F.of(o); return this.n === o.n && this.d === o.d; }
  get zero() { return this.n === 0; }
  get one() { return this.n === 1 && this.d === 1; }
  get negative() { return this.n < 0; }
  num() { return this.n / this.d; }
  str() { return this.d === 1 ? '' + this.n : this.n + '/' + this.d; }
  txt() { return this.str().replace('-', MINUS); }
  html() { return this.d === 1 ? this.txt() : (this.n < 0 ? MINUS : '') + `<span class="fr"><b>${Math.abs(this.n)}</b><b>${this.d}</b></span>`; }
  par() { return this.n < 0 ? '(' + this.html() + ')' : this.html(); }
}

const Mx = {
  of: a => a.map(r => r.map(F.of)),
  I: n => range(n).map(i => range(n).map(j => new F(i === j ? 1 : 0))),
  mul(A, B) {
    const n = B.length, p = B[0].length;
    return A.map(row => range(p).map(j => { let s = new F(0); for (let k = 0; k < n; k++) s = s.add(row[k].mul(B[k][j])); return s; }));
  },
  eq: (A, B) => A.length === B.length && A[0].length === B[0].length && A.every((r, i) => r.every((v, j) => v.eq(B[i][j]))),
  isI: A => A.length === A[0].length && Mx.eq(A, Mx.I(A.length)),
  str: A => A.map(r => r.map(v => v.str())),
  parse: S => S.map(r => r.map(s => F.parse(s) || new F(0))),
};

const SUB = '₀₁₂₃₄₅₆₇₈₉';
/* a vector name with an arrow over it, so the vector x is never confused with the number x */
const vec = l => `<span class="vec">${l}</span>`;
const subN = k => String(k).split('').map(d => SUB[+d]).join('');
const symT = (l, i, j) => l + SUB[i + 1] + SUB[j + 1];
const symH = (l, i, j) => `${l}<sub>${i + 1}${j + 1}</sub>`;
const POOL = [-2, -1, 0, 1, 1, 2, 2, 3, 4];
const rnd = () => new F(POOL[Math.floor(Math.random() * POOL.length)]);

/* ---------- row operations and elementary matrices ---------- */
function elemMatrix(s, n) {
  const E = Mx.I(n);
  if (s.type === 'add') E[s.i][s.j] = s.c;
  else if (s.type === 'scale') E[s.i][s.i] = s.c;
  else { const t = E[s.i]; E[s.i] = E[s.j]; E[s.j] = t; }
  return E;
}
function opNote(s, L = 'R') {
  const r = k => `${L}<sub>${k + 1}</sub>`;
  if (s.type === 'swap') return `${r(s.i)} ↔ ${r(s.j)}`;
  if (s.type === 'scale') {
    const co = s.c.eq(-1) ? MINUS : (s.c.d === 1 ? s.c.txt() : '(' + s.c.html() + ')');
    return `${r(s.i)} → ${co}${r(s.i)}`;
  }
  const a = s.c.abs(), co = a.one ? '' : (a.d === 1 ? a.txt() : '(' + a.html() + ')');
  return `${r(s.i)} → ${r(s.i)} ${s.c.negative ? MINUS : '+'} ${co}${r(s.j)}`;
}
/* Recognize a square matrix that is "the identity with one change" (or a permutation / diagonal). */
function describeElem(X) {
  const n = X.length;
  if (n !== X[0].length || n < 2) return null;
  if (Mx.isI(X)) return { kind: 'identity' };
  const p = [];
  let perm = true;
  for (let i = 0; i < n && perm; i++) {
    const ones = range(n).filter(j => X[i][j].one), zeros = range(n).filter(j => X[i][j].zero);
    if (ones.length === 1 && zeros.length === n - 1) p.push(ones[0]); else perm = false;
  }
  if (perm && new Set(p).size === n) {
    const moved = range(n).filter(i => p[i] !== i);
    return moved.length === 2 ? { kind: 'swap', i: moved[0], j: moved[1] } : { kind: 'perm' };
  }
  const off = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && !X[i][j].zero) off.push([i, j]);
  const dg = range(n).map(i => X[i][i]);
  if (off.length === 0) {
    const ch = range(n).filter(i => !dg[i].one);
    return ch.length === 1 && !dg[ch[0]].zero ? { kind: 'scale', i: ch[0], c: dg[ch[0]] } : { kind: 'diag' };
  }
  if (off.length === 1 && dg.every(d => d.one)) return { kind: 'add', i: off[0][0], j: off[0][1], c: X[off[0][0]][off[0][1]] };
  return null;
}

/* ---------- chalkboard ---------- */
const W = (h, c = '') => `<span class="w ${c}">${h}</span>`;
const G = h => `<span class="grp">${h}</span>`;
/* terms joined by +, each kept on one line with its sign; `lead` goes in front of the first */
const sum = (list, lead = '') => list.map((t, k) => G((k ? W('+') : lead) + t)).join('');
/* hl: which way this matrix can be highlighted on the board: 'r' (by row), 'c' (by column), 'rc' (single entry) */
function bm(rows, cls = '', cellCls, hl = '') {
  const n = rows[0].length;
  return `<span class="w bm ${cls}"${hl ? ` data-hl="${hl}"` : ''}><span class="bg" style="grid-template-columns:repeat(${n},auto)">` +
    rows.map((r, i) => r.map((v, j) => `<span data-r="${i}" data-c="${j}" class="${cellCls ? cellCls(i, j) : ''}">${v}</span>`).join('')).join('') + '</span></span>';
}
const colv = (vals, cls, cc, hl) => bm(vals.map(v => [v]), cls, cc, hl);
const rowv = (vals, cls, cc, hl) => bm([vals], cls, cc, hl);
function detF(M) {
  if (M.length === 1) return M[0][0];
  if (M.length === 2) return M[0][0].mul(M[1][1]).sub(M[0][1].mul(M[1][0]));
  let s = new F(0);
  for (let j = 0; j < M.length; j++) {
    const minor = M.slice(1).map(r => r.filter((_, c) => c !== j));
    const t = M[0][j].mul(detF(minor)); s = j % 2 ? s.sub(t) : s.add(t);
  }
  return s;
}
/* one signed term of an equation, e.g. "− 4y"; `first` drops the leading plus, `full` keeps a coefficient of 1 */
function termH(c, v, first, full) {
  const a = c.abs(), co = (a.one && !full) ? '' : (a.d === 1 ? a.txt() : a.html());
  return (first ? (c.negative ? MINUS : '') : (c.negative ? MINUS + ' ' : '+ ')) + co + v;
}
function eqPretty(coefs, rhs, vars, wrap = (k, h) => h) {
  const nz = range(coefs.length).filter(k => !coefs[k].zero);
  return (nz.length ? nz.map((k, t) => wrap(k, termH(coefs[k], vars[k], t === 0))).join(' ') : '0') + ' = ' + rhs.html();
}

class Board {
  constructor(el, title, opts = {}) {
    this.el = el; this.after = null; this.lines = []; this.stepMode = false; this.shown = 0;
    el.innerHTML = `<div class="bd-head"><span class="bd-title">${title}</span><div class="bd-ctl">` +
      (opts.steps === false ? '' : `<button type="button" data-a="step" aria-pressed="false">One line at a time</button><button type="button" data-a="next" hidden>Next line</button>`) +
      `</div></div><div class="bd-body"></div>`;
    this.body = $('.bd-body', el);
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'step') {
        this.stepMode = !this.stepMode; b.setAttribute('aria-pressed', this.stepMode);
        $('[data-a=next]', el).hidden = !this.stepMode;
        this.shown = this.stepMode ? 1 : this.lines.length;
      } else if (this.shown < this.lines.length) this.shown++;
      this.reveal();
    });
  }
  static key(l) { return (l.cls || '') + '|' + (l.attr || '') + '|' + l.html; }
  static line(l) {
    const d = document.createElement('div'); d.className = 'bl ' + (l.cls || '');
    const m = l.attr && /^([\w-]+)="([^"]*)"$/.exec(l.attr); if (m) d.setAttribute(m[1], m[2]);
    d.innerHTML = l.html; return d;
  }
  /* Lines that did not change are left in the page untouched, so a moving highlight is the only thing that moves. */
  write(lines) {
    const old = this.lines, kids = this.body.children;
    if (old.length === lines.length && kids.length === lines.length) {
      lines.forEach((l, i) => { if (Board.key(l) !== Board.key(old[i])) this.body.replaceChild(Board.line(l), kids[i]); });
    } else this.body.replaceChildren(...lines.map(Board.line));
    this.lines = lines;
    this.shown = this.stepMode ? Math.max(1, Math.min(this.shown, lines.length)) : lines.length;
    this.reveal();
    if (this.after) this.after();
  }
  reveal() {
    Array.from(this.body.children).forEach((e, i) => e.classList.toggle('hid', i >= this.shown));
    const nx = $('[data-a=next]', this.el); if (nx) nx.disabled = this.shown >= this.lines.length;
  }
}

/* Copies of source cells fly to a target. Each item: { src, dst, text, cls, place }.
   place 'right' / 'left': squeeze into dst cell, beside its number.
   place 'gutter': right-aligned at client x = gx, level with dst.   place 'below': centered under dst at client y = gy.
   opts.plus adds a + between consecutive items. */
/* nothing flies until the viewer first points at (or keys into) the matrices: see armGhosts in main.js */
let ghostsOn = false;
function flyGhosts(host, items, fly, opts = {}) {
  $$('.ghost,.gplus', host).forEach(x => x.remove());
  $$('.hasvar', host).forEach(c => { c.classList.remove('hasvar'); c.style.paddingRight = c.style.paddingLeft = c.style.fontSize = ''; });
  if (!ghostsOn) return;
  items = items.filter(it => it.src && it.dst);
  if (!items.length || !host.offsetWidth) return;
  const still = !fly || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  items.forEach(it => {
    it.place = it.place || 'right';
    const g = document.createElement('span'); g.className = 'ghost ' + (it.cls || ''); g.textContent = it.text; g.setAttribute('aria-hidden', 'true');
    host.appendChild(g); it.g = g;
    if (it.place === 'right' || it.place === 'left') {
      const w = it.dst.getBoundingClientRect().width, base = (it.dst.value !== undefined ? it.dst.value : it.dst.textContent) || '';
      const fs = Math.max(8, Math.min(w * .38, w * 1.7 / (base.length + it.text.length)));
      g.style.fontSize = fs + 'px'; it.gw = g.offsetWidth; it.nw = base.length * fs * .57; it.pad = it.gw + 4;
      it.dst.classList.add('hasvar'); it.dst.style.fontSize = fs + 'px';
      it.dst.style[it.place === 'right' ? 'paddingRight' : 'paddingLeft'] = it.pad + 'px';
    } else { g.style.fontSize = (it.fs || 14) + 'px'; it.gw = g.offsetWidth; }
  });
  const hb = host.getBoundingClientRect();
  const at = (x, y, al) => `translate(${x - hb.left}px,${y - hb.top}px) translate(${al === 'r' ? '-100%' : '-50%'},-50%)`;
  items.forEach((it, k) => {
    const src = it.src.getBoundingClientRect(), d = it.dst.getBoundingClientRect();
    let x, y = d.top + d.height / 2, al = 'c';
    if (it.place === 'right') x = Math.min(d.right - it.gw / 2 - 2, d.left + (d.width - it.pad) / 2 + it.nw / 2 + 3 + it.gw / 2);
    else if (it.place === 'left') x = Math.max(d.left + it.gw / 2 + 2, d.left + it.pad + (d.width - it.pad) / 2 - it.nw / 2 - 3 - it.gw / 2);
    else if (it.place === 'gutter') { x = it.gx; al = 'r'; }
    else { x = d.left + d.width / 2; y = it.gy; }
    it.x = x; it.y = y;
    const to = at(x, y, al);
    if (still) it.g.style.transform = to;
    else {
      it.g.style.transform = at(src.left + src.width / 2, src.top + src.height / 2, 'c');
      void it.g.offsetWidth;
      it.g.style.transition = `transform .84s cubic-bezier(.4,.1,.25,1) ${k * 130}ms`; it.g.style.transform = to;
    }
  });
  if (opts.plus) items.slice(0, -1).forEach((it, k) => {
    const d = it.dst.getBoundingClientRect(), n = items[k + 1].dst.getBoundingClientRect();
    const vert = Math.abs(n.top - d.top) > Math.abs(n.left - d.left);
    const px = vert ? d.left + d.width / 2 : (d.right + n.left) / 2, py = vert ? (d.bottom + n.top) / 2 : it.y;
    const p = document.createElement('span'); p.className = 'gplus' + (still ? '' : ' in'); p.textContent = '+'; p.setAttribute('aria-hidden', 'true');
    p.style.transform = at(px, py, 'c'); host.appendChild(p);
  });
}
/* the bracketed box around one matrix of a ProductView */
const pvBox = (host, m) => { const t = $(`.mat[data-m="${m}"]`, host); return t ? t.parentElement.getBoundingClientRect() : null; };
const parTxt = v => v.negative ? '(' + v.txt() + ')' : v.txt();

/* ---------- typed product X · Y = Z ---------- */
class ProductView {
  constructor(host, cb = {}) {
    this.host = host; this.cb = cb; this.s = null;
    const at = e => { const c = e.target.closest('.cell'); return c && host.contains(c) ? c : null; };
    host.addEventListener('mouseover', e => { const c = at(e); if (c && cb.hover) cb.hover(c.dataset.m, +c.dataset.r, +c.dataset.c); });
    host.addEventListener('focusin', e => { const c = at(e); if (c && cb.hover) cb.hover(c.dataset.m, +c.dataset.r, +c.dataset.c); });
    host.addEventListener('mouseleave', () => cb.leave && cb.leave());
    host.addEventListener('click', e => { const c = at(e); if (c && cb.click) cb.click(c.dataset.m, +c.dataset.r, +c.dataset.c); });
    host.addEventListener('input', e => { const c = at(e); if (c && cb.input) cb.input(c.dataset.m, +c.dataset.r, +c.dataset.c, c.value, c); });
    host.addEventListener('change', e => { const c = at(e); if (c && cb.change) cb.change(c.dataset.m, +c.dataset.r, +c.dataset.c, c.value, c); });
    if (window.ResizeObserver) new ResizeObserver(() => this.fit()).observe(host.parentElement);
  }
  static sz(t) { return t.length > 5 ? ' xs' : t.length > 3 ? ' sm' : ''; }
  build(s) {
    this.s = s;
    const sym = s.disp === 'sym', names = s.names || ['A', 'B', 'AB'];
    const blk = (m, X, idx) => {
      const R = X.length, Cn = X[0].length; let h = '';
      for (let r = 0; r < R; r++) for (let c = 0; c < Cn; c++) {
        const kc = m === 'A' ? c : m === 'B' ? r : -1;
        const t = (s.text && s.text[m]) ? s.text[m](r, c) : sym ? symT(s.syms[idx], r, c) : X[r][c].txt();
        const pos = `grid-area:${r + 1}/${c + 1}`, lab = `${names[idx]}, row ${r + 1}, column ${c + 1}`;
        const d = `data-m="${m}" data-r="${r}" data-c="${c}"`;
        if (m !== 'C' || s.editC) {
          const ed = (m === 'A' ? s.editA : m === 'B' ? s.editB : s.editC) && !sym && !(s.text && s.text[m]);
          h += `<input class="cell${m === 'C' ? ' res' : ''}${ProductView.sz(t)}" ${d} style="${pos}${m === 'C' ? '' : `;--kc:var(--k${kc + 1})`}" value="${ed ? X[r][c].str() : t}" ${ed ? '' : 'readonly tabindex="-1"'} aria-label="${lab}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
        } else if (s.ask) {
          const v = (s.ans && s.ans[r + ',' + c]) || '', f = F.parse(v), ok = f && f.eq(X[r][c]);
          h += `<input class="cell res ask${ok ? ' good' : ''}" ${d} style="${pos}" value="${v.replace(/"/g, '')}" ${ok ? 'readonly' : ''} aria-label="${lab}, your answer" autocomplete="off" inputmode="text" spellcheck="false">`;
        } else h += `<div class="cell res${ProductView.sz(t)}" ${d} style="${pos}" aria-label="${lab}">${t}</div>`;
      }
      const [t1, t2] = s.titles[idx];
      if (s.sep && s.sep[m] != null) h += `<i class="vsep" style="grid-area:1/${s.sep[m] + 1}/${R + 1}/${s.sep[m] + 2}"></i>`;
      return `<div class="mb" data-m="${m}"><div class="mt"><b>${t1}</b><span>${t2}</span></div><div class="mw"><div class="mat" data-m="${m}" style="--c:${Cn};--r:${R}">${h}</div></div></div>`;
    };
    const rr = Math.max(s.A.length, s.B.length);
    this.host.style.setProperty('--r', rr);
    this.host.classList.toggle('gutB', !!s.gutB); this.host.classList.toggle('padBelow', !!s.below);
    this.host.style.setProperty('--gut', (s.gutB || 0) + 'px');
    this.host.innerHTML = blk('A', s.A, 0) + `<div class="op" aria-hidden="true">×</div>` + blk('B', s.B, 1) + `<div class="op" aria-hidden="true">=</div>` + blk('C', s.C, 2);
    this.fit();
  }
  fit() {
    const s = this.s; if (!s) return;
    const Wd = this.host.parentElement.clientWidth; if (!Wd) return;
    const tc = s.A[0].length + s.B[0].length + s.C[0].length, narrow = Wd < 540;
    const gap = narrow ? (s.gapNarrow || 3) : (s.gap || 6), opgap = narrow ? 3 : 10;
    let fixed = narrow ? (tc - 3) * gap + 3 * 14 + 2 * 11 + 4 * opgap + 6 : (tc - 3) * gap + 3 * 24 + 2 * 14 + 4 * opgap + 8;
    fixed += (s.gutB || 0) + (s.gutB && narrow ? 16 : 0);
    const cell = Math.max(22, Math.min(s.maxCell || 46, Math.floor((Wd - fixed) / tc)));
    this.host.classList.toggle('narrow', narrow);
    this.host.style.setProperty('--cell', cell + 'px');
    this.host.style.setProperty('--gap', gap + 'px');
    this.host.style.setProperty('--opgap', opgap + 'px');
    const sig = cell + '/' + gap + '/' + narrow;
    if (sig !== this._sig) { this._sig = sig; if (this.cb.fit) this.cb.fit(); }
  }
  setValues(m, X, skip) {
    const s = this.s, idx = m === 'A' ? 0 : m === 'B' ? 1 : 2; s[m] = X;
    $$(`.cell[data-m="${m}"]`, this.host).forEach(c => {
      if (c === skip || c.classList.contains('ask')) return;
      const v = X[+c.dataset.r][+c.dataset.c];
      const t = (s.text && s.text[m]) ? s.text[m](+c.dataset.r, +c.dataset.c) : s.disp === 'sym' ? symT(s.syms[idx], +c.dataset.r, +c.dataset.c) : v.txt();
      if (c.tagName === 'INPUT') c.value = c.readOnly ? t : v.str(); else c.textContent = t;
      c.classList.remove('sm', 'xs', 'bad'); const z = ProductView.sz(t).trim(); if (z) c.classList.add(z);
    });
  }
  paint(p) {
    $$('.ring', this.host).forEach(e => e.remove());
    for (const c of $$('.cell', this.host)) {
      const m = c.dataset.m, r = +c.dataset.r, k = +c.dataset.c; let on = false, ing = false, dim = false;
      if (m === 'A') { if (p.view === 'col') ing = true; else if (p.view === 'outer') { on = k === p.fk; dim = !on; } else on = r === p.fr; }
      else if (m === 'B') { if (p.view === 'row') ing = true; else if (p.view === 'outer') { on = r === p.fk; dim = !on; } else on = k === p.fc; }
      else { if (p.view === 'col') on = k === p.fc; else if (p.view === 'row') on = r === p.fr; else if (p.view === 'entry') on = r === p.fr && k === p.fc; else ing = true; }
      const d = !!p.dot && ((m === 'A' && r === p.dot[0]) || (m === 'B' && k === p.dot[1]) || (m === 'C' && r === p.dot[0] && k === p.dot[1]));
      c.classList.toggle('on', on); c.classList.toggle('ing', ing); c.classList.toggle('dim', dim); c.classList.toggle('dot', d);
      if (m === 'C' && p.cGood) c.classList.toggle('good', p.cGood(r, k));
    }
    const s = this.s, m = s.A.length, n = s.B.length, q = s.B[0].length;
    const ring = (mm, r1, c1, r2, c2, color, thin) => {
      const el = document.createElement('i'); el.className = 'ring' + (thin ? ' thin' : '');
      el.style.gridArea = `${r1 + 1}/${c1 + 1}/${r2 + 2}/${c2 + 2}`; el.style.setProperty('--rc', color);
      $(`.mat[data-m="${mm}"]`, this.host).appendChild(el);
    };
    const kc = k => `var(--k${k + 1})`;
    if (p.view === 'col') {
      range(n).forEach(k => ring('A', 0, k, m - 1, k, kc(k), true));
      ring('B', 0, p.fc, n - 1, p.fc, 'var(--res)'); ring('C', 0, p.fc, m - 1, p.fc, 'var(--res)');
    } else if (p.view === 'row') {
      range(n).forEach(k => ring('B', k, 0, k, q - 1, kc(k), true));
      ring('A', p.fr, 0, p.fr, n - 1, 'var(--res)'); ring('C', p.fr, 0, p.fr, q - 1, 'var(--res)');
    } else if (p.view === 'entry') {
      ring('A', p.fr, 0, p.fr, n - 1, 'var(--ink)'); ring('B', 0, p.fc, n - 1, p.fc, 'var(--ink)'); ring('C', p.fr, p.fc, p.fr, p.fc, 'var(--res)');
    } else {
      ring('A', 0, p.fk, m - 1, p.fk, kc(p.fk)); ring('B', p.fk, 0, p.fk, q - 1, kc(p.fk));
    }
  }
}

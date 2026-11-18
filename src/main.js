/* ---------- tabs and boot ---------- */
const TABS = ['multiply', 'equations', 'picture'];
let curTab = '';
function showTab(t) {
  if (!TABS.includes(t)) t = 'multiply';
  if (t === curTab) return;
  curTab = t;
  TABS.forEach(n => { $('#t-' + n).hidden = n !== t; });
  $$('.tabbtn').forEach(a => { if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (t !== 'equations') elStopPlay();
  ({ multiply: mulPV, equations: elPV, picture: picPV })[t].fit();
  if (t === 'equations') { sysPV.fit(); elPaint(null, true); }
}
function snapshot() {
  return {
    mul: { A: Mx.str(mul.A), B: Mx.str(mul.B), view: mul.view, disp: mul.disp, fr: mul.fr, fc: mul.fc, fk: mul.fk, note: mul.note, preset: mul.preset },
    el: { A0: Mx.str(el.A0), b0: el.b0.map(f => f.str()), preset: el.preset, steps: el.steps.map(Mx.str), at: el.at, E: Mx.str(el.E), hov: el.hov },
    pic: { a1: pic.a1.map(f => f.str()), a2: pic.a2.map(f => f.str()), x: pic.x.map(f => f.str()), preset: pic.preset },
  };
}
function restore(d) {
  try {
    if (d.mul && d.mul.A && d.mul.B && d.mul.A[0].length === d.mul.B.length) {
      mul.A = Mx.parse(d.mul.A); mul.B = Mx.parse(d.mul.B);
      ['view', 'disp', 'fr', 'fc', 'fk', 'note', 'preset'].forEach(k => { if (d.mul[k] !== undefined) mul[k] = d.mul[k]; });
      if (mul.view === 'entry') mul.view = 'col';
    }
    if (d.el && d.el.A0 && d.el.b0 && d.el.b0.length === d.el.A0.length) {
      const n = d.el.A0.length, okM = M => Array.isArray(M) && M.length === n && M.every(r => Array.isArray(r) && r.length === n);
      el.A0 = Mx.parse(d.el.A0); el.b0 = d.el.b0.map(s => F.parse(s) || new F(0)); el.preset = d.el.preset || '';
      el.steps = (d.el.steps || []).filter(okM).map(Mx.parse); el.E = okM(d.el.E) ? Mx.parse(d.el.E) : Mx.I(n); el.hov = Math.min(d.el.hov || 0, n - 1); el.at = typeof d.el.at === 'number' ? Math.max(0, Math.min(d.el.at, el.steps.length)) : el.steps.length;
    }
    if (d.pic && d.pic.a1) { pic.a1 = d.pic.a1.map(s => F.parse(s) || new F(1)); pic.a2 = d.pic.a2.map(s => F.parse(s) || new F(1)); pic.x = d.pic.x.map(s => F.parse(s) || new F(1)); pic.preset = d.pic.preset || ''; }
  } catch (_) { /* fall back to the defaults */ }
}
function start(data) {
  mulLoad(MUL_PRESETS[0]); elLoad(EL_PRESETS[0]);
  if (data && typeof data === 'object') restore(data);
  mulInit(); elInit(); picInit();
  mulBuild('instant'); elBuild('instant');
  showTab(location.hash.slice(1));
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
  $$('.tabbtn').forEach(a => a.addEventListener('click', () => showTab(a.dataset.tab)));
  document.addEventListener('keydown', e => {
    if (curTab !== 'multiply' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !e.target.readOnly) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); mulStep(1); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); mulStep(-1); }
  });
  /* the first time the viewer points at a panel or uses the keys, the weights fly in for whatever is in focus */
  const armGhosts = e => {
    if (ghostsOn) return;
    if (e.type !== 'keydown' && !(e.target.closest && e.target.closest('.bench'))) return;
    ghostsOn = true;
    ['pointerover', 'focusin', 'keydown'].forEach(t => document.removeEventListener(t, armGhosts, true));
    if (curTab === 'multiply') { mul.flyKey = null; mulPaint(); }
    if (curTab === 'equations') elPaint(null, true);
  };
  ['pointerover', 'focusin', 'keydown'].forEach(t => document.addEventListener(t, armGhosts, true));
  /* web fonts change text widths after load: settle any landed numbers where they belong */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { mul.flyKey = null; mulPaint('instant'); sysGhosts(false); elGhosts(false); });
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(snapshot);
}
(function boot() {
  const hot = window.claude && window.claude.hot;
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
})();

/*
 * desmos.js — shows the Desmos buttons, teaching messages and graph frame.
 *
 * You normally do not need to change this file. To add, rename or reorder
 * buttons, edit desmos-graphs.js instead.
 *
 * How it works: each tab that wants Desmos graphs has an empty box in
 * body.html marked data-desmos-tab="<tab name>". For each such box, this file
 * builds a row of buttons (one per block in DESMOS_GRAPHS for that tab), a
 * message area, and one <iframe>: a window that shows a page from another
 * website, here a Desmos graph. Clicking a button swaps the message and
 * points the window at a different graph.
 *
 * An embedded graph cannot talk to the rest of this page, so it does not
 * follow the typed matrices or the chalkboard.
 *
 * Uses from core.js: $ and $. Uses from desmos-graphs.js: DESMOS_GRAPHS.
 * Uses the KaTeX and marked libraries, which build.js pastes into the page.
 * Used by main.js: initDesmosGraphs() at start-up, loadDesmosGraphs(tab) when a tab is shown.
 */

/* Which button is pressed on each tab, e.g. { scaling: 0 }. */
const pressedDesmosButton = {};
/* Tabs whose graph has been loaded at least once (see loadDesmosGraphs). */
const desmosTabsLoaded = new Set();
/* Embedded Desmos API calculators keyed by tab name (for localGraph JSON states). */
const desmosCalculators = {};
const desmosZoomState = {};
const desmosStepHelpers = {};
let desmosApiPromise = null;

const DESMOS_API_URL =
  'https://www.desmos.com/api/v1.11/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6';

function loadDesmosApi() {
  if (window.Desmos && window.Desmos.GraphingCalculator) return Promise.resolve(window.Desmos);
  if (desmosApiPromise) return desmosApiPromise;
  desmosApiPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = DESMOS_API_URL;
    s.async = true;
    s.onload = () => (window.Desmos ? resolve(window.Desmos) : reject(new Error('Desmos API missing')));
    s.onerror = () => reject(new Error('Could not load Desmos calculator script.'));
    document.head.appendChild(s);
  });
  return desmosApiPromise;
}

function stopDesmosZoomAnim(tabName) {
  const zs = desmosZoomState[tabName];
  if (zs && zs.timer) {
    clearTimeout(zs.timer);
    zs.timer = 0;
  }
  if (zs && zs.unlockTimer) {
    clearTimeout(zs.unlockTimer);
    zs.unlockTimer = 0;
  }
  if (zs && zs.alg4Timer) {
    clearTimeout(zs.alg4Timer);
    zs.alg4Timer = 0;
  }
  if (zs && zs.raf) {
    cancelAnimationFrame(zs.raf);
    zs.raf = 0;
  }
}

function clearDesmosHelpers(tabName) {
  const list = desmosStepHelpers[tabName];
  if (!Array.isArray(list)) return;
  for (const h of list) {
    try {
      h.unobserve('numericValue');
    } catch (_) {}
  }
  desmosStepHelpers[tabName] = [];
}

function formatScaleNum(val) {
  if (!Number.isFinite(val)) return '1';
  const rounded = Math.round(val * 10) / 10;
  return Object.is(rounded, -0) || rounded === 0 ? '0' : String(rounded);
}

function updateFormulaOverlay(tabName) {
  const box = $(`[data-desmos-tab="${tabName}"]`);
  const zs = desmosZoomState[tabName];
  if (!box) return;
  const overlay = $('.desmos-formula-overlay', box);
  const notation = $('.desmos-notation', box);
  const wideEq = $('.desmos-wide-eq', box);
  if (!overlay) return;
  if (!zs) {
    overlay.hidden = true;
    if (notation) notation.hidden = true;
    if (wideEq) wideEq.hidden = true;
    return;
  }
  if (zs.matrixMode) {
    const mStep = zs.matrixStep || 1;
    const uxN = Math.round((Number.isFinite(zs.ux) ? zs.ux : 1) * 10) / 10;
    const uyN = Math.round((Number.isFinite(zs.uy) ? zs.uy : 0) * 10) / 10;
    const vxN = Math.round((Number.isFinite(zs.vx) ? zs.vx : 0) * 10) / 10;
    const vyN = Math.round((Number.isFinite(zs.vy) ? zs.vy : 1) * 10) / 10;
    const ux = formatScaleNum(uxN);
    const uy = formatScaleNum(uyN);
    const vx = formatScaleNum(vxN);
    const vy = formatScaleNum(vyN);
    const showMatrix = mStep >= 2 || zs.matrixOverlayShown;
    if (!showMatrix) {
      overlay.hidden = true;
      if (notation) notation.hidden = true;
      if (wideEq) wideEq.hidden = true;
      return;
    }
    const prefix = mStep >= 2 ? 'A = ' : '';
    const aTex = `\\begin{bmatrix} \\textcolor{#dc2626}{${ux}} & \\textcolor{#16a34a}{${vx}} \\\\ \\textcolor{#dc2626}{${uy}} & \\textcolor{#16a34a}{${vy}} \\end{bmatrix}`;
    const matHtml = katex.renderToString(`${prefix}${aTex}`, { throwOnError: false });
    overlay.innerHTML = `<div class="formula-live">${matHtml}</div>`;
    overlay.hidden = false;

    const aHtml = katex.renderToString(aTex, { throwOnError: false });
    const eqSign = katex.renderToString('=', { throwOnError: false });

    if (mStep === 2) {
      if (wideEq) wideEq.hidden = true;
      if (notation) {
        const b1x = formatScaleNum(3 * uxN - vxN);
        const b1y = formatScaleNum(3 * uyN - vyN);
        const b2x = formatScaleNum(-3 * uxN + 2 * vxN);
        const b2y = formatScaleNum(-3 * uyN + 2 * vyN);
        const aLabel = katex.renderToString('A', { throwOnError: false });
        const renderAlignedEq = (xLabelTex, xColTex, bLabelTex, bColTex) =>
          `<div class="notation-grid">` +
          `<div class="ng-sym">${aLabel}</div>` +
          `<div class="ng-sym">${katex.renderToString(xLabelTex, { throwOnError: false })}</div>` +
          `<div class="ng-sym">${eqSign}</div>` +
          `<div class="ng-sym">${katex.renderToString(bLabelTex, { throwOnError: false })}</div>` +
          `<div class="ng-mat">${aHtml}</div>` +
          `<div class="ng-mat">${katex.renderToString(xColTex, { throwOnError: false })}</div>` +
          `<div class="ng-mat">${eqSign}</div>` +
          `<div class="ng-mat">${katex.renderToString(bColTex, { throwOnError: false })}</div>` +
          `</div>`;
        const block1Html = renderAlignedEq(
          `\\textcolor{#1d4ed8}{\\vec{x}_1}`,
          `\\textcolor{#1d4ed8}{\\begin{bmatrix} 3 \\\\ -1 \\end{bmatrix}}`,
          `\\textcolor{#d97706}{\\vec{b}_1}`,
          `\\textcolor{#d97706}{\\begin{bmatrix} ${b1x} \\\\ ${b1y} \\end{bmatrix}}`,
        );
        const block2Html = renderAlignedEq(
          `\\textcolor{#7c3aed}{\\vec{x}_2}`,
          `\\textcolor{#7c3aed}{\\begin{bmatrix} -3 \\\\ 2 \\end{bmatrix}}`,
          `\\textcolor{#c026d3}{\\vec{b}_2}`,
          `\\textcolor{#c026d3}{\\begin{bmatrix} ${b2x} \\\\ ${b2y} \\end{bmatrix}}`,
        );
        notation.innerHTML =
          `<div class="notation-item">${block1Html}</div>` + `<div class="notation-item">${block2Html}</div>`;
        notation.hidden = false;
      }
    } else if (mStep === 3) {
      if (notation) notation.hidden = true;
      if (wideEq) {
        const pts = [
          { x: -3, y: 3, c: '#2563eb' },
          { x: -2.2, y: 1.6, c: '#7c3aed' },
          { x: -1.4, y: 0.4, c: '#d97706' },
        ];
        const dots = '\\textcolor{#94a3b8}{\\cdots}';
        const xTop = pts
          .map((p) => `\\textcolor{${p.c}}{${p.x}}`)
          .concat(dots)
          .join(' & ');
        const xBot = pts
          .map((p) => `\\textcolor{${p.c}}{${p.y}}`)
          .concat(dots)
          .join(' & ');
        const bTop = pts
          .map((p) => `\\textcolor{${p.c}}{${formatScaleNum(p.x * uxN + p.y * vxN)}}`)
          .concat(dots)
          .join(' & ');
        const bBot = pts
          .map((p) => `\\textcolor{${p.c}}{${formatScaleNum(p.x * uyN + p.y * vyN)}}`)
          .concat(dots)
          .join(' & ');
        const xSym = katex.renderToString(
          `X = \\big[\\,\\textcolor{#2563eb}{\\vec{x}_1}\\;\\;\\textcolor{#7c3aed}{\\vec{x}_2}\\;\\;\\textcolor{#d97706}{\\vec{x}_3}\\;\\;${dots}\\,\\big]`,
          { throwOnError: false },
        );
        const bSym = katex.renderToString(
          `\\big[\\,\\textcolor{#2563eb}{A\\vec{x}_1}\\;\\;\\textcolor{#7c3aed}{A\\vec{x}_2}\\;\\;\\textcolor{#d97706}{A\\vec{x}_3}\\;\\;${dots}\\,\\big]`,
          { throwOnError: false },
        );
        const xHtml = katex.renderToString(`\\begin{bmatrix} ${xTop} \\\\ ${xBot} \\end{bmatrix}`, {
          throwOnError: false,
        });
        const bHtml = katex.renderToString(`\\begin{bmatrix} ${bTop} \\\\ ${bBot} \\end{bmatrix}`, {
          throwOnError: false,
        });
        wideEq.innerHTML =
          `<div class="notation-grid wide-grid">` +
          `<div class="ng-sym">${katex.renderToString('A', { throwOnError: false })}</div>` +
          `<div class="ng-sym">${xSym}</div>` +
          `<div class="ng-sym">${eqSign}</div>` +
          `<div class="ng-sym">${bSym}</div>` +
          `<div class="ng-mat">${aHtml}</div>` +
          `<div class="ng-mat">${xHtml}</div>` +
          `<div class="ng-mat">${eqSign}</div>` +
          `<div class="ng-mat">${bHtml}</div>` +
          `</div>` +
          `<a class="btn wide-next-tab" href="#multiply">Matrix Multiplication →</a>`;
        wideEq.hidden = false;
      }
    } else if (mStep === 4) {
      if (notation) notation.hidden = true;
    } else {
      if (notation) notation.hidden = true;
      if (wideEq) wideEq.hidden = true;
    }
    return;
  }
  if (notation) notation.hidden = true;
  if (wideEq) wideEq.hidden = true;
  if (zs.value < 0.8) {
    overlay.hidden = true;
    return;
  }
  const step = zs.currentStep || 1;
  const sx = formatScaleNum(zs.sx);
  const sy = formatScaleNum(zs.sy);
  let html = '';
  if (step === 4 && zs.alg4Shown) {
    const base = katex.renderToString('y = 2x^{1/3}', { throwOnError: false });
    const scaled = katex.renderToString(
      `y = \\textcolor{#16a34a}{${sy}} \\cdot 2\\left(\\frac{x}{\\textcolor{#dc2626}{${sx}}}\\right)^{1/3}`,
      { throwOnError: false },
    );
    html = `<div class="formula-base">${base}</div><div class="formula-live">${scaled}</div>`;
  } else if (step === 5) {
    const scaled = katex.renderToString(
      `\\left(\\frac{x}{\\textcolor{#dc2626}{${sx}}}\\right)^{2} + \\left(\\frac{y}{\\textcolor{#16a34a}{${sy}}}\\right)^{2} = 1`,
      { throwOnError: false },
    );
    html = `<div class="formula-live">${scaled}</div>`;
  }
  overlay.innerHTML = html;
  overlay.hidden = !html;
}

function updateBeatMessage(tabName, graph, stepNum) {
  const box = $(`[data-desmos-tab="${tabName}"]`);
  if (!box || !graph || !graph.beatMessages) return;
  const zs = desmosZoomState[tabName];
  const message = $('.desmos-message', box);
  const step = Math.max(1, Math.min(graph.beatMessages.length, Math.round(stepNum) || 1));
  let text = graph.beatMessages[step - 1] || '';
  if (step === 1 && zs && zs.showBeat1AfterDrag && graph.beat1AfterDragMessage) {
    text = graph.beat1AfterDragMessage;
  }
  message.innerHTML = renderMessage(text);
  message.hidden = !text || Boolean(zs && zs.hideMessageDuringIntro && zs.value < 0.8);
}

function setDesmosHalfWidth(tabName, halfW) {
  const zs = desmosZoomState[tabName];
  const calc = desmosCalculators[tabName];
  if (!zs || !zs.cfg || !calc) return;
  zs.halfW = halfW;
  const halfH = halfW / (zs.cfg.aspect || 4 / 3);
  calc.setMathBounds({ left: -halfW, right: halfW, bottom: -halfH, top: halfH });
}

function animateDesmosHalfWidth(tabName, targetHalfW, durationMs) {
  stopDesmosZoomAnim(tabName);
  const zs = desmosZoomState[tabName];
  if (!zs || !zs.cfg) return;
  const startHalfW = zs.halfW || zs.cfg.to;
  if (Math.abs(startHalfW - targetHalfW) < 0.05) return;
  const startTime = performance.now();
  const dur = durationMs || 900;
  const tick = (now) => {
    const p = Math.min(1, (now - startTime) / dur);
    const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    setDesmosHalfWidth(tabName, startHalfW * Math.pow(targetHalfW / startHalfW, eased));
    if (p < 1) zs.raf = requestAnimationFrame(tick);
    else zs.raf = 0;
  };
  zs.raf = requestAnimationFrame(tick);
}

function applyDesmosZoom(tabName, t) {
  const zs = desmosZoomState[tabName];
  const calc = desmosCalculators[tabName];
  if (!zs || !zs.cfg) return;
  const u = Math.max(0, Math.min(1, Number(t) || 0));
  zs.value = u;
  const box = $(`[data-desmos-tab="${tabName}"]`);
  if (box && zs.hideMessageDuringIntro) {
    const message = $('.desmos-message', box);
    if (message) message.hidden = u < 0.8;
  }
  if (!calc) return;
  const halfW = zs.cfg.from * Math.pow(zs.cfg.to / zs.cfg.from, u);
  setDesmosHalfWidth(tabName, halfW);
  calc.setExpression({ id: 'drv-zin', latex: `z_{in}=${u.toFixed(3)}` });
}

function setMatrixCardMessage(tabName, text) {
  const box = $(`[data-desmos-tab="${tabName}"]`);
  if (!box) return;
  const message = $('.desmos-message', box);
  if (!message) return;
  if (message.dataset.lastText === text) return;
  message.dataset.lastText = text;
  message.innerHTML = renderMessage(text);
  message.hidden = !text;
}

function setMatrixPose(calc, ux, uy, vx, vy, mpic, mstep) {
  const exprs = [
    { id: 'mat-ux', latex: `u_{x}=${ux.toFixed(3)}` },
    { id: 'mat-uy', latex: `u_{y}=${uy.toFixed(3)}` },
    { id: 'mat-vx', latex: `v_{x}=${vx.toFixed(3)}` },
    { id: 'mat-vy', latex: `v_{y}=${vy.toFixed(3)}` },
    { id: 'mat-mpic', latex: `m_{pic}=${mpic.toFixed(3)}` },
  ];
  if (mstep != null) exprs.push({ id: 'mat-step', latex: `m_{step}=${mstep}` });
  calc.setExpressions(exprs);
}

function evalFinalePos(p) {
  const u = Math.max(0, Math.min(1, p));
  if (u < 0.22) {
    const q = u / 0.22;
    const e = q * q * (3 - 2 * q);
    const x = -5.2 + 1.0 * e;
    const y = 3.1 + (0.22 * Math.pow(x - 0.5, 2) - 2.1 - 3.1) * e;
    return [x, y];
  }
  if (u < 0.68) {
    const q = (u - 0.22) / 0.46;
    const x = -4.2 + 9.4 * q;
    const y = 0.22 * Math.pow(x - 0.5, 2) - 2.1;
    return [x, y];
  }
  const q = (u - 0.68) / 0.32;
  const e = 1 - Math.pow(1 - q, 3);
  const x = 5.2 * (1 - e);
  const yStart = 0.22 * Math.pow(5.2 - 0.5, 2) - 2.1;
  const waveY = 1.15 * Math.sin(0.65 * x) + 0.6;
  const blend = Math.min(1, q * 1.4);
  const y = yStart * (1 - blend) + waveY * blend * (1 - e * 0.45) + 0.35 * e * 0.45;
  return [x, y];
}

function evalFinaleMatrix(p) {
  const u = Math.max(0, Math.min(1, p));
  let theta = 0;
  let phi = 0; // 3D yaw foreshortening (flips orientation when cos(phi) < 0)
  let psi = 0; // subtle 3D pitch tilt
  let scale = 1.0;

  if (u < 0.22) {
    const q = u / 0.22;
    const e = q * q * (3 - 2 * q);
    theta = 2.4 * e;
    phi = 1.25 * Math.PI * e;
    psi = 0.35 * Math.sin(q * Math.PI);
    scale = 0.72 + 0.43 * e;
  } else if (u < 0.68) {
    const q = (u - 0.22) / 0.46;
    theta = 2.4 + 2.6 * Math.PI * q;
    phi = 1.25 * Math.PI + 1.75 * Math.PI * q;
    psi = 0.45 * Math.sin(q * Math.PI * 2);
    // Swells huge at bottom of parabola valley (flying toward camera), shrinks climbing away
    scale = 1.0 + 0.72 * Math.sin(q * Math.PI) - 0.18 * Math.sin(q * Math.PI * 2);
  } else {
    const q = (u - 0.68) / 0.32;
    const e = 1 - Math.pow(1 - q, 3);
    const thetaStart = 2.4 + 2.6 * Math.PI;
    const thetaTarget = Math.round(thetaStart / (2 * Math.PI)) * 2 * Math.PI;
    theta = thetaStart + (thetaTarget - thetaStart) * e;
    const phiStart = 3.0 * Math.PI;
    const phiTarget = 4.0 * Math.PI; // lands face-forward gold (cos = +1)
    phi = phiStart + (phiTarget - phiStart) * e;
    psi = 0.25 * (1 - e);
    scale = 0.95 + 0.5 * e + 0.12 * Math.sin(q * Math.PI);
  }

  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const cp = Math.cos(phi);
  const cy = Math.cos(psi);
  const ux = scale * ct * cp;
  const uy = scale * st * cp;
  const vx = -scale * st * cy;
  const vy = scale * ct * cy;
  return [ux, uy, vx, vy];
}

function playMatrixFinale(tabName) {
  stopDesmosZoomAnim(tabName);
  const zs = desmosZoomState[tabName];
  const calc = desmosCalculators[tabName];
  if (!zs || !calc) return;
  zs.matrixPlaying = true;
  zs.matrixStep = 4;
  zs.matrixOverlayShown = true;
  const box = $(`[data-desmos-tab="${tabName}"]`);
  const skipBtn = box && $('.desmos-skip-btn', box);
  const sceneBtn = box && $('.desmos-scene-btn', box);
  const replayBtn = box && $('.desmos-replay-btn', box);
  const wideEq = box && $('.desmos-wide-eq', box);
  const notation = box && $('.desmos-notation', box);
  if (skipBtn) skipBtn.hidden = true;
  if (notation) notation.hidden = true;
  if (wideEq) wideEq.hidden = true;
  if (replayBtn) {
    replayBtn.hidden = false;
    replayBtn.textContent = '↺ Replay flight';
  }
  if (sceneBtn) {
    sceneBtn.hidden = false;
    sceneBtn.textContent = '← Scene 1';
  }
  setMatrixCardMessage(tabName, String.raw`Every spin, 3D flip, and zoom — **all live matrix math!**`);

  const durationMs = 5200;
  const startTime = performance.now();

  const tick = (now) => {
    const p = Math.min(1, (now - startTime) / durationMs);
    const [fx, fy] = evalFinalePos(p);
    const [t1x, t1y] = evalFinalePos(p - 0.025);
    const [t2x, t2y] = evalFinalePos(p - 0.052);
    const [t3x, t3y] = evalFinalePos(p - 0.082);
    const [ux, uy, vx, vy] = evalFinaleMatrix(p);
    const tr = p < 0.05 ? p / 0.05 : p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;

    zs.ux = ux;
    zs.uy = uy;
    zs.vx = vx;
    zs.vy = vy;

    calc.setExpressions([
      { id: 'mat-step', latex: 'm_{step}=4' },
      { id: 'mat-ux', latex: `u_{x}=${ux.toFixed(3)}` },
      { id: 'mat-uy', latex: `u_{y}=${uy.toFixed(3)}` },
      { id: 'mat-vx', latex: `v_{x}=${vx.toFixed(3)}` },
      { id: 'mat-vy', latex: `v_{y}=${vy.toFixed(3)}` },
      { id: 'mat-f-fx', latex: `f_{x}=${fx.toFixed(3)}` },
      { id: 'mat-f-fy', latex: `f_{y}=${fy.toFixed(3)}` },
      { id: 'mat-f-tr', latex: `f_{tr}=${tr.toFixed(3)}` },
      { id: 'mat-f-t1x', latex: `t_{1x}=${t1x.toFixed(3)}` },
      { id: 'mat-f-t1y', latex: `t_{1y}=${t1y.toFixed(3)}` },
      { id: 'mat-f-t2x', latex: `t_{2x}=${t2x.toFixed(3)}` },
      { id: 'mat-f-t2y', latex: `t_{2y}=${t2y.toFixed(3)}` },
      { id: 'mat-f-t3x', latex: `t_{3x}=${t3x.toFixed(3)}` },
      { id: 'mat-f-t3y', latex: `t_{3y}=${t3y.toFixed(3)}` },
    ]);
    updateFormulaOverlay(tabName);

    if (p < 1) {
      zs.raf = requestAnimationFrame(tick);
    } else {
      zs.raf = 0;
      zs.matrixPlaying = false;
      setMatrixCardMessage(
        tabName,
        String.raw`Every spin, 3D flip, and swoop you just watched was **matrices multiplying points**.

Okay… now it's time to start **Chalk Talk: Matrix Multiply!**`,
      );
      if (wideEq) {
        wideEq.innerHTML =
          `<span class="finale-cta-text">Ready to see how the multiplication works under the hood?</span>` +
          `<a class="btn primary wide-next-tab" href="#multiply">Go to Matrix Multiplication →</a>`;
        wideEq.hidden = false;
      }
    }
  };
  zs.raf = requestAnimationFrame(tick);
}

function applyMatrixSceneUI(tabName, stepNum) {
  const s = stepNum === 4 ? 4 : stepNum === 3 ? 3 : stepNum === 2 ? 2 : 1;
  if (typeof trackEvent === 'function') trackEvent('scaling_scene', { scene: s });
  const box = $(`[data-desmos-tab="${tabName}"]`);
  const skipBtn = box && $('.desmos-skip-btn', box);
  const sceneBtn = box && $('.desmos-scene-btn', box);
  const replayBtn = box && $('.desmos-replay-btn', box);
  if (skipBtn) skipBtn.hidden = true;
  if (replayBtn) {
    replayBtn.hidden = false;
    replayBtn.textContent = s === 4 ? '↺ Replay flight' : '↺ Replay';
  }
  if (s === 1) {
    setMatrixCardMessage(
      tabName,
      String.raw`Now it's yours. Click, hold, and drag the red and green dots anywhere.`,
    );
    if (sceneBtn) {
      sceneBtn.hidden = false;
      sceneBtn.textContent = 'Scene 2: Ax = b →';
    }
  } else if (s === 2) {
    setMatrixCardMessage(
      tabName,
      String.raw`Each point $(x, y)$ stacks into one column vector $\vec{x}$ — yes, one letter $\vec{x}$ for *both* coordinates!

Drag your **basis vectors** (our fancy new name for the red and green dots) to watch each colored point move.`,
    );
    if (sceneBtn) {
      sceneBtn.hidden = false;
      sceneBtn.textContent = 'Scene 3: A·X →';
    }
  } else if (s === 3) {
    setMatrixCardMessage(
      tabName,
      String.raw`A curve is a stream of points: $X = [\vec{x}_1\;\;\vec{x}_2\;\;\vec{x}_3\;\;\cdots]$.

So $AX = [A\vec{x}_1\;\;A\vec{x}_2\;\;A\vec{x}_3\;\;\cdots]$ — **one multiply** transforms them all in parallel!`,
    );
    if (sceneBtn) {
      sceneBtn.hidden = false;
      sceneBtn.textContent = 'Scene 4: Finale ✨ →';
    }
  } else {
    if (sceneBtn) {
      sceneBtn.hidden = false;
      sceneBtn.textContent = '← Scene 1';
    }
  }
}

function setMatrixScene(tabName, stepNum) {
  stopDesmosZoomAnim(tabName);
  const zs = desmosZoomState[tabName];
  const calc = desmosCalculators[tabName];
  if (!zs || !calc) return;
  const s = stepNum === 4 ? 4 : stepNum === 3 ? 3 : stepNum === 2 ? 2 : 1;
  if (typeof trackEvent === 'function') trackEvent('scaling_scene', { scene: s });
  if (s === 4) {
    playMatrixFinale(tabName);
    return;
  }
  zs.matrixPlaying = false;
  zs.matrixStep = s;
  if (s === 1) zs.matrixOverlayShown = false;
  zs.ux = 1;
  zs.uy = 0;
  zs.vx = 0;
  zs.vy = 1;
  setMatrixPose(calc, 1, 0, 0, 1, 1, s);
  applyMatrixSceneUI(tabName, s);
  updateFormulaOverlay(tabName);
}

function finishMatrixIntro(tabName) {
  setMatrixScene(tabName, 1);
}

function playMatrixIntro(tabName) {
  stopDesmosZoomAnim(tabName);
  const zs = desmosZoomState[tabName];
  const calc = desmosCalculators[tabName];
  if (!zs || !calc) return;
  zs.matrixPlaying = true;
  zs.matrixStep = 1;
  zs.matrixOverlayShown = false;
  updateFormulaOverlay(tabName);
  setMatrixPose(calc, 1, 0, 0, 1, 0, 1);
  setMatrixCardMessage(tabName, String.raw`Remember our one-way sliders?`);
  const box = $(`[data-desmos-tab="${tabName}"]`);
  if (box) {
    const skipBtn = $('.desmos-skip-btn', box);
    const sceneBtn = $('.desmos-scene-btn', box);
    if (skipBtn) skipBtn.hidden = false;
    if (sceneBtn) sceneBtn.hidden = true;
  }

  const wave = (p) => Math.sin(p * Math.PI * 2); // 0 -> +1 -> 0 -> -1 -> 0
  const env = (p) => Math.sin(p * Math.PI); // smooth 0 -> 1 -> 0 envelope
  const startTime = performance.now();

  const tick = (now) => {
    const t = (now - startTime) / 1000;
    let ux = 1;
    let uy = 0;
    let vx = 0;
    let vy = 1;
    let mpic = 0;

    if (t < 0.7) {
      // Hold at identity: "Remember our one-way sliders?"
    } else if (t < 2.2) {
      // Horizontal one-way wiggle
      const p = (t - 0.7) / 1.5;
      ux = 1 + 1.25 * wave(p) * env(p);
    } else if (t < 3.7) {
      // Vertical one-way wiggle
      const p = (t - 2.2) / 1.5;
      vy = 1 + 1.15 * wave(p) * env(p);
    } else if (t < 5.1) {
      // Pause & question
      setMatrixCardMessage(tabName, String.raw`What if we let them go free — wherever they pleased?`);
    } else if (t < 7.1) {
      // Playful free 2D wiggle of both sliders off the axes
      const p = (t - 5.1) / 2.0;
      const e = env(p);
      ux = 1 + 0.55 * Math.sin(p * Math.PI * 2) * e;
      uy = 0.65 * Math.sin(p * Math.PI * 2) * e;
      vx = -0.6 * Math.sin(p * Math.PI * 2 + 0.7) * e;
      vy = 1 + 0.45 * Math.sin(p * Math.PI * 2 + 1.2) * e;
    } else if (t < 9.7) {
      // Quick rotation back and forth
      setMatrixCardMessage(
        tabName,
        String.raw`What if we let them go free — wherever they pleased?

*Rotation…*`,
      );
      const p = (t - 7.1) / 2.6;
      const ang = 0.85 * wave(p) * Math.pow(env(p), 0.5);
      ux = Math.cos(ang);
      uy = Math.sin(ang);
      vx = -Math.sin(ang);
      vy = Math.cos(ang);
    } else if (t < 11.9) {
      // A little shear
      setMatrixCardMessage(
        tabName,
        String.raw`What if we let them go free — wherever they pleased?

*Shear…*`,
      );
      const p = (t - 9.7) / 2.2;
      vx = 1.35 * wave(p) * Math.pow(env(p), 0.5);
    } else if (t < 16.0) {
      // Add the pictures and do rotation + shear together
      setMatrixCardMessage(
        tabName,
        String.raw`Drop the pictures back in — every shape comes along for the ride.`,
      );
      const p = (t - 11.9) / 4.1;
      mpic = Math.min(1, (t - 11.9) / 0.6);
      if (p < 0.52) {
        const q = p / 0.52;
        const ang = 0.72 * wave(q) * Math.pow(env(q), 0.5);
        ux = Math.cos(ang);
        uy = Math.sin(ang);
        vx = -Math.sin(ang);
        vy = Math.cos(ang);
      } else {
        const q = (p - 0.52) / 0.48;
        const e = Math.pow(env(q), 0.5);
        ux = 1 + 0.45 * Math.sin(q * Math.PI * 2) * e;
        vx = 1.05 * wave(q) * e;
      }
    } else {
      finishMatrixIntro(tabName);
      return;
    }

    setMatrixPose(calc, ux, uy, vx, vy, mpic);
    zs.raf = requestAnimationFrame(tick);
  };
  zs.raf = requestAnimationFrame(tick);
}

function playDesmosZoomIntro(tabName) {
  stopDesmosZoomAnim(tabName);
  const zs = desmosZoomState[tabName];
  if (!zs || !zs.cfg) return;
  applyDesmosZoom(tabName, 0);
  const delay = zs.cfg.delayMs != null ? zs.cfg.delayMs : 500;
  const dur = zs.cfg.durationMs || 2600;
  zs.timer = setTimeout(() => {
    zs.timer = 0;
    const startTime = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - startTime) / dur);
      const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      applyDesmosZoom(tabName, eased);
      if (p < 1) zs.raf = requestAnimationFrame(tick);
      else zs.raf = 0;
    };
    zs.raf = requestAnimationFrame(tick);
  }, delay);
}

/* The blocks from DESMOS_GRAPHS that belong on one tab, in order. */
function graphsForTab(tabName) {
  return DESMOS_GRAPHS.filter((graph) => graph.tab === tabName);
}

/*
 * Turn a Desmos link, however it was copied, into the address for the frame.
 *   https://www.desmos.com/calculator/abc123        → https://www.desmos.com/calculator/abc123?embed
 *   https://www.desmos.com/calculator/abc123?embed  → the same
 * Without "?embed", Desmos would show its full calculator with all its menus.
 * Other Desmos links (such as notebooks) are used exactly as pasted.
 */
function embedAddress(url) {
  const address = url.trim();
  if (!address.includes('/calculator/')) return address;
  const withoutExtras = address.split(/[?#]/)[0]; // drop anything after ? or #
  return withoutExtras + '?embed';
}

/*
 * Turn a teaching message into HTML: Markdown for the text, LaTeX for the math.
 *   $...$     inline math, e.g. $f(x) \to 2f(x)$
 *   $$...$$   display math, centered on its own line
 *   \$        a plain dollar sign
 * KaTeX draws the math and marked handles the Markdown; build.js pastes both
 * libraries into the page. A LaTeX typo shows up in red instead of breaking
 * the page (throwOnError: false).
 *
 * TRICK: the math is taken out first and replaced with placeholder words,
 * then the Markdown is processed, then the typeset math is put back. That
 * way Markdown never sees the math, so a * or _ inside a formula cannot be
 * mistaken for bold or italics.
 */
function renderMessage(text) {
  if (!text) return '';
  const typesetMath = [];
  const keepMath = (latex, displayMode) => {
    typesetMath.push(katex.renderToString(latex, { displayMode, throwOnError: false }));
    return `MATHPIECE${typesetMath.length - 1}END`;
  };
  const withPlaceholders = text
    .replace(/\\\$/g, 'DOLLARSIGN') // \$ means a real dollar sign, not math
    .replace(/\$\$([\s\S]+?)\$\$/g, (whole, latex) => keepMath(latex, true)) // display math may span lines
    .replace(/\$([^$\n]+?)\$/g, (whole, latex) => keepMath(latex, false));
  const html = marked.parse(withPlaceholders, { breaks: true }); // breaks: a new line in the message is a new line on screen
  return html
    .replace(/MATHPIECE(\d+)END/g, (whole, index) => typesetMath[Number(index)])
    .replace(/DOLLARSIGN/g, '$');
}

/* Build the buttons, message area and frame for every Desmos box on the page. Runs once at start-up. */
function initOneDesmosBox(box) {
  const tabName = box.dataset.desmosTab;
  const graphs = graphsForTab(tabName);
  const allNotebookCards = graphs.length > 0 && graphs.every((g) => g.notebookCard);

  /*
   * Multi-Notebook Deck mode: instead of cramping Desmos Notebooks inside an
   * iframe (which adds double scrollbars and breaks on phones), render a clean
   * card deck linking out to full-screen Desmos `/view` pages, followed by a
   * CTA back into Multiply and an optional collapsed `<details>` Legacy route.
   */
  if (allNotebookCards) {
    const legacyTabName = `${tabName}-legacy`;
    const hasLegacy = graphsForTab(legacyTabName).length > 0;
    const cardsHtml = graphs
      .map((g, idx) => {
        const hasUrl = (g.url || '').trim() !== '';
        const href = hasUrl ? embedAddress(g.url) : '';
        const stepsHtml = (g.steps || []).map((s) => `<li>${s}</li>`).join('');
        const actionsHtml = hasUrl
          ? `<a class="btn primary nb-launch-link" data-nb-index="${idx}" href="${href}">${g.ctaLabel || 'Open Notebook →'}</a>` +
            `<a class="btn nb-launch-link" data-nb-index="${idx}" href="${href}" target="_blank" rel="noopener">New tab ↗</a>`
          : `<span class="nb-card-pending">Save in Desmos Notebook &amp; paste link into src/desmos-graphs.js</span>`;
        return (
          `<article class="desmos-notebook-card">` +
          `<div class="nb-card-badge">${g.badge || `Notebook ${idx + 1}`}</div>` +
          `<h3 class="nb-card-title">${g.title || g.button}</h3>` +
          `<p class="nb-card-summary">${g.summary || ''}</p>` +
          (stepsHtml ? `<ol class="nb-card-steps">${stepsHtml}</ol>` : '') +
          `<div class="nb-card-actions">${actionsHtml}</div>` +
          `</article>`
        );
      })
      .join('');

    const legacyHtml = hasLegacy
      ? `<details class="legacy-route-details">` +
        `<summary class="legacy-route-summary">Legacy route · Original built-in interactive graphs (same two lessons, desktop prototype)</summary>` +
        `<p class="legacy-route-note">Prefer to stay inside this page? These are the original embedded Desmos prototypes kept during BETA — they teach the same visual arc as the two Notebooks above.</p>` +
        `<div class="desmos-graphs legacy-desmos-box" data-desmos-tab="${legacyTabName}"></div>` +
        `</details>`
      : '';

    box.innerHTML =
      `<div class="nb-route-header">` +
      `<span class="nb-route-pill">Recommended · New BETA route</span>` +
      `<span class="nb-route-note">Three interactive Desmos Notebooks — explore at your own pace, then return for on-paper practice.</span>` +
      `</div>` +
      `<div class="desmos-notebook-grid">${cardsHtml}</div>` +
      `<div class="nb-next-banner">` +
      `<div>` +
      `<div class="nb-next-kicker">Step 4 · Lock in the on-paper skills</div>` +
      `<p class="nb-next-copy">Once you have felt what a 2×2 matrix does to space, switch to the Crossroads stage and Paper Drill to build speed for exams.</p>` +
      `</div>` +
      `<a class="btn primary wide-next-tab" href="#multiply">Go to Matrix Multiplication →</a>` +
      `</div>` +
      legacyHtml;

    /*
     * TRICK: Same-tab navigation to an external Desmos URL immediately unloads
     * this page, which would drop any normal `fetch()`. Calling `flushTelemetry(true)`
     * switches to `navigator.sendBeacon()` so the browser guarantees the click
     * event finishes sending in the background even after the page leaves.
     */
    box.addEventListener('click', (event) => {
      const nbLink = event.target.closest('.nb-launch-link');
      if (nbLink) {
        if (typeof trackEvent === 'function') {
          trackEvent('scaling_notebook_open', {
            route: 'notebooks',
            index: Number(nbLink.dataset.nbIndex || 0),
            mode: nbLink.target === '_blank' ? 'new_tab' : 'same_tab',
            url: nbLink.href,
          });
        }
        if (typeof flushTelemetry === 'function') flushTelemetry(true);
      }
    });

    /*
     * TRICK: Lazy initialization via the native `<details>` `toggle` event.
     * We wire up the nested legacy DOM container right away, but we do NOT boot
     * the heavy Desmos JS calculator inside it until a user actually clicks
     * "Legacy route" open — keeping initial page load instant on mobile.
     */
    const legacyDetails = box.querySelector('.legacy-route-details');
    const legacyBox = box.querySelector(`[data-desmos-tab="${legacyTabName}"]`);
    if (legacyDetails && legacyBox) {
      initOneDesmosBox(legacyBox);
      legacyDetails.addEventListener('toggle', () => {
        if (legacyDetails.open) {
          if (typeof trackEvent === 'function') {
            trackEvent('legacy_scaling_open', { route: 'legacy' });
          }
          loadDesmosGraphs(legacyTabName);
        }
      });
    }
    return;
  }

  const buttons = graphs
    .map((graph, index) => `<button type="button" data-graph="${index}">${graph.button}</button>`)
    .join('');
  box.innerHTML =
    `<div class="segmented desmos-buttons" role="group" aria-label="Choose a graph">${buttons}</div>` +
    '<div class="desmos-view">' +
    '<div class="desmos-stage" hidden>' +
    '<div class="desmos-api-host"></div>' +
    '<div class="desmos-formula-overlay" hidden></div>' +
    '</div>' +
    '<iframe class="desmos-frame" allowfullscreen></iframe>' +
    '<div class="desmos-notebook-card" hidden></div>' +
    '<p class="desmos-missing" hidden>No Desmos link yet for this button. Paste one into src/desmos-graphs.js.</p>' +
    '<div class="desmos-side">' +
    '<div class="desmos-message"></div>' +
    '<div class="desmos-side-actions">' +
    '<button type="button" class="btn desmos-replay-btn" title="Restart from the beginning" hidden>↺ Start over</button>' +
    '<button type="button" class="btn desmos-skip-btn" title="Skip intro animation and explore now" hidden>Explore now →</button>' +
    '<button type="button" class="btn desmos-scene-btn" title="Toggle between Scene 1 and Scene 2 (Ax = b)" hidden>Scene 2: Ax = b →</button>' +
    '</div>' +
    '<div class="desmos-notation" hidden></div>' +
    '</div>' +
    '</div>' +
    '<div class="desmos-wide-eq" hidden></div>';

  /*
   * TRICK: one click listener on the whole box handles every button, even
   * buttons added later. `closest` finds the button that was clicked (or
   * contains what was clicked), and data-graph says which one it is.
   */
  box.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-graph]');
    if (button) showDesmosGraph(tabName, Number(button.dataset.graph));
    // Log outbound clicks to the full-screen Desmos Notebook for the Scaling -> Multiply funnel.
    const nbLink = event.target.closest('.nb-launch-link');
    if (nbLink) {
      if (typeof trackEvent === 'function') {
        trackEvent('scaling_notebook_open', {
          mode: nbLink.target === '_blank' ? 'new_tab' : 'same_tab',
          url: nbLink.href,
        });
      }
      if (typeof flushTelemetry === 'function') flushTelemetry(true);
      return;
    }
    // Hand the student's live 2 × 2 matrix from Scaling straight into the Multiply Crossroads tab.
    if (event.target.closest('.wide-next-tab')) {
      const zoomState = desmosZoomState[tabName];
      if (zoomState && zoomState.matrixMode && typeof loadMultiplyFromScaling === 'function') {
        event.preventDefault();
        loadMultiplyFromScaling(zoomState.ux, zoomState.uy, zoomState.vx, zoomState.vy);
        return;
      }
    }
    if (event.target.closest('.desmos-skip-btn')) {
      finishMatrixIntro(tabName);
    }
    if (event.target.closest('.desmos-scene-btn')) {
      const zs = desmosZoomState[tabName];
      const cur = (zs && zs.matrixStep) || 1;
      const nextStep = cur < 4 ? cur + 1 : 1;
      setMatrixScene(tabName, nextStep);
    }
    if (event.target.closest('.desmos-replay-btn')) {
      const calc = desmosCalculators[tabName];
      const zs = desmosZoomState[tabName];
      if (zs && zs.matrixMode) {
        if (zs.matrixStep === 4) playMatrixFinale(tabName);
        else playMatrixIntro(tabName);
        return;
      }
      if (zs) {
        zs.unlocked = false;
        zs.showBeat1AfterDrag = false;
        zs.alg4Shown = false;
        zs.currentStep = 1;
        zs.sx = 1;
        zs.sy = 1;
      }
      if (calc) {
        calc.setExpression({ id: 'drv-k', latex: 'k_{step}=1' });
        calc.setExpression({ id: 'drv-sx', latex: 's_{x}=1' });
        calc.setExpression({ id: 'drv-sy', latex: 's_{y}=1' });
        calc.setExpression({ id: 'drv-unlock', latex: 'u_{nlock}=0' });
        calc.setExpression({ id: 'drv-alg4', latex: 'a_{lg4}=0' });
      }
      const curGraph = graphsForTab(tabName)[pressedDesmosButton[tabName] || 0];
      if (curGraph) updateBeatMessage(tabName, curGraph, 1);
      updateFormulaOverlay(tabName);
      playDesmosZoomIntro(tabName);
    }
  });

  // Show the first button's message now. Its graph waits until the tab is opened.
  showDesmosGraph(tabName, 0);
}

function initDesmosGraphs() {
  $$('[data-desmos-tab]').forEach((box) => {
    if (box.closest('.legacy-route-details')) return;
    initOneDesmosBox(box);
  });
}

/* Press button number `index` on a tab: show its message and, once the tab has been opened, its graph. */
function showDesmosGraph(tabName, index) {
  const box = $(`[data-desmos-tab="${tabName}"]`);
  const graph = graphsForTab(tabName)[index];
  if (!box || !graph) return;
  pressedDesmosButton[tabName] = index;
  if (typeof trackEvent === 'function') trackEvent('scaling_graph', { button: graph.button, index });

  // Light up the pressed button (aria-pressed also tells screen readers which one is on).
  $$('.desmos-buttons button', box).forEach((button) => {
    button.setAttribute('aria-pressed', Number(button.dataset.graph) === index);
  });

  // The teaching message (hidden when the block has none).
  const message = $('.desmos-message', box);
  message.dataset.lastText = '';
  message.innerHTML = renderMessage(graph.message || '');
  message.hidden = !graph.message;

  // The graph: a non-empty url uses Desmos's server (?embed); leaving url empty falls back to localGraph JSON from disk.
  const view = $('.desmos-view', box);
  const side = $('.desmos-side', box);
  const stage = $('.desmos-stage', box);
  const apiHost = $('.desmos-api-host', box);
  const frame = $('.desmos-frame', box);
  const nbCard = $('.desmos-notebook-card', box);
  const missingNote = $('.desmos-missing', box);
  const hasLink = (graph.url || '').trim() !== '';
  const isNotebookCard = Boolean(hasLink && graph.notebookCard);
  const isNotebookEmbed = hasLink && !isNotebookCard && graph.url.includes('/notebook/');
  const localState =
    !hasLink && graph.localGraph && typeof LOCAL_DESMOS_STATES !== 'undefined'
      ? LOCAL_DESMOS_STATES[graph.localGraph]
      : null;

  if (view) view.classList.toggle('is-notebook', isNotebookEmbed || isNotebookCard);
  if (side) side.hidden = (isNotebookEmbed || isNotebookCard) && !graph.message;
  stage.hidden = !localState;
  frame.hidden = !hasLink || isNotebookCard;
  if (nbCard) {
    nbCard.hidden = !isNotebookCard;
    if (isNotebookCard) {
      const stepsHtml = (graph.steps || []).map((s) => `<li>${s}</li>`).join('');
      nbCard.innerHTML =
        `<div class="nb-card-badge">Full-screen Desmos Notebook</div>` +
        `<h3 class="nb-card-title">${graph.title || graph.button}</h3>` +
        `<p class="nb-card-summary">${graph.summary || ''}</p>` +
        (stepsHtml ? `<ol class="nb-card-steps">${stepsHtml}</ol>` : '') +
        `<div class="nb-card-actions">` +
        `<a class="btn primary nb-launch-link" href="${embedAddress(graph.url)}">Start Scaling Notebook →</a>` +
        `<a class="btn nb-launch-link" href="${embedAddress(graph.url)}" target="_blank" rel="noopener">Open in new tab ↗</a>` +
        `<a class="btn wide-next-tab" href="#multiply">Skip to Matrix Multiplication →</a>` +
        `</div>`;
    }
  }
  missingNote.hidden = Boolean(localState || hasLink);

  const replayBtn = $('.desmos-replay-btn', box);
  const skipBtn = $('.desmos-skip-btn', box);
  const sceneBtn = $('.desmos-scene-btn', box);
  stopDesmosZoomAnim(tabName);
  const zoomCfg = localState && graph.zoomIntro ? graph.zoomIntro : null;
  const isMatrixIntro = Boolean(localState && graph.matrixIntro);
  desmosZoomState[tabName] = {
    cfg: zoomCfg,
    matrixMode: isMatrixIntro,
    matrixPlaying: false,
    matrixStep: 1,
    matrixOverlayShown: false,
    value: 0,
    raf: 0,
    timer: 0,
    unlockTimer: 0,
    alg4Timer: 0,
    unlocked: false,
    showBeat1AfterDrag: false,
    alg4Shown: false,
    currentStep: 1,
    sx: 1,
    sy: 1,
    ux: 1,
    uy: 0,
    vx: 0,
    vy: 1,
    hideMessageDuringIntro: Boolean(zoomCfg && graph.beatMessages),
  };
  if (replayBtn) {
    replayBtn.hidden = !(zoomCfg || isMatrixIntro);
    replayBtn.textContent = isMatrixIntro ? '↺ Replay' : '↺ Start over';
  }
  if (skipBtn) skipBtn.hidden = !isMatrixIntro;
  if (sceneBtn) sceneBtn.hidden = true;
  clearDesmosHelpers(tabName);
  updateFormulaOverlay(tabName);

  if (localState && desmosTabsLoaded.has(tabName)) {
    loadDesmosApi()
      .then((Desmos) => {
        if (pressedDesmosButton[tabName] !== index) return;
        let calc = desmosCalculators[tabName];
        if (!calc) {
          calc = Desmos.GraphingCalculator(apiHost, {
            expressions: false,
            settingsMenu: false,
            zoomButtons: true,
            expressionsTopbar: false,
            border: false,
          });
          desmosCalculators[tabName] = calc;
        }
        calc.setState(localState);
        if (!isMatrixIntro) calc.setExpression({ id: 'drv-wrap', latex: 'w_{rap}=1' });
        calc.resize();
        if (isMatrixIntro) {
          const mStepH = calc.HelperExpression({ latex: 'm_{step}' });
          const uxH = calc.HelperExpression({ latex: 'u_{x}' });
          const uyH = calc.HelperExpression({ latex: 'u_{y}' });
          const vxH = calc.HelperExpression({ latex: 'v_{x}' });
          const vyH = calc.HelperExpression({ latex: 'v_{y}' });
          mStepH.observe('numericValue', () => {
            if (pressedDesmosButton[tabName] !== index) return;
            const zs = desmosZoomState[tabName];
            const v = mStepH.numericValue;
            if (!zs || !zs.matrixMode || !Number.isFinite(v)) return;
            const step = Math.round(v);
            if (step !== zs.matrixStep) {
              if (step === 4) {
                playMatrixFinale(tabName);
                return;
              }
              stopDesmosZoomAnim(tabName);
              zs.matrixPlaying = false;
              zs.matrixStep = step;
              if (step === 1) zs.matrixOverlayShown = false;
              zs.ux = 1;
              zs.uy = 0;
              zs.vx = 0;
              zs.vy = 1;
              calc.setExpression({ id: 'mat-mpic', latex: 'm_{pic}=1' });
              applyMatrixSceneUI(tabName, step);
              updateFormulaOverlay(tabName);
            }
          });
          const onMatrixChange = () => {
            if (pressedDesmosButton[tabName] !== index) return;
            const zs = desmosZoomState[tabName];
            if (!zs || !zs.matrixMode) return;
            const ux = uxH.numericValue;
            const uy = uyH.numericValue;
            const vx = vxH.numericValue;
            const vy = vyH.numericValue;
            if (Number.isFinite(ux)) zs.ux = ux;
            if (Number.isFinite(uy)) zs.uy = uy;
            if (Number.isFinite(vx)) zs.vx = vx;
            if (Number.isFinite(vy)) zs.vy = vy;
            if (!zs.matrixPlaying) {
              const moved =
                Math.abs((zs.ux || 0) - 1) > 0.15 ||
                Math.abs(zs.uy || 0) > 0.15 ||
                Math.abs(zs.vx || 0) > 0.15 ||
                Math.abs((zs.vy || 0) - 1) > 0.15;
              if (moved && !zs.matrixOverlayShown) zs.matrixOverlayShown = true;
              updateFormulaOverlay(tabName);
            }
          };
          uxH.observe('numericValue', onMatrixChange);
          uyH.observe('numericValue', onMatrixChange);
          vxH.observe('numericValue', onMatrixChange);
          vyH.observe('numericValue', onMatrixChange);
          desmosStepHelpers[tabName] = [mStepH, uxH, uyH, vxH, vyH];
          playMatrixIntro(tabName);
          return;
        }
        if (graph.beatMessages) {
          updateBeatMessage(tabName, graph, 1);
          const stepHelper = calc.HelperExpression({ latex: 'k_{step}' });
          const sxHelper = calc.HelperExpression({ latex: 's_{x}' });
          const syHelper = calc.HelperExpression({ latex: 's_{y}' });
          const checkDragTriggers = () => {
            if (pressedDesmosButton[tabName] !== index) return;
            const zs = desmosZoomState[tabName];
            if (!zs) return;
            const sx = sxHelper.numericValue;
            const sy = syHelper.numericValue;
            if (Number.isFinite(sx)) zs.sx = sx;
            if (Number.isFinite(sy)) zs.sy = sy;
            updateFormulaOverlay(tabName);
            if (zs.value < 0.85) return;
            const movedX = Number.isFinite(sx) && Math.abs(sx - 1) > 0.25;
            const movedY = Number.isFinite(sy) && Math.abs(sy - 1) > 0.25;
            if (!zs.unlocked && !zs.unlockTimer && movedX) {
              zs.unlockTimer = setTimeout(() => {
                zs.unlockTimer = 0;
                if (pressedDesmosButton[tabName] !== index || zs.unlocked) return;
                zs.unlocked = true;
                zs.showBeat1AfterDrag = true;
                calc.setExpression({ id: 'drv-unlock', latex: 'u_{nlock}=1' });
                updateBeatMessage(tabName, graph, zs.currentStep || 1);
              }, 550);
            }
            if ((zs.currentStep || 1) === 4 && !zs.alg4Shown && !zs.alg4Timer && (movedX || movedY)) {
              zs.alg4Timer = setTimeout(() => {
                zs.alg4Timer = 0;
                if (pressedDesmosButton[tabName] !== index || zs.alg4Shown || (zs.currentStep || 1) !== 4)
                  return;
                zs.alg4Shown = true;
                calc.setExpression({ id: 'drv-alg4', latex: 'a_{lg4}=1' });
                updateFormulaOverlay(tabName);
              }, 600);
            }
          };
          stepHelper.observe('numericValue', () => {
            if (pressedDesmosButton[tabName] !== index) return;
            const v = stepHelper.numericValue;
            if (Number.isFinite(v)) {
              const step = Math.round(v);
              const zs = desmosZoomState[tabName];
              if (zs) {
                const prev = zs.currentStep || 1;
                zs.currentStep = step;
                if (step !== 1) zs.showBeat1AfterDrag = false;
                if (prev === 4 && step !== 4) {
                  if (zs.alg4Timer) {
                    clearTimeout(zs.alg4Timer);
                    zs.alg4Timer = 0;
                  }
                  zs.alg4Shown = false;
                  calc.setExpression({ id: 'drv-alg4', latex: 'a_{lg4}=0' });
                }
                if (zs.cfg && zs.cfg.functionTo && zs.value >= 0.95) {
                  const fBeat = zs.cfg.functionBeat || 4;
                  if (step >= fBeat && prev < fBeat) animateDesmosHalfWidth(tabName, zs.cfg.functionTo, 900);
                  else if (step < fBeat && prev >= fBeat) animateDesmosHalfWidth(tabName, zs.cfg.to, 900);
                }
              }
              updateBeatMessage(tabName, graph, step);
              updateFormulaOverlay(tabName);
            }
          });
          sxHelper.observe('numericValue', checkDragTriggers);
          syHelper.observe('numericValue', checkDragTriggers);
          desmosStepHelpers[tabName] = [stepHelper, sxHelper, syHelper];
        }
        if (zoomCfg) playDesmosZoomIntro(tabName);
      })
      .catch((err) => {
        stage.hidden = true;
        missingNote.hidden = false;
        missingNote.textContent = err.message || 'Could not load Desmos calculator.';
      });
  } else if (hasLink && !isNotebookCard && desmosTabsLoaded.has(tabName)) {
    frame.title = 'Desmos graph: ' + graph.button; // read out by screen readers
    frame.src = embedAddress(graph.url);
    const wideEq = $('.desmos-wide-eq', box);
    if (wideEq && isNotebookEmbed) {
      wideEq.innerHTML =
        `<a class="btn" href="${embedAddress(graph.url)}" target="_blank" rel="noopener">Open Notebook full screen ↗</a>` +
        `<a class="btn primary wide-next-tab" href="#multiply">Go to Matrix Multiplication →</a>`;
      wideEq.hidden = false;
    }
  }
}

/*
 * Called by main.js every time a tab is shown. The first time, load the graph of the pressed button.
 * TRICK: until then the frame has no address, so the page never contacts
 * desmos.com unless someone opens this tab. The other tabs load faster and
 * keep working offline.
 */
function loadDesmosGraphs(tabName) {
  const graphs = graphsForTab(tabName);
  if (desmosTabsLoaded.has(tabName) || !graphs.length || graphs.every((g) => g.notebookCard)) return;
  desmosTabsLoaded.add(tabName);
  showDesmosGraph(tabName, pressedDesmosButton[tabName] || 0);
}

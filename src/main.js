/*
 * main.js — start-up, tab switching, and saving state. Runs last.
 *
 * By the time this file runs, core.js and the three tab files have defined
 * their functions and state objects. This file:
 *   1. shows the right tab for the URL (#multiply, #equations, #picture)
 *   2. sets up the keyboard shortcuts and the "start flying on first touch" rule
 *   3. saves and restores state for the claude.ai artifact viewer's hot reload
 *   4. starts everything (the boot function at the bottom)
 */

const TABS = ['scaling', 'multiply', 'equations', 'picture'];
const DISABLED_TABS = new Set(['picture']);
let currentTab = '';

/*
 * Show one tab and hide the others. The tab comes from the URL hash, so the
 * browser's back button and shared links work.
 */
function showTab(name) {
  if (!TABS.includes(name) || DISABLED_TABS.has(name)) name = 'scaling';
  if (name === currentTab) return;
  currentTab = name;
  if (typeof trackTabChange === 'function') trackTabChange(name);
  TABS.forEach((tab) => {
    $('#tab-' + tab).hidden = tab !== name;
  });
  $$('.tab-link').forEach((link) => {
    if (link.dataset.tab === name) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (name !== 'equations') stopPlaying();
  if (name !== 'multiply' && typeof stopMultiplySweep === 'function') stopMultiplySweep();
  // A hidden tab has zero width, so its cells could not be sized. Size them now that it is visible.
  const productViews = { multiply: multiplyView, equations: operationView, picture: pictureView };
  if (productViews[name]) productViews[name].fit(); // the Scaling tab has no typed matrices
  if (name === 'multiply' && typeof playCrossroadsIntro === 'function' && !multiplyTab.hasPlayedIntro) {
    requestAnimationFrame(playCrossroadsIntro);
  }
  if (name === 'scaling' && !hasPlayedInspirationFlyover) {
    requestAnimationFrame(playScalingInspirationFlyover);
  }
  loadDesmosGraphs(name); // does nothing for tabs without Desmos graphs
  if (name === 'equations') {
    systemView.fit();
    paintEquationsFocus(null, true);
  }
}

let hasPlayedInspirationFlyover = false;

/* Fly the 2019 Desmos inspiration preview across the Scaling page and land it on the Lesson 1 start button. */
function playScalingInspirationFlyover() {
  const thumb = $('#scaling-inspiration');
  const thumbImg = thumb && $('img', thumb);
  const lessonBtn = $('[data-desmos-tab="scaling"] .nb-launch-link.primary[data-nb-index="0"]');
  const target = lessonBtn || thumb;
  if (!thumbImg || !thumbImg.getAttribute('src') || !target) return;
  hasPlayedInspirationFlyover = true;

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  $$('.inspiration-flyover').forEach((el) => el.remove());
  const targetRect = target.getBoundingClientRect();
  if (!targetRect.width) return;

  const startWidth = Math.min(360, Math.round(window.innerWidth * 0.78));
  const flyer = document.createElement('div');
  flyer.className = 'inspiration-flyover';
  flyer.innerHTML = `<img src="${thumbImg.getAttribute('src')}" alt="" /><span>Original · pre-3B1B circa 2019</span>`;
  flyer.style.width = startWidth + 'px';
  flyer.style.left = Math.round(window.innerWidth / 2 - startWidth / 2) + 'px';
  flyer.style.top = '78px';
  flyer.style.transform = 'rotate(-3deg) scale(1.03)';
  flyer.style.opacity = '0';
  document.body.appendChild(flyer);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        flyer.style.opacity = '1';
      }, 180);
      setTimeout(() => {
        const destRect = target.getBoundingClientRect();
        flyer.style.left = destRect.left + 'px';
        flyer.style.top = destRect.top + 'px';
        flyer.style.width = Math.max(120, Math.round(destRect.width)) + 'px';
        flyer.style.transform = 'rotate(0deg) scale(0.82)';
      }, 1550);
      setTimeout(() => {
        target.classList.add('is-flyover-landed');
        flyer.style.opacity = '0';
        setTimeout(() => {
          flyer.remove();
          target.classList.remove('is-flyover-landed');
        }, 550);
      }, 2800);
    });
  });
}

/* State to keep when the artifact viewer reloads the page. Fractions are saved as text ("−3/2"). */
function snapshot() {
  const fractionsToText = (list) => list.map((value) => value.toInputText());
  return {
    multiply: {
      A: Matrix.toStrings(multiplyTab.A),
      B: Matrix.toStrings(multiplyTab.B),
      view: multiplyTab.view,
      display: multiplyTab.display,
      focusRow: multiplyTab.focusRow,
      focusColumn: multiplyTab.focusColumn,
      focusTerm: multiplyTab.focusTerm,
      note: multiplyTab.note,
      preset: multiplyTab.preset,
    },
    equations: {
      originalA: Matrix.toStrings(equationsTab.originalA),
      originalB: fractionsToText(equationsTab.originalB),
      preset: equationsTab.preset,
      steps: equationsTab.steps.map(Matrix.toStrings),
      viewingStep: equationsTab.viewingStep,
      draftE: Matrix.toStrings(equationsTab.draftE),
      focusRow: equationsTab.focusRow,
    },
    picture: {
      column1: fractionsToText(pictureTab.column1),
      column2: fractionsToText(pictureTab.column2),
      weights: fractionsToText(pictureTab.weights),
      preset: pictureTab.preset,
    },
  };
}

/*
 * Put saved state back. Saved data can be old or damaged, so every part is
 * checked before it is used, and the whole thing sits in try/catch: if
 * anything goes wrong, the defaults loaded before this call simply stay.
 */
function restore(saved) {
  try {
    const multiply = saved.multiply;
    if (multiply && multiply.A && multiply.B && multiply.A[0].length === multiply.B.length) {
      multiplyTab.A = Matrix.fromStrings(multiply.A);
      multiplyTab.B = Matrix.fromStrings(multiply.B);
      ['view', 'display', 'focusRow', 'focusColumn', 'focusTerm', 'note', 'preset'].forEach((key) => {
        if (multiply[key] !== undefined) multiplyTab[key] = multiply[key];
      });
      if (!['crossroads', 'columns', 'rows', 'pieces'].includes(multiplyTab.view))
        multiplyTab.view = 'crossroads';
      if (!['numbers', 'symbols'].includes(multiplyTab.display)) multiplyTab.display = 'numbers';
    }

    const equations = saved.equations;
    if (
      equations &&
      equations.originalA &&
      equations.originalB &&
      equations.originalB.length === equations.originalA.length
    ) {
      const size = equations.originalA.length;
      const isSquareOfSize = (M) =>
        Array.isArray(M) && M.length === size && M.every((row) => Array.isArray(row) && row.length === size);
      equationsTab.originalA = Matrix.fromStrings(equations.originalA);
      equationsTab.originalB = equations.originalB.map((text) => Fraction.parse(text) || new Fraction(0));
      equationsTab.preset = equations.preset || '';
      equationsTab.steps = (equations.steps || []).filter(isSquareOfSize).map(Matrix.fromStrings);
      equationsTab.draftE = isSquareOfSize(equations.draftE)
        ? Matrix.fromStrings(equations.draftE)
        : Matrix.identity(size);
      equationsTab.focusRow = Math.min(equations.focusRow || 0, size - 1);
      equationsTab.viewingStep =
        typeof equations.viewingStep === 'number'
          ? Math.max(0, Math.min(equations.viewingStep, equationsTab.steps.length))
          : equationsTab.steps.length;
    }

    const picture = saved.picture;
    if (picture && picture.column1) {
      const textToFractions = (list) => list.map((text) => Fraction.parse(text) || new Fraction(1));
      pictureTab.column1 = textToFractions(picture.column1);
      pictureTab.column2 = textToFractions(picture.column2);
      pictureTab.weights = textToFractions(picture.weights);
      pictureTab.preset = picture.preset || '';
    }
  } catch (_) {
    // Fall back to the defaults.
  }
}

/* Start the app. `savedState` is whatever the artifact viewer kept from before a reload (or nothing). */
function start(savedState) {
  loadMultiplyPreset(MULTIPLY_PRESETS[0]);
  loadEquationsPreset(EQUATIONS_PRESETS[0]);
  if (savedState && typeof savedState === 'object') restore(savedState);
  initMultiplyTab();
  initEquationsTab();
  initPictureTab();
  initDesmosGraphs();
  $('#scaling-inspiration-replay')?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(playScalingInspirationFlyover, 250);
  });
  if (typeof initTelemetry === 'function') initTelemetry();
  buildMultiplyTab(false);
  buildEquationsTab();

  showTab(location.hash.slice(1)); // "#equations" → "equations"
  window.addEventListener('hashchange', () => showTab(location.hash.slice(1)));
  $$('.tab-link').forEach((link) =>
    link.addEventListener('click', (event) => {
      if (DISABLED_TABS.has(link.dataset.tab)) {
        event.preventDefault();
        return;
      }
      showTab(link.dataset.tab);
    }),
  );

  // Arrow keys step through rows, columns or pieces on the Multiply tab (unless the student is typing).
  document.addEventListener('keydown', (event) => {
    if (currentTab !== 'multiply' || event.altKey || event.ctrlKey || event.metaKey) return;
    const isTyping = /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName) && !event.target.readOnly;
    if (isTyping) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepFocus(1);
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      stepFocus(-1);
    }
  });

  /*
   * Nothing flies when the page first loads (a screen full of moving numbers
   * would be noise). The first time the viewer points at a workbench panel or
   * presses a key, flying is switched on and the current focus flies in.
   * TRICK: the listener unhooks itself after its first real use, so it costs
   * nothing afterwards. The `true` argument listens in the "capture" phase,
   * so it sees the event before any other handler can stop it.
   */
  const FIRST_TOUCH_EVENTS = ['pointerover', 'focusin', 'keydown'];
  const armFlying = (event) => {
    if (flyingEnabled) return;
    const isOnWorkbench = event.target.closest && event.target.closest('.workbench');
    if (event.type !== 'keydown' && !isOnWorkbench) return;
    flyingEnabled = true;
    FIRST_TOUCH_EVENTS.forEach((type) => document.removeEventListener(type, armFlying, true));
    if (currentTab === 'multiply') {
      multiplyTab.lastFlightKey = null;
      paintMultiplyTab();
    }
    if (currentTab === 'equations') paintEquationsFocus(null, true);
  };
  FIRST_TOUCH_EVENTS.forEach((type) => document.addEventListener(type, armFlying, true));

  // Web fonts change text widths when they finish loading: settle any landed numbers where they belong.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      multiplyTab.lastFlightKey = null;
      paintMultiplyTab(false);
      flyUnknowns(false);
      flyRowOfE(false);
    });
  }

  const hotReload = window.claude && window.claude.hot;
  if (hotReload && hotReload.snapshot) hotReload.snapshot(snapshot);
}

/*
 * Boot. Inside the claude.ai artifact viewer, `window.claude.hot` exists and
 * hands back saved state; anywhere else (GitHub Pages, a local file) we just
 * start fresh.
 * TRICK: `(function () { ... })()` is an "immediately invoked function
 * expression": it runs once, right here, and its variables do not leak
 * into the shared global scope.
 */
(function boot() {
  const hotReload = window.claude && window.claude.hot;
  if (hotReload && hotReload.ready) hotReload.ready(start);
  else start((hotReload && hotReload.data) || {});
})();

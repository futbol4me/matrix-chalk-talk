/*
 * desmos-tab.js — offline check of the Scaling tab (local Desmos API graphs,
 * Markdown + KaTeX teaching messages, and button switching).
 *
 * Desmos's external script is replaced by a tiny fake calculator so this test
 * runs 100% offline without needing internet access.
 */
const run = require('./run.js');

const FAKE_DESMOS = `
window.Desmos = {
  GraphingCalculator() {
    const calc = {
      expressions: {},
      state: null,
      helpers: [],
      setState(state) { calc.state = state; },
      resize() {},
      setMathBounds() {},
      updateSettings() {},
      setExpression(expr) { calc.expressions[expr.id] = expr.latex; },
      setExpressions(list) { list.forEach(calc.setExpression); },
      HelperExpression({ latex }) {
        const helper = { latex, numericValue: 1, callbacks: [] };
        helper.observe = (key, callback) => helper.callbacks.push(callback);
        helper.unobserve = () => (helper.callbacks = []);
        calc.helpers.push(helper);
        return helper;
      },
    };
    return calc;
  },
};`;

(async () => {
  const errors = await run(
    async (page, shot) => {
      await page.route('**desmos.com/api/**', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: FAKE_DESMOS }),
      );
      await page.click('a[data-tab="scaling"]');
      await page.waitForTimeout(450);

      const firstGraph = await page.evaluate(() => ({
        buttonCount: document.querySelectorAll('[data-desmos-tab="scaling"] .desmos-buttons button').length,
        hasCalc: Boolean(desmosCalculators.scaling),
        hasLocalState: Boolean(desmosCalculators.scaling && desmosCalculators.scaling.state),
      }));
      console.log('scaling loaded:', JSON.stringify(firstGraph));

      // Switch to Matrix scaling (button 1) and verify Scene 3 drops "= B".
      await page.click('[data-desmos-tab="scaling"] .desmos-buttons [data-graph="1"]');
      await page.waitForTimeout(300);
      await page.evaluate(() => setMatrixScene('scaling', 3));
      await page.waitForTimeout(200);
      const scene3Text = await page.locator('[data-desmos-tab="scaling"] .desmos-message').textContent();
      console.log('scene 3 clean (no "= B"):', !scene3Text.includes('= B'));

      await shot('D-desmos', false);
    },
    { w: 1280, h: 900, hash: '#multiply' },
  );

  console.log('errors:', errors.length);
  if (errors.length) process.exit(1);
})();

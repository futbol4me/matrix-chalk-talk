/*
 * The Equations history: play to the end, step back, jump to a step, redo
 * from a step, collapse the Ax = b intro, and verify phone layout.
 */
const run = require('./run.js');

(async () => {
  let errors = await run(
    async (page) => {
      const isEReadOnly = () =>
        page.evaluate(() => document.querySelector('#ops-product .cell[data-matrix=A]').readOnly);
      await page.click('#ops-play');
      await page.waitForTimeout(21000);
      console.log(
        'pos:',
        await page.textContent('#history-position'),
        '| chips:',
        await page.evaluate(() => document.querySelectorAll('#history-chips .history-chip').length),
      );
      await page.screenshot({ path: 'test/I-hist-end.png', fullPage: true });
      await page.click('#history-back');
      await page.click('#history-back');
      await page.click('#history-back');
      await page.waitForTimeout(900);
      console.log(
        'pos:',
        await page.textContent('#history-position'),
        '| E title:',
        await page.textContent('#ops-product .matrix-title b'),
        '| apply disabled:',
        await page.isDisabled('#ops-apply'),
        '| E readonly:',
        await isEReadOnly(),
      );
      await page.screenshot({ path: 'test/I-hist-back.png', fullPage: true });
      await page.click('#history-chips .history-chip[data-step="0"]');
      console.log(
        'pos:',
        await page.textContent('#history-position'),
        '| eq1:',
        await page.textContent('#sys-equation'),
      );
      await page.click('#history-forward');
      await page.click('#history-redo');
      console.log(
        'after redo: steps',
        await page.evaluate(() => equationsTab.steps.length),
        'at',
        await page.evaluate(() => equationsTab.viewingStep),
        '| E editable:',
        !(await isEReadOnly()),
      );
      await page.click('#ops-apply');
      await page.click('#ops-suggest');
      await page.click('#ops-apply');
      console.log('pos:', await page.textContent('#history-position'));
      await page.click('#sys-collapse');
      const collapsed = await page.locator('#sys-section').isHidden();
      console.log('Ax = b intro collapsed:', collapsed);
    },
    { hash: '#equations' },
  );
  errors = errors.concat(
    await run(
      async (page, shot) => {
        await page.click('#ops-suggest');
        await shot('E-mobile', true);
      },
      { w: 390, h: 844, hash: '#equations' },
    ),
  );
  console.log('errors:', errors.length);
  if (errors.length) process.exit(1);
})();

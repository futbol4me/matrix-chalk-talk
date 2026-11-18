/*
 * The Equations history: play to the end, step back, jump to a step, redo
 * from a step, then apply more. Also Multiply's dot-product flight, symbols
 * view, and phone layout. Look at test/I-*.png and test/J-*.png.
 */
const run = require('./run.js');
const mulClip = { x: 300, y: 440, width: 600, height: 300 };
const wideClip = { x: 60, y: 440, width: 1060, height: 260 };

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
    },
    { hash: '#equations' },
  );
  errors = errors.concat(
    await run(async (page) => {
      await page.selectOption('#mul-preset', 'matrix-times-vector');
      await page.hover('.cell[data-matrix=C][data-row="1"][data-col="0"]');
      await page.waitForTimeout(280);
      await page.screenshot({ path: 'test/J-mul-fly-mid.png', clip: mulClip });
      await page.waitForTimeout(1000);
      await page.screenshot({ path: 'test/J-mul-fly-end.png', clip: mulClip });
      await page.mouse.move(5, 5);
      await page.waitForTimeout(200);
      console.log(
        'ghosts after leaving:',
        await page.evaluate(() => document.querySelectorAll('#mul-product .ghost').length),
      );
      await page.screenshot({ path: 'test/J-mul-entry.png', clip: wideClip });
      await page.click('#mul-display [data-choice=symbols]');
      await page.waitForTimeout(900);
      await page.screenshot({ path: 'test/J-mul-sym.png', clip: wideClip });
    }),
  );
  errors = errors.concat(
    await run(
      async (page) => {
        await page.selectOption('#mul-preset', 'column-operation');
        await page.click('.cell[data-matrix=C][data-row="1"][data-col="1"]');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'test/J-mul-mobile.png' });
      },
      { w: 390, h: 900 },
    ),
  );
  console.log('errors:', errors.length);
})();

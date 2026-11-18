/*
 * Nothing should fly on page load. The first time the viewer points at a
 * workbench, flying switches on and the weights for the current focus fly in.
 * Once switched on, it stays on when the viewer changes tabs.
 */
const run = require('./run.js');

(async () => {
  let errors = await run(async (page) => {
    await page.waitForTimeout(1500);
    console.log('ghosts on load:', await page.evaluate(() => document.querySelectorAll('.ghost').length));
    await page.hover('.cell[data-matrix=B][data-row="0"][data-col="1"]');
    await page.waitForTimeout(100);
    console.log(
      'ghosts after hover:',
      await page.evaluate(() => document.querySelectorAll('#mul-product .ghost').length),
    );
    await page.click('a[data-tab=equations]');
    await page.waitForTimeout(300);
    console.log(
      'equations ghosts after tab switch (armed already):',
      await page.evaluate(() => document.querySelectorAll('#sys-product .ghost').length),
    );
  });
  errors = errors.concat(
    await run(
      async (page) => {
        await page.waitForTimeout(1500);
        console.log(
          'eq ghosts on load:',
          await page.evaluate(() => document.querySelectorAll('.ghost').length),
        );
        await page.hover('#sys-product .cell[data-matrix=A][data-row="2"][data-col="0"]');
        await page.waitForTimeout(100);
        console.log(
          'eq ghosts after hover:',
          await page.evaluate(() => document.querySelectorAll('#sys-product .ghost').length),
          await page.evaluate(() => document.querySelectorAll('#ops-product .ghost').length),
        );
      },
      { hash: '#equations' },
    ),
  );
  console.log('errors:', errors.length);
})();

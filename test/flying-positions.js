/*
 * Screenshots of where the flying weights land, in each Multiply view,
 * on the Equations tab, and at phone width. Look at test/K-*.png.
 * Also plays the Equations tab for 13 seconds and prints the status.
 */
const run = require('./run.js');
const clip = { x: 60, y: 440, width: 1060, height: 300 };

(async () => {
  let errors = await run(async (page) => {
    await page.selectOption('#mul-preset', 'matrix-times-vector');
    await page.hover('.cell[data-matrix=B][data-row="1"][data-col="0"]');
    await page.waitForTimeout(1100);
    await page.screenshot({ path: 'test/K-col-none.png', clip });
    await page.hover('.cell[data-matrix=C][data-row="1"][data-col="0"]');
    await page.waitForTimeout(1100);
    await page.screenshot({ path: 'test/K-col-dot.png', clip });
    await page.selectOption('#mul-preset', 'plain');
    await page.click('#mul-view [data-choice=rows]');
    await page.hover('.cell[data-matrix=A][data-row="1"][data-col="1"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test/K-row-mid.png', clip });
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'test/K-row-none.png', clip });
    await page.hover('.cell[data-matrix=C][data-row="1"][data-col="2"]');
    await page.waitForTimeout(1100);
    await page.screenshot({ path: 'test/K-row-dot.png', clip });
    await page.click('#mul-view [data-choice=pieces]');
    await page.waitForTimeout(500);
    console.log(
      'outer ghosts:',
      await page.evaluate(() => document.querySelectorAll('#mul-product .ghost').length),
    );
  });
  errors = errors.concat(
    await run(
      async (page) => {
        await page.waitForTimeout(800);
        await page.fill('#ops-product .cell[data-matrix=A][data-row="1"][data-col="0"]', '-2');
        await page.waitForTimeout(1200);
        await (await page.$('#ops-product')).screenshot({ path: 'test/K-eq.png' });
        await page.click('#ops-play');
        await page.waitForTimeout(13000);
        console.log('status:', (await page.textContent('#ops-status')).slice(0, 50));
      },
      { hash: '#equations' },
    ),
  );
  errors = errors.concat(
    await run(
      async (page) => {
        await page.click('#mul-view [data-choice=rows]');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'test/K-mobile.png' });
      },
      { w: 390, h: 1000 },
    ),
  );
  console.log('errors:', errors.length);
})();

/*
 * Clicking an entry of AB again replays its dot-product flight, and the entry
 * stays pinned. Clicking a row on the Equations tab replays its flight too.
 *
 * How we detect a replay: right after a click, a replayed ghost is still near
 * its starting cell, far from where it lands. We compare its position 60 ms
 * after the click with its resting position.
 */
const run = require('./run.js');

/* The on-screen center of the first ghost inside `hostSelector`. */
const firstGhostCenter = (page, hostSelector) =>
  page.evaluate((selector) => {
    const ghost = document.querySelector(selector + ' .ghost');
    if (!ghost) return null;
    const box = ghost.getBoundingClientRect();
    return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)];
  }, hostSelector);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

(async () => {
  let errors = await run(async (page) => {
    const entry = '.cell[data-matrix=C][data-row="1"][data-col="2"]';
    await page.hover(entry);
    await page.waitForTimeout(1500); // let the first flight finish
    const resting = await firstGhostCenter(page, '#mul-product');
    await page.click(entry); // first click: pins and replays
    await page.waitForTimeout(1500);
    await page.click(entry); // second click on the same entry: replays again
    await page.waitForTimeout(60);
    const justAfter = await firstGhostCenter(page, '#mul-product');
    console.log(
      'multiply replay moved the ghost back (px):',
      Math.round(distance(resting, justAfter)),
      '(should be > 20)',
    );
    await page.waitForTimeout(1500);
    const settled = await firstGhostCenter(page, '#mul-product');
    console.log(
      'multiply ghost lands in the same place (px):',
      Math.round(distance(resting, settled)),
      '(should be 0)',
    );
    await page.mouse.move(2, 2);
    await page.waitForTimeout(100);
    console.log(
      'still pinned after the second click:',
      await page.evaluate(() => JSON.stringify(multiplyTab.pinnedEntry)),
    );
  });
  errors = errors.concat(
    await run(
      async (page) => {
        const rowCell = '#sys-product .cell[data-matrix=C][data-row="1"][data-col="0"]';
        await page.hover(rowCell);
        await page.waitForTimeout(1500);
        const resting = await firstGhostCenter(page, '#sys-product');
        await page.click(rowCell);
        await page.waitForTimeout(60);
        const justAfter = await firstGhostCenter(page, '#sys-product');
        console.log(
          'equations replay moved the ghost back (px):',
          Math.round(distance(resting, justAfter)),
          '(should be > 20)',
        );
      },
      { hash: '#equations' },
    ),
  );
  console.log('errors:', errors.length);
})();

const run = require('./run.js');
(async () => {
  const errs = await run(async (p) => {
    console.log('views:', await p.evaluate(() => [...document.querySelectorAll('#mul-view button')].map(b => b.textContent).join(',')));
    await p.click('#mul-view [data-v=outer]'); await p.waitForTimeout(400);
    await p.hover('#mul-pieces .piece[data-k="1"]'); await p.waitForTimeout(600);
    await p.screenshot({ path: 'test/L-outer-mid.png', fullPage: true });
    await p.waitForTimeout(1600);
    await p.screenshot({ path: 'test/L-outer-end.png', fullPage: true });
  });
  console.log('errors:', errs.length);
})();

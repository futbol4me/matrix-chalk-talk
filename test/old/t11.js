const run = require('./run.js');
const clip = { x: 60, y: 440, width: 1060, height: 300 };
(async () => {
  let errs = await run(async (p) => {
    await p.selectOption('#mul-preset', 'ax');
    await p.hover('.cell[data-m=B][data-r="1"][data-c="0"]'); await p.waitForTimeout(1100);
    await p.screenshot({ path: 'test/K-col-none.png', clip });
    await p.hover('.cell[data-m=C][data-r="1"][data-c="0"]'); await p.waitForTimeout(1100);
    await p.screenshot({ path: 'test/K-col-dot.png', clip });
    await p.selectOption('#mul-preset', 'plain'); await p.click('#mul-view [data-v=row]');
    await p.hover('.cell[data-m=A][data-r="1"][data-c="1"]'); await p.waitForTimeout(250);
    await p.screenshot({ path: 'test/K-row-mid.png', clip });
    await p.waitForTimeout(900); await p.screenshot({ path: 'test/K-row-none.png', clip });
    await p.hover('.cell[data-m=C][data-r="1"][data-c="2"]'); await p.waitForTimeout(1100);
    await p.screenshot({ path: 'test/K-row-dot.png', clip });
    await p.click('#mul-view [data-v=outer]'); await p.waitForTimeout(500);
    console.log('outer ghosts:', await p.evaluate(() => document.querySelectorAll('#mul-eq .ghost').length));
  });
  errs = errs.concat(await run(async (p) => {
    await p.waitForTimeout(800);
    await p.fill('#el-eq .cell[data-m=A][data-r="1"][data-c="0"]', '-2'); await p.waitForTimeout(1200);
    await (await p.$('#el-eq')).screenshot({ path: 'test/K-eq.png' });
    await p.click('#el-play'); await p.waitForTimeout(13000);
    console.log('status:', (await p.textContent('#el-status')).slice(0, 50));
  }, { hash: '#equations' }));
  errs = errs.concat(await run(async (p) => {
    await p.click('#mul-view [data-v=row]'); await p.waitForTimeout(1000);
    await p.screenshot({ path: 'test/K-mobile.png' });
  }, { w: 390, h: 1000 }));
  console.log('errors:', errs.length);
})();

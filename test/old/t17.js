const run = require('./run.js');
(async () => {
  let e = await run(async (p) => {
    await p.waitForTimeout(1500);
    console.log('ghosts on load:', await p.evaluate(() => document.querySelectorAll('.ghost').length));
    await p.hover('.cell[data-m=B][data-r="0"][data-c="1"]'); await p.waitForTimeout(100);
    console.log('ghosts after hover:', await p.evaluate(() => document.querySelectorAll('#mul-eq .ghost').length));
    await p.click('a[data-tab=equations]'); await p.waitForTimeout(300);
    console.log('equations ghosts after tab switch (armed already):', await p.evaluate(() => document.querySelectorAll('#sys-eq .ghost').length));
  });
  e = e.concat(await run(async (p) => {
    await p.waitForTimeout(1500);
    console.log('eq ghosts on load:', await p.evaluate(() => document.querySelectorAll('.ghost').length));
    await p.hover('#sys-eq .cell[data-m=A][data-r="2"][data-c="0"]'); await p.waitForTimeout(100);
    console.log('eq ghosts after hover:', await p.evaluate(() => document.querySelectorAll('#sys-eq .ghost').length), await p.evaluate(() => document.querySelectorAll('#el-eq .ghost').length));
  }, { hash: '#equations' }));
  console.log('errors:', e.length);
})();

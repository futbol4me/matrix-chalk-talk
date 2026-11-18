const run = require('./run.js');
(async () => {
  let e = await run(async (p) => { await p.hover('.cell[data-m=C][data-r="1"][data-c="1"]'); await p.waitForTimeout(1500); await p.screenshot({ path: 'test/N-mul-1440.png' }); }, { w: 1440, h: 900 });
  e = e.concat(await run(async (p) => { await p.click('#mul-view [data-v=row]'); await p.waitForTimeout(1500); await p.screenshot({ path: 'test/N-mul-1180.png' }); }, { w: 1180, h: 800 }));
  e = e.concat(await run(async (p) => { await p.waitForTimeout(1500); await p.screenshot({ path: 'test/N-eq-1440.png', fullPage: true }); }, { w: 1440, h: 900, hash: '#equations' }));
  e = e.concat(await run(async (p) => { await p.waitForTimeout(1200); await p.screenshot({ path: 'test/N-mul-390.png' }); }, { w: 390, h: 850 }));
  console.log('errors:', e.length);
})();

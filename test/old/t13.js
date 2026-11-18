const run = require('./run.js');
(async () => {
  let e = await run(async (p) => { await p.waitForTimeout(1500); await p.screenshot({ path: 'test/M-eq.png', clip: { x: 60, y: 260, width: 1060, height: 560 } }); }, { hash: '#equations' });
  e = e.concat(await run(async (p) => { await p.waitForTimeout(900); await p.screenshot({ path: 'test/M-pic.png', clip: { x: 60, y: 260, width: 1060, height: 520 } }); }, { hash: '#picture', scheme: 'dark' }));
  console.log('errors:', e.length);
})();

const run = require('./run.js');
(async () => {
  let errs = await run(async (p, shot) => {
    await p.waitForTimeout(900);
    await p.hover('#sys-eq .cell[data-m=A][data-r="1"][data-c="1"]');
    await p.waitForTimeout(260); await p.screenshot({ path: 'test/F-fly-mid.png', clip: { x: 60, y: 270, width: 1060, height: 480 } });
    await p.waitForTimeout(1200); await p.screenshot({ path: 'test/F-fly-end.png', clip: { x: 60, y: 270, width: 1060, height: 480 } });
    await p.fill('#el-eq .cell[data-m=A][data-r="2"][data-c="0"]', '-1'); await p.click('#el-apply');
    await p.click('#el-play'); await p.waitForTimeout(16000);
    console.log('status:', (await p.textContent('#el-status')).slice(0, 60));
  }, { hash: '#equations' });
  errs = errs.concat(await run(async (p, shot) => {
    await p.hover('.cell[data-m=C][data-r="0"][data-c="1"]'); await p.waitForTimeout(300);
    const before = await p.evaluate(() => { window.__l = [...document.querySelectorAll('#bd-mul .bl')]; return window.__l.length; });
    await p.hover('.cell[data-m=C][data-r="2"][data-c="1"]'); await p.waitForTimeout(400);
    console.log('lines kept in place:', await p.evaluate(() => [...document.querySelectorAll('#bd-mul .bl')].map((e, i) => e === window.__l[i] ? 'same' : 'swapped').join(',')));
    await p.screenshot({ path: 'test/G-mul-soft.png', fullPage: true });
    await p.click('#bd-mul [data-a=step]'); await p.click('#bd-mul [data-a=next]');
    console.log('visible lines in step mode:', await p.evaluate(() => document.querySelectorAll('#bd-mul .bl:not(.hid)').length));
    await p.click('a[data-tab=picture]'); await p.click('#pic-preset [data-v=shear]');
    await p.click('a[data-tab=equations]'); await p.waitForTimeout(1000);
  }));
  errs = errs.concat(await run(async (p, shot) => { await p.waitForTimeout(900); await p.hover('#sys-eq .cell[data-m=A][data-r="2"][data-c="0"]'); await shot('H-eq-mobile', false); }, { hash: '#equations', w: 390, h: 900 }));
  console.log('errors:', errs.length);
})();

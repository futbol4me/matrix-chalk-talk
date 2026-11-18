const run = require('./run.js');
(async () => {
  let errs = await run(async (p, shot) => {
    await shot('A-eq-start');
    await p.fill('#el-eq .cell[data-m=A][data-r="1"][data-c="0"]', '-2');
    await p.hover('#el-table .trow[data-r="1"]');
    await shot('B-eq-E');
    await p.click('#el-apply');
    console.log('ledger:', await p.textContent('#el-ledger'));
    await p.fill('#el-eq .cell[data-m=A][data-r="2"][data-c="2"]', '0');
    console.log('err:', await p.textContent('#el-err'), '| apply disabled:', await p.isDisabled('#el-apply'));
    await p.click('#el-ident');
    await p.click('#el-play'); await p.waitForTimeout(22000);
    console.log('status:', (await p.textContent('#el-status')).slice(0, 140));
    await shot('C-eq-solved');
    await p.click('#el-check'); console.log('tab:', await p.evaluate(() => curTab), await p.textContent('.cell[data-m=C][data-r="0"][data-c="0"]'));
  }, { hash: '#equations' });
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#el-preset', 'x3'); await p.click('#el-play'); await p.waitForTimeout(9000);
    console.log('status:', (await p.textContent('#el-status')).slice(0, 110));
    await p.selectOption('#el-preset', 'f3'); await p.click('#el-suggest'); await p.hover('#sys-eq .cell[data-m=A][data-r="2"][data-c="1"]');
    await shot('D-eq-mobile');
  }, { hash: '#equations', w: 390, h: 800 }));
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#mul-preset', 'ax');
    await p.hover('.cell[data-m=C][data-r="0"][data-c="0"]'); await p.waitForTimeout(1200);
    await p.evaluate(() => { window.__n = 0; new MutationObserver(m => window.__n += m.length).observe(document.querySelector('#bd-mul .bd-body'), { childList: true }); });
    await p.hover('.cell[data-m=C][data-r="1"][data-c="0"]'); await p.waitForTimeout(400);
    const anim = await p.evaluate(() => [...document.querySelectorAll('#bd-mul .bl')].map(l => l.classList.contains('keep') ? 'keep' : 'NEW').join(','));
    console.log('lines after moving to entry 2:', anim, '| hl cells:', await p.evaluate(() => document.querySelectorAll('#bd-mul .hl').length));
    await shot('E-mul-hl');
  }));
  console.log('errors:', errs.length);
})();

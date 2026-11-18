const run = require('./run.js');
(async () => {
  let errs = [];
  errs = errs.concat(await run(async (p, shot) => {
    // practice mode
    await p.click('#mul-prac');
    await p.fill('.cell[data-m=C][data-r="0"][data-c="0"]', '4');
    await p.fill('.cell[data-m=C][data-r="1"][data-c="0"]', '7'); await p.press('.cell[data-m=C][data-r="1"][data-c="0"]', 'Tab');
    await p.hover('.cell[data-m=B][data-r="0"][data-c="0"]');
    await shot('m-practice');
    await p.fill('.cell[data-m=C][data-r="1"][data-c="0"]', '1'); await p.fill('.cell[data-m=C][data-r="2"][data-c="0"]', '4');
    await p.hover('.cell[data-m=B][data-r="0"][data-c="0"]');
    console.log('score:', await p.textContent('#mul-score'));
    await p.click('#mul-prac');
    // preset rowop + notice
    await p.selectOption('#mul-preset', 'rowop'); await p.hover('.cell[data-m=A][data-r="1"][data-c="0"]');
    await shot('n-rowop');
    // big shape
    await p.selectOption('#mul-preset', 'nonsq');
    for (const k of ['m','m','n']) await p.click(`#mul-shape button[data-k=${k}][data-d="1"]`);
    await p.click('#mul-view [data-v=outer]');
    await shot('o-big-outer');
    // edit
    await p.click('#mul-edit'); await p.fill('.cell[data-m=A][data-r="0"][data-c="0"]', '-3/2'); await p.click('#mul-view [data-v=entry]');
    console.log('C00:', await p.textContent('.cell[data-m=C][data-r="0"][data-c="0"]'));
    await p.keyboard.press('Escape');
  }));
  errs = errs.concat(await run(async (p, shot) => {
    await shot('p-mobile-mul');
    await p.click('a[data-tab=eliminate]'); await p.selectOption('#el-preset', 's3');
    await p.click('#el-play'); await p.waitForTimeout(17000);
    await shot('q-mobile-elim');
    await p.click('a[data-tab=picture]'); await p.click('#pic-preset [data-v=flat]');
    await shot('r-mobile-pic');
  }, { w: 390, h: 800 }));
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#el-preset', 'x3');
    for (let i = 0; i < 8; i++) { await p.click('#el-suggest'); if (await p.isEnabled('#el-apply') && (await p.textContent('#el-hint')).includes('Why')) await p.click('#el-apply'); }
    await shot('s-elim-singular');
    await p.selectOption('#el-preset', 'f3'); await p.click('#el-play'); await p.waitForTimeout(16000);
    console.log('status:', await p.textContent('#el-status'));
    await shot('t-elim-frac');
    await p.click('#el-check'); await shot('u-check-mul');
  }, { hash: '#eliminate', scheme: 'dark' }));
  console.log('errors:', errs.length);
})();

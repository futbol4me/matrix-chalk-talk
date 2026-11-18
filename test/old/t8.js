const run = require('./run.js');
(async () => {
  const errs = await run(async (p, shot) => {
    await p.click('a[data-tab=equations]');
    await p.fill('#el-eq .cell[data-m=A][data-r="1"][data-c="0"]', '-2'); await p.click('#el-apply');
    await p.fill('#el-eq .cell[data-m=A][data-r="2"][data-c="0"]', '-1');
    const snap = await p.evaluate(() => JSON.stringify(snapshot()));
    await p.addInitScript(s => { window.claude = { hot: { data: JSON.parse(s), snapshot() {} } }; }, snap);
    await p.reload(); await p.waitForTimeout(600);
    console.log('restored steps:', await p.evaluate(() => el.steps.length), '| E[2][0]:', await p.inputValue('#el-eq .cell[data-m=A][data-r="2"][data-c="0"]'), '| row3:', await p.textContent('#el-table .trow[data-r="2"] .neq'));
    await p.click('#el-edit'); await p.fill('#sys-eq .cell[data-m=C][data-r="0"][data-c="0"]', '5');
    console.log('after editing b:', await p.textContent('#el-table .trow[data-r="0"] .neq'), '| steps:', await p.evaluate(() => el.steps.length));
    await p.click('a[data-tab=picture]'); await p.click('a[data-tab=multiply]'); await p.click('#mul-view [data-v=row]');
    await p.hover('.cell[data-m=C][data-r="1"][data-c="2"]'); await p.waitForTimeout(500);
    console.log('row-view hl:', await p.evaluate(() => document.querySelectorAll('#bd-mul .hl').length));
  }, { hash: '#equations' });
  console.log('errors:', errs.length);
})();

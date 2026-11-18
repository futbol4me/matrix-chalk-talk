const run = require('./run.js');
(async () => {
  await run(async (p, shot) => {
    await p.click('#mul-disp [data-v=sym]'); await p.click('#mul-view [data-v=row]'); await shot('f-sym-row');
  }, { scheme: 'dark' });
  await run(async (p, shot) => {
    await shot('h-elim-start');
    await p.click('#el-suggest'); await p.click('#el-apply'); await p.click('#el-suggest'); await p.click('#el-apply'); await p.click('#el-suggest');
    await shot('i-elim-2steps');
    for (let i = 0; i < 12; i++) { await p.click('#el-suggest'); if (await p.isEnabled('#el-apply')) await p.click('#el-apply'); }
    await shot('j-elim-done');
  }, { hash: '#eliminate' });
  await run(async (p, shot) => { await shot('k-picture'); }, { hash: '#picture' });
})();

const run = require('./run.js');
(async () => {
  await run(async (p, shot) => {
    await p.click('#mul-view [data-v=row]'); await p.hover('.cell[data-m=C][data-r="1"][data-c="2"]'); await shot('b-row-dot');
    await p.click('#mul-view [data-v=entry]'); await p.hover('.cell[data-m=C][data-r="2"][data-c="1"]'); await shot('c-entry');
    await p.click('#mul-view [data-v=outer]'); await p.hover('#mul-pieces .piece[data-k="1"]'); await shot('d-outer');
  });
  await run(async (p, shot) => {
    await p.click('#mul-disp [data-v=sym]'); await shot('e-sym-col');
    await p.click('#mul-view [data-v=row]'); await shot('f-sym-row');
    await p.click('#mul-view [data-v=outer]'); await shot('g-sym-outer');
  }, { scheme: 'dark' });
})();

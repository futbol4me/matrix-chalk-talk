const run = require('./run.js');
(async () => {
  let errs = await run(async (p, shot) => {
    // keyboard stepping + pin
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight');
    console.log('where:', await p.textContent('#mul-where'));
    await p.click('.cell[data-m=C][data-r="2"][data-c="0"]'); await p.mouse.move(5, 5);
    console.log('pinned cap:', (await p.textContent('#mul-cap')).slice(-40));
    await p.click('#mul-view [data-v=entry]'); await p.hover('.cell[data-m=C][data-r="2"][data-c="1"]'); await shot('c-entry');
    // snapshot round trip
    const snap = await p.evaluate(() => { mul.A[0][0] = new F(7, 3); el.steps.push({ type: 'add', i: 1, j: 0, c: new F(-2) }); return JSON.stringify(snapshot()); });
    await p.addInitScript(s => { window.claude = { hot: { data: JSON.parse(s), snapshot() {} } }; }, snap);
    await p.reload(); await p.waitForTimeout(600);
    console.log('restored A00:', await p.inputValue('.cell[data-m=A][data-r="0"][data-c="0"]'), '| view:', await p.getAttribute('#mul-view [data-v=entry]', 'aria-pressed'), '| steps:', await p.evaluate(() => el.steps.length));
    // swap, symbols+outer, step mode
    await p.click('#mul-swap'); await p.click('#mul-disp [data-v=sym]'); await p.click('#mul-view [data-v=outer]');
    await p.click('#bd-mul [data-a=step]'); await p.click('#bd-mul [data-a=next]');
    await shot('v-sym-outer-step');
    // picture drag
    await p.click('a[data-tab=picture]');
    const h = await p.$('#pic-svg [data-h="0"]'); const bb = await h.boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + 120, bb.y - 60, { steps: 8 }); await p.mouse.up();
    console.log('A after drag:', await p.inputValue('#pic-eq .cell[data-m=A][data-r="0"][data-c="0"]'), await p.inputValue('#pic-eq .cell[data-m=A][data-r="1"][data-c="0"]'));
    await p.fill('#pic-eq .cell[data-m=B][data-r="0"][data-c="0"]', '-1');
    await shot('w-picture2');
  });
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#el-preset', 'x3');
    for (let i = 0; i < 6; i++) { await p.click('#el-suggest'); if ((await p.textContent('#el-hint')).includes('Why')) await p.click('#el-apply'); }
    await shot('s-elim-singular');
    await p.click('#el-edit'); await p.fill('#el-eq .cell[data-m=B][data-r="1"][data-c="1"]', '5');
    console.log('after edit status:', (await p.textContent('#el-status')).slice(0, 60));
    await p.click('#el-type [data-v=swap]'); await p.click('#el-op .rp[data-w=i] [data-k="0"]'); await p.click('#el-op .rp[data-w=j] [data-k="0"]');
    console.log('err:', await p.textContent('#el-err'));
    await p.click('#el-type [data-v=scale]'); await p.fill('#el-c', '0'); console.log('err:', await p.textContent('#el-err'));
    await p.fill('#el-c', '1/2'); await p.click('#el-apply'); console.log('ledger:', await p.textContent('#el-ledger'));
  }, { hash: '#eliminate', w: 1000 }));
  console.log('errors:', errs.length);
})();

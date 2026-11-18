const run = require('./run.js');
(async () => {
  let errs = await run(async (p, shot) => {
    await p.click('#el-play'); await p.waitForTimeout(21000);
    console.log('pos:', await p.textContent('#el-pos'), '| chips:', await p.evaluate(() => document.querySelectorAll('#el-chips .hchip').length));
    await p.screenshot({ path: 'test/I-hist-end.png', fullPage: true });
    await p.click('#el-back'); await p.click('#el-back'); await p.click('#el-back'); await p.waitForTimeout(900);
    console.log('pos:', await p.textContent('#el-pos'), '| E title:', await p.textContent('#el-eq .mt b'), '| apply disabled:', await p.isDisabled('#el-apply'), '| E readonly:', await p.evaluate(() => document.querySelector('#el-eq .cell[data-m=A]').readOnly));
    await p.screenshot({ path: 'test/I-hist-back.png', fullPage: true });
    await p.click('#el-chips .hchip[data-at="0"]'); console.log('pos:', await p.textContent('#el-pos'), '| eq1:', await p.textContent('#sys-formed'));
    await p.click('#el-fwd'); await p.click('#el-branch');
    console.log('after redo: steps', await p.evaluate(() => el.steps.length), 'at', await p.evaluate(() => el.at), '| E editable:', await p.evaluate(() => !document.querySelector('#el-eq .cell[data-m=A]').readOnly));
    await p.click('#el-apply'); await p.click('#el-suggest'); await p.click('#el-apply');
    console.log('pos:', await p.textContent('#el-pos'));
  }, { hash: '#equations' });
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#mul-preset', 'ax');
    await p.hover('.cell[data-m=C][data-r="1"][data-c="0"]');
    await p.waitForTimeout(280); await p.screenshot({ path: 'test/J-mul-fly-mid.png', clip: { x: 300, y: 440, width: 600, height: 300 } });
    await p.waitForTimeout(1000); await p.screenshot({ path: 'test/J-mul-fly-end.png', clip: { x: 300, y: 440, width: 600, height: 300 } });
    await p.mouse.move(5, 5); await p.waitForTimeout(200);
    console.log('ghosts after leaving:', await p.evaluate(() => document.querySelectorAll('#mul-eq .ghost').length));
    await p.screenshot({ path: 'test/J-mul-entry.png', clip: { x: 60, y: 440, width: 1060, height: 260 } });
    await p.click('#mul-disp [data-v=sym]'); await p.waitForTimeout(900);
    await p.screenshot({ path: 'test/J-mul-sym.png', clip: { x: 60, y: 440, width: 1060, height: 260 } });
  }));
  errs = errs.concat(await run(async (p, shot) => {
    await p.selectOption('#mul-preset', 'colop'); await p.click('.cell[data-m=C][data-r="1"][data-c="1"]'); await p.waitForTimeout(1000);
    await p.screenshot({ path: 'test/J-mul-mobile.png' });
  }, { w: 390, h: 900 }));
  console.log('errors:', errs.length);
})();

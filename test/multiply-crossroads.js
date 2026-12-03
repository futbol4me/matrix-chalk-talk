/*
 * multiply-crossroads.js — end-to-end check of the 3B1B Falk Crossroads Multiply
 * studio, disabled Picture tab, and anonymous telemetry capture + opt-out.
 */
const run = require('./run.js');

(async () => {
  const desktopErrors = await run(
    async (page, shot) => {
      // Bare URL should default to Scaling, showing the BETA pill and Feedback link.
      const defaultTab = await page.evaluate(() => ({
        scalingVisible: !document.querySelector('#tab-scaling').hidden,
        betaPill: document.querySelector('.beta-pill').textContent.trim(),
        feedbackHref: document.querySelector('.feedback-link').getAttribute('href'),
      }));
      console.log('default landing:', JSON.stringify(defaultTab));

      // Disabled Picture tab must remain hidden on click.
      await page.click('.tab-link[data-tab="picture"]', { force: true });
      const pictureHidden = await page.locator('#tab-picture').isHidden();
      console.log('picture tab stays disabled:', pictureHidden);

      // Switch to Multiply and exercise all 4 lenses + 3D + Paper drill.
      await page.click('.tab-link[data-tab="multiply"]');
      await page.waitForTimeout(300);
      await page.click('#mul-product .crossroads-cell[data-matrix="C"][data-row="1"][data-col="1"]');
      await page.click('#mul-stage-mode button[data-choice="3d"]');
      await shot('M-crossroads-3d', false);

      await page.selectOption('#mul-preset', 'rect-5');
      await page.click('#mul-product .crossroads-cell[data-matrix="C"][data-row="1"][data-col="2"]');
      await page.click('#mul-stage-mode button[data-choice="flat"]');
      await page.selectOption('#mul-preset', 'scaling-bridge');
      await shot('M-column-mix', false);

      await page.selectOption('#mul-preset', 'row-operation');
      await page.click('#mul-product .crossroads-cell[data-matrix="A"][data-row="1"][data-col="0"]');
      await shot('M-row-mix', false);

      await page.selectOption('#mul-preset', 'plain');
      await page.click('#mul-practice');
      await page.fill('#mul-product input.answer-box[data-row="0"][data-col="0"]', '4');
      await page.press('#mul-product input.answer-box[data-row="0"][data-col="0"]', 'Enter');
      const drillScore = await page.locator('#mul-score').textContent();
      console.log('paper drill score:', drillScore);

      // Verify telemetry recorded granular events, and opt-out stops further logging.
      const loggedBeforeOptOut = await page.evaluate(() => telemetryState.sessionLog.length);
      await page.click('#telemetry-toggle');
      await page.click('#mul-view button[data-choice="rows"]');
      const loggedAfterOptOut = await page.evaluate(() => ({
        before: window._beforeCount,
        after: telemetryState.sessionLog.length,
        optedOut: telemetryState.isOptedOut,
      }));
      console.log(
        'telemetry events logged:',
        loggedBeforeOptOut,
        '| stopped after opt-out:',
        loggedAfterOptOut.after === loggedBeforeOptOut && loggedAfterOptOut.optedOut,
      );
    },
    { w: 1440, h: 900 },
  );

  const mobileErrors = await run(
    async (page, shot) => {
      await page.click('#mul-product .crossroads-cell[data-matrix="C"][data-row="1"][data-col="1"]');
      await shot('M-mobile', true);
    },
    { w: 390, h: 844, hash: '#multiply' },
  );

  console.log('desktop errors:', desktopErrors.length, '| mobile errors:', mobileErrors.length);
  if (desktopErrors.length || mobileErrors.length) process.exit(1);
})();

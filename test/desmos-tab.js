/*
 * desmos-tab.js — offline check of the Scaling tab's 3-Notebook deck (primary route)
 * plus the collapsed Legacy built-in interactive graphs route and Step 4 -> Multiply jump.
 */
const run = require('./run.js');

(async () => {
  const errors = await run(
    async (page, shot) => {
      await page.click('a[data-tab="scaling"]');
      await page.waitForTimeout(300);

      const deck = await page.evaluate(() => {
        const cards = [
          ...document.querySelectorAll(
            '[data-desmos-tab="scaling"] .desmos-notebook-grid .desmos-notebook-card',
          ),
        ];
        const primaryLinks = [
          ...document.querySelectorAll(
            '[data-desmos-tab="scaling"] .desmos-notebook-grid .nb-launch-link.primary',
          ),
        ].map((a) => a.href);
        const nextBtn = document.querySelector(
          '[data-desmos-tab="scaling"] .nb-next-banner a[href="#multiply"]',
        );
        const legacy = document.querySelector('[data-desmos-tab="scaling"] .legacy-route-details');
        const legacyButtons = legacy
          ? [...legacy.querySelectorAll('button[data-graph]')].map((b) => b.textContent.trim())
          : [];
        return {
          cardCount: cards.length,
          titles: cards.map((c) => c.querySelector('.nb-card-title')?.textContent?.trim()),
          primaryLinks,
          hasMultiplyCta: Boolean(nextBtn),
          legacyCollapsedByDefault: Boolean(legacy && !legacy.open),
          legacyButtons,
        };
      });
      console.log('scaling 3-notebook deck:', JSON.stringify(deck));
      if (deck.cardCount !== 3) throw new Error(`Expected 3 notebook cards, got ${deck.cardCount}`);
      if (!deck.primaryLinks[0] || !deck.primaryLinks[0].includes('/notebook/h2iswxwt58/view')) {
        throw new Error(`Expected Part 1 link to h2iswxwt58/view, got ${deck.primaryLinks[0]}`);
      }
      if (!deck.primaryLinks[1] || !deck.primaryLinks[1].includes('/notebook/3sexo7vzal/view')) {
        throw new Error(`Expected Part 2 link to 3sexo7vzal/view, got ${deck.primaryLinks[1]}`);
      }
      if (!deck.primaryLinks[2] || !deck.primaryLinks[2].includes('/notebook/fiveziy4mf/view')) {
        throw new Error(`Expected Part 3 link to fiveziy4mf/view, got ${deck.primaryLinks[2]}`);
      }
      if (!deck.hasMultiplyCta) throw new Error('Missing Step 4 Multiply CTA button');
      if (!deck.legacyCollapsedByDefault) throw new Error('Legacy route should be collapsed by default');
      if (deck.legacyButtons.length !== 2) {
        throw new Error(`Expected 2 legacy buttons, got ${deck.legacyButtons.length}`);
      }

      await shot('D-desmos', false);

      // Verify Step 4 button navigates straight to the Multiply Crossroads tab.
      await page.click('[data-desmos-tab="scaling"] .nb-next-banner a[href="#multiply"]');
      await page.waitForTimeout(250);
      const onMultiply = await page.evaluate(() => !document.getElementById('tab-multiply').hidden);
      console.log('Step 4 navigates to Multiply:', onMultiply);
      if (!onMultiply) throw new Error('Step 4 button did not switch to Multiply tab');
    },
    { w: 1280, h: 900, hash: '#multiply' },
  );

  console.log('errors:', errors.length);
  if (errors.length) process.exit(1);
})();

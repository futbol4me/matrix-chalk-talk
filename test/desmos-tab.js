/*
 * The Scaling tab's Desmos buttons: nothing is fetched from desmos.com until
 * the tab is opened; each button shows its own message and graph; a link
 * pasted from Desmos becomes an embed address; a button with no link shows a
 * note instead of a frame. Desmos itself is replaced by a tiny stand-in page,
 * so this test needs no internet. Look at test/D-desmos*.png.
 */
const run = require('./run.js');

/* A snapshot of what the Scaling tab shows right now. */
const scalingTabState = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('[data-desmos-tab=scaling]');
    const frame = box.querySelector('.desmos-frame');
    const pressed = box.querySelector('.desmos-buttons [aria-pressed=true]');
    return {
      pressedButton: pressed && pressed.textContent,
      message: box.querySelector('.desmos-message').textContent,
      frameShown: !frame.hidden,
      frameAddress: frame.getAttribute('src'),
      missingNoteShown: !box.querySelector('.desmos-missing').hidden,
    };
  });

(async () => {
  const errors = await run(async (page) => {
    const desmosRequests = [];
    await page.route('**desmos.com/**', (route) => {
      desmosRequests.push(route.request().url());
      route.fulfill({
        contentType: 'text/html',
        body: '<body style="margin:0;display:grid;place-items:center;height:100vh;font:20px sans-serif">Desmos stand-in</body>',
      });
    });
    await page.waitForTimeout(500);
    console.log('desmos requests before opening the tab:', desmosRequests.length, '(should be 0)');

    await page.click('a[data-tab=scaling]');
    await page.waitForTimeout(800);
    console.log('first button:', JSON.stringify(await scalingTabState(page)));
    console.log('desmos requests after opening the tab:', desmosRequests.length, '(should be 1)');
    await page.screenshot({ path: 'test/D-desmos.png', fullPage: true });

    // The second button has no link yet: its message shows, and a note replaces the frame.
    await page.click('[data-desmos-tab=scaling] .desmos-buttons [data-graph="1"]');
    await page.waitForTimeout(300);
    console.log('second button:', JSON.stringify(await scalingTabState(page)));
    await page.screenshot({ path: 'test/D-desmos-second.png', fullPage: true });

    // A link pasted exactly as copied from Desmos is turned into an embed address.
    console.log(
      'pasted link becomes:',
      await page.evaluate(() => embedAddress('  https://www.desmos.com/calculator/abc123  ')),
      '(should end in ?embed)',
    );
    console.log(
      'notebook link kept as pasted:',
      await page.evaluate(() => embedAddress('https://www.desmos.com/notebook/abc/view')),
    );

    // Messages: Markdown and LaTeX are rendered, nothing raw is left behind.
    const message = await page.evaluate(() => {
      const box = document.querySelector('[data-desmos-tab=scaling] .desmos-message');
      return {
        hasTypesetMath: !!box.querySelector('.katex'),
        hasBold: !!box.querySelector('strong'),
        rawDollarLeft: box.textContent.includes('$'),
      };
    });
    console.log('message rendering:', JSON.stringify(message), '(math and bold true, rawDollarLeft false)');
    const rendering = await page.evaluate(() => ({
      display: renderMessage(String.raw`$$\frac{a}{b}$$`).includes('katex-display'),
      typo: renderMessage(String.raw`$\frac{a}{$`).includes('katex-error'),
      dollar: renderMessage(String.raw`costs \$5`).includes('costs $5'),
    }));
    console.log('display math, typo shown in red, plain dollar:', JSON.stringify(rendering), '(all true)');

    // Back to the first button: its graph comes back.
    await page.click('[data-desmos-tab=scaling] .desmos-buttons [data-graph="0"]');
    await page.waitForTimeout(300);
    const back = await scalingTabState(page);
    console.log('back to first: pressed', back.pressedButton, '| frame shown', back.frameShown);
  });
  const phoneErrors = await run(
    async (page) => {
      await page.route('**desmos.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<body>Desmos stand-in</body>' }),
      );
      await page.waitForTimeout(500);
      const width = await page.evaluate(
        () => document.querySelector('[data-desmos-tab=scaling] .desmos-frame').getBoundingClientRect().width,
      );
      console.log('phone: frame fits the screen:', width > 0 && width <= 390);
      await page.screenshot({ path: 'test/D-desmos-phone.png', fullPage: true });
    },
    { hash: '#scaling', w: 390, h: 900 },
  );
  console.log('errors:', errors.length + phoneErrors.length);
})();

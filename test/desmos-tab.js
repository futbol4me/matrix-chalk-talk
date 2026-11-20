/*
 * The Scaling tab (a Desmos graph): nothing is fetched from desmos.com until the tab is opened,
 * then each graph's frame gets its embed address. Desmos itself is replaced
 * by a tiny stand-in page, so this test needs no internet.
 * Look at test/D-desmos.png.
 */
const run = require('./run.js');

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
    const frame = await page.evaluate(() => {
      const iframe = document.querySelector('[data-desmos-tab=scaling] iframe');
      return {
        src: iframe.src,
        title: iframe.title,
        width: Math.round(iframe.getBoundingClientRect().width),
      };
    });
    console.log('frame src:', frame.src);
    console.log('frame title:', frame.title);
    console.log('desmos requests after opening the tab:', desmosRequests.length, '(should be 1)');
    await page.screenshot({ path: 'test/D-desmos.png', fullPage: true });

    // Switching away and back must not load the graph a second time.
    await page.click('a[data-tab=multiply]');
    await page.click('a[data-tab=scaling]');
    await page.waitForTimeout(300);
    console.log('desmos requests after coming back:', desmosRequests.length, '(should still be 1)');
  });
  const phoneErrors = await run(
    async (page) => {
      await page.route('**desmos.com/**', (route) =>
        route.fulfill({ contentType: 'text/html', body: '<body>Desmos stand-in</body>' }),
      );
      await page.waitForTimeout(500);
      const width = await page.evaluate(
        () => document.querySelector('[data-desmos-tab=scaling] iframe').getBoundingClientRect().width,
      );
      console.log('phone: frame fits the screen:', width > 0 && width <= 390);
      await page.screenshot({ path: 'test/D-desmos-phone.png', fullPage: true });
    },
    { hash: '#scaling', w: 390, h: 900 },
  );
  console.log('errors:', errors.length + phoneErrors.length);
})();

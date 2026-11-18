/*
 * run.js — the shared helper every test uses.
 *
 * run(steps, options) opens dist/index.html in a headless browser, runs your
 * steps(page, shot) function, closes the browser, and returns a list of any
 * errors the page printed. Run `npm run build` first.
 *
 * options: { w, h } window size, scheme: "light" or "dark", hash: e.g. "#equations".
 * shot(name) waits for animations, then saves a full-page screenshot to test/<name>.png.
 *
 * Which browser: the Google Chrome already installed on this computer, so the
 * tests need no extra download. Set CHROME_PATH to point at a different
 * Chrome-like browser. On a machine without Chrome, run
 * `npx playwright install chromium` once and the bundled copy is used instead.
 *
 * The page loads two web fonts from Google. Tests must not depend on the
 * network, so those requests are answered with the same fonts from
 * node_modules (that is what the two page.route calls do).
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const PROJECT = path.resolve(__dirname, '..');
const MODULES = path.join(PROJECT, 'node_modules');
const FONT_FILES = {
  'instrument-sans': path.join(
    MODULES,
    '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2',
  ),
  'bricolage-grotesque': path.join(
    MODULES,
    '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  ),
};
/* The stylesheet we hand back instead of Google's: it points at the two font files above. */
const FONT_CSS =
  '@font-face{font-family:"Instrument Sans";font-weight:400 700;src:url(https://fonts.gstatic.com/instrument-sans) format("woff2")}\n' +
  '@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url(https://fonts.gstatic.com/bricolage-grotesque) format("woff2")}';

/* Start a browser: CHROME_PATH if set, else the installed Google Chrome, else Playwright's own Chromium. */
async function launchBrowser() {
  const args = ['--no-sandbox'];
  if (process.env.CHROME_PATH) return chromium.launch({ executablePath: process.env.CHROME_PATH, args });
  try {
    return await chromium.launch({ channel: 'chrome', args });
  } catch (_) {
    return chromium.launch({ args }); // needs `npx playwright install chromium`
  }
}

module.exports = async function run(steps, { w = 1180, h = 900, scheme = 'light', hash = '' } = {}) {
  const browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    colorScheme: scheme,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // Collect anything the page reports as an error, so a test can print "errors: 0".
  const errors = [];
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
      console.log('CONSOLE ERROR:', message.text());
    }
  });
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.log('PAGE ERROR:', error.message, error.stack);
  });

  // Answer the Google Fonts requests locally (see the header comment).
  await page.route('**fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: FONT_CSS }),
  );
  await page.route('**fonts.gstatic.com/**', (route) => {
    const fontName = route.request().url().split('/').pop();
    route.fulfill({
      contentType: 'font/woff2',
      body: fs.readFileSync(FONT_FILES[fontName]),
      headers: { 'access-control-allow-origin': '*' },
    });
  });

  await page.goto('file://' + path.join(PROJECT, 'dist/index.html') + hash);
  await page.waitForTimeout(500);
  const shot = async (name, fullPage = true) => {
    await page.waitForTimeout(1600); // let animations finish first
    await page.screenshot({ path: `test/${name}.png`, fullPage });
  };
  await steps(page, shot);
  await browser.close();
  return errors;
};

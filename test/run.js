const { chromium } = require('playwright');
const fs = require('fs');
const NM = '' + require('path').resolve(__dirname, '..') + '/node_modules/';
const FONTS = {
  'is': NM + '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2',
  'bg': NM + '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
};
const CSS = `@font-face{font-family:"Instrument Sans";font-weight:400 700;src:url(https://fonts.gstatic.com/is) format("woff2")}
@font-face{font-family:"Bricolage Grotesque";font-weight:200 800;src:url(https://fonts.gstatic.com/bg) format("woff2")}`;
module.exports = async function run(fn, { w = 1180, h = 900, scheme = 'light', hash = '' } = {}) {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') { errs.push(m.text()); console.log('CONSOLE ERROR:', m.text()); } });
  p.on('pageerror', e => { errs.push(e.message); console.log('PAGE ERROR:', e.message, e.stack); });
  await p.route('**fonts.googleapis.com/**', r => r.fulfill({ contentType: 'text/css', body: CSS }));
  await p.route('**fonts.gstatic.com/**', r => { const k = r.request().url().split('/').pop(); r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(FONTS[k]), headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto('file://' + require('path').resolve(__dirname, '..') + '/dist/index.html' + hash);
  await p.waitForTimeout(500);
  const shot = async (name, full = true) => { await p.waitForTimeout(1600); await p.screenshot({ path: `test/${name}.png`, fullPage: full }); };
  await fn(p, shot);
  await b.close();
  return errs;
};

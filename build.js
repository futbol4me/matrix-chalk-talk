/*
 * build.js — turns the files in src/ into ONE self-contained page: dist/index.html.
 *
 * Run it with `npm run build`. There is no bundler or framework: this script
 * just reads the source files and pastes them into an HTML template.
 *
 * Why one file? The page is shared as a single file (a claude.ai artifact, or
 * GitHub Pages), and a teacher can also email it or open it offline. So the
 * CSS, the JavaScript and even the handwriting font are all put inline.
 */
const fs = require('fs');
const path = require('path');

/* Read one file from src/ as text. */
const readSource = (fileName) => fs.readFileSync(path.join(__dirname, 'src', fileName), 'utf8');

/*
 * The chalkboard's handwriting font, embedded as base64 text so the page needs
 * no font file. `CHALK=some-font npm run build` tries a different @fontsource font.
 * TRICK: base64 turns any binary file into plain letters and digits, so it can
 * live inside a CSS `url(data:...)`. The cost is about a third more bytes.
 */
const CHALK_FONT = process.env.CHALK || 'patrick-hand';
const fontFile = path.join(
  __dirname,
  `node_modules/@fontsource/${CHALK_FONT}/files/${CHALK_FONT}-latin-400-normal.woff2`,
);
const fontBase64 = fs.readFileSync(fontFile).toString('base64');

/* Bake the 2019 Desmos inspiration thumbnail inline as base64 so dist/index.html stays self-contained. */
const inspirationFile = path.join(__dirname, 'docs', 'desmos-2019-inspiration.jpg');
const inspirationDataUri = fs.existsSync(inspirationFile)
  ? 'data:image/jpeg;base64,' + fs.readFileSync(inspirationFile).toString('base64')
  : '';
const centaurThumbFile = path.join(__dirname, 'docs', 'centaur-thumb.jpg');
const centaurThumbDataUri = fs.existsSync(centaurThumbFile)
  ? 'data:image/jpeg;base64,' + fs.readFileSync(centaurThumbFile).toString('base64')
  : '';

/* Read a file from an installed package in node_modules as text. */
const readPackageFile = (relativePath) =>
  fs.readFileSync(path.join(__dirname, 'node_modules', relativePath), 'utf8');

/*
 * Two libraries for the Desmos teaching messages (see desmos.js):
 *   KaTeX turns LaTeX like \frac{x}{2} into typeset math.
 *   marked turns Markdown like **bold** into HTML.
 * Both are pasted into the page, so the messages work offline too.
 *
 * KaTeX's stylesheet points at its math fonts as separate files. We swap
 * each font reference for the font itself as base64 (the same TRICK as the
 * handwriting font above), keeping only the modern woff2 format.
 */
const katexCss = readPackageFile('katex/dist/katex.min.css').replace(
  /src:url\(fonts\/([\w-]+)\.woff2\) format\("woff2"\)[^;}]*/g,
  (match, fontName) => {
    const font = fs.readFileSync(path.join(__dirname, 'node_modules/katex/dist/fonts', fontName + '.woff2'));
    return `src:url(data:font/woff2;base64,${font.toString('base64')}) format("woff2")`;
  },
);
/*
 * Code pasted inside <script> must never contain the text "</script", or the
 * browser would end the script right there. Writing it as "<\/script" means
 * the same thing to JavaScript but not to the HTML reader.
 */
const safeForScriptTag = (code) => code.replace(/<\/script/gi, '<\\/script');
const libraries = ['katex/dist/katex.min.js', 'marked/marked.min.js']
  .map((file) => safeForScriptTag(readPackageFile(file)))
  .join('\n');

/*
 * The scripts, in order. They are joined into one <script>, so they share one
 * global scope: each file can use what the files before it defined.
 * Order matters: core.js first (shared tools), main.js last (starts the app).
 */
const SCRIPT_FILES = [
  'core.js',
  'telemetry.js',
  'multiply.js',
  'equations.js',
  'picture.js',
  'desmos-graphs.js',
  'desmos.js',
  'main.js',
];

/* Any local Desmos graph states in src/graphs/*.json are baked inline for zero-server loading. */
const graphsDir = path.join(__dirname, 'src', 'graphs');
const localDesmosStates = {};
if (fs.existsSync(graphsDir)) {
  for (const file of fs.readdirSync(graphsDir).sort()) {
    if (!file.endsWith('.json')) continue;
    const key = file.replace(/\.json$/, '');
    const data = JSON.parse(fs.readFileSync(path.join(graphsDir, file), 'utf8'));
    localDesmosStates[key] = data.state || data;
  }
}
const localStatesJs = `const LOCAL_DESMOS_STATES = ${safeForScriptTag(JSON.stringify(localDesmosStates))};\n`;
const javascript = localStatesJs + SCRIPT_FILES.map(readSource).join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="An interactive linear algebra teaching tool (BETA) designed to inspire a visual intuition behind the simplest 2×2 linear transformation and connect it to old-school on-paper skills.">
<title>Matrix Chalk Talk</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&display=swap">
<style>
@font-face{font-family:"Patrick Hand";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,${fontBase64}) format("woff2")}
${katexCss}
${readSource('style.css')}
</style>
</head>
<body>
${readSource('body.html')
  .replace('__DESMOS_2019_IMG__', inspirationDataUri)
  .replace('__CENTAUR_THUMB_IMG__', centaurThumbDataUri)}
<script>
${libraries}
</script>
<script>
${javascript}
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
console.log('built', (html.length / 1024).toFixed(0) + ' KB');

const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const FONT = process.env.CHALK || 'patrick-hand';
const font = fs.readFileSync(path.join(__dirname, `node_modules/@fontsource/${FONT}/files/${FONT}-latin-400-normal.woff2`)).toString('base64');
const js = ['core.js', 'multiply.js', 'eliminate.js', 'picture.js', 'main.js'].map(src).join('\n');
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Matrix Chalk Talk</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..700&family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&display=swap">
<style>
@font-face{font-family:"Patrick Hand";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,${font}) format("woff2")}
${src('style.css')}
</style>
</head>
<body>
${src('body.html')}
<script>
${js}
</script>
</body>
</html>
`;
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/index.html'), html);
console.log('built', (html.length / 1024).toFixed(0) + ' KB');

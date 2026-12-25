// node shot.cjs out.png dpr "query"
const { chromium } = require('playwright'); const [,, out, scale, query] = process.argv;
(async () => { const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: +scale }); p.on('console', m => { if (m.type() !== 'log') console.log(m.text().slice(0, 1200)); }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + __dirname + '/dist-try/index.html?' + query); await p.waitForFunction('window.__tick');
  const url = await p.evaluate(async s => { for (let i = 0; i < 14; i++) { __tick(); await new Promise(r => setTimeout(r, 30)); } __tick(); return document.getElementById('view').toDataURL('image/png'); }, 1);
  require('fs').writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close(); })();

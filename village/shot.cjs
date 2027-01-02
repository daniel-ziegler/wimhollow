// node shot.cjs WIDTH HEIGHT name name ...
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const [w, h, ...names] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(names.map(async n => { const p = await b.newPage({ viewport: { width: 640, height: 360 } }), t = Date.now(); p.on('pageerror', e => { console.log(n, 'ERR', (e.stack || e.message).slice(0, 700)); p.close(); }); p.on('console', m => (m.type() === 'error' || m.text().startsWith('tri')) && console.log(n, m.text().slice(0, 900)));
    try { await p.goto(`http://localhost:5199/still.html?a=${n}&w=${w}&h=${h}`); await p.waitForFunction('window.ready', null, { timeout: 170000 }); fs.writeFileSync(`/tmp/out/${n.replace(/[&=]/g, '-')}.png`, Buffer.from((await p.evaluate('window.__png')).split(',')[1], 'base64')); console.log(n, Date.now() - t); } catch (e) { console.log(n, String(e).slice(0, 200)); } await p.close(); }));
  await b.close(); })();

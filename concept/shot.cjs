// node shot.cjs OUT scene "name:u:v:tall,..." width height scale
const { chromium } = require('playwright'), path = require('path');
(async () => { const [out, scene, views = 'scene', w = 1280, h = 720, s = 1] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  p.on('console', m => !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto('file://' + path.join(__dirname, 'dist/index.html') + '?scene=' + scene + (process.env.CLEAR ? '&clear=' + process.env.CLEAR : ''), { waitUntil: 'commit' }); await p.waitForFunction(() => window.__pond, null, { timeout: 40000 });
  for (const v of views.split(',')) { const [name, ...n] = v.split(':'); await p.evaluate(n => window.__pond.shoot(...n), n.map(Number)); await p.screenshot({ path: `${out}/${+scene + 1}-${name}.png`, timeout: 120000 }); }
  await b.close(); })();

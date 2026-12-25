// node shot.cjs OUT looks "name:u:v:tall,..." width height scale
const { chromium } = require('playwright'), path = require('path');
(async () => { const [out, looks, views = 'scene', w = 1280, h = 720, s = 2] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  p.on('console', m => !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto('file://' + path.join(__dirname, 'dist/index.html')); await p.waitForFunction(() => window.__rocks, null, { timeout: 12000 });
  for (const i of looks.split(',')) for (const v of views.split(',')) { const [name, ...n] = v.split(':'); await p.evaluate(([i, n]) => window.__rocks.shoot(i, ...n), [+i, n.map(Number)]); await p.screenshot({ path: `${out}/${+i + 1}-${name}.png` }); console.log(i, name); }
  await b.close(); })();

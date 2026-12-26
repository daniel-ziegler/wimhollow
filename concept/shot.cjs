// node shot.cjs OUT width height scale '[{"name","at":[u,v,tall],"wims","you","kites","time"}]'
const { chromium } = require('playwright'), path = require('path');
(async () => { const [out, w, h, s, jobs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  p.on('console', m => !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto('file://' + path.join(__dirname, 'dist/index.html?still')); await p.waitForFunction(() => window.__c, null, { timeout: 60000 });
  for (const j of JSON.parse(require('fs').readFileSync(jobs, 'utf8'))) { await p.evaluate(j => { __c.show(j); }, j); await p.screenshot({ path: `${out}/${j.name}.png` }); }
  await b.close(); })();

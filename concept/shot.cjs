// node shot.cjs OUT width height scale '[{"name","at":[u,v,tall],"wims","you","kites","time"}]'
const { chromium } = require('playwright'), path = require('path');
(async () => { const [out, w, h, s, jobs] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s });
  p.on('console', m => !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto('file://' + path.join(__dirname, 'dist/index.html?still')); await p.waitForFunction(() => window.__c, null, { timeout: 60000 });
  for (const j of JSON.parse(require('fs').readFileSync(jobs, 'utf8'))) { if (j.frames) { for (let n = -20; n < j.frames; n++) { const i = (n + j.frames) % j.frames; await p.evaluate(j => { __c.show(j); }, { ...j, quick: n > -20, ...(j.wisps ? { wisps: j.wisps.map(w => [...w.slice(0, 5), i / j.frames * 4]) } : Object.fromEntries(['spirits', 'embers', 'ghosts', 'drifters', 'firm', 'varied'].filter(k => j[k]).map(k => [k, j[k].map(w => [...w.slice(0, 6), i / j.frames * 6])]))) }); if (n >= 0) await p.screenshot({ path: `${out}/${j.name}-${String(i).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 93 }); } continue; }
    await p.evaluate(j => { __c.show(j); }, j); await p.screenshot({ path: `${out}/${j.name}.png` }); }
  await b.close(); })();

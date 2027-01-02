// FILM=1 page on port 5300. node film.cjs stills "[2,9,13]" — or node film.cjs film <first> <last> (pictures of 24 a second in /tmp/film)
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 900)));
  await p.goto('http://localhost:5300/'); await p.waitForFunction(() => window.__film?.ready, null, { timeout: 200000 }); fs.mkdirSync('/tmp/film', { recursive: true });
  const [, , what, x, y] = process.argv, go = t => p.evaluate(t => __film.to(t), t);
  if (what === 'stills') for (const t of JSON.parse(x)) { for (let k = 14; k >= 0; k--) await go(Math.max(0, t - k / 24)); const s = Date.now(); await go(t); await p.screenshot({ path: `/tmp/film/s${t}.jpg`, type: 'jpeg', quality: 90 }); console.log(t, Date.now() - s, 'ms'); }
  else { for (let i = Math.max(0, x - 30); i < +y; i++) { await go(i / 24); if (i >= +x) await p.screenshot({ path: `/tmp/film/f${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 93 }); } }
  await b.close(); })();

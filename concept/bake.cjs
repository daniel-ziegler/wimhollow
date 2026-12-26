// node bake.cjs FOLDER [which tiles, such as 4,7] : draws the region into the pictures that the walkable page uses
const { chromium } = require('playwright'), fs = require('fs'), dir = process.argv[2], only = process.argv[3]?.split(',').map(Number);
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(), t = Date.now(); fs.mkdirSync(dir, { recursive: true });
  p.on('pageerror', e => { console.log('ERR', e.message.slice(0, 1500), (e.stack || '').slice(0, 600)); process.exit(1); }); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1500))); p.on('crash', () => { console.log('CRASH'); process.exit(1); });
  await p.goto('http://localhost:5199/?b=region&w=64&h=64&s=2&ao=112'); await p.waitForFunction('window.ready', null, { timeout: 200000 }); const { count } = await p.evaluate('window.__bake'); console.log('built', Date.now() - t);
  const put = (n, d) => fs.writeFileSync(`${dir}/${n}`, Buffer.from(d.split(',')[1], 'base64'));
  for (let i = 0; i < count; i++) if (!only || only.includes(i)) { const [c, d] = await p.evaluate(`window.__tile(${i})`); put(`color-${i}.webp`, c); put(`depth-${i}.png`, d); console.log(i, Date.now() - t); }
  if (!only || only.includes(99)) { put('ground.png', await p.evaluate('window.__ground()')); console.log('ground', Date.now() - t); } await b.close(); })().catch(e => { console.log(String(e).slice(0, 600)); process.exit(1); });

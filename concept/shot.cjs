// node shot.cjs OUT.png "b=swamp&w=1280&h=720"
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('pageerror', e => { console.log('ERR', e.message.slice(0, 1500), (e.stack||'').slice(0,600)); process.exit(1); }); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 1800)));
  await p.goto('http://localhost:5199/?' + process.argv[3]); await p.waitForFunction('window.ready', null, { timeout: +(process.env.WAIT || 45000) });
  fs.writeFileSync(process.argv[2], Buffer.from((await p.evaluate('window.__png')).split(',')[1], 'base64')); console.log(process.argv[2], JSON.stringify(await p.evaluate('window.__info'))); await b.close(); })().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });

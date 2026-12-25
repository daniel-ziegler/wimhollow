// node shot.cjs out-folder width height scale "id[:open],..." : pictures of the built page, one frame at a time.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const [out, w, h, scale, list, hide] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale }); p.on('console', m => /error|warn/.test(m.type()) && !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 600))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
  await p.addInitScript(() => { window.__still = true; }); await p.goto('file://' + path.join(__dirname, 'dist/index.html')); await p.waitForFunction(() => window.__ruins); if (hide) await p.addStyleTag({ content: hide === 'all' ? '#styles,#read{display:none!important}' : '' });
  for (const item of list.split(',')) { const [id, mode, text] = item.split(':');
    await p.evaluate(([id, mode]) => { const R = window.__ruins; R.go(id); if (mode) { R.open(id); for (let i = 0; i < 80; i++) { const d = R.view.draw; if (i < 78) { R.view.draw = () => {}; R.frame(1e4 + i * 50, 50); R.view.draw = d; } } const l = R.view.look; R.view.focus.set(l.x, 0, l.z); R.view.easing = null; R.view.tall = Math.max(l.deep * R.view.land.lookFrom.y + .6, l.wide * innerHeight / innerWidth); }
      for (let i = 0; i < 2; i++) R.frame(2e4 + i * 16, 16); }, [id, mode]);
    for (let i = 0; i < (+text || 0); i++) await p.evaluate(() => document.getElementById('next').click()); await p.waitForTimeout(mode ? 2200 : 50); await p.evaluate(() => window.__ruins.frame(20040, 1)); await p.screenshot({ path: `${out}/${id}${mode ? '-open' + (text ?? '') : ''}.png` }); console.log(id); }
  await b.close();
})();

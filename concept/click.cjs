// node click.cjs mouse|touch [ids]: real loop, real mouse or touch.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const touch of [process.argv[2] === 'touch']) { const c = await b.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 900, height: 560 }, hasTouch: touch }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto('file://' + __dirname + '/dist/index.html#bath'); await p.waitForTimeout(2500);
    for (const id of (process.argv[3] ?? 'fairy,roman,gothic,shrine,pyramid,witch,stone,deco,moon,bath,guardian,glass').split(',')) { await p.evaluate(i => __ruins.go(i), id); await p.waitForTimeout(500);
      const at = await p.evaluate(() => { const R = __ruins, s = R.SITES.find(s => document.getElementById('go-' + s.id).ariaCurrent === 'true'), v = s.box.getWorldPosition(s.box.position.clone()).project(R.view.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
      if (touch) await p.touchscreen.tap(...at); else await p.mouse.click(...at);
      await p.waitForTimeout(id === 'bath' ? 5000 : 1500);
      const r = await p.evaluate(() => ({ open: !document.getElementById('slab').hidden, words: [...document.querySelectorAll('#face text')].map(t => t.textContent).join(' '), body: [__ruins.body.x.toFixed(1), __ruins.body.z.toFixed(1)] })); console.log(touch ? 'touch' : 'mouse', id, JSON.stringify(r));
      // every riddle stays inside its tablet
      for (let i = 0; i < 7; i++) { await (touch ? p.tap('#next', { force: true }) : p.click('#next', { force: true })); const bad = await p.evaluate(() => { const g = document.querySelector('#face .words'), b = g.getBBox(), t = [...g.children]; return b.width > +g.dataset.wide + 4 || b.y + b.height > 640 || t.length < 3 || +g.getAttribute('font-size') < 22 ? `${document.getElementById('which').textContent} ${b.width | 0} ${g.getAttribute('font-size')}` : ''; }); if (bad) console.log('CHECK', id, bad); }
      await p.keyboard.press('Escape'); if (await p.isVisible('#slab')) console.log('still open'); }
    // walking by a click on the ground
    const before = await p.evaluate(() => ({ ...__ruins.body })); if (touch) await p.touchscreen.tap(60, 560); else await p.mouse.click(150, 400); await p.waitForTimeout(1500); const after = await p.evaluate(() => ({ ...__ruins.body })); console.log('walked', Math.hypot(after.x - before.x, after.z - before.z).toFixed(1)); }
  await b.close(); })();

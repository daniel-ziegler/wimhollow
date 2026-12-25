// Real loop, real mouse and touch.
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const touch of [false, true]) { const c = await b.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 900, height: 560 }, hasTouch: touch }), p = await c.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
    await p.goto('file://' + __dirname + '/dist/index.html#bath'); await p.waitForTimeout(2500);
    for (const id of ['stone', 'deco', 'moon', 'bath', 'guardian', 'glass']) { await p.evaluate(i => __ruins.go(i), id); await p.waitForTimeout(500);
      const at = await p.evaluate(() => { const R = __ruins, s = R.SITES.find(s => document.getElementById('go-' + s.id).ariaCurrent === 'true'), v = s.box.getWorldPosition(s.box.position.clone()).project(R.view.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; });
      if (touch) await p.touchscreen.tap(...at); else await p.mouse.click(...at);
      await p.waitForTimeout(id === 'bath' ? 5000 : 1500);
      const r = await p.evaluate(() => ({ open: !document.getElementById('slab').hidden, words: [...document.querySelectorAll('#face text')].map(t => t.textContent).join(' '), body: [__ruins.body.x.toFixed(1), __ruins.body.z.toFixed(1)] })); console.log(touch ? 'touch' : 'mouse', id, JSON.stringify(r));
      await p.keyboard.press('Escape'); if (await p.isVisible('#slab')) console.log('still open'); }
    // walking by a click on the ground
    const before = await p.evaluate(() => ({ ...__ruins.body })); if (touch) await p.touchscreen.tap(60, 560); else await p.mouse.click(150, 400); await p.waitForTimeout(1500); const after = await p.evaluate(() => ({ ...__ruins.body })); console.log('walked', Math.hypot(after.x - before.x, after.z - before.z).toFixed(1)); }
  await b.close(); })();

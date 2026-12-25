// Walks around in the playable page and takes pictures. node walk.cjs OUT width height scale [phone]
const { chromium } = require('playwright'), path = require('path');
(async () => { const [out, w, h, s, touch] = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] }), c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +s, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage();
  p.on('console', m => !/GPU stall|ReadPixels/.test(m.text()) && console.log(m.text().slice(0, 900))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 900)));
  await p.goto('file://' + path.join(__dirname, 'dist/index.html'), { waitUntil: 'commit' }); await p.waitForFunction(() => window.__play, null, { timeout: 90000 });
  const name = touch ? 'phone' : 'play', shot = async (n, t) => { await p.evaluate(t => window.__play.still(t), t); await p.screenshot({ path: `${out}/${name}-${n}.png`, timeout: 60000 }); };
  if (!touch) { // real keys, with the page's own loop
    const was = await p.evaluate(() => ({ ...window.__play.body })); await p.keyboard.down('KeyD'); await p.waitForTimeout(2500); await p.keyboard.up('KeyD'); const is = await p.evaluate(() => ({ ...window.__play.body })); console.log('key D moved', Math.hypot(is.x - was.x, is.z - was.z).toFixed(2));
  } else { const was = await p.evaluate(() => ({ ...window.__play.body })); const cdp = await c.newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: w * .8, y: h * .55 }] }); await p.waitForTimeout(2500); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); const is = await p.evaluate(() => ({ ...window.__play.body })); console.log('touch moved', Math.hypot(is.x - was.x, is.z - was.z).toFixed(2)); }
  await p.evaluate(() => window.__play.loop(false));
  if (touch) { await p.evaluate(() => window.__play.go(-4.6, .2)); await shot('a', 5); }
  else { console.log(JSON.stringify(await p.evaluate(() => { const P = window.__play, r = {}, f = q => [+q.u.toFixed(1), +q.v.toFixed(1), +P.ground(P.body.x, P.body.z).toFixed(2)];
      const go = (n, a, ...to) => { P.go(...a); let q; for (const t of to) q = P.walkTo(...t); r[n] = f(q); };
      go('into the falls', [.6, 4], [.6, -6]); go('up the bank at the left', [-4, -.3], [-4, -6]); go('over the hill, round the left', [-6.5, .6], [-9.5, -2], [-7.5, -6.5], [-5, -8], [-3, -7.5], [4, -7.5]); go('round the right', [7.5, -1], [9.5, -5], [8, -8], [4, -7.5]); go('across the brook', [-2.5, -7.5], [4, -7.5]); go('into the pond', [.6, 7.8], [.6, 3]); go('out of the world', [-6, 3], [-25, 3]); go('north', [-3, -7], [-3, -20]); return r; })));
    await p.evaluate(() => window.__play.go(-4.6, .2)); await shot('a', 90); await shot('b', 90.4); await p.evaluate(() => window.__play.go(-2.3, -6)); await shot('hill', 60); await p.evaluate(() => { window.__play.go(-2.5, -7.5); window.__play.walkTo(1, -7.5); }); await shot('brook', 60); }
  await b.close(); })();

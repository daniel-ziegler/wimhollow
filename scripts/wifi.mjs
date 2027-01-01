// "npm run wifi": four browsers fight together on one server here, each over a connection that is as slow and uneven as one asks for. It says how friends, enemies and bosses moved on each screen, compared with where they really were.
// docs/guide/pictures.md says how to use it. Nothing is drawn, so that four browsers fit on one computer.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'rolldown';
import { builtFiles } from './built.mjs';
import { judge, puts, table } from './wifi/judge.mjs';

const given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const sim = given.includes('--sim') && given.splice(given.indexOf('--sim'), 1).length > 0;
const lines = take('lines', 'normal,normal,bad,drops').split(','), meets = take('meet', 'imp*6,cub*4,whirl*2'), seconds = Number(take('seconds', 40)), out = take('out', '/tmp/wifi'), builds = take('builds', 'damage,tank,healer,archer').split(',');
if (given.length) { console.log('npm run wifi -- [--sim] [--lines normal,normal,bad,drops] [--meet "imp*6,cub*4" or knightshift, snufferer, seamantis, bellwether, wartlock, or with --sim walk, dash, ride] [--seconds 40] [--builds damage,tank,healer,archer] [--out folder]'); process.exit(2); }
mkdirSync(out, { recursive: true });
// Beside the scripts, so that it finds what is installed.
const folder = mkdtempSync(fileURLToPath(new URL('./wifi/.made-', import.meta.url))), file = join(folder, 'server.mjs');
let serve, simulate;
try { await build({ input: fileURLToPath(new URL(sim ? './wifi/sim.ts' : './wifi/server.ts', import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } }); ({ serve, simulate } = await import(pathToFileURL(file).href)); } finally { rmSync(folder, { recursive: true, force: true }); }
if (sim) {
  const all = simulate({ lines, meets, seconds, builds });
  writeFileSync(`${out}/fight.json`, JSON.stringify(all)); console.log(`${out}/fight.json`); console.log(`${table(judge(all))}\n${puts(all)}`); process.exit(0);
}
const names = ['Ada', 'Ben', 'Cleo', 'Dan'], it = serve(builtFiles(), nth => lines[nth % lines.length]);
await new Promise(done => it.server.listen(0, '127.0.0.1', done));
const url = `http://127.0.0.1:${it.server.address().port}/?test=together#here`, find = createRequire(import.meta.url);
const { chromium } = (() => { try { return find('playwright'); } catch { return find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); } })();
const browser = await chromium.launch();

/** In the page: nothing is drawn, and after each picture it writes down where everybody is on this screen. */
function watch() {
  const gl = WebGL2RenderingContext.prototype;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const draw = gl[name]; gl[name] = function (...values) { if (window.draws) draw.apply(this, values); }; }
  const ask = window.requestAnimationFrame.bind(window), rows = window.wifiRows = []; let last = 0;
  window.requestAnimationFrame = call => ask(time => {
    call(time);
    if (!window.records || !window.fightWatch || time === last) return;
    last = time; const w = window.fightWatch();
    rows.push({ at: performance.timeOrigin + performance.now(), waits: w.waits, me: [w.me.wx, w.me.wz], friends: w.friends.map(f => [f.id, f.wx, f.wz, f.pose]), foes: w.foes.map(f => [f.id, f.wx, f.wz, f.state, f.hp]), boss: w.boss && [w.boss.name, w.boss.wx, w.boss.wz] });
  });
}
const pages = [];
for (const [i, name] of names.slice(0, lines.length).entries()) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage(); pages.push(page);
  page.on('pageerror', error => console.log(`ERROR on ${name}'s screen: ${error.message}`));
  await page.addInitScript(watch); await page.goto(url);
  await page.fill('#together input', name); await page.click(`#together [data-build=${builds[i % builds.length]}]`); await page.click('#together .go');
  await page.waitForFunction(() => !document.getElementById('loading') && window.campWatch?.now().x && window.fightWatch, null, { timeout: 240_000 });
}
const ids = await Promise.all(pages.map(p => p.evaluate(() => window.campWatch.now().you)));
it.meet(meets); it.slow();
await new Promise(done => setTimeout(done, 500));
await Promise.all(pages.map(p => p.evaluate(() => { window.records = true; })));
const KEYS = ['w', 'a', 's', 'd'], ends = Date.now() + seconds * 1000;
/** Somebody who goes to whoever is nearest, swings, and now and then dashes or uses the right button. They go around a little, because fights with people who stand still show nothing. */
async function play(page, nth) {
  let held = '';
  const near = builds[nth % builds.length] === 'archer' || builds[nth % builds.length] === 'healer' ? 5 : 1.6;
  for (let turn = nth * 3; Date.now() < ends; turn++) {
    const at = await page.evaluate(() => { const w = window.fightWatch(), all = [...w.foes, ...(w.boss ? [w.boss] : [])], far = f => Math.hypot(f.wx - w.me.wx, f.wz - w.me.wz), to = all.sort((a, b) => far(a) - far(b))[0]; return to ? { dx: to.x - w.me.x, dy: to.y - w.me.y, x: to.x, y: to.y, far: far(to) } : null; });
    const aim = at ?? { dx: 0, dy: 0, x: 320, y: 200, far: 0 }, around = turn % 12 < 4, long = Math.hypot(aim.dx, aim.dy) || 1, [dx, dy] = aim.far > near && !around ? [aim.dx, aim.dy] : around ? [-aim.dy, aim.dx] : [0, 0];
    const go = `${dy < -0.38 * long ? 'w' : dy > 0.38 * long ? 's' : ''}${dx < -0.38 * long ? 'a' : dx > 0.38 * long ? 'd' : ''}`;
    for (const key of KEYS) if (go.includes(key) !== held.includes(key)) await page.keyboard[go.includes(key) ? 'down' : 'up'](key);
    held = go;
    await page.mouse.move(Math.min(634, Math.max(6, aim.x)), Math.min(394, Math.max(6, aim.y)));
    if (turn % 15 === 9) await page.mouse.click(Math.min(634, Math.max(6, aim.x)), Math.min(394, Math.max(6, aim.y)), { button: 'right' }); else { await page.mouse.down(); await new Promise(done => setTimeout(done, 90)); await page.mouse.up(); }
    if (turn % 20 === 14) await page.keyboard.press('Space');
    await new Promise(done => setTimeout(done, 110));
  }
}
await Promise.all(pages.map(play));
const seen = await Promise.all(pages.map(p => p.evaluate(() => window.wifiRows)));
await browser.close(); it.end();
const all = { lines, ids, seen, truth: it.truth, stops: it.stops };
writeFileSync(`${out}/fight.json`, JSON.stringify(all)); console.log(`${out}/fight.json`);
console.log(table(judge(all)));
process.exit(0);

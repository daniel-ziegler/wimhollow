// "npm run hitches" plays the game in a browser and says which pictures took too long and which code held them up. docs/speeds.md says how to use it.
// A cloud session has no graphics chip, so nothing is drawn while it plays: everything else runs at full speed, and what is measured is the game's own code, not the chip.
// On a computer with a graphics card, --gpu draws everything too. A browser without a screen makes 60 pictures a second at most: --free lifts that, and --whole says what each picture costs.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), find = createRequire(import.meta.url);
const playwright = () => { try { return find('playwright'); } catch { return find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); } };
const KINDS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

/** Serves a built game from a folder. */
export async function serve(dir) {
  const server = createServer((ask, answer) => {
    let path = join(dir, decodeURIComponent(new URL(ask.url, 'http://x').pathname));
    if (!existsSync(path) || statSync(path).isDirectory()) path = join(dir, 'index.html');
    answer.setHeader('content-type', KINDS[extname(path)] ?? 'application/octet-stream'); answer.end(readFileSync(path));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => { server.closeAllConnections(); server.close(); } };
}

/** Runs in the page before the game does. */
function record(draws) {
  const seen = window.__seen = { frames: [], events: [], sync: 0 }, ask = window.requestAnimationFrame.bind(window);
  let current = 0;
  window.requestAnimationFrame = call => ask(time => {
    const began = performance.now();
    call(time);
    const ended = performance.now();
    // Several callbacks can belong to one picture.
    if (time === current) seen.frames.at(-1)[1] = ended; else { current = time; seen.frames.push([began, ended]); }
  });
  const gl = WebGL2RenderingContext.prototype;
  if (!draws) for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
    const draw = gl[name];
    gl[name] = function (...values) { if (!this.canvas.isConnected) draw.apply(this, values); };
  }
  new PerformanceObserver(list => { for (const e of list.getEntries()) if (/key|pointer|click|mouse/.test(e.name)) seen.events.push([e.name, e.startTime, e.duration, e.processingEnd - e.processingStart]); }).observe({ type: 'event', durationThreshold: 16 });
  // Its samples in the profile tell where the page's clock is on the profiler's.
  window.__sync = function hitchesSync() { seen.sync = performance.now(); while (performance.now() - seen.sync < 25); return seen.sync; };
}

const KEYS = { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD' };
const walk = async (page, ways, ms = 2500) => {
  for (const way of ways) {
    const keys = way.split('+').map(k => KEYS[k]);
    for (const k of keys) await page.keyboard.down(k);
    await page.waitForTimeout(ms);
    for (const k of keys) await page.keyboard.up(k);
  }
};
/** Hits, dashes and circles, as somebody in a fight does. */
const fight = async (page, ms) => {
  const until = Date.now() + ms, ways = ['up', 'right', 'down', 'left'];
  await page.mouse.move(760, 330);
  for (let i = 0; Date.now() < until; i++) {
    const key = KEYS[ways[i % 4]];
    await page.keyboard.down(key); await page.mouse.move(640 + 160 * Math.cos(i), 400 + 120 * Math.sin(i));
    await page.mouse.down(); await page.waitForTimeout(450); await page.mouse.up();
    if (i % 3 === 1) await page.mouse.click(700, 330, { button: 'right' });
    if (i % 4 === 2) await page.keyboard.press('Space');
    if (i % 5 === 3) await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(150); await page.keyboard.up(key);
  }
};
/** Into a camp, always a bit further, with a fight at each stop. */
const storm = async (page, rounds, aside = 600) => {
  await walk(page, ['left+up'], aside);
  for (let i = 0; i < rounds; i++) { await walk(page, ['up'], 2200); await fight(page, 5000); }
};
const LOOP = ['right', 'right+up', 'up', 'right+down', 'right', 'down', 'left+down', 'left', 'up', 'left+up', 'right+up', 'right'];
/** What is played, each by its name: the address and what somebody does there. */
export const PLAYS = {
  // Next to nothing to do, for how fast the computer and the browser can be at all.
  still: ['alone', page => page.waitForTimeout(15_000)],
  start: ['alone', page => walk(page, LOOP)],
  forest: ['stage=onward', page => walk(page, LOOP)],
  hollow: ['stage=hollow', page => walk(page, LOOP)],
  mountain: ['stage=mountain', page => walk(page, LOOP)],
  market: ['stage=market', page => walk(page, LOOP)],
  windows: ['stage=after-bellwether', async page => {
    for (let round = 0; round < 2; round++) for (const key of ['KeyI', 'KeyC', 'KeyP', 'KeyM', 'Escape']) {
      await page.keyboard.press(key); await page.waitForTimeout(900);
      for (let i = 0; i < 12; i++) { await page.mouse.move(250 + i * 70, 200 + (i * 97) % 400); await page.waitForTimeout(60); }
      await page.keyboard.press(key === 'KeyM' ? 'KeyM' : 'Escape'); await page.waitForTimeout(500);
    }
  }],
  fight: ['test=feel&fight=cub,imp*4,hive&own', page => fight(page, 30_000)],
  endless: ['test=endless&own', page => fight(page, 40_000)],
  friends: ['speedtest=friends', async page => { await page.waitForTimeout(42_000); }],
  seamantis: ['test=seamantis&own', page => fight(page, 30_000)],
  tollstorm: ['test=bellwether&own', page => fight(page, 30_000)],
  wartlock: ['stage=wartlock', async page => { await walk(page, ['up'], 2500); await fight(page, 27_000); }],
  camp: ['test=camps&isle=court&own', async page => { await walk(page, ['up', 'up', 'right'], 2000); await fight(page, 25_000); }],
  // Two camps where they stand in the world, with everything around them.
  terraces: ['stage=camp-terraces', page => storm(page, 5)],
  town: ['stage=camp-town', page => storm(page, 5, 1300)],
  // With three allies whom the computer plays, in the best gear.
  group: ['test=camps&isle=court&own&party=damage.4.good.best', async page => { await walk(page, ['up', 'up', 'right'], 2000); await fight(page, 35_000); }],
  knightshift: ['test=knightshift&own', page => fight(page, 40_000)],
  pandragon: ['test=pandragon&own', page => fight(page, 40_000)],
  midnight: ['test=mantis-last&own', page => fight(page, 40_000)],
};

/** What took the time between two moments, from the profile: [name, milliseconds], by the function itself and by everything it called. */
function reader(profile, sync) {
  const nodes = new Map(profile.nodes.map(n => [n.id, n])), parents = new Map(), named = n => { const { functionName, url, lineNumber } = n.callFrame; return functionName || (url ? `(line ${lineNumber + 1})` : '(root)'); };
  for (const n of profile.nodes) for (const c of n.children ?? []) parents.set(c, n.id);
  const times = []; let t = profile.startTime;
  for (const d of profile.timeDeltas) times.push(t += d);
  const inSync = id => { for (let n = id; n !== undefined; n = parents.get(n)) if (named(nodes.get(n)) === 'hitchesSync') return true; return false; };
  const first = profile.samples.findIndex(inSync);
  if (first < 0) throw new Error('The profile has no sign of the page\'s clock');
  const shift = times[first] / 1000 - sync;
  return (from, to, count = 26) => {
    const own = new Map(), all = new Map();
    for (let i = 0; i < times.length; i++) {
      const at = times[i] / 1000 - shift; if (at < from) continue; if (at > to) break;
      const ms = profile.timeDeltas[i + 1] / 1000 || 0, met = new Set();
      own.set(named(nodes.get(profile.samples[i])), (own.get(named(nodes.get(profile.samples[i]))) ?? 0) + ms);
      for (let n = profile.samples[i]; n !== undefined; n = parents.get(n)) { const name = named(nodes.get(n)); if (!met.has(name)) { met.add(name); all.set(name, (all.get(name) ?? 0) + ms); } }
    }
    const most = (map, n) => [...map].filter(([k]) => !/^\((root|idle)\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, ms]) => [k, +ms.toFixed(1)]);
    return { own: most(own, count > 100 ? 90 : 6), all: most(all, count) };
  };
}
/** The lines that took the most by themselves, over the whole time: [file:line, function, milliseconds]. */
const linesOf = profile => {
  const lines = new Map(), each = profile.timeDeltas.reduce((a, b) => a + b, 0) / 1000 / profile.samples.length;
  for (const { callFrame: { url, functionName }, positionTicks } of profile.nodes) if (url) for (const { line, ticks } of positionTicks ?? []) { const key = `${url.split('/').at(-1)}:${line}`, had = lines.get(key); if (had) had[2] += ticks * each; else lines.set(key, [key, functionName, ticks * each]); }
  return [...lines.values()].sort((a, b) => b[2] - a[2]).slice(0, 60);
};
const share = (sorted, s) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * s))] ?? 0;

/** Plays one of them. slow: how many times slower the processor is. profiled: false measures without looking inside, which is a little faster. */
export async function play(name, url, { slow = 1, profiled = true, net = null, more = '', gpu = false, screen = [1280, 800, 1], shots = null, free = false } = {}) {
  const [query, act] = PLAYS[name], browser = await playwright().chromium.launch({ args: ['--enable-precise-memory-info', ...(free ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), ...(gpu ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox'] : [])] });
  try {
    const page = await (await browser.newContext({ viewport: { width: screen[0], height: screen[1] }, deviceScaleFactor: screen[2] })).newPage(), cdp = await page.context().newCDPSession(page), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(record, gpu);
    if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    if (net) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, ...net }); }
    const opened = Date.now();
    await page.goto(`${url}?${query}${more}`);
    await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 240_000, polling: 100 });
    const loaded = Date.now() - opened;
    if (profiled) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
    const chip = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2'); return gl ? String(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)) : 'none'; });
    const memory = () => page.evaluate(() => performance.memory.usedJSHeapSize / 1e6), before = await memory(), from = await page.evaluate(() => window.__sync());
    const taking = shots ? [12, 25, 38].map(s => setTimeout(() => page.screenshot({ path: `${shots}/${name}-${s}s.jpg`, type: 'jpeg', quality: 70 }).catch(() => {}), s * 1000)) : [];
    await act(page); taking.forEach(clearTimeout);
    const seen = await page.evaluate(() => ({ ...window.__seen, now: performance.now() })), after = await memory(), profile = profiled ? (await cdp.send('Profiler.stop')).profile : null, read = profile ? reader(profile, from) : null;
    // The first moment is this script's own.
    const frames = seen.frames.filter(([a]) => a > from + 60), gaps = frames.slice(1).map(([a], i) => ({ at: frames[i][0], ms: a - frames[i][0], code: frames[i][1] - frames[i][0] })), sorted = gaps.map(g => g.ms).sort((a, b) => a - b), codes = gaps.map(g => g.code).sort((a, b) => a - b);
    const seconds = (frames.at(-1)[0] - frames[0][0]) / 1000, inputs = seen.events.filter(e => e[1] > from + 60).map(e => e[2]).sort((a, b) => a - b), over = ms => gaps.filter(g => g.ms > ms).length;
    const worst = [...gaps].sort((a, b) => b.ms - a.ms).slice(0, 12).filter(g => g.ms > 20).map(g => ({ ms: +g.ms.toFixed(1), code: +g.code.toFixed(1), after: +((g.at - from) / 1000).toFixed(1), ...read?.(g.at, g.at + g.ms) }));
    // What all the long pictures together went into.
    const causes = new Map();
    if (read) for (const g of gaps) if (g.ms > 34) for (const [k, ms] of read(g.at, g.at + g.ms, 60).all) causes.set(k, (causes.get(k) ?? 0) + ms);
    return { name, slow, chip, loaded, causes: [...causes].sort((a, b) => b[1] - a[1]).slice(0, 70).map(([k, ms]) => [k, Math.round(ms)]), seconds: +seconds.toFixed(1), rate: +(gaps.length / seconds).toFixed(1), code: +share(codes, 0.5).toFixed(1), code95: +share(codes, 0.95).toFixed(1), half: +share(sorted, 0.5).toFixed(1), p95: +share(sorted, 0.95).toFixed(1), p99: +share(sorted, 0.99).toFixed(1), longest: +(sorted.at(-1) ?? 0).toFixed(1),
      over25: over(25), over50: over(50), over100: over(100), input: +share(inputs, 0.98).toFixed(0), memory: [Math.round(before), Math.round(after)], errors, worst, lines: profile && linesOf(profile), whole: read?.(from + 60, seen.now, 160), pictures: gaps.length };
  } finally { await browser.close(); }
}
export const line = r => `${r.name.padEnd(11)} x${r.slow}  ready ${(r.loaded / 1000).toFixed(1)}s  ${r.rate} fps  code ${r.code}/${r.code95} ms  a picture ${r.half}/${r.p95}  p99 ${r.p99}  longest ${r.longest}  >25: ${r.over25}  >50: ${r.over50}  >100: ${r.over100}  input ${r.input}  memory ${r.memory.join('→')} MB${r.errors.length ? `  ERRORS ${r.errors.join(' | ')}` : ''}`;

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? undefined : given.splice(at, 2)[1]; };
  const dir = take('dir') ?? `${root}dist`, slow = Number(take('slow') ?? 1), out = take('out') ?? '/tmp/hitches', more = take('more') ?? '', bare = given.includes('--bare'), gpu = given.includes('--gpu'), free = given.includes('--free'), show = Number(take('show') ?? 4), screen = (take('screen') ?? '1280x800x1').split('x').map(Number);
  const names = given.filter(g => !g.startsWith('--')), served = await serve(resolve(dir));
  mkdirSync(out, { recursive: true });
  for (const name of names.length ? names : Object.keys(PLAYS)) try {
    const result = await play(name, served.url, { slow, more, profiled: !bare, gpu, screen, shots: given.includes('--shots') ? out : null, free });
    writeFileSync(`${out}/${name}-x${slow}.json`, JSON.stringify(result, null, 1)); console.log(line(result));
    if (!bare) for (const w of result.worst.slice(0, show)) console.log(`   ${w.ms} ms (code ${w.code}) after ${w.after}s: ${w.own.slice(0, 4).map(([k, ms]) => `${k} ${ms}`).join(', ')}\n      in ${w.all.filter(([, ms]) => ms > w.ms * 0.12).map(([k, ms]) => `${k} ${ms}`).join(' > ')}`);
    if (given.includes('--whole') && !bare) for (const [what, list] of [['with all it calls', result.whole.all], ['by itself', result.whole.own]]) console.log(`   For each picture, in ms, ${what}: ${list.map(([k, ms]) => `${k} ${(ms / result.pictures).toFixed(2)}`).join(', ')}`);
    if (given.includes('--lines') && !bare) { const text = new Map(); for (const [at, fn, ms] of result.lines) { const [file, n] = at.split(':'), path = join(resolve(dir), 'assets', file); if (!text.has(file)) text.set(file, existsSync(path) ? readFileSync(path, 'utf8').split('\n') : []); console.log(`   ${(ms / result.pictures).toFixed(3)} ms a picture  ${at} ${fn}: ${(text.get(file)[n - 1] ?? '').trim().slice(0, 150)}`); } }
    if (!bare) console.log(`   All pictures over 34 ms together: ${result.causes.map(([k, ms]) => `${k} ${ms}`).join(', ')}`);
  } catch (error) { console.log(`${name}: ${error.message}`); process.exitCode = 1; }
  served.close();
}

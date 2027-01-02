// "npm run film" shows how something moves: one picture beside the next, taken at exact moments, for each person on the screen in a row of their own.
// It steps the page's clock itself, so slow drawing in a cloud session changes nothing. docs/guide/moves.md says how to use it.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url)), find = createRequire(import.meta.url);
const playwright = () => { try { return find('playwright'); } catch { return find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); } };

/** Runs in the page before the game does. Until `film.hold()` everything goes as usual, only without drawing.
 * same: every visit goes the same way, for checks. Chance comes from a fixed row of numbers, the day is always the same one, and from the start each picture is a sixtieth of a second, however slow the computer is. `ready(ms)` ends the start. */
function clockwork(same) {
  const real = performance.now.bind(performance), ask = window.requestAnimationFrame.bind(window), every = window.setInterval.bind(window), stop = window.clearInterval.bind(window);
  let held = false, at = 0, off = 0, next = [];
  const beats = new Map(), waits = new Map();
  let n = 0; const seed = () => { n = 20261229; };
  const film = window.__film = { draws: false, frames: 0, /** How long one picture is, in milliseconds. */ step: 1000 / 60,
    hold() { if (!held) at = real() - off; held = true; film.runs = false; },
    /** Only with `same`: goes on to this moment since the page was opened, or to the next whole one if the start took longer. */
    ready(ms) { film.hold(); seed(); film.tick(Math.ceil((at + 1) / ms) * ms - at); },
    /** Lets this much time pass, in pictures of `step`, and draws the last one if asked to. */
    tick(ms, draw) {
      for (let left = ms; left > 0.01;) {
        const step = Math.min(left, film.step); left -= step; at += step;
        for (const beat of beats.values()) { if (at - beat.last > 1000) beat.last = at - beat.ms; while (at - beat.last >= beat.ms) { beat.last += beat.ms; beat.call(); } }
        for (const [id, wait] of waits) if (at >= wait.at) { waits.delete(id); wait.call(); }
        film.draws = draw && left <= 0.01;
        if (film.draws) for (const canvas of document.querySelectorAll('canvas')) canvas.dispatchEvent(new Event('draw-whole'));
        const calls = next; next = [];
        for (const call of calls) call(at);
        film.frames++;
      }
      film.draws = false;
    } };
  performance.now = () => (held ? at : real() - off);
  // The rules go by this one, so both have to stop and go on together.
  const day = same ? Date.UTC(2026, 11, 1, 12) : Date.now() - real(); Date.now = () => Math.round(day + performance.now());
  window.requestAnimationFrame = call => { if (held) return next.push(call); return ask(time => { if (held) next.push(call); else { film.frames++; call(time); } }); };
  window.setInterval = (call, ms = 0, ...rest) => { const id = every(() => { if (!held) call(...rest); }, ms); beats.set(id, { ms: Math.max(ms, 4), last: 0, call: () => call(...rest) }); return id; };
  window.clearInterval = id => { beats.delete(id); stop(id); };
  if (same) {
    seed(); Math.random = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    held = film.runs = true;
    // The clock waits for whatever is still on its way, so that it arrives at the same moment each time.
    let coming = 0, calm = 0; const comes = from => { coming++; from.finally(() => { coming--; calm = 0; }).catch(() => {}); return from; };
    const get = window.fetch.bind(window), Helper = window.Worker, ready = WebGL2RenderingContext.prototype.getProgramParameter;
    window.fetch = (...what) => comes(get(...what));
    // A helper that the page ends, because it wants something newer, or that breaks never answers.
    window.Worker = class extends Helper { over = new Set(); postMessage(...what) { comes(new Promise(done => { this.over.add(done); for (const kind of ['message', 'error']) this.addEventListener(kind, done, { once: true }); })); super.postMessage(...what); } terminate() { for (const done of this.over) done(); super.terminate(); } };
    window.requestIdleCallback = call => window.setTimeout(() => call({ didTimeout: false, timeRemaining: () => 50 }), 1); window.cancelIdleCallback = id => window.clearTimeout(id);
    WebGL2RenderingContext.prototype.getProgramParameter = function (program, what) { return what === 0x91b1 || ready.call(this, program, what); }; // whether it is finished: whoever uses it waits
    const go = () => { if (!film.runs) return; if (document.readyState === 'complete' && !coming && ++calm > 2) film.tick(1000 / 60); ask(go); }; ask(go);
    const later = window.setTimeout.bind(window), forget = window.clearTimeout.bind(window); let last = 1e9;
    window.setTimeout = (call, ms = 0, ...rest) => { if (!(ms > 0) || typeof call !== 'function') return later(call, ms, ...rest); waits.set(++last, { at: at + ms, call: () => call(...rest) }); return last; };
    window.clearTimeout = id => { if (!waits.delete(id)) forget(id); };
  }
  const gl = WebGL2RenderingContext.prototype;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const draw = gl[name]; gl[name] = function (...values) { if (film.draws) draw.apply(this, values); }; }
}

/** Opens a page and stops its clock. before: runs in the page before the game does. same: every visit goes the same way (`clockwork`). `tick(ms)` lets time pass, and `strip(name, rows, times)` puts pictures side by side. */
export async function film(url, { size = { width: 1280, height: 800 }, scale = 1, warm = 60, before = null, same = false } = {}) {
  const proxy = !/localhost|127\.0\.0\.1/.test(url) && process.env.HTTPS_PROXY, browser = await playwright().chromium.launch(proxy ? { proxy: { server: proxy } } : {});
  const page = await (await browser.newContext({ viewport: size, deviceScaleFactor: scale })).newPage();
  page.on('pageerror', error => console.log(`ERROR: ${error.message}`));
  // A paint that the graphics chip can't read isn't drawn, and only the console says so.
  const unpainted = []; page.on('console', m => { const t = m.text(); if (t.includes('Shader Error') && unpainted.length < 5) unpainted.push(`a paint is not drawn: ${/ERROR: .*/.exec(t)?.[0] ?? t.slice(0, 200)}`); });
  await page.addInitScript(clockwork, same);
  if (before) await page.addInitScript(before);
  await page.goto(url);
  await page.waitForFunction(() => !document.getElementById('loading') && window.__film.frames > 0, null, { timeout: 180_000 });
  await page.waitForFunction(n => window.__film.frames > n, warm, { timeout: 60_000 });
  await page.evaluate(s => (s ? window.__film.ready(20_000) : window.__film.hold()), same);
  const tick = (ms, draw = false) => page.evaluate(([t, d]) => window.__film.tick(t, d), [ms, draw]);
  /** Where someone's name is on the screen. */
  const named = name => page.evaluate(text => { const all = [...document.querySelectorAll('#labels span, .labels span, span')].filter(s => s.textContent === text && s.checkVisibility() && getComputedStyle(s).position === 'absolute'), b = all[0]?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height } : null; }, name);
  /** spots: for each row its title and the box around it. times: when to take one, counted from now. */
  const strip = async (path, spots, times) => {
    const shots = [];
    let at = 0;
    for (const time of times) { await tick(time - at, true); at = time; shots.push((await page.screenshot({ type: 'jpeg', quality: 92, timeout: 90_000 })).toString('base64')); }
    const sheet = await browser.newPage();
    const png = await sheet.evaluate(async ([shots, spots, times, scale]) => {
      const pictures = await Promise.all(shots.map(async s => { const i = new Image(); i.src = `data:image/jpeg;base64,${s}`; await i.decode(); return i; }));
      const { w, h } = spots[0].box, canvas = document.createElement('canvas'), top = 18, big = 1.25;
      canvas.width = pictures.length * w * big; canvas.height = spots.length * (h * big + top);
      const g = canvas.getContext('2d'); g.fillStyle = '#1d1830'; g.fillRect(0, 0, canvas.width, canvas.height); g.font = '13px sans-serif'; g.fillStyle = '#fff3c0';
      spots.forEach(({ title, box }, row) => pictures.forEach((p, i) => { const x = i * w * big, y = row * (h * big + top); g.drawImage(p, box.x * scale, box.y * scale, w * scale, h * scale, x, y + top, w * big - 2, h * big); g.fillText(`${i ? '' : `${title}  `}${Math.round(times[i])}`, x + 4, y + 13); }));
      return canvas.toDataURL('image/png').split(',')[1];
    }, [shots, spots, times, scale]);
    await sheet.close();
    const { writeFileSync } = await import('node:fs'); writeFileSync(path, Buffer.from(png, 'base64')); console.log(path);
  };
  return { page, tick, named, strip, unpainted, close: () => browser.close() };
}

/** Makes the page of "npm run try" and serves it here. */
export async function served(env = {}) {
  const made = spawnSync('npm', ['run', '--silent', 'try'], { cwd: root, stdio: 'inherit', env: { ...process.env, TIME: 'day', ...env }, shell: process.platform === 'win32' });
  if (made.status) process.exit(made.status);
  const html = readFileSync(`${root}dist-try/index.html`), server = createServer((_, answer) => { answer.setHeader('content-type', 'text/html'); answer.end(html); });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

async function main() {
  const given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
  const steps = take('do'), out = take('out', '/tmp/film'), url = take('url'), names = take('who', 'Today,Springs,Key poses,Animator’s clips').split(','), swing = Number(take('swing', 0)), times = take('at', '')?.split(',').filter(Boolean).map(Number);
  if (given.length || swing > 3) { console.log('npm run film -- [--swing 1|2|3] [--at 0,50,100] [--who "Today,Springs"] [--do steps.mjs] [--url address] [--out folder]'); process.exit(2); }
  mkdirSync(out, { recursive: true });
  const server = url ? null : await served({ WORLD: 'meadow', SHOW: 'moves' }), it = await film(url ?? server.url);
  if (steps) await (await import(pathToFileURL(resolve(steps)).href)).default({ ...it, out });
  else {
    await it.tick(300);
    await it.page.evaluate(() => [...document.querySelectorAll('.moves-try button')].find(b => b.textContent === 'Sword').click());
    await it.tick(100);
    const box = { w: 150, h: 150 }, spots = [];
    for (const name of names) { const at = await it.named(name); if (at) spots.push({ title: name, box: { x: at.x - box.w / 2, y: at.y - 25, ...box } }); else console.log(`Nobody called ${name}`); }
    for (const which of swing ? [swing] : [1, 2, 3]) {
      await it.page.evaluate(n => [...document.querySelectorAll('.moves-try button')].find(b => b.textContent === String(n)).click(), which);
      await it.tick(200); // They begin this long after the press.
      const last = which === 3 ? 900 : 420, all = times?.length ? times : Array.from({ length: 11 }, (_, i) => 1 + i * last / 10);
      await it.strip(`${out}/swing-${which}.png`, spots, all);
    }
  }
  await it.close(); server?.close();
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();

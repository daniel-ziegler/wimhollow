// "npm run look" takes pictures of the game in seconds, on a computer and a phone screen. docs/guide/pictures.md says how to use it.
// A cloud session has no graphics chip, so drawing is what takes long there. This lets the game run without drawing
// until a picture is wanted, draws that one, and holds the game still while it is taken.
import { execSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), find = createRequire(import.meta.url);
const playwright = () => { try { return find('playwright'); } catch { return find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); } };
export const SIZES = { desk: { width: 1280, height: 800 }, phone: { width: 390, height: 844 }, wide: { width: 844, height: 390 }, touchscreen: { width: 1440, height: 689 } };

/** Runs in the page before the game does. */
function quick() {
  const look = window.__look = { draws: false, held: false, frames: 0, drawn: 0 }, waiting = [], ask = window.requestAnimationFrame.bind(window);
  const run = call => ask(time => { if (look.held) waiting.push(call); else call(time); });
  window.requestAnimationFrame = run;
  look.go = () => { look.held = false; for (const call of waiting.splice(0)) run(call); };
  const count = () => { look.frames++; run(count); };
  run(count);
  const gl = WebGL2RenderingContext.prototype;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) {
    const draw = gl[name];
    gl[name] = function (...values) { if (look.draws) { look.drawn++; draw.apply(this, values); } else if (!this.canvas.isConnected) draw.apply(this, values); }; // small pictures such as faces are drawn beside the page, once
  }
}

/** Opens a browser. sharp: 2 for a picture as on a screen with fine points. Each `player(name, size)` is a page of its own, with its own save in the browser. */
export async function open(url, { out = '/tmp/look', sharp = 1 } = {}) {
  mkdirSync(out, { recursive: true });
  const proxy = !/localhost|127\.0\.0\.1/.test(url) && process.env.HTTPS_PROXY;
  const browser = await playwright().chromium.launch(proxy ? { proxy: { server: proxy } } : {}), errors = [];
  const player = async (name, size = 'desk') => {
    const context = await browser.newContext({ viewport: SIZES[size] ?? SIZES.desk, deviceScaleFactor: sharp, hasTouch: size !== 'desk', isMobile: !['desk', 'touchscreen'].includes(size) }), page = await context.newPage();
    page.on('pageerror', error => { errors.push(`${name}: ${error.message}`); console.log(`ERROR in ${name}: ${error.message}`); });
    await page.addInitScript(quick);
    // Windows calls a finger the main pointer of such a computer, and this browser can't pretend that by itself.
    if (size === 'touchscreen') await page.addInitScript(() => { const ask = window.matchMedia.bind(window), says = { '(pointer: coarse)': true, '(pointer: fine)': false, '(hover: hover)': false, '(any-pointer: fine)': true }; window.matchMedia = query => { const list = ask(query); if (query in says) Object.defineProperty(list, 'matches', { value: says[query] }); return list; }; });
    await page.goto(url);
    /** Lets the game go on for this many pictures' worth of time, without drawing them. */
    const frames = (count = 10) => page.evaluate(n => new Promise(done => { const to = window.__look.frames + n, see = () => (window.__look.frames >= to ? done() : setTimeout(see, 20)); see(); }), count);
    /** Draws one picture and saves it. */
    const shot = async (as = name) => {
      await page.evaluate(() => new Promise(done => {
        const look = window.__look;
        look.drawn = 0; look.draws = true;
        for (const canvas of document.querySelectorAll('canvas')) canvas.dispatchEvent(new Event('draw-whole')); // the land too, which is usually drawn over several pictures
        // Looked at outside the game's own loop: once something was drawn and that turn is over, hold still. Behind an open bag nothing is drawn.
        const see = () => { if (look.drawn || document.querySelector(':is(#bag, #bench):not([hidden])')) { look.held = true; look.draws = false; done(); } else requestAnimationFrame(see); };
        requestAnimationFrame(see);
      }));
      const path = `${out}/${as}.png`;
      await page.screenshot({ path, timeout: 90_000 });
      await page.evaluate(() => window.__look.go());
      console.log(path);
      return path;
    };
    /** Waits until the loading screen is gone. */
    const loaded = () => page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60_000 });
    /** Goes past the screen "Choose your look", which comes up a moment after someone new arrives. */
    const pastLook = async () => {
      await loaded();
      const picking = () => page.evaluate(() => document.body.classList.contains('picking'));
      for (let tries = 0; tries < 10 && !await picking(); tries++) await frames(5);
      for (let tries = 0; tries < 10 && await picking(); tries++) { await page.evaluate(() => document.querySelector('footer .go')?.click()); await frames(5); }
      await frames(60); // The camera goes back out.
    };
    /** Walks in at the local server under this name. */
    const join = async (code = 'local-test-code') => {
      await page.fill('#name', name); await page.fill('#code', code); await page.click('#enter button[type=submit], #enter > button');
      await page.waitForSelector('#hearts', { state: 'attached' });
      await pastLook();
    };
    return { page, frames, shot, join, loaded, pastLook, name, size };
  };
  return { player, errors, close: () => browser.close() };
}

async function main() {
  const began = Date.now(), given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? undefined : given.splice(at, 2)[1]; };
  let url = take('url');
  const steps = take('do'), commit = take('commit'), out = take('out'), sizes = (take('on') ?? 'desk,phone').split(',');
  if (given.length || sizes.some(size => !SIZES[size])) { console.log('npm run look -- [--on desk,phone,wide,touchscreen] [--do steps.mjs] [--out folder] [--url address [--commit sha]]'); process.exit(2); }
  if (commit) {
    // The test pages at the prototype's address show the lab (src/rules/lab.ts). Whoever checks a merge means the prototype's own version.
    const own = new URL(url); if (own.searchParams.has('test') && !own.searchParams.has('own')) { own.searchParams.set('own', ''); url = own.href; }
    const address = new URL('/version.json', url).href, until = Date.now() + 5 * 60_000;
    let there = '';
    while (!there.includes(commit.slice(0, 7))) {
      if (there && Date.now() > until) { console.log(`Still not ${commit} after 5 minutes: ${there}`); process.exit(1); }
      if (there) await new Promise(done => setTimeout(done, 4000));
      // curl, because Node's own fetch doesn't go through a cloud session's proxy.
      there = spawnSync('curl', ['-s', '-m', '15', address], { encoding: 'utf8' }).stdout || 'no answer';
    }
    console.log(`${commit.slice(0, 7)} is there after ${Math.round((Date.now() - began) / 1000)} seconds`);
  }
  const online = !!url;
  let server;
  if (!url) {
    const made = spawnSync('npm', ['run', '--silent', 'try'], { cwd: root, stdio: 'inherit', env: { ...process.env, TIME: process.env.TIME ?? 'day' }, shell: process.platform === 'win32' });
    if (made.status) process.exit(made.status);
    const html = readFileSync(`${root}dist-try/index.html`);
    server = createServer((_, answer) => { answer.setHeader('content-type', 'text/html'); answer.end(html); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    url = `http://127.0.0.1:${server.address().port}/`;
  }
  const play = steps && (await import(pathToFileURL(resolve(steps)).href)).default, game = await open(url, { out });
  let failed = false;
  // One after the other: side by side they only share the same few processors.
  for (const size of sizes) try {
    const player = await game.player(size, size);
    await player.page.waitForSelector('canvas');
    await player.loaded();
    await player.frames(10);
    if (online) await player.pastLook();
    if (play) await play(player); else await player.shot();
    await player.page.context().close();
  } catch (error) { failed = true; console.log(`${size}: ${error.message}`); }
  await game.close(); server?.close();
  console.log(`${Math.round((Date.now() - began) / 1000)} seconds`);
  process.exit(failed || game.errors.length ? 1 : 0);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main();

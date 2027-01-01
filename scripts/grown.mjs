// "npm run grown" says what has grown in what people download, draw and get from the server. GitHub runs it after each merge into dev. Run "npm run build" first.
// It only counts and never looks at a clock, so a slow computer changes nothing. The limits are wide: it fails for something that grew by a lot, not for a new item or a few more flowers.
// If it fails, look at what your change draws, loads or sends. If that is worth it, write the new number into `WAS` and say in the pull request why.
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'rolldown';
import { serveBuilt } from './built.mjs';

/** How it was on 1 January 2027, and from how many times that on it fails. */
const MOST = 1.5, WAS = {
  'the land, in MB': 3.76, 'code, packed, in MB': 4.99, 'pictures and shapes, packed, in MB': 12.87,
  'corners in a large house, in millions': 3.1, 'draw calls in a large house': 382, 'function calls a picture in a large house, in thousands': 183,
  'corners at the mushroom cook, in millions': 2.2, 'draw calls at the mushroom cook': 186, 'function calls a picture at the mushroom cook, in thousands': 116,
  'corners in the Pandragon’s Pantry, in millions': 1.7, 'draw calls in the Pandragon’s Pantry': 160, 'function calls a picture in the Pandragon’s Pantry, in thousands': 152,
  'got by each of eight in a fight, in KB a second': 14.55, 'sent by each of eight in a fight, in KB a second': 0.82,
  'got by each of eight while walking, in KB a second': 7.87, 'sent by each of eight while walking, in KB a second': 1.13,
};
const PLACES = { 'in a large house': 'large-house', 'at the mushroom cook': 'cook', 'in the Pandragon’s Pantry': 'camp-larder' };
/** How long to wait for the land around and for the smaller shapes that are made in the background, and then how many pictures to count. */
const SETTLES = 20_000, PICTURES = 30;
/** The game's own code for a picture is counted in calls of its functions, this many times over this many pictures. The lowest counts, because now and then something else goes on. */
const TIMES = 6, OVER = 30;

const is = {}, find = createRequire(import.meta.url);

/** In the page: counts what is drawn without drawing it, which a computer without a graphics chip would be busy with. */
function count() {
  const gl = WebGL2RenderingContext.prototype, all = window.__drawn = []; let corners = 0, calls = 0;
  for (const [name, many, copies] of [['drawElements', 1, -1], ['drawArrays', 2, -1], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3], ['drawRangeElements', 3, -1]]) gl[name] = (...given) => { calls++; corners += given[many] * (copies < 0 ? 1 : given[copies]); };
  const ask = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance); let last = -1, held = null, shift = 0;
  performance.now = () => now() + shift;
  // For `work`: from `hold` on, pictures come only when `run` asks for them, one right after the other, on a clock that goes on a sixtieth of a second for each.
  window.__hold = () => { held = []; };
  window.__run = many => { for (let i = 0; i < many; i++) { const due = held; held = []; shift += 1000 / 60; const time = performance.now(); for (const call of due) call(time); } };
  window.requestAnimationFrame = call => held ? held.push(call) : ask(time => { if (time !== last) { if (last >= 0) all.push([corners, calls]); last = time; corners = calls = 0; } call(time + shift); });
}
const middle = (all, n) => all.map(a => a[n]).sort((a, b) => a - b)[all.length >> 1];

/** How many functions the page calls for one picture, in thousands. */
async function work(page) {
  const tools = await page.context().newCDPSession(page), all = [];
  await page.evaluate(() => window.__hold()); await page.waitForTimeout(500);
  await tools.send('Profiler.enable'); await tools.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false });
  for (let i = 0; i <= TIMES; i++) {
    await tools.send('Profiler.takePreciseCoverage'); // begins at 0 again
    await page.evaluate(many => window.__run(many), OVER);
    const { result } = await tools.send('Profiler.takePreciseCoverage');
    let calls = 0; for (const { functions } of result) for (const { ranges } of functions) calls += ranges[0].count;
    if (i) all.push(calls / OVER / 1000); // the first has to catch up
  }
  if (process.env.EACH) console.log(all.map(n => n.toFixed(1)).join(' '));
  return Math.min(...all);
}

async function drawing() {
  const { chromium } = (() => { try { return find('playwright'); } catch { return find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); } })();
  const server = await serveBuilt(), browser = await chromium.launch(), jobs = Object.entries(PLACES);
  const visit = async ([place, stage], first) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage(), files = []; let loading = true;
    page.on('pageerror', error => { console.log(`ERROR ${place}: ${error.message}`); process.exitCode = 1; });
    if (first) page.on('response', answer => { if (loading) files.push(answer.body().then(body => [new URL(answer.url()).pathname, body], () => null)); });
    await page.addInitScript(count);
    await page.goto(`${server.url}/?stage=${stage}&time=day`);
    await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 240_000, polling: 200 });
    loading = false;
    if (first) {
      const sums = { land: 0, code: 0, looks: 0 };
      for (const [path, body] of (await Promise.all(files)).filter(Boolean)) {
        if (/land/.test(path) && path.endsWith('.gz')) sums.land += body.length;
        else if (/\.(js|css|html)$|\/$/.test(path)) sums.code += gzipSync(body).length;
        else if (/\.(webp|png|bin|svg)$/.test(path)) sums.looks += path.endsWith('.bin') ? gzipSync(body).length : body.length;
      }
      is['the land, in MB'] = sums.land / 1e6; is['code, packed, in MB'] = sums.code / 1e6; is['pictures and shapes, packed, in MB'] = sums.looks / 1e6;
    }
    await page.waitForTimeout(SETTLES);
    await page.evaluate(() => { window.__drawn.length = 0; });
    await page.waitForFunction(most => window.__drawn.length >= most, PICTURES, { timeout: 60_000 });
    const all = await page.evaluate(() => window.__drawn);
    is[`corners ${place}, in millions`] = middle(all, 0) / 1e6; is[`draw calls ${place}`] = middle(all, 1);
    is[`function calls a picture ${place}, in thousands`] = await work(page);
    await page.close();
  };
  // Two at once: more only share the same few processors.
  const todo = jobs.map((job, i) => [job, i === 0]);
  await Promise.all([0, 1].map(async () => { for (let one; (one = todo.shift());) await visit(...one); }));
  await browser.close(); server.close();
}

/** Eight people with the game's own code for what a browser believes, on a clock that goes the same way each time (`npm run wifi -- --sim`). */
async function data() {
  const folder = mkdtempSync(fileURLToPath(new URL('./wifi/.made-', import.meta.url))), file = join(folder, 'sim.mjs');
  try {
    await build({ input: fileURLToPath(new URL('./wifi/sim.ts', import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } });
    const { simulate } = await import(pathToFileURL(file).href), lines = Array(8).fill('normal'), seconds = 15;
    for (const [what, meets] of [['in a fight', 'imp*6,cub*4,whirl*2'], ['while walking', 'walk']]) {
      const { got, sent } = simulate({ lines, meets, seconds, builds: ['damage', 'tank', 'healer', 'archer'] }), each = all => all.reduce((a, b) => a + b, 0) / all.length / seconds / 1000;
      is[`got by each of eight ${what}, in KB a second`] = each(got); is[`sent by each of eight ${what}, in KB a second`] = each(sent);
    }
  } finally { rmSync(folder, { recursive: true, force: true }); }
}

await data(); await drawing();
const shown = n => (n >= 100 ? Math.round(n) : n.toFixed(2)), grown = [];
for (const [what, was] of Object.entries(WAS)) {
  const now = is[what], much = !(now <= was * MOST);
  if (much) grown.push(`${what}: ${shown(now ?? NaN)}, and it was ${shown(was)}`);
  console.log(`${much ? 'GREW' : 'fine'}  ${what}: ${shown(now ?? NaN)} (was ${shown(was)}, at most ${shown(was * MOST)})`);
}
if (grown.length) {
  console.log(`\nThese grew by more than ${Math.round((MOST - 1) * 100)}%:\n${grown.map(g => `- ${g}`).join('\n')}\nLook at what the last merges draw, load or send. If it is worth it, write the new numbers into WAS in scripts/grown.mjs.`);
  if (process.env.GITHUB_ACTIONS) for (const g of grown) console.log(`::error::Grew a lot: ${g}`);
  process.exitCode = 1;
}

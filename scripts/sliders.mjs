// "npm run sliders" moves every slider of ?test=feel and ?test=craft to both of its ends while somebody fights or gathers, and fails if the page freezes, runs into an error or draws something at no real place.
// It finds the sliders on the page itself, so a new one needs nothing here. GitHub runs it after each merge. docs/guide/tuning.md says more.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { film } from './film.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
/** single: each slider by itself, which takes an hour or two instead of minutes. only: sliders with these words in their name. share: such as 1/3, for one of three runs beside each other. each: how long to play with each end, in the game's milliseconds. */
const single = given.includes('--single') && !!given.splice(given.indexOf('--single'), 1), only = take('only', ''), [nth, of] = take('share', '1/1').split('/').map(Number), each = Number(take('each', 2600)), url0 = take('url'), pages = take('pages', 'feel,craft').split(',');
/** In real time. A step of the page's clock usually takes less than a tenth of a second. */
const FREEZES_MS = 45_000;
if (given.length) { console.log('npm run sliders -- [--single] [--pages feel,craft] [--only "Knockback"] [--share 1/3] [--each 1700] [--url address]'); process.exit(2); }

let url = url0, server;
if (!url) {
  if (!existsSync(`${root}dist/index.html`)) { console.log('Run "npm run build" first.'); process.exit(2); }
  const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  // Kept from the start, so that a build in between changes nothing.
  const files = new Map(), read = path => { if (!files.has(path)) files.set(path, readFileSync(path)); return files.get(path); };
  for (const name of readdirSync(`${root}dist`, { recursive: true })) if (/\.(html|js|css)$/.test(name)) read(`${root}dist/${name}`);
  server = createServer((ask, answer) => { let path = `${root}dist${decodeURIComponent(new URL(ask.url, 'http://x').pathname)}`; if (!files.has(path) && (!existsSync(path) || statSync(path).isDirectory())) path = `${root}dist/index.html`; answer.setHeader('content-type', kinds[extname(path)] ?? 'application/octet-stream'); answer.end(read(path)); });
  await new Promise(done => server.listen(0, '127.0.0.1', done)); url = `http://127.0.0.1:${server.address().port}`;
}

/** Runs in the page before the game does. Whatever goes to the graphics chip without being a number was worked out wrongly somewhere. */
function watch() {
  const seen = window.__sliders = { wrong: 0, errors: [], all: () => [...document.querySelectorAll('.feel-side input[type=range]')].map(input => {
    const part = input.closest('.part')?.querySelector('.heading strong')?.textContent ?? '', whose = part === 'Sliders' ? input.closest('.feel-knobs')?.querySelector(':scope > strong')?.textContent ?? '' : '';
    return { input, key: [part, whose, input.closest('details')?.querySelector('summary')?.textContent ?? '', input.getAttribute('aria-label')].filter(Boolean).join(' · ') };
  }) }, gl = WebGL2RenderingContext.prototype;
  const bad = list => { for (let i = 0; i < list.length; i++) if (!Number.isFinite(list[i])) return true; return false; };
  for (const name of ['uniformMatrix4fv', 'uniformMatrix3fv', 'uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv']) {
    const send = gl[name], matrix = name.startsWith('uniformMatrix'), list = name.endsWith('fv');
    gl[name] = function (...all) { if (bad(list ? all[matrix ? 2 : 1] : all.slice(1))) seen.wrong++; return send.apply(this, all); };
  }
  for (const name of ['bufferData', 'bufferSubData']) { const send = gl[name]; gl[name] = function (...all) { const data = all.find(a => a instanceof Float32Array); if (data && data.length < 60_000 && bad(data)) seen.wrong++; return send.apply(this, all); }; }
  addEventListener('error', e => seen.errors.push(e.message));
  addEventListener('unhandledrejection', e => seen.errors.push(String(e.reason)));
}
/** Runs in the page. Every slider there is right now, by a name that stays the same: sections are drawn again now and then. */
function sliders() {
  return window.__sliders.all().map(({ input, key }) => ({ key, low: input.min, high: input.max }));
}
/** Runs in the page. Returns what it was, or null if the slider is gone. */
function move([key, value]) {
  const input = window.__sliders.all().find(s => s.key === key)?.input; if (!input) return null;
  const was = input.value; input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); return was;
}


const failed = [], known = new Set();
let count = 0, visits = 0, it = null;
const soon = work => { let late; return Promise.race([work, new Promise((_, no) => { late = setTimeout(() => no(new Error('froze')), FREEZES_MS); })]).finally(() => clearTimeout(late)); };

/** One page with something to wear. press: the buttons to press for it. acts: what to do for a while. */
async function visit(link, press, acts) {
  const open = async () => {
    it = await film(`${url}${link}`, { warm: 60, before: watch }); await it.tick(1500);
    for (const text of press) await it.page.evaluate(t => { const b = [...document.querySelectorAll('.feel-side button')].find(b => (b.title || b.textContent).trim() === t); if (!b) throw new Error(`No button "${t}"`); b.click(); }, text);
    await it.tick(900); await it.page.evaluate(() => { window.__sliders.wrong = 0; window.__sliders.errors.length = 0; });
  };
  await open();
  const mine = (await it.page.evaluate(sliders)).filter(s => !known.has(s.key));
  for (const s of mine) known.add(s.key);
  const wanted = mine.filter(s => s.key.includes(only));
  if (visits++ % of !== nth - 1 || !wanted.length) { await it.close(); return; }
  count += wanted.length;
  /** Plays for a while with these sliders where they are asked to be, and says what went wrong, if anything. */
  const attempt = async set => {
    let what = '';
    try {
      const was = []; for (const [s, value] of set) was.push([s.key, await it.page.evaluate(move, [s.key, value])]);
      await soon(acts(it));
      const saw = await soon(it.page.evaluate(() => { const { wrong, errors } = window.__sliders, saw = { wrong, errors: [...new Set(errors)] }; window.__sliders.wrong = 0; errors.length = 0; return saw; }));
      what = saw.errors.length ? saw.errors.join('; ') : saw.wrong ? `${saw.wrong} times something that isn't a number was drawn` : '';
      for (const one of was) await it.page.evaluate(move, one);
    } catch (error) { what = error.message === 'froze' ? 'the page FROZE' : error.message.split('\n')[0]; }
    // What went wrong may stay wrong, so the next one begins afresh.
    if (what) { await it.close().catch(() => {}); await open(); }
    return what;
  };
  const wrong = (name, what) => { failed.push(`${name}: ${what}`); console.log(`WRONG  ${name}: ${what}`); };
  const alone = async (s, value) => { const what = await attempt([[s, value]]); if (what) wrong(`${s.key} at ${value}`, what); return !!what; };
  if (single) for (const s of wanted) for (const value of [s.low, s.high]) await alone(s, value);
  // Many at once, since each takes seconds: all at the lowest, all at the highest, and mixed in ways that put any two next to each other at different ends.
  // One at 0 can hide what another does, so no single way is enough.
  else for (const lows of [() => true, () => false, ...[0, 1, 2].flatMap(bit => [i => (i >> bit) % 2 === 0, i => (i >> bit) % 2 === 1])]) {
    const set = wanted.map((s, i) => [s, lows(i) ? s.low : s.high]), what = await attempt(set);
    if (!what) continue;
    // Which one was it? Halves of them, and halves of those, as long as it still goes wrong.
    let few = set;
    while (few.length > 1) { const half = few.length >> 1, [a, b] = [few.slice(0, half), few.slice(half)]; if (await attempt(a)) few = a; else if (await attempt(b)) few = b; else break; }
    wrong(few.map(([s, value]) => `${s.key} at ${value}`).join(' + '), await attempt(few) || what);
  }
  console.log(`${link.split('&')[0]} ${press.join(', ')}: ${wanted.length} sliders`);
  await it.close();
}

/** Attacks for a while, with the off-hand in between. Nothing is painted, which would take most of the time: what goes to the graphics chip is looked at all the same. */
const fights = async ({ page, tick }) => {
  const foe = await page.evaluate(() => window.feelWatch?.foe() ?? null); await page.mouse.move(foe?.x ?? 700, foe?.y ?? 330); await page.mouse.down();
  await tick(each * 0.7); await page.mouse.down({ button: 'right' }); await tick(each * 0.15); await page.mouse.up({ button: 'right' }); await tick(each * 0.15); await page.mouse.up(); await page.keyboard.press('Space'); await tick(150);
};
const gathers = async ({ page, tick }) => { for (let i = 0; i < 2; i++) { await page.mouse.down(); await tick(each * 0.35); await page.mouse.up(); await tick(each * 0.15); } };

const FOES = '&time=day&fight=imp*3,cub*2,hive,totter,whirl';
/** The names of the buttons in one section of the side. */
const buttonsOf = async (link, section, from = '') => { const it = await film(`${url}${link}`, { warm: 60 }); await it.tick(600); const all = await it.page.evaluate(([s, from]) => { const all = [...document.querySelectorAll(`.part[data-section="${s}"] .inside button`)].map(b => (b.title || b.textContent).trim()); return [...new Set(all.slice(Math.max(0, all.indexOf(from))))]; }, [section, from]); await it.close(); return all.filter(t => t && t !== 'None' && !t.startsWith('Back to') && t !== 'All as in the game'); };
if (pages.includes('feel')) {
  const link = `/?test=feel${FOES}`;
  await visit(link, [], fights);
  // Patches have sliders too, and only show them on a whole board.
  await visit(`${link}&about=echo-ghosts&feel=moonsliver,silver_knives,fire_pendant,leather_boots,board.echoes`, [], fights);
  for (const gear of await buttonsOf(link, 'gear', 'Wooden Sword')) await visit(link, [gear], fights);
  for (const wind of await buttonsOf(link, 'wind')) await visit(link, [wind], fights);
  for (const look of await buttonsOf(link, 'reacts', 'Splinters')) await visit(link, [look], fights);
}
if (pages.includes('craft')) { await visit('/?test=craft&about=chopping&time=day', [], gathers); await visit('/?test=craft&about=mining&time=day', ['Silver Pickaxe'], gathers); }

server?.close();
console.log(failed.length ? `${failed.length} things break:\n${failed.join('\n')}` : `All ${count} sliders work at both ends.`);
process.exit(failed.length ? 1 : 0);

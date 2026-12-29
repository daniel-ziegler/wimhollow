// "npm run lab:opens" opens the combat lab (/?test=feel) the way people do and looks whether everything an entry of client/fresh.ts promises is really there: gear, patches, enemies, friends, waves and food.
// It tries every entry by its own link, the plain link, "Next" through the whole list after things were changed, a reload as "Load the latest" does it, and a browser that has answered some before.
// It plays the built game, so run "npm run build" first. With --quick, as before every push to the lab, it opens only one link of each sort, since "Next" goes through all of them anyway. That takes about a minute.
import { serveBuilt } from '../built.mjs';
import { film } from '../film.mjs';

const given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? null : given.splice(at, 2)[1]; };
/** only: these entries, by their links. all: also those that were answered long ago. parts: links, plain, next, return. */
const url0 = take('url'), only = take('only')?.split(','), parts = take('parts')?.split(',') ?? ['links', 'plain', 'next', 'return'], ALL = given.includes('--all'), LOG = given.includes('--log'), QUICK = given.includes('--quick');
const { FRESH } = await import('../../src/client/fresh.ts');
const offered = FRESH.filter((f, i) => (ALL || !f.old) && FRESH.findIndex(o => o.id === f.id) === i && (!only || only.includes(f.id)));
/** What makes an entry's own link do something more than another's. */
const sort = f => [f.ally, f.mix && 'mix', f.remade && 'remade', f.food && 'food', f.waves && 'waves', f.sews && 'sews', /board\./.test(f.feel) && 'board', /wartlock|seamantis|bellwether/.test(f.fight) && 'giant', /only\./.test(f.fight) && 'only'].filter(Boolean).join();
const links = QUICK ? offered.filter((f, i) => offered.findIndex(o => sort(o) === sort(f)) === i) : offered;
const server = url0 ? null : await serveBuilt(), base = url0 ?? server.url, began = Date.now();
let bad = 0, done = 0;
const says = (name, wrong) => { done++; if (wrong.length) { bad++; console.log(`WRONG  ${name}\n${wrong.map(w => `         ${w}`).join('\n')}`); } else if (LOG) console.log(`fine   ${name}`); };

/** Enemies come out of the ground and giants arrive, so it may take a moment. */
const COMES_MS = 6000, STEP_MS = 500;
async function open(link, before = null) {
  const it = await film(`${base}${link}`, { warm: 5, size: { width: 1280, height: 800 }, before }), errors = [];
  it.page.on('pageerror', e => errors.push(`error: ${e.message}`));
  const has = async id => {
    let wrong = [];
    for (let gone = 0; gone <= COMES_MS; gone += STEP_MS) { await it.tick(STEP_MS); wrong = await it.page.evaluate(i => window.feelWatch.missing(i), id); if (!wrong.length) break; }
    const bar = await it.page.evaluate(() => ({ title: document.querySelector('#newer .bar .title')?.textContent ?? '', trying: [...document.querySelectorAll('#newer .bar button')].some(b => b.textContent === 'Not yet'), bag: !!document.querySelector('#bag:not([hidden])'), menu: !!document.querySelector('#menu:not([hidden])') }));
    const name = FRESH.find(f => f.id === id)?.name;
    if (bar.title !== name) wrong.push(`the bar says “${bar.title}”, not “${name}”`);
    if (!bar.trying) wrong.push('the bar only offers it, and nothing is set up');
    if (bar.bag && !FRESH.find(f => f.id === id)?.sews) wrong.push('the bag lies over the fight');
    if (bar.menu) wrong.push('the menu is open, so the world stands still');
    return [...wrong, ...errors.splice(0)];
  };
  const press = text => it.page.evaluate(t => { const b = [...document.querySelectorAll('#newer .bar button, .feel-side button')].find(b => b.textContent.trim() === t); if (!b || b.disabled) return false; b.click(); return true; }, text);
  const first = () => it.page.evaluate(() => window.feelWatch.entry());
  return { ...it, has, press, first };
}
const run = async (name, does) => { try { await does(); } catch (error) { says(name, [error.message.split('\n')[0]]); } };
const jobs = [];
if (parts.includes('plain')) jobs.push(() => run('the plain link', async () => { const it = await open('/?test=feel'); await it.tick(600); const id = await it.first(); says(`the plain link${id ? `, with ${id}` : ''}`, id ? await it.has(id) : ['nothing is set up: it only offers something to try']); await it.close(); }));
if (parts.includes('next')) jobs.push(() => run('“Next”', async () => {
  const it = await open('/?test=feel'), seen = new Set(); await it.tick(600);
  for (let n = 0; n < FRESH.length; n++) {
    const id = await it.first(); if (!id || seen.has(id)) break;
    if (n) says(`“Next” to ${id}`, await it.has(id));
    seen.add(id);
    // What people do meanwhile must not carry over.
    const key = k => it.page.keyboard.press(k);
    if (n % 4 === 0) await it.press('Clear all');
    else if (n % 4 === 1) { await it.press('Old versions'); await key('p'); }
    else if (n % 4 === 2) { await it.press('None'); await it.page.evaluate(() => document.getElementById('menu-way').click()); if (!await it.page.evaluate(() => !!document.querySelector('#menu:not([hidden])'))) says(`the menu after ${id}`, ['it did not open']); }
    else await key('y');
    await it.tick(700);
    if (!await it.press('Next')) break;
    await it.tick(100);
  }
  const all = FRESH.filter(f => !f.old).map(f => f.id).filter(id => !seen.has(id)); if (all.length) says('“Next” through the whole list', [`it never came to ${all.join(', ')}`]);
  // "Load the latest" loads the page again with its address as it is then.
  const id = await it.first(); await it.has(id); await new Promise(r => setTimeout(r, 500));
  await it.page.reload(); await it.page.waitForFunction(() => !document.getElementById('loading') && window.__film.frames > 5, null, { timeout: 90_000 }); await it.page.evaluate(() => window.__film.hold());
  says(`loading again, with ${id}`, await it.has(id));
  await it.close();
}));
if (parts.includes('return')) jobs.push(() => run('a browser that was here before', async () => {
  const waits = FRESH.filter(f => !f.old), before = `if (!localStorage.getItem('wimhollow-tests-answered')) { localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify(waits.slice(0, 5).map(f => `${f.id} ${f.round ?? 0}`)))}); localStorage.setItem('wimhollow-feel-hidden', ${JSON.stringify(JSON.stringify(waits.map(f => (f.round ? `${f.id} ${f.round}` : f.id))))}); }`;
  let it = await open('/?test=feel', before); await it.tick(600); const id = await it.first();
  says(`a browser that was here before${id ? `, with ${id}` : ''}`, id ? [...waits.slice(0, 5).some(f => f.id === id) ? ['it was answered already'] : [], ...await it.has(id)] : ['nothing is set up: it only offers something to try']); await it.close();
  it = await open(`/?test=${waits[0].id}`, before); says(`the link to ${waits[0].id}, which was answered here`, await it.has(waits[0].id)); await it.close();
}));
if (parts.includes('links')) for (const f of links) jobs.push(() => run(`/?test=${f.id}`, async () => { const it = await open(`/?test=${f.id}`); says(`/?test=${f.id}`, await it.has(f.id)); await it.close(); }));
await Promise.all([0, 1, 2, 3].map(async () => { for (let next; (next = jobs.shift());) await next(); }));
server?.close();
console.log(`${bad ? `${bad} of ${done} are not as they should be` : `All ${done} open with everything they need`}, after ${Math.round((Date.now() - began) / 1000)} s.`);
process.exit(bad ? 1 : 0);

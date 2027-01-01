// "npm run lab:opens" opens the combat lab (/?test=feel) the way people do and looks whether everything an entry of client/fresh.ts promises is really there: gear, patches, enemies, friends, waves and food.
// It tries every entry by its own link, the plain link, "Next" through the whole list after things were changed, a reload as "Load the latest" does it, and a browser that has answered some before.
// It plays the built game, so run "npm run build" first. With --quick, as before every push to the lab, it opens only one link of each sort and every sixth of the other lists, since "Next" goes through all of them anyway. That takes about a minute.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import { serveBuilt } from '../built.mjs';
import { film } from '../film.mjs';

const given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? null : given.splice(at, 2)[1]; };
/** only: these entries, by their links. all: also those that were answered long ago. parts: links, plain, next, return, and rest for the second list (/?test=rest, client/fresh-rest.ts), screens for the one for windows (/?test=screens, client/fresh-screens.ts), and tonight for what one night brought (/?test=tonight, client/fresh-tonight.ts). */
const url0 = take('url'), only = take('only')?.split(','), parts = take('parts')?.split(',') ?? ['links', 'plain', 'next', 'return', 'rest', 'screens', 'tonight'], ALL = given.includes('--all'), LOG = given.includes('--log'), QUICK = given.includes('--quick');
const { module: { FRESH } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh.ts', import.meta.url))), { module: { FRESH_REST } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-rest.ts', import.meta.url))), { module: { FRESH_TONIGHT } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-tonight.ts', import.meta.url))), { module: { FRESH_SCREENS } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-screens.ts', import.meta.url))), { module: { FRESH_CAMPS } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-camps.ts', import.meta.url))), { module: { ONE_LIST, linkOf, waitsFor } } = await runnerImport(fileURLToPath(new URL('../../src/client/one-list.ts', import.meta.url))), { module: { GIVEN } } = await runnerImport(fileURLToPath(new URL('../../src/client/given.ts', import.meta.url)));
/** What waits for somebody whose browser is new here, in the order of "Next". */
const mark = f => `${f.id} ${f.round ?? 0}`, TOLD = GIVEN.map(([id, round]) => `${id} ${round}`), WAITING = ONE_LIST.filter(f => waitsFor(f, TOLD)), FIGHTS = WAITING.filter(f => f.page === 'feel');
/** What another entry asks about too isn't offered by itself. */
const covered = new Set(FRESH.flatMap(f => f.covers ?? [])), waits = f => !f.old && !covered.has(f.id);
/** What needs no answer right now (quiet.ts) leaves "Next", and its link has to go on working. */
const shown = f => ALL || waits(f) || !!f.quiet;
const offered = FRESH.filter((f, i) => shown(f) && FRESH.findIndex(o => o.id === f.id) === i && (!only || only.includes(f.id)));
/** What makes an entry's own link do something more than another's. */
const sort = f => [f.ally, f.party && 'party', f.mix && 'mix', f.remade && 'remade', f.food && 'food', f.waves && 'waves', f.sews && 'sews', /board\./.test(f.feel) && 'board', /wartlock|seamantis|bellwether/.test(f.fight) && 'giant', /only\./.test(f.fight) && 'only'].filter(Boolean).join();
const links = QUICK ? offered.filter((f, i) => offered.findIndex(o => sort(o) === sort(f)) === i) : offered;
const server = url0 ? null : await serveBuilt(), base = url0 ?? server.url, began = Date.now();
let bad = 0, done = 0;
const says = (name, wrong) => { done++; if (wrong.length) { bad++; console.log(`WRONG  ${name}\n${wrong.map(w => `         ${w}`).join('\n')}`); } else if (LOG) console.log(`fine   ${name}`); };

/** Enemies come out of the ground and giants arrive, so it may take a moment. */
const COMES_MS = 6000, STEP_MS = 500;
/** Only the fights are on one page, so they are looked at by somebody who has answered all else. */
const REST_DONE = WAITING.filter(f => f.page !== 'feel').map(mark), did = marks => `if (!localStorage.getItem('wimhollow-tests-answered')) localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify(marks))});`;
async function open(link, before = did(REST_DONE)) {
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
    return [...wrong, ...errors.splice(0), ...it.unpainted.splice(0)];
  };
  const press = text => it.page.evaluate(t => { const b = [...document.querySelectorAll('#newer .bar button, .feel-side button')].find(b => b.textContent.trim() === t); if (!b || b.disabled) return false; b.click(); return true; }, text);
  const first = () => it.page.evaluate(() => window.feelWatch.entry());
  return { ...it, has, press, first };
}
const run = async (name, does) => { try { await does(); } catch (error) { says(name, [error.message.split('\n')[0]]); } };
const jobs = [];
if (parts.includes('plain') && FIGHTS.length) jobs.push(() => run('the plain link', async () => { const it = await open('/?test=feel'); await it.tick(600); const id = await it.first(); says(`the plain link${id ? `, with ${id}` : ''}`, id ? await it.has(id) : ['nothing is set up: it only offers something to try']); await it.close(); }));
if (parts.includes('next') && FIGHTS.length) jobs.push(() => run('“Next”', async () => {
  const it = await open('/?test=feel'), seen = new Set(); await it.tick(600);
  for (let n = 0; n < FIGHTS.length; n++) {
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
    if (n === FIGHTS.length - 1 || !await it.press('Next')) break;
    await it.tick(100);
  }
  const all = FIGHTS.map(f => f.id).filter(id => !seen.has(id)); if (all.length) says('“Next” through the whole list', [`it never came to ${all.join(', ')}`]);
  // "Load the latest" loads the page again with its address as it is then.
  const id = await it.first(); await it.has(id); await new Promise(r => setTimeout(r, 500));
  await it.page.reload(); await it.page.waitForFunction(() => !document.getElementById('loading') && window.__film.frames > 5, null, { timeout: 180_000 }); await it.page.evaluate(() => window.__film.hold());
  says(`loading again, with ${id}`, await it.has(id));
  await it.close();
}));
// It has answered five, or all but one while fewer than six wait.
if (parts.includes('return') && FIGHTS.length) jobs.push(() => run('a browser that was here before', async () => {
  const list = FIGHTS, some = list.slice(0, Math.min(5, list.length - 1)), before = `if (!localStorage.getItem('wimhollow-tests-answered')) { localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify([...REST_DONE, ...some.map(mark)]))}); localStorage.setItem('wimhollow-list-hidden', ${JSON.stringify(JSON.stringify(list.map(f => (f.round ? `${f.id} ${f.round}` : f.id))))}); }`;
  let it = await open('/?test=feel', before); await it.tick(600); const id = await it.first();
  says(`a browser that was here before${id ? `, with ${id}` : ''}`, id ? [...some.some(f => f.id === id) ? ['it was answered already'] : [], ...await it.has(id)] : ['nothing is set up: it only offers something to try']); await it.close();
  it = await open(`/?test=${list[0].id}`, before); says(`the link to ${list[0].id}, which was answered here`, await it.has(list[0].id)); await it.close();
  // With everything answered, the page says so and asks for nothing.
  it = await open('/?test=feel', did(WAITING.map(mark))); await it.tick(900); const bar = await it.page.evaluate(() => document.querySelector('#newer')?.textContent ?? ''); says('the plain link with everything answered', bar.includes('nothing waits for you') ? [] : [`the bar says “${bar.slice(0, 120)}”`]); await it.close();
}));
if (parts.includes('links')) for (const f of links) jobs.push(() => run(`/?test=${f.id}`, async () => { const it = await open(`/?test=${f.id}`); says(`/?test=${f.id}`, await it.has(f.id)); await it.close(); }));
// Somebody new here opens the plain link and presses "Next" until the end. Fights change in the page and all else loads one of its own, and after each step the bar has to ask about the next line that waits, wherever it is.
if (parts.includes('plain')) jobs.push(() => run('“Next” through everything that waits', async () => {
  const { page, tick, close } = await film(`${base}/?test=feel`, { warm: 5, size: { width: 1280, height: 800 } }), wrong = [];
  page.on('pageerror', e => wrong.push(`error: ${e.message}`)); await tick(1500);
  for (const [i, f] of WAITING.entries()) {
    if (i) { await page.evaluate(() => [...document.querySelectorAll('#newer .bar button')].find(b => b.textContent === 'Next').click()); await tick(300).catch(() => {}); }
    // Asked again and again from here, since a page that loads another one forgets what waits in it.
    let there = false; for (let n = 0; n < 300 && !there; n++) { there = await page.evaluate(name => !document.getElementById('loading') && document.querySelector('#newer .bar .title')?.textContent === name, f.name).catch(() => false); if (!there) await new Promise(r => setTimeout(r, 300)); }
    if (!there) { wrong.push(`${f.id}: the bar says “${await page.evaluate(() => document.querySelector('#newer .bar .title')?.textContent)}”, not “${f.name}”, at ${page.url()}`); break; }
    await tick(1200);
    if (!page.url().endsWith(linkOf(f)) && !page.url().includes(`about=${f.id}`) && !(i === 0 && page.url().endsWith('/?test=feel'))) wrong.push(`loading ${f.id} again would open something else: ${page.url()}`);
    if (!await page.evaluate(() => [...document.querySelectorAll('#newer .bar button')].some(b => b.textContent === 'Not yet'))) wrong.push(`${f.id} is only offered`);
  }
  says(`“Next” through all ${WAITING.length} that wait`, wrong); await close();
}));
// The second list opens a page of its own for each line. The bar has to ask about that line there, and the page has to be the one it opens.
if (parts.includes('rest')) {
  const rest = FRESH_REST.filter(f => shown(f) && (!only || only.includes(f.id))), open = async (address, id, before = null) => {
    const it = await film(`${base}${address}`, { warm: 5, size: { width: 1280, height: 800 }, before }), wrong = [], f = FRESH_REST.find(f => f.id === id);
    it.page.on('pageerror', e => wrong.push(`error: ${e.message}`)); await it.tick(1500); wrong.push(...it.unpainted);
    const is = await it.page.evaluate(() => ({ title: document.querySelector('#newer .bar .title')?.textContent ?? '', trying: [...document.querySelectorAll('#newer .bar button')].some(b => b.textContent === 'Not yet'), craft: document.body.classList.contains('trying-feel'), menu: !!document.querySelector('#menu:not([hidden])'), address: location.search }));
    if (is.title !== f.name) wrong.push(`the bar says “${is.title}”, not “${f.name}”`);
    if (!is.trying) wrong.push('the bar only offers it');
    if (is.menu) wrong.push('the menu is open, so the world stands still');
    if (is.craft === (f.opens.startsWith('stage=') || !!TEST_ONLY[f.opens.split('&')[0]])) wrong.push('it opened another page than it says');
    if (!is.address.includes(`item=${id}`)) wrong.push(`loading it again would open something else: ${is.address}`);
    return { it, wrong };
  };
  /** Test links that aren't on the page for crafting. */
  const TEST_ONLY = { 'test=rain': true, 'test=first-patch': true, 'test=hunting': true, 'test=crystal-night': true, 'test=springs-meadow': true, 'test=brook-flowers': true, 'test=portals': true, 'test=camps': true, 'test=spirit-lamp': true, 'test=chest-open': true };
  for (const f of only || !QUICK ? rest : rest.filter((f, i) => i % 6 === 0)) jobs.push(() => run(`/?test=rest&item=${f.id}`, async () => { const { it, wrong } = await open(`/?test=rest&item=${f.id}`, f.id); says(`/?test=rest&item=${f.id}`, wrong); await it.close(); }));
  const mine = WAITING.filter(f => f.page === 'rest');
  if (mine.length > 1) jobs.push(() => run('the plain link to one kind', async () => {
    const { it, wrong } = await open('/?test=rest', mine[1].id, did([mark(mine[0])]));
    says(`/?test=rest, with ${mine[0].id} answered`, wrong); await it.close();
  }));
}
// The shorter lists work the same way. Whatever `open=` names has to be there, and a fight has all that its line of fresh.ts sets up.
for (const [part, all] of [['screens', FRESH_SCREENS], ['tonight', FRESH_TONIGHT]]) if (parts.includes(part)) for (const f of all.filter(f => shown(f) && (!only || only.includes(f.id))).filter((f, i) => only || !QUICK || i % 6 === 0)) jobs.push(() => run(`/?test=${part}&item=${f.id}`, async () => {
  const it = await film(`${base}/?test=${part}&item=${f.id}`, { warm: 5, size: { width: 1280, height: 800 } }), wrong = [], opens = new URLSearchParams(f.opens).get('open');
  it.page.on('pageerror', e => wrong.push(`error: ${e.message}`));
  // Before friends have beaten anybody.
  if (FRESH.some(e => e.id === f.id)) { let missing = ['nothing yet']; for (let gone = 0; gone <= COMES_MS && missing.length; gone += STEP_MS) { await it.tick(STEP_MS); missing = await it.page.evaluate(i => window.feelWatch?.missing(i) ?? ['it is not the page for combat'], f.id); } wrong.push(...missing); }
  else await it.tick(4500);
  const look = () => it.page.evaluate(() => { const shows = s => [...document.querySelectorAll(s)].some(e => e.checkVisibility()); return { title: document.querySelector('#newer .bar .title')?.textContent ?? '', open: shows('#bag, #map.big, #cook, #wares, .unfold[aria-expanded=true]') }; });
  let is = await look();
  // Several pages load at once here, so a window may take a while.
  for (let more = 0; opens && !is.open && more < 8; more++) { await it.tick(1000); is = await look(); }
  if (is.title !== f.name) wrong.push(`the bar says “${is.title}”, not “${f.name}”`);
  if (opens && !is.open) wrong.push(`the window “${opens}” isn’t open`);
  if (!it.page.url().includes(`test=${part}&item=${f.id}`) && !ONE_LIST.some(l => l.id === f.id && it.page.url().endsWith(linkOf(l)))) wrong.push(`loading it again would open something else: ${it.page.url()}`);
  says(`/?test=${part}&item=${f.id}`, wrong); await it.close();
}));
await Promise.all([0, 1, 2, 3].map(async () => { for (let next; (next = jobs.shift());) await next(); }));
server?.close();
console.log(`${bad ? `${bad} of ${done} are not as they should be` : `All ${done} open with everything they need`}, after ${Math.round((Date.now() - began) / 1000)} s.`);
process.exit(bad ? 1 : 0);

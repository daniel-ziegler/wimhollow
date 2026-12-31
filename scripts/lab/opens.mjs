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
const { module: { FRESH } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh.ts', import.meta.url))), { module: { FRESH_REST } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-rest.ts', import.meta.url))), { module: { FRESH_TONIGHT } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-tonight.ts', import.meta.url))), { module: { FRESH_SCREENS } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-screens.ts', import.meta.url))), { module: { AHEAD, FRESH_CAMPS } } = await runnerImport(fileURLToPath(new URL('../../src/client/fresh-camps.ts', import.meta.url)));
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
/** The camps stand first in the list for combat and open a page of their own, so the fights are looked at by somebody who has answered those. */
const CAMPS_DONE = FRESH_CAMPS.map(f => `${f.id} ${f.round ?? 0}`), did = marks => `if (!localStorage.getItem('wimhollow-tests-answered')) localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify(marks))});`;
async function open(link, before = did(CAMPS_DONE)) {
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
  const all = FRESH.filter(waits).map(f => f.id).filter(id => !seen.has(id)); if (all.length) says('“Next” through the whole list', [`it never came to ${all.join(', ')}`]);
  // "Load the latest" loads the page again with its address as it is then.
  const id = await it.first(); await it.has(id); await new Promise(r => setTimeout(r, 500));
  await it.page.reload(); await it.page.waitForFunction(() => !document.getElementById('loading') && window.__film.frames > 5, null, { timeout: 180_000 }); await it.page.evaluate(() => window.__film.hold());
  says(`loading again, with ${id}`, await it.has(id));
  await it.close();
}));
// It has answered five, or all but one while fewer than six wait: whoever has answered everything is rightly only offered things.
if (parts.includes('return')) jobs.push(() => run('a browser that was here before', async () => {
  const list = FRESH.filter(waits), some = list.slice(0, Math.min(5, list.length - 1)), before = `if (!localStorage.getItem('wimhollow-tests-answered')) { localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify([...CAMPS_DONE, ...some.map(f => `${f.id} ${f.round ?? 0}`)]))}); localStorage.setItem('wimhollow-feel-hidden', ${JSON.stringify(JSON.stringify(list.map(f => (f.round ? `${f.id} ${f.round}` : f.id))))}); }`;
  let it = await open('/?test=feel', before); await it.tick(600); const id = await it.first();
  says(`a browser that was here before${id ? `, with ${id}` : ''}`, id ? [...some.some(f => f.id === id) ? ['it was answered already'] : [], ...await it.has(id)] : ['nothing is set up: it only offers something to try']); await it.close();
  it = await open(`/?test=${list[0].id}`, before); says(`the link to ${list[0].id}, which was answered here`, await it.has(list[0].id)); await it.close();
}));
if (parts.includes('links')) for (const f of links) jobs.push(() => run(`/?test=${f.id}`, async () => { const it = await open(`/?test=${f.id}`); says(`/?test=${f.id}`, await it.has(f.id)); await it.close(); }));
// Camps that are settled are left out on the way. The plain link opens what stands before the camps (AHEAD in fresh-camps.ts) while any of that waits, and "Next" goes through those and then loads the first camp. Otherwise it opens the first camp. "Next" goes to the second in the same page, and past the last one to the fights.
if (parts.includes('plain')) jobs.push(() => run('the plain link, with camps waiting', async () => {
  const camps = FRESH_CAMPS.filter(waits), { page, tick, close } = await film(`${base}/?test=feel`, { warm: 5, size: { width: 1280, height: 800 } }), wrong = [], title = () => page.evaluate(() => document.querySelector('#newer .bar .title')?.textContent ?? ''), next = () => page.evaluate(() => [...document.querySelectorAll('#newer .bar button')].find(b => b.textContent === 'Next').click());
  page.on('pageerror', e => wrong.push(`error: ${e.message}`)); await tick(1500);
  const early = AHEAD.map(a => FRESH.find(f => f.id === a.id)).filter(f => f && waits(f)), ahead = early.at(-1);
  // address.ts goes by the round given there, and an old one would open the camps while the line still waits.
  for (const a of AHEAD) { const f = FRESH.find(f => f.id === a.id); if (!f || (f.round ?? 0) !== (a.round ?? 0)) wrong.push(`AHEAD has round ${a.round ?? 0} of ${a.id}, fresh.ts has ${f?.round ?? 0}`); }
  if (ahead) {
    for (const f of early) { if (await title() !== f.name) wrong.push(`the bar says “${await title()}”, not “${f.name}”`); if (f !== ahead) { await next(); await tick(900); } }
    // The page writes its address anew while it is open, which waitForNavigation takes for a new page.
    const to = u => u.search === `?test=${camps[0].id}`; await Promise.all([page.waitForURL(to, { timeout: 60_000 }).catch(() => {}), next()]); if (!to(new URL(page.url()))) wrong.push(`after ${ahead.id} it went to ${page.url()}`);
    await page.waitForFunction(() => !document.getElementById('loading') && document.querySelector('#newer .bar .title')?.textContent, null, { timeout: 180_000 }); await tick(1500);
  }
  for (const f of camps) { const is = await title(); if (is !== f.name) wrong.push(`the bar says “${is}”, not “${f.name}”`); if (!page.url().includes(`test=${f === camps[0] ? 'feel' : f.id}`) && !page.url().includes(`test=${f.id}`)) wrong.push(`loading it again would open something else: ${page.url()}`); 
    // A camp that stands in the world opens a page of its own, and so does the way on from it.
    const then = camps[camps.indexOf(f) + 1];
    if (then && [f, then].some(c => c.opens.startsWith('stage='))) { await Promise.all([page.waitForNavigation({ timeout: 60_000 }), next()]); await page.waitForFunction(() => !document.getElementById('loading') && document.querySelector('#newer .bar .title')?.textContent, null, { timeout: 180_000 }); await tick(1500); }
    else if (then) { await next(); await tick(900); }
  }
  // With nothing left after the camps, it begins again at the top.
  const first = FRESH.find(f => waits(f) && !early.includes(f)) ?? early[0] ?? camps[0]; await Promise.all([page.waitForNavigation({ timeout: 60_000 }), next()]);
  if (!page.url().endsWith(`/?test=${first.id}`)) wrong.push(`after the last camp it went to ${page.url()}`);
  says('the camps, one after the other', wrong); await close();
}));
// The second list opens a page of its own for each line. The bar has to ask about that line there, and the page has to be the one it opens.
if (parts.includes('rest')) {
  const all = FRESH_REST.filter(f => ALL || !f.old), rest = FRESH_REST.filter(f => shown(f) && (!only || only.includes(f.id))), open = async (address, id, before = null) => {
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
  if (all.length > 2) jobs.push(() => run('the plain link to the second list', async () => {
    const { it, wrong } = await open('/?test=rest', all[1].id, `if (!localStorage.getItem('wimhollow-tests-answered')) localStorage.setItem('wimhollow-tests-answered', ${JSON.stringify(JSON.stringify([`${all[0].id} ${all[0].round ?? 0}`]))});`);
    says(`/?test=rest, with ${all[0].id} answered`, wrong);
    await Promise.all([it.page.waitForNavigation({ timeout: 60_000 }), it.page.evaluate(() => [...document.querySelectorAll('#newer .bar button')].find(b => b.textContent === 'Next').click())]);
    says('“Next” in the second list', it.page.url().endsWith(`/?test=rest&item=${all[2].id}`) ? [] : [`it went to ${it.page.url()}`]); await it.close();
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
  if (!it.page.url().includes(`test=${part}&item=${f.id}`)) wrong.push(`loading it again would open something else: ${it.page.url()}`);
  says(`/?test=${part}&item=${f.id}`, wrong); await it.close();
}));
await Promise.all([0, 1, 2, 3].map(async () => { for (let next; (next = jobs.shift());) await next(); }));
server?.close();
console.log(`${bad ? `${bad} of ${done} are not as they should be` : `All ${done} open with everything they need`}, after ${Math.round((Date.now() - began) / 1000)} s.`);
process.exit(bad ? 1 : 0);

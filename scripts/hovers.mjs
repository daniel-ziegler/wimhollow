// "npm run hovers" fails when something that people can click doesn't change under the mouse. GitHub runs it after each merge into dev. Run "npm run build" first.
// It opens the windows below, points at one of each kind of button and compares how it and everything in it is drawn. src/client/ui/hover.css gives every button a quiet look for that,
// so this finds what slips past it: something to click that is no <button>, or a style of its own that takes the look away.
// A new window belongs into PLACES. `npm run hovers -- --only shop` tries the places with that word in their name, and `--all` also lists what was fine.
import { serveBuilt } from './built.mjs';
import { open } from './look.mjs';

const BAG = 'branch*24,stone*12,reed*12,thistle_tuft*6,glow_gem*8,amber*4,glowcap*12,starberry*6,beeswax*3,gem_seed*9,owl_feather*2,pale_silk*8,builders_wand';
const lab = (id, more) => `test=hovers-${id}&wear=moonsliver,leather_boots,yellow_pendant&bag=${BAG}&${more}`;
/** Where to look: the address, and what to click or press there one after the other, each of which is looked at too. */
const PLACES = {
  'crafting': [lab('craft', 'put=workbench&open=use&pick=pail')],
  'inventory and patchwork': [lab('bag', 'open=inventory'), 'key:p'],
  'menu': [lab('menu', ''), '#menu-way'],
  'chest': [lab('chest', 'put=storage_chest&open=use')],
  'cooking': ['test=station&open=use'],
  'Ondalo’s shop': ['stage=trader&open=shop'],
  'map': ['stage=trader&open=map&whole'],
  'Burlwick’s shop': ['stage=last-maps'],
  'building': [lab('build', 'open=build')],
  'furnishing': ['test=furnish', 'key:g'],
  'professions': [lab('skills', 'learned=gathering*480,farming*85,cooking*80&picks=light_feet&open=professions')],
  'stages': ['stages'],
  'start': ['alpha'],
};
const given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? '' : given.splice(at, 2)[1]; };
const only = take('only').toLowerCase(), all = given.includes('--all'), AT_ONCE = 2, READY_MS = 1500, AFTER_MS = 900;

/** In the page: everything on it that can be clicked and isn't covered, one of each kind. What listens for clicks by itself counts too, also when it is no button. */
function kinds(known) {
  const BUTTON = 'button, summary, select, a[href], [role="button"], [role="tab"], label:has(> input), input:is([type="checkbox"], [type="radio"], [type="range"])', found = [];
  const called = e => e.tagName.toLowerCase() + (e.id ? `#${e.id}` : '') + [...e.classList].map(c => `.${c}`).join('');
  for (const e of new Set([...document.querySelectorAll(BUTTON), ...window.__clicks].filter(e => e.isConnected && e !== document.body && !e.disabled && e.getAttribute('aria-disabled') !== 'true'))) {
    const b = e.getBoundingClientRect(), s = getComputedStyle(e), real = e.matches(BUTTON);
    // Something that listens for the buttons in it is no button itself, and a heading only hides something for the team.
    if (b.width < 4 || b.height < 4 || s.visibility === 'hidden' || s.pointerEvents === 'none' || (!real && (/^H\d$/.test(e.tagName) || e.querySelector(BUTTON) || e.closest(BUTTON) || b.width * b.height > innerWidth * innerHeight / 8))) continue;
    const x = (Math.max(0, b.left) + Math.min(innerWidth, b.right)) / 2, y = (Math.max(0, b.top) + Math.min(innerHeight, b.bottom)) / 2, top = document.elementFromPoint(x, y);
    if (!top || !e.contains(top)) continue;
    const names = [called(e)]; for (let p = e.parentElement; p && p !== document.body && names.length < 4; p = p.parentElement) { if (p.id || p.classList.length) names.unshift(called(p)); if (p.id) break; }
    const kind = names.join(' > '); if (known.includes(kind) || found.some(f => f.kind === kind)) continue;
    e.dataset.hovers = String(window.__hovers = (window.__hovers ?? 0) + 1); found.push({ kind, x, y, at: e.dataset.hovers, says: (e.textContent.trim() || e.title || e.ariaLabel || '').replace(/\s+/g, ' ').slice(0, 40) });
  }
  return found;
}
/** In the page: how this one and all in it are drawn, and whether the mouse is on it. */
function drawn(at) {
  const e = document.querySelector(`[data-hovers="${at}"]`); if (!e) return null;
  const WHAT = ['filter', 'background-color', 'background-image', 'color', 'box-shadow', 'outline', 'border-color', 'transform', 'translate', 'scale', 'rotate', 'opacity', 'text-decoration', 'fill', 'stroke'], all = [];
  for (const one of [e, ...[...e.querySelectorAll('*')].slice(0, 40)]) for (const part of [null, '::before', '::after']) { const s = getComputedStyle(one, part); if (!part || s.content !== 'none') all.push(WHAT.map(w => s.getPropertyValue(w)).join(';')); }
  return { on: e.matches(':hover'), look: all.join('\n') };
}

const server = await serveBuilt(), from = Date.now(), known = [], wrong = [], broken = [];
const visit = async (name, [link, ...then]) => {
  const broken = [];
  const game = await open(`${server.url}/version.json`, { out: '/tmp/hovers' });
  try {
    const { page } = await game.player(name), still = { content: '*, *::before, *::after { transition: none !important; animation: none !important; }' };
    await page.addInitScript(() => { const listen = EventTarget.prototype.addEventListener; window.__clicks = new Set(); EventTarget.prototype.addEventListener = function (kind, ...rest) { if (kind === 'click' && this instanceof HTMLElement) window.__clicks.add(this); return listen.call(this, kind, ...rest); }; });
    await page.goto(`${server.url}/?${link}`); await page.waitForFunction(() => !document.getElementById('loading') || document.querySelector('#front button'), null, { timeout: 120_000 }); await page.addStyleTag(still); await page.waitForTimeout(READY_MS);
    if (link.includes('open=')) await page.waitForFunction(() => document.querySelector('#bag:not([hidden]), #map.big, #cook:not([hidden]), .unfold[aria-expanded=true], .pane:not([hidden])'), null, { timeout: 20_000 }).catch(() => broken.push(`${name}: its window didn't open`));
    await page.waitForTimeout(AFTER_MS); let seen = 0;
    // The game stands still meanwhile, which makes this several times faster.
    const look = async () => { await page.evaluate(() => { window.__look.held = true; }); for (const b of await page.evaluate(kinds, known)) {
      if (known.includes(b.kind)) continue; known.push(b.kind); seen++;
      await page.mouse.move(1, 1); const was = await page.evaluate(drawn, b.at); await page.mouse.move(b.x, b.y); await page.waitForTimeout(30); const is = await page.evaluate(drawn, b.at);
      if (!was || !is?.on) continue; // It was drawn anew or has moved on.
      if (was.look === is.look) wrong.push(`${b.kind}  “${b.says}”  (${name})`); else if (all) console.log(`fine  ${b.kind}  “${b.says}”`);
    } await page.evaluate(() => window.__look.go()); };
    await look();
    for (const act of then) {
      if (act.startsWith('key:')) await page.keyboard.press(act.slice(4)); else if (!await page.evaluate(s => { const e = document.querySelector(s); e?.click(); return !!e; }, act)) { broken.push(`${name}: there is no ${act}`); continue; }
      await page.waitForTimeout(AFTER_MS); await look();
    }
    if (!seen && !known.length) broken.push(`${name}: nothing to point at`); if (game.errors.length) broken.push(`${name}: the page had an error`);
  } catch (error) { broken.push(`${name}: ${error.message.split('\n')[0]}`); } finally { await game.close(); if (all) console.log(`${name}: ${Math.round((Date.now() - from) / 1000)} s`); }
  return broken;
};
const left = Object.entries(PLACES).filter(([name]) => name.toLowerCase().includes(only));
await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let next; (next = left.shift());) {
  // A slow computer may miss a window once, so whatever couldn't be looked at gets a second try.
  if ((await visit(...next)).length) broken.push(...await visit(...next));
} }));
server.close();
for (const w of wrong) console.log(`NO HOVER  ${w}`);
for (const b of broken) console.log(`COULDN'T LOOK  ${b}`);
console.log(`${known.length} kinds of buttons, ${wrong.length} without a look under the mouse (${Math.round((Date.now() - from) / 1000)} s)`);
process.exit(wrong.length || broken.length || !known.length ? 1 : 0);

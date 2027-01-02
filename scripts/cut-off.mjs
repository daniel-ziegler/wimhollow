// "npm run cut-off" looks for effects that end in a straight line at the edge of an invisible box, and fails if there are any.
// It plays through fights and places, and at many moments it draws each thing by itself (cut-off-page.mjs). It takes weapons, elements and enemies from the page itself, so new ones need nothing here.
// GitHub runs it after each merge. docs/guide/looks.md says what to do when it finds something.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serveBuilt } from './built.mjs';
import { film } from './film.mjs';
import { MEANT } from './cut-off-meant.mjs';

const given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const out = take('out', '/tmp/cut-off'), url0 = take('url'), only = take('only', ''), [nth, of] = take('share', '1/1').split('/').map(Number);
if (given.length) { console.log('npm run cut-off -- [--only "Silver Sword"] [--share 1/4] [--url address] [--out folder]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const server = url0 ? null : await serveBuilt(), url = url0 ?? server.url;
const page0 = `${readFileSync(fileURLToPath(new URL('cut-off-page.mjs', import.meta.url)), 'utf8').replace('export function', 'function')}\ncutOffPage();`;

const found = new Map(), seen = new Set();
const open = async link => { const it = await film(`${url}${link}`, { warm: 60, before: page0, same: true }); await it.tick(1200); return it; };
const look = async (it, at) => { await it.page.evaluate(a => { window.cutOff.now = true; window.cutOff.at = a; }, at); await it.tick(16, true); };
const gather = async it => {
  const [news, all] = await it.page.evaluate(() => [window.cutOff.found(), window.cutOff.seen()]); for (const s of all) seen.add(s);
  for (const f of news) { const was = found.get(f.name); if (!was || f.points * f.worst > was.points * was.worst) found.set(f.name, { ...f, times: f.times + (was?.times ?? 0), solid: f.solid + (was?.solid ?? 0), gone: Math.max(f.gone, was?.gone ?? 0) }); else { was.times += f.times; was.solid += f.solid; was.gone = Math.max(was.gone, f.gone); } }
};
/** Only in its own section: others have buttons with the same names, such as the weapons under "spots", and hidden ones too. */
const press = (it, section, text) => it.page.evaluate(([s, t]) => { const b = [...document.querySelectorAll(`.part[data-section="${s}"] .inside button`)].find(b => !b.closest('.inside [hidden]') && (b.title || b.textContent.trim() || b.getAttribute('aria-label') || '').trim() === t); if (!b) throw new Error(`No button ${t} under ${s}`); b.click(); }, [section, text]);
/** What is hidden belongs to one piece alone, such as how the Silver Staff shows its charge, and is none to wear. */
const buttons = (it, section, from = '') => it.page.evaluate(([s, from]) => { const all = [...document.querySelectorAll(`.part[data-section="${s}"] .inside button`)].filter(b => !b.closest('.inside [hidden]')).map(b => (b.title || b.textContent.trim() || b.getAttribute('aria-label') || '').trim()); return [...new Set(all.slice(Math.max(0, all.indexOf(from))))]; }, [section, from]);
/** The sliders of this piece to their highest, and those for everything. The other pieces have visits of their own. "None" has no sliders. */
const most = (it, name) => it.page.evaluate(name => {
  const own = [...document.querySelectorAll('.feel-knobs')].find(k => k.querySelector('[aria-label^="Sliders of "]')), shown = own?.querySelector(':scope > strong')?.textContent;
  if (name !== 'None' && shown !== name) throw new Error(`The page shows the sliders of ${shown}, not of ${name}`);
  for (const s of document.querySelectorAll('.feel-side input[type=range]')) if (name !== 'None' || !own?.contains(s)) { s.value = s.max; s.dispatchEvent(new Event('input', { bubbles: true })); }
}, name);
/** Attacks, then uses the off-hand, and dashes. */
const fights = async (it, at, looks = 7, ends = 3) => {
  const { page, tick } = it, foe = await page.evaluate(() => window.feelWatch?.foe() ?? null); await page.mouse.move(foe?.x ?? 700, foe?.y ?? 330); await page.mouse.down();
  for (let i = 0; i < looks; i++) { await tick(150 + i * 23 % 90); await look(it, `${at}, attack ${i}`); }
  await page.mouse.up(); await page.mouse.down({ button: 'right' }); for (let i = 0; i < ends; i++) { await tick(130 + i * 200); await look(it, `${at}, off-hand ${i}`); }
  await page.mouse.up({ button: 'right' }); await page.keyboard.press('Space'); for (let i = 0; i < ends; i++) { await tick(60 + i * 80); await look(it, `${at}, dash ${i}`); }
};
const visits = [], visit = (name, work) => visits.push([name, work]);

{
  const link = '/?test=feel&time=day&fight=still', it = await open(link), gear = await buttons(it, 'gear', 'Wooden Sword'), mix = await buttons(it, 'mix'); await it.close();
  const elements = mix.slice(mix.indexOf('None') + 1, mix.indexOf('Surprise me')), kinds = ['imp*4', 'cub*3', 'hive*2', 'totter*3', 'whirl*3', 'bellstilt*2', 'fleecer*2', 'oompaw*2', 'moletain', 'wartlock', 'imp.champion.beefy*2,cub.elite.deadly*2'];
  gear.forEach((name, i) => visit(name, async () => {
    const it = await open(link); await press(it, 'gear', name); await tick0(it); await fights(it, name);
    for (const e of [elements[i % elements.length], elements[(i + 3) % elements.length]]) { await press(it, 'mix', e); await it.tick(900); await fights(it, `${name}, ${e}`, 5, 1); }
    await most(it, name); await it.tick(400); await fights(it, `${name}, sliders at their highest`, 5, 2);
    await gather(it); await it.close();
  }));
  for (const foe of kinds) visit(foe, async () => { const it = await open(`/?test=feel&time=day&fight=${foe}&feel=moonsliver,acorn_shield,fire_pendant,leather_boots`); for (let i = 0; i < 18; i++) { await it.tick(470); await look(it, `${foe} ${i}`); if (i === 9) { await fights(it, foe, 4); } } await gather(it); await it.close(); });
}
for (const boss of ['seamantis', 'bellwether']) visit(boss, async () => { const it = await open(`/?test=${boss}`); for (let i = 0; i < 6; i++) { await it.page.keyboard.press('Escape'); await it.page.mouse.click(640, 400); await it.tick(200); } for (let i = 0; i < 30; i++) { await it.tick(610); await look(it, `${boss} ${i}`); } await gather(it); await it.close(); });
for (const [what, link] of [['farm', 'test=farm'], ['cooking', 'test=cooking'], ['mountain', 'test=mountain'], ['canoe', 'test=canoe'], ['trader', 'test=trader'], ['house', 'test=house'], ['chopping', 'test=craft&about=chopping'], ['mining', 'test=craft&about=mining'], ['heron at dusk', 'world=gear&alone&show=folk&at=59,71&from=560'],
  ...[['start', 56, 63], ['hollow', 424, 560], ['glow', 596, 606], ['birches', 520, 92], ['giants', 92, 520], ['brook', 262, 540], ['flowers', 566, 270], ['puffs', 552, 436], ['shelves', 512, 530]].flatMap(([n, x, z]) => [[`${n} by day`, `alone&world=wide&time=day&at=${x},${z}`], [`${n} at night`, `alone&world=wide&time=night&at=${x},${z}`]])])
  visit(what, async () => { const it = await open(`/?${link}`); for (let i = 0; i < 4; i++) { await it.page.keyboard.press('Escape'); await it.tick(100); } await it.page.mouse.move(700, 330); await it.page.mouse.down(); for (let i = 0; i < 7; i++) { await it.tick(370); await look(it, `${what} ${i}`); } await it.page.mouse.up(); await gather(it); await it.close(); });
async function tick0(it) { await it.tick(700); }

const mine = visits.filter(([name]) => name.toLowerCase().includes(only.toLowerCase())).filter((_, i) => i % of === nth - 1), broken = [];
for (const [name, work] of mine) { const from = Date.now(); let bell; try { await Promise.race([work(), new Promise((_, no) => { bell = setTimeout(() => no(new Error('took longer than 20 minutes')), 1_200_000); })]); } catch (error) { broken.push(`${name}: ${error.message.split('\n')[0]}`); console.log(`BROKE  ${broken.at(-1)}`); } clearTimeout(bell); console.log(`${name}: ${((Date.now() - from) / 1000).toFixed(0)} s`); }
server?.close();

const cuts = [...found.values()].filter(f => f.times > f.solid * 1.5), wrong = [], meant = [];
for (const f of cuts) (MEANT.find(([part, , upTo = 1, when = '']) => (f.name.includes(part) || f.says.includes(part)) && f.share <= upTo && f.at.includes(when)) ? meant : wrong).push(f);
const gone = [...found.values()].filter(f => f.gone > 12 && !MEANT.some(([part, , , when]) => !when && (f.name.includes(part) || f.says.includes(part))));
wrong.sort((a, b) => b.points * b.worst - a.points * a.worst);
const line = f => `${f.name}  (${f.at}, ${f.times} times, ${f.points} points, ${(f.share * 100).toFixed(0)}% of its edge, ${f.worst.toFixed(1)}x too strong)\n    ${f.says.replace(/\s+/g, ' ').slice(0, 150)}`;
writeFileSync(`${out}/found.json`, JSON.stringify([...found.values()]));
writeFileSync(`${out}/index.html`, `<body style="background:#222;color:#fff;font:12px sans-serif;display:flex;flex-wrap:wrap;gap:10px">${wrong.map(f => `<div style="width:300px"><img src="${f.picture}" style="max-width:300px;max-height:240px"><br>${f.name}<br>${f.at}</div>`).join('')}`);
for (const f of wrong) console.log(`CUT OFF  ${line(f)}`);
for (const f of gone) console.log(`VANISHES TOO EARLY  ${f.name}: shows ${f.gone.toFixed(0)} points outside of where the game thinks it is\n    ${f.says.replace(/\s+/g, ' ').slice(0, 150)}`);
console.log(wrong.length || gone.length || broken.length ? `${wrong.length} are cut off, ${gone.length} vanish too early, ${broken.length} visits broke. Pictures: ${out}/index.html` : `Nothing is cut off, among ${seen.size} kinds of things. ${meant.length} end on purpose.`);
process.exit(wrong.length || gone.length || broken.length ? 1 : 0);

// "npm run stirs" looks for enemies, bosses and animals that don't move smoothly: a part that jumps or shakes from one picture to the next, or that comes and goes at once.
// It lets each of them stand, attack, chase, get hit and fall, in 144 pictures a second, and writes down where every one of its parts is in each. People and weapons have "npm run shakes".
// It plays the built game, so run "npm run build" first. docs/guide/moves.md says how to use it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serveBuilt } from './built.mjs';
import { film } from './film.mjs';

const given = process.argv.slice(2), has = name => { const at = given.indexOf(`--${name}`); return at >= 0 && !!given.splice(at, 1); }, take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const KINDS = ['imp', 'cub', 'hive', 'totter', 'whirl', 'bellstilt', 'fleecer', 'oompaw', 'moletain', 'netter', 'thistlurk', 'mender', 'huffball', 'prismhorn', 'barkguard', 'drizzlepot'];
const url = take('url'), out = take('out', '/tmp/stirs'), fps = Number(take('fps', 144)), most = Number(take('lines', 12)), together = Number(take('together', 3)), strips = Number(take('strips', 0)), acts = take('acts')?.split(','), kinds = take('kinds', 'jumps,shakes').split(','), tells = has('seen');
const fights = take('fights', KINDS.join(';')).split(';'), links = take('links')?.split(';'), fine = { jump: Number(take('jump', 0.05)), shake: Number(take('shake', 0.02)), pop: Number(take('pop', 0.08)) }, more = take('with', '');
if (given.length) { console.log('npm run stirs -- [--fights "imp;cub.elite*2;seamantis,only.seamantis.leaps"] [--links "world=gear&show=hogs&at=57.6,62.6&quiet"] [--acts "waits,walks,hits"] [--with over=new] [--fps 60] [--jump 0.05] [--shake 0.02] [--pop 0.08] [--kinds jumps,shakes,appears,vanishes] [--seen] [--strips 3] [--lines 12] [--together 3] [--url address] [--out folder]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const inPage = `${readFileSync(fileURLToPath(new URL('stirs-page.mjs', import.meta.url)), 'utf8').replace('export function', 'function')}\nstirsPage();`;

const TOAD = [...readFileSync(new URL('../src/rules/features/toad.ts', import.meta.url), 'utf8').match(/const ACTS[^=]*= \[(.*?)\]/s)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);
const ACTS = {
  waits: async ({ tick }) => { await tick(9000); },
  walks: async ({ page, tick }) => { for (const keys of ['d', 'ds', 's', 'sa', 'a', 'aw', 'w', 'wd']) { for (const k of keys) await page.keyboard.down(k); await tick(650); for (const k of keys) await page.keyboard.up(k); } await tick(600); },
  // On the Spirit Mount, where somebody has it, such as `--links stage=mount-path --acts rides`.
  rides: async ({ page, tick }) => { await page.keyboard.press('v'); await tick(6000); for (const keys of ['d', 's', 'sa', 'w', 'wd']) { for (const k of keys) await page.keyboard.down(k); await tick(900); if (keys === 's') { await page.keyboard.press('Space'); await tick(900); } for (const k of keys) await page.keyboard.up(k); await tick(300); } await page.keyboard.press('v'); await tick(2500); },
  hits: async ({ page, tick }) => { for (let i = 0; i < 24; i++) { const foe = await page.evaluate(() => window.feelWatch?.foe() ?? null); if (foe) await page.mouse.move(foe.x, foe.y); await page.mouse.down(); await tick(430); await page.mouse.up(); } await tick(1200); },
};
/** A boss stunned or beaten in the middle of whatever it does, each time a little further into it. The world goes on as before, and only the page believes it: what it is told of the boss says so for a while. */
const breaks = does => async ({ page, tick }) => {
  await page.evaluate(toad => {
    const { game } = window.feelWatch.fight, receive = game.receive; if (window.breaks) return; window.breaks = { act: null, at: 0 };
    game.receive = function (m, now) {
      const { act, at } = window.breaks, news = m.t === 'news' ? m.news : null;
      if (act && (news?.t === 'boss' || news?.t === 'toad')) Object.assign(news, { age: (performance.now() - at) / 1000, ...(news.t === 'toad' ? { act: toad[act] } : { act, stunned: act === 'stunned', more: { ...news.more, air: null } }) });
      return receive.call(this, m, now);
    };
  }, { stunned: TOAD.indexOf('dizzy'), beaten: TOAD.indexOf('beaten') });
  await tick(4000);
  for (let i = 0; i < 26; i++) {
    await tick(700 + (i * 370) % 1300); await page.evaluate(act => { window.breaks = { act, at: performance.now() }; }, does);
    await tick(900); await page.evaluate(() => { window.breaks.act = null; });
  }
};
ACTS.stunned = breaks('stunned'); ACTS.beaten = breaks('beaten');
/** These only when they are asked for. */
const ASKED = ['rides', 'stunned', 'beaten'];
/** Plays the same again and takes the pictures around each find, each around whoever did it. */
async function show(name, link, finds) {
  const it = await film(`${base}/?${link}${more && `&${more}`}`, { before: inPage, same: true, warm: 30 }), step = 1000 / fps;
  await it.page.evaluate(s => { window.__film.step = s; }, step);
  const left = finds.sort((a, b) => a.now - b.now).map((f, n) => ({ ...f, n })), now = () => it.page.evaluate(() => performance.now());
  let at = await now();
  const tick = async ms => {
    for (const end = at + ms; at < end - 0.01;) {
      const next = left[0], to = next ? next.now - 4 * step : Infinity;
      if (to > end || to < at - 1) { if (to < at - 1) { left.shift(); continue; } await it.tick(end - at); at = end; continue; }
      if (to > at) { await it.tick(to - at); at = to; }
      left.shift();
      const spot = await it.page.evaluate(f => window.stirs.onScreen(f.x, f.y + 0.8, f.z), next), box = { w: 200, h: 200 };
      const times = Array.from({ length: 8 }, (_, i) => i * step + 0.02), last = times.at(-1);
      await it.strip(`${out}/${name.replace(/\W+/g, '-')}-${next.n}.png`, [{ title: `${next.who} ${next.part} ${next.from}>${next.state}`, box: { x: Math.max(0, spot.x - 100), y: Math.max(0, spot.y - 100), ...box } }], times);
      at += last;
    }
  };
  for (const [act, run] of Object.entries(ACTS)) if (acts ? acts.includes(act) : !ASKED.includes(act)) await run({ ...it, tick });
  await it.close();
}
const server = url ? null : await serveBuilt(), base = url ?? server.url, results = [];
async function play(name, link) {
  const it = await film(`${base}/?${link}${more && `&${more}`}`, { before: inPage, same: true, warm: 30 });
  await it.page.evaluate(step => { window.__film.step = step; }, 1000 / fps);
  for (const [act, run] of Object.entries(ACTS)) {
    if (acts ? !acts.includes(act) : ASKED.includes(act)) continue;
    await it.page.evaluate(() => window.stirs.start());
    await run(it);
    const { found, looked } = await it.page.evaluate(f => window.stirs.end(f), fine);
    results.push({ name, act, found, looked });
  }
  await it.close();
}
const jobs = links ? links.map(l => [l, l]) : fights.map(f => [f, `test=feel&time=day&feel=thorn_sword,-,-,leather_boots&fight=${f}`]), queue = [...jobs];
await Promise.all(Array.from({ length: together }, async () => { for (let job; (job = queue.shift());) { const from = Date.now(); await play(...job).catch(error => { console.log(`BROKE  ${job[0]}: ${error.message.split('\n')[0]}`); process.exitCode = 1; }); console.error(`${job[0]}: ${((Date.now() - from) / 1000).toFixed(0)} s`); } }));
for (const [name] of jobs) {
  const mine = results.filter(r => r.name === name), moments = new Map(), by = new Map(), seen = {};
  for (const { looked } of mine) for (const l of looked) for (const [state, n] of Object.entries(l.states)) seen[`${l.who} ${state}`] = (seen[`${l.who} ${state}`] ?? 0) + n;
  // All parts that jump in the same picture are one find, named after the one that does it most.
  for (const { act, found } of mine) for (const f of found) { if (!kinds.includes(f.kind)) continue; const key = `${act} ${f.id} ${f.kind} ${f.now}`, was = moments.get(key); if (!was) moments.set(key, { ...f, act, parts: 1 }); else { was.parts++; if (f.much > was.much) Object.assign(was, { much: f.much, part: f.part, steps: f.steps }); } }
  for (const f of moments.values()) { const key = `${f.who} ${f.from === f.state ? f.state : `${f.from} > ${f.state}`}: ${f.kind}`, was = by.get(key) ?? { times: 0, much: 0 }; was.times++; if (f.much > was.much) Object.assign(was, { much: f.much, part: f.part, parts: f.parts, act: f.act, now: f.now, steps: f.steps }); by.set(key, was); }
  const worst = [...by].sort((a, b) => b[1].much * Math.sqrt(b[1].times) - a[1].much * Math.sqrt(a[1].times));
  console.log(`\n${name}: ${worst.length ? '' : 'smooth'}`);
  for (const [key, { times, much, part, parts, act, now, steps }] of worst.slice(0, most)) console.log(`  ${key} ${times} times, at most ${much.toFixed(2)} tiles by ${part}, with ${parts - 1} more parts, in "${act}" at ${now.toFixed(0)}${steps ? `   ${steps.join(' ')}` : ''}`);
  if (tells) console.log(`  seen: ${Object.entries(seen).map(([state, n]) => `${state} ${n}`).join(', ')}`);
}
if (strips) await Promise.all(jobs.map(async ([name, link]) => {
  const finds = []; for (const f of results.filter(r => r.name === name).flatMap(r => r.found).filter(f => f.kind === 'jumps' || f.kind === 'shakes').sort((a, b) => b.much - a.much)) if (finds.length < strips && finds.every(g => Math.abs(g.now - f.now) > 250)) finds.push(f);
  if (finds.length) await show(name, link, finds);
}));
writeFileSync(`${out}/found.json`, JSON.stringify(results));
server?.close();
process.exit();

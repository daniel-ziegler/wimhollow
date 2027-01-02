// "npm run shakes" looks for movement that jitters: it plays every weapon, walking, turning, stopping and dashing, and writes down where the body, head, hands, feet, scarf and weapon are in each picture.
// From the pictures before, it works out where each part should be next. A part that is far from there for one picture has jumped, and one that turns back and forth within a few pictures shakes.
// It plays the built game, so run "npm run build" first. docs/guide/moves.md says how to use it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { serveBuilt } from './built.mjs';
import { film } from './film.mjs';

const given = process.argv.slice(2), has = name => { const at = given.indexOf(`--${name}`); return at >= 0 && !!given.splice(at, 1); }, take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const url = take('url'), out = take('out', '/tmp/shakes'), most = Number(take('lines', 6)), fps = Number(take('fps', 60)), strict = has('strict'), again = has('again');
const ALL = ['thorn_sword', 'harvest_sickle', 'moonsliver', 'greatsword', 'frostfang', 'acorn_maul', 'bellringer', 'edelweiss_spear', 'storm_staff', 'bloom_staff', 'cloud_staff', 'moonwood_lantern', 'willow_bow', 'ramhorn_bow', 'acorn_shield', 'nightglass_shield', 'silver_shield', 'nightglass_halberd', 'emberwood_crossbow', 'emberwood_greatbow'];
const weapons = take('weapons', ALL.join(',')).split(','), acts = take('acts')?.split(','), more = take('with', '');
if (given.length) { console.log('npm run shakes -- [--weapons moonsliver,willow_bow] [--acts "swings,walking"] [--with over=new] [--lines 6] [--fps 144] [--strict] [--again] [--url address] [--out folder]'); process.exit(2); }
mkdirSync(out, { recursive: true });

/** What a part may do before it counts, in the figure's own units. It is 42 tall. jump: how far from where it should be. shake: how far back and forth. */
const FINE = { jump: 2.2, shake: 0.35 };
/** So many pictures at most between two turns, or it's a movement and no shaking. */
const SOON = Math.round(5 * fps / 60);
const SCARF = { jump: 3, shake: 0.7 };

/** Everything that a part does too suddenly. */
function sudden(part, way, pace) {
  const { jump, shake } = part.startsWith('scarf') ? SCARF : FINE, found = [], step = way.slice(1).map((p, i) => p.map((v, k) => v - way[i][k])), long = step.map(s => Math.hypot(...s)), even = long.map((v, i) => v / pace[i + 1]);
  for (let i = 1; i < step.length - 1; i++) {
    // One picture alone moves much further than the ones around it. A fast swing speeds up over a few of them.
    const past = Math.min(...[long, even].map(l => l[i] - 1.5 * Math.max(l[i - 1], l[i + 1])));
    if (past > jump) found.push({ kind: 'jumps', at: i + 1, much: past });
  }
  // It turns around, and around again soon after. The smallest of the three ways, before, between and after, is how much it shakes: a quick wind-up before a blow is long in only one of them.
  const turns = [], far = (a, b) => Math.hypot(...way[a].map((v, k) => v - way[b][k]));
  for (let i = 1; i < step.length; i++) if (long[i] > 0.05 && long[i - 1] > 0.05 && step[i].reduce((sum, v, k) => sum + v * step[i - 1][k], 0) / (long[i] * long[i - 1]) < -0.3) turns.push(i);
  turns.forEach((i, n) => {
    const next = turns[n + 1]; if (next === undefined || next - i > SOON) return;
    const much = Math.min(far(i, Math.max(turns[n - 1] ?? 0, i - SOON)), far(i, next), far(next, Math.min(turns[n + 2] ?? way.length - 1, next + SOON)));
    if (much > shake) found.push({ kind: 'shakes', at: next, much });
  });
  return found;
}

const server = url || again ? null : await serveBuilt(), base = url ?? server?.url;
const at = p => ({ x: p.x ?? p[0], y: p.y ?? p[1] });
/** Swings, lets something happen in the middle of it, and waits until all of it is over. */
async function into(it, what, rests = 1100) { for (let i = 0; i < 9; i++) { await it.page.mouse.down(); await it.tick(40 + i * 65 + (i % 3) * 420); await it.page.mouse.up(); await what(it, i); await it.tick(rests); } }
/** Draws them hurt from one side, as if an enemy had hit. */
const hurt = (page, i) => page.evaluate(i => { const { fight } = window.feelWatch, at = performance.now(); fight.hurts.set(fight.game.you, { at, dir: i * 1.3 }); fight.ownHurt = { at, dir: i * 1.3, much: 1, again: false, around: false }; }, i);
/** Changes to another weapon, or back to the one that is tried. */
const wears = (page, back) => page.evaluate(back => { const was = window.__weapon ??= window.feelWatch.fight.weapon, item = back ? was : was === 'moonsliver' ? 'willow_bow' : 'moonsliver'; dispatchEvent(new CustomEvent('quick-gear', { detail: { item }, cancelable: true })); }, back);
/** What breaks something else off takes long, so only when it is asked for. */
const ASKED = / in a (swing|right click|dash)$/;
const ACTS = {
  resting: async ({ page, tick }) => {
    // First with the weapon on the back, then in the hand after a blow, and until it is on the back again.
    for (const click of [false, true]) {
      if (click) { await page.mouse.down(); await tick(40); await page.mouse.up(); await tick(1500); }
      await page.keyboard.down('d'); await tick(500); await page.keyboard.up('d'); await tick(click ? 2500 : 400);
    }
  },
  swings: async ({ page, tick }) => { await page.mouse.down(); await tick(5200); await page.mouse.up(); await tick(900); },
  'slow clicks': async ({ page, tick }) => { for (let i = 0; i < 5; i++) { await page.mouse.down(); await tick(60); await page.mouse.up(); await tick(760); } },
  'right click': async ({ page, tick }) => { for (const hold of [60, 900]) { await page.mouse.down({ button: 'right' }); await tick(hold); await page.mouse.up({ button: 'right' }); await tick(1300); } },
  walking: async ({ page, tick }) => { for (const key of ['d', 'a', 'd']) { await page.keyboard.down(key); await tick(900); await page.keyboard.up(key); } await tick(700); },
  turning: async ({ page, tick }, me) => { for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 4; await page.mouse.move(me.x + Math.cos(a) * 180, me.y + Math.sin(a) * 180); await tick(1000 / 60); } await tick(500); },
  'swings while turning': async ({ page, tick }, me) => { await page.mouse.down(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 4; await page.mouse.move(me.x + Math.cos(a) * 180, me.y + Math.sin(a) * 180); await tick(50); } await page.mouse.up(); await tick(700); },
  dashing: async ({ page, tick }) => { for (const key of ['d', 'a']) { await page.keyboard.down(key); await tick(250); await page.keyboard.press('Space'); await tick(700); await page.keyboard.up(key); await tick(400); } },
  'swings while walking': async ({ page, tick }) => { await page.mouse.down(); for (const key of ['d', 'a']) { await page.keyboard.down(key); await tick(1300); await page.keyboard.up(key); } await page.mouse.up(); await tick(700); },
  'middle click': async ({ page, tick }) => { for (const hold of [60, 900]) { await page.mouse.down({ button: 'middle' }); await tick(hold); await page.mouse.up({ button: 'middle' }); await tick(1300); } },
  'right click while walking': async ({ page, tick }) => { for (const key of ['d', 'a']) { await page.keyboard.down(key); await tick(300); await page.mouse.down({ button: 'right' }); await tick(500); await page.mouse.up({ button: 'right' }); await tick(900); await page.keyboard.up(key); } await tick(500); },
  'dash into swings': async ({ page, tick }) => { for (const [key, wait] of [['d', 100], ['a', 260]]) { await page.keyboard.down(key); await tick(200); await page.keyboard.press('Space'); await tick(wait); await page.mouse.down(); await tick(900); await page.keyboard.press('Space'); await tick(900); await page.mouse.up(); await page.keyboard.up(key); await tick(1200); } },
  'dash into right click': async ({ page, tick }) => { await page.keyboard.down('d'); await tick(200); await page.keyboard.press('Space'); await tick(150); await page.mouse.down({ button: 'right' }); await tick(200); await page.mouse.up({ button: 'right' }); await tick(1000); await page.keyboard.up('d'); await tick(600); },
  // What comes into the middle of a swing, each time a little later in it.
  'dash in a swing': async it => { await into(it, async ({ page, tick }, i) => { const key = i % 2 ? 'a' : 'd'; await page.keyboard.down(key); await page.keyboard.press('Space'); await tick(300); await page.keyboard.up(key); }); },
  'right click in a swing': async it => { await into(it, async ({ page, tick }) => { await page.mouse.down({ button: 'right' }); await tick(60); await page.mouse.up({ button: 'right' }); }, 1900); },
  'swing in a right click': async ({ page, tick }) => { for (let i = 0; i < 8; i++) { await page.mouse.down({ button: 'right' }); await tick(40 + i * 75); await page.mouse.up({ button: 'right' }); await page.mouse.down(); await tick(500); await page.mouse.up(); await tick(1900); } },
  'dash in a right click': async ({ page, tick }) => { for (let i = 0; i < 8; i++) { const key = i % 2 ? 'a' : 'd'; await page.mouse.down({ button: 'right' }); await tick(40 + i * 75); await page.mouse.up({ button: 'right' }); await page.keyboard.down(key); await page.keyboard.press('Space'); await tick(400); await page.keyboard.up(key); await tick(1900); } },
  'pendant in a swing': async it => { await into(it, async ({ page }) => { await page.keyboard.press('Shift'); }, 1500); },
  'another weapon in a swing': async it => { await into(it, async ({ page, tick }, i) => { await wears(page, i % 2); await tick(500); }, 900); },
  'another weapon in a right click': async ({ page, tick }) => { for (let i = 0; i < 6; i++) { await page.mouse.down({ button: 'right' }); await tick(60 + i * 90); await page.mouse.up({ button: 'right' }); await wears(page, i % 2); await tick(1800); } },
  'hurt twice': async ({ page, tick }) => { for (let i = 0; i < 8; i++) { await hurt(page, i); await tick(60 + i * 45); await hurt(page, i + 1); await tick(900); } },
  'swings while walking all ways': async ({ page, tick }) => { await page.mouse.down(); for (const key of ['d', 's', 'a', 'w']) { await page.keyboard.down(key); await tick(1100); await page.keyboard.up(key); } await page.mouse.up(); await tick(700); },
  'hurt in a swing': async it => { await into(it, ({ page }, i) => hurt(page, i)); },
  'hurt in a right click': async ({ page, tick }) => { for (let i = 0; i < 8; i++) { await page.mouse.down({ button: 'right' }); await tick(40 + i * 75); await page.mouse.up({ button: 'right' }); await hurt(page, i); await tick(1900); } },
  'hurt in a dash': async ({ page, tick }) => { for (let i = 0; i < 6; i++) { const key = i % 2 ? 'a' : 'd'; await page.keyboard.down(key); await tick(100); await page.keyboard.press('Space'); await tick(30 + i * 50); await hurt(page, i); await tick(400); await page.keyboard.up(key); await tick(900); } },
  // Each blow goes another eighth of the way round.
  'all around': async ({ page, tick }, me) => { await page.mouse.down(); for (let i = 0; i < 16; i++) { const a = i / 8 * Math.PI * 2; await page.mouse.move(me.x + Math.cos(a) * 180, me.y + Math.sin(a) * 180); await tick(420); } await page.mouse.up(); await tick(900); },
};
const found = [], sunk = [], hits = [], coats = [];
/** What goes further into the ground than this is seen, in the figure's own units. */
const DEEP = 0.3;
function note(weapon, act, all) {
  // While a hit holds the picture nobody moves. Those pictures are left out, or whatever went on as fast as before would count as a jump.
  const seen = all.filter((s, i) => !i || (s.blow === undefined || s.blow !== all[i - 1].blow) && Object.keys(s.at).some(part => part !== 'body' && s.at[part].some((v, k) => Math.abs(v - (all[i - 1].at[part]?.[k] ?? v)) > 1e-6)));
  // And where it holds the picture only for a part of one, or a blow is quicker, a step counts for how much of the blow went by in it.
  const pace = seen.map((s, i) => (s.blow === undefined || !(s.blow > (seen[i - 1]?.blow ?? Infinity)) ? 1 : Math.max(0.15, (s.blow - seen[i - 1].blow) / (s.seconds * 1000))));
  const time = []; seen.reduce((sum, s, i) => (time[i] = sum + s.seconds * 1000), 0);
  const deep = seen.map(s => -(s.at.lowest?.[1] ?? 0)), worst = deep.reduce((most, v, i) => (v > deep[most] ? i : most), 0);
  if (deep[worst] > DEEP) sunk.push({ weapon, act, much: deep[worst], ms: Math.round(time[worst]), long: Math.round(seen.reduce((sum, s, i) => sum + (deep[i] > DEEP ? s.seconds * 1000 : 0), 0)) });
  // How far a bow is from the face and the clothes, which is there only while someone draws it.
  const near = seen.map(s => s.at.face?.[1] ?? Infinity), nearest = near.reduce((least, v, i) => (v < near[least] ? i : least), 0);
  if (near[nearest] < 0) hits.push({ weapon, act, much: -near[nearest], ms: Math.round(time[nearest]), long: Math.round(seen.reduce((sum, s, i) => sum + (near[i] < 0 ? s.seconds * 1000 : 0), 0)) });
  const off = seen.map(s => s.at.robe?.[0] ?? Infinity), closest = off.reduce((least, v, i) => (v < off[least] ? i : least), 0);
  if (off[closest] < -DEEP) coats.push({ weapon, act, much: -off[closest], ms: Math.round(time[closest]), long: Math.round(seen.reduce((sum, s, i) => sum + (off[i] < -DEEP ? s.seconds * 1000 : 0), 0)) });
  for (const part of Object.keys(seen[0]?.at ?? {}).filter(part => part !== 'lowest' && part !== 'face' && part !== 'robe' && part !== 'through' && part !== 'reach')) for (const s of sudden(part, seen.map(s => s.at[part] ?? seen[0].at[part]), pace)) found.push({ weapon, act, part, kind: s.kind, much: s.much, ms: Math.round(time[s.at]) });
}
async function play(weapon) {
  const it = await film(`${base}/?test=feel&feel=${weapon},-,yellow_pendant,leather_boots&fight=still${more && `&${more}`}`), { page, tick } = it;
  await page.evaluate(step => { window.__film.step = step; }, 1000 / fps);
  await tick(1500);
  const me = at(await page.evaluate(() => window.feelWatch.me()));
  for (const [name, act] of Object.entries(ACTS)) {
    if (acts ? !acts.includes(name) : ASKED.test(name)) continue;
    await page.mouse.move(me.x + 200, me.y + 10); await tick(600);
    await page.evaluate(() => { const { limbs } = window.feelWatch; limbs.seen.length = 0; limbs.on = true; });
    await act(it, me);
    const seen = await page.evaluate(() => { const { limbs } = window.feelWatch; limbs.on = false; return limbs.seen; });
    writeFileSync(`${out}/${weapon}-${name.replaceAll(' ', '-')}.json`, JSON.stringify(seen));
    note(weapon, name, seen);
  }
  await it.close();
}
if (again) for (const weapon of weapons) for (const name of Object.keys(ACTS)) { if (acts ? !acts.includes(name) : ASKED.test(name)) continue; note(weapon, name, JSON.parse(readFileSync(`${out}/${weapon}-${name.replaceAll(' ', '-')}.json`))); }
const queue = again ? [] : [...weapons]; await Promise.all([0, 1, 2].map(async () => { for (let w; (w = queue.shift());) await play(w).catch(error => { console.log(`BROKE  ${w}: ${error.message.split('\n')[0]}`); process.exitCode = 1; }); }));
server?.close();
for (const weapon of weapons) {
  const by = new Map();
  for (const l of found.filter(l => l.weapon === weapon)) { const key = `${l.act}, ${l.part} ${l.kind}`, was = by.get(key); by.set(key, { times: (was?.times ?? 0) + 1, much: Math.max(was?.much ?? 0, l.much), ms: was && was.much >= l.much ? was.ms : l.ms }); }
  const worst = [...by].sort((a, b) => b[1].much * Math.sqrt(b[1].times) - a[1].much * Math.sqrt(a[1].times));
  console.log(`${weapon === '-' ? 'empty hands' : weapon}: ${worst.length ? '' : 'smooth'}`);
  for (const [key, { times, much, ms }] of worst.slice(0, most)) console.log(`  ${key} ${times} times, at most ${much.toFixed(1)} at ${ms} ms`);
  for (const { act, much, ms, long } of sunk.filter(s => s.weapon === weapon)) console.log(`  ${act}, IN THE GROUND for ${long} ms, at most ${much.toFixed(1)} deep at ${ms} ms`);
  for (const { act, much, ms, long } of hits.filter(s => s.weapon === weapon)) console.log(`  ${act}, IN THE FACE for ${long} ms, at most ${much.toFixed(1)} deep at ${ms} ms`);
  for (const { act, much, ms, long } of coats.filter(s => s.weapon === weapon)) console.log(`  ${act}, IN THE COAT for ${long} ms, at most ${much.toFixed(1)} deep at ${ms} ms`);
}
if (strict && (found.length || sunk.length || hits.length || coats.length)) process.exitCode = 1;
process.exit();

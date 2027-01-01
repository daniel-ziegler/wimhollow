// "npm run holds" checks that a button that is held goes on by itself: it holds the left or the right button in the combat field, interrupts that in every way there is, and looks how soon the next attack comes.
// It also stops each weapon on its way between the back and the hand, where none may stay.
// It plays the built game, so run "npm run build" first.
import { serveBuilt } from './built.mjs';
import { film } from './film.mjs';

const given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const url = take('url'), only = take('only')?.split(','), log = given.includes('--log');
const ALL = ['thorn_sword', 'harvest_sickle', 'moonsliver', 'greatsword', 'frostfang', 'acorn_maul', 'bellringer', 'edelweiss_spear', 'storm_staff', 'bloom_staff', 'cloud_staff', 'moonwood_lantern', 'willow_bow', 'ramhorn_bow', 'acorn_shield', 'nightglass_shield', 'silver_shield', 'nightglass_halberd', 'emberwood_crossbow', 'emberwood_greatbow'], FEW = ['bloom_staff', 'cloud_staff', 'moonsliver', 'willow_bow'];
/** How long after an interruption the next attack may begin at most, in milliseconds. A few pictures, because everything goes by those. */
const SOON = 90;
/** The two pairs of the Silver Shield have a long pause between them. */
const AWAY = 900;

const server = url ? null : await serveBuilt(), base = url ?? server.url;
let bad = 0;
const says = (name, wrong) => { if (wrong) { bad++; process.exitCode = 1; } if (wrong || log) console.log(`${wrong ? 'WRONG' : 'fine '}  ${name}${wrong ? `: ${wrong}` : ''}`); };

async function open(weapon, touch = false) {
  const it = await film(`${base}/?test=feel&feel=${weapon},-,yellow_pendant,leather_boots&fight=still`, { warm: 10, size: { width: 900, height: 640 } }), { page, tick } = it;
  // Every swing that begins, every hit, and whether a beam or a charge is on, and whether the shield is away, by the clock of the page.
  await page.evaluate(() => {
    const { fight, dash } = window.feelWatch, seen = window.seen = { swings: [], hits: [], over: 0, now: 0, beam: false, charging: false, away: false }, me = fight.game.you;
    let last = null, was = false;
    const look = () => {
      const swing = fight.swings.get(me) ?? null, now = performance.now();
      if (swing !== last) { last = swing; if (swing) seen.swings.push({ at: now, move: swing.move }); }
      for (const harm of fight.harmed) if (harm.by === me) seen.hits.push(now);
      if (was && !dash.active) seen.over = now;
      was = dash.active;
      Object.assign(seen, { now, beam: !!fight.beam, charging: fight.charging.has(me), away: fight.isAway(me) });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await tick(1200);
  if (!touch) await page.mouse.move(560, 240);
  await tick(200);
  const seen = () => page.evaluate(() => window.seen), point = (id, type, pointerId) => page.evaluate(([id, type, pointerId]) => document.getElementById(id).dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', bubbles: true, cancelable: true, button: 0 })), [id, type, pointerId]);
  return { ...it, seen, point };
}
/** Whether an attack began right after this moment. A beam also has to be on, and to hurt soon. from: attacks count from here on, for a dash is the wind-up of the next one. */
async function goesOn({ seen, tick }, weapon, over, from = over) {
  await tick(weapon === 'silver_shield' ? AWAY : 500);
  const { swings, hits, beam } = await seen(), next = swings.find(s => s.at >= from), late = weapon === 'silver_shield' ? AWAY : SOON;
  if (!next) return 'no attack came';
  if (next.at - over > late) return `the next attack came ${Math.round(next.at - over)} ms later`;
  return weapon === 'bloom_staff' && (!beam || !hits.some(at => at > over)) ? 'its beam was off' : null;
}

/** What someone does while the left button is held. It returns when that was over, and from when on attacks count. */
const LEFT = {
  dash: async ({ page, tick, seen }) => { const { now } = await seen(); await page.keyboard.press('Space'); await tick(250); const { over } = await seen(); return [over, now + 1]; },
  'right click': async ({ page, tick }) => { await page.mouse.down({ button: 'right' }); await tick(60); await page.mouse.up({ button: 'right' }); },
  Shift: async ({ page }) => { await page.keyboard.press('ShiftLeft'); },
  hurt: async ({ page }) => { await page.evaluate(() => { const { fight } = window.feelWatch; fight.receive({ bit: fight.game.you, health: 50, dir: 0 }, performance.now()); }); },
  map: async ({ page, tick }) => { await page.keyboard.press('m'); await tick(400); await page.keyboard.press('m'); },
  menu: async ({ page, tick }) => { await page.keyboard.press('Escape'); await tick(400); await page.keyboard.press('Escape'); },
};
/** Weapons whose right button does something for as long as it is held. */
const RIGHT = ['storm_staff', 'edelweiss_spear', 'bellringer', 'willow_bow'];

const cases = [];
for (const weapon of ALL) for (const [name, does] of Object.entries(LEFT)) if (['dash', 'right click'].includes(name) || FEW.includes(weapon)) cases.push([weapon, `${weapon}, left held, ${name}`, async it => {
  const { page, tick, seen } = it;
  await page.mouse.down(); await tick(1300);
  const [over, from] = await does(it) ?? [];
  if (over !== undefined) return goesOn(it, weapon, over, from);
  // Whatever is under way may end first, and then the next one has to follow at once. No swing is longer than this.
  const { now } = await seen(); await tick(2600);
  const { swings } = await seen(), after = swings.filter(s => s.at > now);
  return after.length ? null : 'no attack came';
}]);
for (const weapon of ALL) cases.push([weapon, `${weapon}, left let go in a dash`, async ({ page, tick, seen }) => {
  await page.mouse.down(); await tick(1300); await page.keyboard.press('Space'); await tick(17); await page.mouse.up(); await tick(300);
  const { now } = await seen(); await tick(2500);
  return (await seen()).swings.some(s => s.at > now) ? 'it went on attacking' : null;
}]);
for (const weapon of FEW) cases.push([weapon, `${weapon}, finger held, dash`, async it => {
  const { tick, seen, point } = it;
  await point('punch', 'pointerdown', 5); await tick(1300);
  const { now } = await seen(); await point('dash', 'pointerdown', 6); await tick(60); await point('dash', 'pointerup', 6); await tick(190);
  const wrong = await goesOn(it, weapon, (await seen()).over, now + 1);
  await point('punch', 'pointerup', 5); await tick(2000); const { now: later } = await seen(); await tick(2200);
  return wrong ?? ((await seen()).swings.some(s => s.at > later) ? 'it went on after the finger was up' : null);
}, true]);
for (const weapon of RIGHT) for (const by of ['dash', 'map']) cases.push([weapon, `${weapon}, right held, ${by}`, async ({ page, tick, seen }) => {
  const on = async () => (await seen()).charging;
  await page.mouse.down({ button: 'right' }); await tick(500);
  if (!await on()) return 'it never began';
  if (by === 'dash') { await page.keyboard.press('Space'); await tick(300); } else {
    await page.keyboard.press('m'); await tick(400); if (await on()) return 'it went on behind the map'; await page.keyboard.press('m'); await tick(100);
  }
  if (!await on()) return 'it did not go on';
  await tick(500); const { now } = await seen(); await page.mouse.up({ button: 'right' }); await tick(400);
  if (await on()) return 'it stayed on after letting go';
  return (await seen()).swings.some(s => s.at >= now) ? null : 'letting go did nothing';
}]);
cases.push(['storm_staff', 'storm_staff, right let go behind the map', async ({ page, tick, seen }) => {
  await page.mouse.down({ button: 'right' }); await tick(500); await page.keyboard.press('m'); await tick(100); const { now } = await seen(); await page.mouse.up({ button: 'right' }); await tick(200); await page.keyboard.press('m'); await tick(600);
  const { swings, charging } = await seen(); return charging || swings.some(s => s.at > now) ? 'it went off half charged' : null;
}]);

// Whatever stops a weapon on its way between the back and the hand, it never stays halfway over the shoulder.
for (const weapon of ALL) cases.push([weapon, `${weapon}, stopped halfway to the hand or the back`, async ({ page, tick }) => {
  const drawn = () => page.evaluate(() => { const { game } = window.feelWatch.fight; return game.people.get(game.you).drawn; }), wrong = async why => { const much = await drawn(); return much > 0 && much < 1 ? `${why} left it at ${much.toFixed(2)}` : null; };
  // The lab gives so much that the bag can be full, so something makes room for the branch first. It can then be in any slot.
  await page.evaluate(() => { const { game } = window.feelWatch.fight, ask = (feature, ask) => game.send({ t: 'ask', feature, ask }); const spare = game.bar.find(item => item && item.endsWith('shield')); if (spare) ask('bag', { drop: spare, count: 1 }); ask('testing', { give: 'branch' }); }); await tick(300);
  const slot = await page.evaluate(() => window.feelWatch.fight.game.bar.indexOf('branch') + 1); if (!slot) return 'there was no branch in the bar';
  const takes = () => page.keyboard.press(`${slot}`), hand = () => page.evaluate(() => { const { game } = window.feelWatch.fight; return game.people.get(game.you).hand; });
  // They take something from the bar in hand, and begin and break off an attack.
  await takes(); await tick(1000); if (await hand() !== 'branch') return 'the branch did not come into the hand'; if (await drawn()) return 'it did not go on the back for what they took in hand';
  await page.mouse.down(); await tick(50); await page.mouse.up(); await page.keyboard.press('Space'); await tick(1200);
  const cut = await wrong('a dash'); if (cut) return cut;
  // They put it away again before the weapon is on the back.
  await tick(4000); await page.mouse.down(); await tick(300); await page.mouse.up(); await tick(1000); if (await drawn() < 1) return weapon.endsWith('bow') ? null : 'it was not in the hand after an attack';
  await takes(); await tick(200); if (!await wrong('')) return 'it was not on its way to the back'; await takes(); await tick(600);
  return wrong('what they put back in the bar');
}]);

const queue = cases.filter(([weapon]) => !only || only.includes(weapon)), many = queue.length;
await Promise.all([0, 1, 2].map(async () => { for (let next; (next = queue.shift());) { const [weapon, name, run, touch] = next, it = await open(weapon, touch); try { says(name, await run(it)); } catch (error) { says(name, error.message.split('\n')[0]); } await it.close(); } }));
server?.close();
console.log(bad ? `${bad} of ${many} are wrong.` : `All ${many} go on as they should.`);
process.exit();

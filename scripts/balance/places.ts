// "npm run balance:places": computer players go through each camp that has land of its own (rules/camps-land.ts), alone and with others, and say whether it can be finished, how long it takes and how much of their health it costs.
// ONLY=watch,quiet looks at some, RUNS says how often, PEOPLE=1,2 for how many, GEARS="level 4,level 7" with what, and SAY=1 tells what happens on the way. They are worse than people at anything but walking and hitting, so compare camps with each other.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { isIn, outOf, type Mark } from '../../src/rules/features/bosses/marks';
import { healthOf, impsIn, isDown, WEAPONS } from '../../src/rules/features/combat';
import { stagesOf } from '../../src/rules/features/camp-grounds';
import { kindOf } from '../../src/rules/features/kinds';
import { SPIRIT } from '../../src/rules/spirit';
import { CAMP_SITES, localTo, onSite } from '../../src/rules/camps-land';
import { GROUNDS, type At, type GameIsle } from '../../src/rules/isles-land';
import { LANDS, WORLDS } from '../../src/rules/lands';
import type { Land } from '../../src/rules/land';
import { levelThere } from '../../src/rules/hard-places';
import { World } from '../../src/rules/world';
import { paceNow } from '../../src/rules/features/paces';
import { sewnBoard } from '../../src/rules/features/feel-try';
import { GEAR, mean, quiet, random } from './camp-fight';
import { equip } from './fight';
import { restAsLater } from './resting';

restAsLater();

SPIRIT.on = true;
type Goal = { go: At } | { hit: string; at: At } | { open: At } | /** Stays there until a chest has come up. */ { hold: At } | { clear: true };
const PLANS: { readonly [I in GameIsle]: readonly Goal[] } = {
  drill: [{ go: [-3, -28] }, { go: [4, -20] }, { clear: true }, { go: [2, -11] }, { go: [-2, -6.6] }, { clear: true }, { go: [-1, 3] }, { go: [1, 8] }, { go: [0, 13] }, { clear: true }, { open: [3.6, 23.4] }],
  tower: [{ go: [0, -23] }, { go: [0, -17] }, { go: [-7, -9] }, { go: [-3.4, -1] }, { go: [0, 5] }, { clear: true }, { open: [0, 25] }],
  band: [{ go: [2, -14] }, { go: [1, -8] }, { clear: true }, { open: [-3.6, 11] }],
  flock: [{ go: [19, -17] }, { go: [13, -16] }, { clear: true }, { open: [-8, 8.4] }],
  pass: [{ go: [-26, -2] }, { go: [-12, 0] }, { clear: true }, { open: [31, 13.6] }],
  quarry: [{ go: [-20, -5] }, { go: [-13, -2] }, { clear: true }, { open: [6.4, 9.8] }],
  puffball: [{ go: [0, -23] }],
  // With more care than here, trial.ts plays it (PLACE=world, WORLD_PLANS).
  frozen: [{ go: [14, -16.4] }, { go: [10, -13] }, { clear: true }, { hit: 'icemole', at: [-5, -14] }, { clear: true }, { hit: 'icewolf', at: [8, 0] }, { clear: true }, { hit: 'icebark', at: [8, 11] }, { clear: true }, { hit: 'icehorn', at: [-13, 10] }, { clear: true }, { hit: 'icelarge', at: [-5, 9] }, { clear: true }, { open: [-1.4, 10.6] }],
  barracks: [{ go: [0, -36] }, { go: [0, -30] }, { go: [-13, -20] }, { hit: 'drum', at: [-20.4, -10] }, { go: [-19, -12] }, { go: [0, -30] }, { go: [13, -20] }, { hit: 'drum', at: [20.4, -10] }, { go: [19, -12] }, { go: [8, 0] }, { clear: true }, { open: [3.4, 7.4] }],
  larder: [{ go: [0, -36] }, { go: [0, -30] }, { go: [-19, -13] }, { go: [0, -6] }, { go: [19, 0] }, { clear: true }, { go: [13, -2.6] }, { go: [11, 5] }, { go: [5, 8.4] }, { open: [3.6, 8.8] }],
  supper: [{ go: [0, -8] }, { go: [0, -1.6] }, { clear: true }, { open: [3.4, 3.4] }],
  pier: [{ go: [0.8, -12.6] }, { go: [3.4, -6.6] }, { go: [3.6, -2.2] }, { go: [3, 3.4] }, { clear: true }, { open: [1.6, 6.4] }],
  ring: [{ go: [0, -8] }, { clear: true }, { open: [1.6, 7.4] }],
  lair: [{ go: [0, -12] }, { go: [0, -6] }, { go: [-3.4, -3] }, { go: [-3.4, 3] }, { clear: true }, { open: [2.4, 9.2] }],
  town: [{ go: [-20, -45] }, { go: [-20, -29] }, { go: [-25, -21] }, { go: [-24.6, -9] }, { go: [0, -10] }, { go: [24, -9] }, { go: [25, -19] }, { go: [24.4, -9] }, { go: [24, 5] }, { go: [12, 9] }, { go: [0, 7.6] }, { go: [-12, 9] }, { go: [-22, 8] }, { go: [-10, 10] }, { go: [0, 11] }, { go: [0, 24] }, { clear: true }, { open: [2.6, 35] }],
  watch: [{ go: [-6, -31.6] }, { go: [-6, -23.4] }, { go: [0, -12] }, { go: [-3, -9] }, { go: [4.8, -6] }, { go: [4.8, 2] }, { go: [1, 4.6] }, { go: [-5.8, 2.6] }, { go: [-4.8, 12.4] }, { go: [0, 14] }, { clear: true }, { open: [0, 17.4] }],
  lamps: [{ go: [0, -10] }, { go: [-15, -13] }, { go: [-16.4, -5] }, { hit: 'stonered', at: [-18.8, 1.4] }, { go: [-16, -1] }, { go: [-15, 4] }, { go: [-13.6, 13] }, { hit: 'stoneteal', at: [-14.4, 17.6] }, { go: [-11, 12] }, { go: [-6, 9.6] }, { go: [8, 5] }, { go: [17, -3] }, { go: [20, -8] }, { hit: 'stonegold', at: [21.6, -4.4] }, { go: [17, -3] }, { go: [8, 5] }, { go: [0, 7] }, { clear: true }, { open: [0, 10] }],
  quiet: [{ go: [0, -12] }, { clear: true }, { open: [0, -4] }],
  harbour: [{ go: [0.6, -18.4] }, { go: [5, -10.4] }, { go: [8, -5.6] }, { go: [-4, -3.8] }, { go: [-9, -0.7] }, { go: [-7.6, 4] }, { go: [-5, 12] }, { go: [2, 13.6] }, { go: [8, 14.9] }, { go: [13.6, 14.6] }, { clear: true }, { open: [14, 17.4] }],
  terraces: [{ go: [3, -16] }, { go: [2, -13] }, { go: [-2.6, -11] }, { go: [-2.8, -7] }, { go: [-7, -3.6] }, { go: [1.4, -2] }, { go: [2, 2.4] }, { go: [6, 5] }, { go: [1, 7] }, { go: [0.6, 11.4] }, { go: [-1, 17] }, { clear: true }, { open: [1.8, 20.6] }],
  den: [{ go: [0, -14] }, { go: [4.4, -10] }, { go: [-4.4, -10] }, { go: [-7, -2] }, { go: [-8.6, 2] }, { go: [-5, 8.4] }, { go: [5, 8.4] }, { go: [8.8, 3] }, { go: [5, 8.4] }, { go: [0, 9.4] }, { go: [0, 15] }, { clear: true }, { open: [2.6, 19.4] }],
  beds: [{ go: [2, -16] }, { go: [6.4, -6.4] }, { go: [-6, 1] }, { go: [-8.6, 8.4] }, { go: [6, 12.6] }, { go: [-4, 19.6] }, { clear: true }, { open: [2.6, 21.4] }],
  shields: [{ go: [0, -13] }, { clear: true }, { open: [0, 12.8] }],
  well: [{ go: [0, -8] }, { clear: true }, { hold: [0, 0] }, { clear: true }, { open: [0, -2.6] }],
  brothers: [{ go: [0, -12] }, { clear: true }, { open: [0, 16.4] }], twins: [{ go: [0, -12] }, { clear: true }, { open: [0, 16.4] }],
  court: [{ go: [0, -13.4] }, { go: [0, -6] }, { go: [0, -1] }, { go: [-14, 3.4] }, { go: [0, 0] }, { go: [14, 3.4] }, { go: [0, 6] }, { go: [0, 15] }, { clear: true }, { open: [2.6, 20] }],
};
/** The next step of the shortest way on a grid of half tiles, or null when there is none. */
function wayTo(land: Land, from: { x: number; z: number }, to: { x: number; z: number }, near: number, /** Tiles. Narrow places only show on a finer grid, which takes longer. */ step = 0.5): { x: number; z: number } | null {
  const key = (i: number, j: number) => (i + 5000) * 10_000 + j + 5000, si = Math.round(from.x / step), sj = Math.round(from.z / step), back = new Map<number, number>([[key(si, sj), -1]]), queue = [[si, sj]];
  // Tight against a fence the nearest spot can be a closed one, so any open one close by will do.
  for (let i = si - 3; i <= si + 3; i++) for (let j = sj - 3; j <= sj + 3; j++) if (Math.hypot(i * step - from.x, j * step - from.z) < 1.3 && land.canWalk(i * step, j * step) && !back.has(key(i, j))) { back.set(key(i, j), -1); queue.push([i, j]); }
  for (let head = 0; head < queue.length && head < 45_000 / step; head++) {
    const [i, j] = queue[head]!;
    if (Math.hypot(i! * step - to.x, j! * step - to.z) < near) { let at = key(i!, j!); const path = [at]; while (back.get(at) !== -1) path.push(at = back.get(at)!); const first = path[path.length - 1]!, begin = Math.hypot((Math.floor(first / 10_000) - 5000) * step - from.x, (first % 10_000 - 5000) * step - from.z) > 0.4, next = path[Math.max(0, path.length - (begin ? 1 : 2))]!; return { x: (Math.floor(next / 10_000) - 5000) * step, z: (next % 10_000 - 5000) * step }; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) { const k = key(i! + di, j! + dj); if (back.has(k) || !land.canWalk((i! + di) * step, (j! + dj) * step) || (di && dj && !(land.canWalk((i! + di) * step, j! * step) && land.canWalk(i! * step, (j! + dj) * step)))) continue; back.set(k, key(i!, j!)); queue.push([i! + di, j! + dj]); }
  }
  return step > 0.3 ? wayTo(land, from, to, near, 0.25) : null;
}
const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow']);
const siteOf = (id: GameIsle) => CAMP_SITES.find(s => s.id === id)!, onIsle = (id: GameIsle, at: At) => onSite(siteOf(id), at);
const LAND = LANDS[WORLDS.divided](), MOST_MS = 420_000;
function run(id: GameIsle, people: number, gear: keyof typeof GEAR, seed: number, say = false) {
  let now = 1e12;
  const { pieces } = GEAR[gear]!, luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), marks: { mark: Mark; until: number; sees: number }[] = [], world = new World(LAND as never);
  const heard = (m: { t: string; feature?: string; news?: { t?: string; mark?: Mark; ms?: number; says?: string; text?: string }; text?: string }) => {
    if (m.t === 'say' && say) console.log('   says', m.text);
    if (m.feature !== 'isles') return;
    if (m.news?.t === 'mark') marks.push({ mark: m.news.mark!, until: now + m.news.ms!, sees: now + 350 });
    if (say && m.news?.t === 'state') console.log(`   ${((now - 1e12) / 1000).toFixed(0)} s`, JSON.stringify(m.news));
  };
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, ...quiet(), tell: heard, failed: (what: string, e: unknown) => { throw new Error(`${what}: ${(e as Error).stack}`); } } as never, true, true);
  const weapon = WEAPONS[pieces.some(([item]) => item === 'moonsliver') ? 'moonsliver' : 'thorn_sword'], hurt = Array<number>(people).fill(0);
  const bots = Array.from({ length: people }, (_, i) => { const p = world.join(`P${i}`, 0); adventure.joined(p); const missing = equip(adventure, p, pieces); if (missing.length) throw new Error(`Doesn't fit: ${missing}`); return { p, seq: 0, had: 0, sees: new Map<number, boolean>(), states: new Map<number, string>(), dash: 0, dashAt: 0, way: null as { x: number; z: number } | null, wayAt: 0, down: false, was: { x: 0, z: 0 }, wasAt: 0, off: 0, offUntil: 0 }; });
  const start = onIsle(id, GROUNDS[id].begins), back = () => bots.forEach(({ p }) => { if (Math.hypot(p.x - start.x, p.z - start.z) > 75) adventure.moveTo(p, start.x, start.z); });
  back(); for (const b of bots) b.had = healthOf(adventure, b.p).health;
  adventure.remember('late:open', true); adventure.step();
  const stageNow = () => stagesOf(adventure).get(id)!, plan = PLANS[id], began = stageNow().foesHere.length;
  let goal = 0, falls = 0, seconds = MOST_MS / 1000, stuck = '', since = now;
  for (let t = 0; t < MOST_MS; t += STEP_MS) {
    now += STEP_MS;
    // Whoever fell wakes up at a waystone. They walk back, which isn't what this is about.
    back(); const stage = stageNow(); if (!stage) { for (const { p } of bots) adventure.moveTo(p, start.x, start.z); world.step(STEP_MS); adventure.step(); continue; }
    if (stage.done) { seconds = t / 1000; break; }
    const left = stage.foesHere, awake = left.filter(f => !f.rests), at = plan[goal], leader = bots.find(b => !isDown(adventure, b.p)) ?? bots[0]!;
    const spot = at && 'go' in at ? onIsle(id, at.go) : at && 'at' in at ? onIsle(id, at.at) : at && 'open' in at ? onIsle(id, at.open) : at && 'hold' in at ? onIsle(id, at.hold) : null, gapTo = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
    let hits: { x: number; z: number } | null = null, aim: { x: number; z: number } | null = spot;
    const next = () => { goal++; since = now; if (say) console.log(`   ${(t / 1000).toFixed(0)} s: goal ${goal} of ${plan.length}, ${stage.foesHere.length} left`); };
    if (!at) stuck = 'no goal left';
    else if ('go' in at) { if (gapTo(leader.p, spot!) < 1.6) next(); }
    else if ('hold' in at) { if (adventure.thingsOf('camp_chest').some(c => gapTo(c, spot!) < 6)) next(); }
    else if ('hit' in at) { const thing = [...adventure.thingsOf('landmark')].find(l => l.state.look === at.hit && gapTo(l, spot!) < 0.3); if (!thing) next(); else hits = thing; }
    else if ('open' in at) { const chest = adventure.thingsOf('camp_chest').find(c => gapTo(c, spot!) < 0.3); if (!chest || chest.state.open) next(); else if (gapTo(leader.p, chest) < 1.5 && t % 500 === 0) adventure.receive(leader.p, { t: 'use', id: chest.id } as never); }
    else { if (left.length) since = now; if (now - since > 3000) next(); aim = left.sort((a, b) => gapTo(a, leader.p) - gapTo(b, leader.p))[0] ?? null; }
    for (let i = 0; i < bots.length; i++) {
      const bot = bots[i]!, { p } = bot;
      const hero = healthOf(adventure, p), down = isDown(adventure, p);
      if (hero.health < bot.had) hurt[i]! += (bot.had - hero.health) / hero.most;
      bot.had = hero.health;
      if (down && !bot.down) falls++;
      if (!down && bot.down) adventure.moveTo(p, start.x, start.z);
      bot.down = down;
      if (down) continue;
      const near = awake.filter(f => (f.target !== null || gapTo(f, p) < 6) && gapTo(f, p) < 9 && adventure.land.canShoot(p, f, 0.1)).sort((a, b) => gapTo(a, p) - gapTo(b, p))[0] ?? (!hits ? left.find(f => gapTo(f, p) < 2) : undefined);
      let danger: typeof near | null = null;
      for (const f of awake) { if (bot.states.get(f.id) !== f.state) { bot.states.set(f.id, f.state); if (COMES.has(f.state)) bot.sees.set(f.id, will() < 0.6); } if (!danger && COMES.has(f.state) && !(f.kind === 'whirl' && f.state === 'rush') && bot.sees.get(f.id) && gapTo(f, p) < 3.4) danger = f; }
      const mark = marks.find(m => now >= m.sees && now < m.until && isIn(m.mark, p, 0.5)), body = near ? kindOf(near).target : 0.6, target = near ?? (hits && gapTo(hits, p) < 3 ? hits : null), face = target ? Math.atan2(target.x - p.x, target.z - p.z) : 0;
      let go: number | null = null;
      if (mark) go = outOf(mark.mark, p);
      else if (danger) go = Math.atan2(danger.x - p.x, danger.z - p.z) + 1.75;
      else if (target) { if (gapTo(target, p) > weapon.reach + body * 0.6) { go = face; if (gapTo(target, p) > 1.8) { if (!bot.way || now > bot.wayAt || gapTo(bot.way, p) < 0.3) { bot.way = wayTo(adventure.land, p, target, 1.3); bot.wayAt = now + 400; } if (bot.way) go = Math.atan2(bot.way.x - p.x, bot.way.z - p.z); } } }
      else { const to = i ? leader.p : aim; if (to && gapTo(to, p) > (i ? 1.8 : 0.9)) { if (!bot.way || now > bot.wayAt || gapTo(bot.way, p) < 0.2) { bot.way = wayTo(adventure.land, p, to, i ? 1.6 : hits ? 1.6 : 1.2); bot.wayAt = now + 500; } if (bot.way) go = Math.atan2(bot.way.x - p.x, bot.way.z - p.z); else stuck = `no way to goal ${goal}`; } }
      if (danger && !bot.dash && p.charge >= 1 && now > bot.dashAt && now - danger.since > 250) { bot.dash = 1; bot.dashAt = now + 1000; }
      // Caught on a corner: aside for a moment.
      if (now >= bot.wasAt) { if (go !== null && gapTo(bot.was, p) < 0.15) { bot.off = will() < 0.5 ? 1.3 : -1.3; bot.offUntil = now + 350; } bot.was = { x: p.x, z: p.z }; bot.wasAt = now + 400; }
      if (go !== null && now < bot.offUntil) go += bot.off;
      const dash = bot.dash, pace = dash ? 1 : paceNow(adventure, p);
      if (dash) bot.dash = dash < 4 ? dash + 1 : 0;
      if (go !== null) world.receive(p, ++bot.seq, [{ dx: Math.sin(go) * pace, dz: Math.cos(go) * pace, ...(dash && { dash }) }], target ? face : go); else if (target) world.look(p, face);
      if (target && !danger && !mark && !dash && gapTo(target, p) < weapon.reach + body) FEATURES.combat.ask!(adventure, p, { punch: face, seen: now - 100 });
    }
    world.step(STEP_MS); adventure.step();
  }
  const stage = stageNow();
  if (say && stage && !stage.done) { const l = bots[0]!; console.log('   ends at', ...localTo(siteOf(id), l.p.x, l.p.z).map(v => v.toFixed(1)), 'way', l.way, 'at', l.p.x, l.p.z, stage.foesHere.map(f => `${f.kind} ${f.state} ${Math.hypot(f.x - l.p.x, f.z - l.p.z).toFixed(1)} target ${f.target}`).join('; ')); }
  return { seconds, falls: falls / people, hurt: mean(hurt), done: stageNow()?.done ?? false, goal, stuck, began, left: stageNow()?.foesHere.length ?? 0 };
}
// What people wear on the page itself.
GEAR.page = { pieces: sewnBoard('keen').pieces.map(({ item, x, y, turn }) => [item, x, y, turn]) as never, late: 0.5 };
const { ONLY, RUNS = '3', SAY, GEARS = 'page', PEOPLE = '1,2,4' } = process.env;
for (const { id } of CAMP_SITES) {
  if (ONLY && !ONLY.split(',').includes(id)) continue;
  for (const gear of GEARS.split(',')) {
    const says = (SAY ? [Number(SAY)] : PEOPLE.split(',').map(Number)).map(people => { const all = Array.from({ length: SAY ? 1 : Number(RUNS) }, (_, n) => run(id, people, gear, n + 1, !!SAY)), ok = all.filter(r => r.done), bad = all.find(r => !r.done); return `${people}p ${ok.length}/${all.length} ${mean(ok.map(r => r.seconds)).toFixed(0).padStart(3)} s ${(mean(all.map(r => r.hurt)) * 100).toFixed(0).padStart(4)}% ${mean(all.map(r => r.falls)).toFixed(1)} falls${bad ? ` [stopped at ${bad.goal}, ${bad.left} left, ${bad.stuck}]` : ''}`; });
    console.log(`${id.padEnd(9)} level ${levelThere({ map: LAND } as never, siteOf(id).x, siteOf(id).z)} ${gear}  ${says.join('   ')}`);
  }
}

// The enemy camps with land of their own: the server runs them for everybody, and what is beaten stays so until the next night.
import { TREASURES } from '../src/rules/features/camp-grounds/treasures';
import { traderSpot } from '../src/rules/features/trader';
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAMP_SITES, campAt, inCamp, onSite } from '../src/rules/camps-land';
import { STEP_MS } from '../src/rules/config';
import { nextNight } from '../src/rules/daytime';
import { wayTo } from '../src/client/allies/way';
import { bossesOf, type BossKind } from '../src/rules/features/bosses';
import { densOf, heal, hurtPlayer, impsIn, spawnFoe } from '../src/rules/features/combat';
import { hasBeaten, type LateKind } from '../src/rules/features/late';
import { levelOf, MOST_LEVEL, xpUpTo } from '../src/rules/features/levels';
import { outfits } from '../src/rules/features/outfits';
import { FALLS, wakesAt } from '../src/rules/features/revive';
import { openTrail } from '../src/rules/features/guide';
import { CAMPS, stagesOf } from '../src/rules/features/camp-grounds';
import { oldPuzzles } from '../src/rules/features/cave-doors';
import { DENS } from '../src/rules/features/dens';
import { kindOf } from '../src/rules/features/kinds';
import { CALLS } from '../src/rules/features/rally';
import { far } from '../src/rules/numbers';
import { GROUNDS } from '../src/rules/isles-land';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { Thing } from '../src/rules/things';
import { World, type Player } from '../src/rules/world';

const map = LANDS[WORLDS.divided]();
function begin(saved = NEW_ADVENTURE, at = 1e12) {
  let now = at, n = 7;
  const things = new Map<number, Thing>(saved.things.map(t => [t.id, t])), notes = new Map<string, unknown>(saved.notes), says: string[] = [], keep = () => {}, world = new World(map);
  const adventure = new Adventure(world, saved, {
    now: () => now, random: () => (n = (n * 16807) % 2147483647) / 2147483647, cleared: keep, tell: (m: { t: string; text?: string }) => { if (m.t === 'say') says.push(m.text!); },
    failed: (what: string, error: unknown) => { throw new Error(`${what}: ${(error as Error).stack}`); },
    keep: { thing: (t: Thing) => things.set(t.id, structuredClone(t)), thingGone: (id: number) => things.delete(id), bag: keep, recipe: keep, note: (key: string, value: unknown) => notes.set(key, value) },
  } as never, false, true);
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; world.step(STEP_MS); adventure.step(); } };
  const join = (name: string) => { const p = world.join(name, 0); adventure.joined(p); return p; };
  return { adventure, world, run, join, things, notes, says, skip: (to: number) => { now = to; }, get now() { return now; } };
}
/** Whoever joins with this name then is at the highest level. */
const highest = (a: Adventure, name: string) => { const key = a.key({ name } as Player); a.remember(`levels:xp:${key}`, xpUpTo(MOST_LEVEL)); a.remember(`levels:shrines:${key}`, Array.from({ length: MOST_LEVEL - 1 }, (_, i) => `s${i}`)); };
const beat = (imp: { hp: number; state: string }) => { imp.hp = 0; imp.state = 'dead'; };
const FAR = { x: map.spawn.x, z: map.spawn.z };
const go = (a: Adventure, p: Player, id: string, [r, u]: readonly [number, number]) => { const { x, z } = onSite(CAMP_SITES.find(s => s.id === id)!, [r, u]), at = a.land.nearestFree(x, z); a.moveTo(p, at.x, at.z); };

it('wakes whoever falls in a camp at its way in, where nobody is close, with a way back into it', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo');
  openTrail(adventure, 'done');
  for (const site of CAMP_SITES) {
    go(adventure, ann, site.id, GROUNDS[site.id].begins); w.run(200);
    const foes = stagesOf(adventure).get(site.id)!.foesHere, first = foes[0]!, spot = adventure.land.nearestFree(first.x, first.z);
    for (const p of [ann, bo]) {
      adventure.moveTo(p, spot.x, spot.z);
      const at = wakesAt(adventure, p);
      expect(far(at, onSite(site, GROUNDS[site.id].begins)), site.id).toBeLessThan(5);
      expect(adventure.land.isFree(at.x, at.z), `${site.id}: free`).toBe(true);
      expect(Math.min(...foes.map(f => far(f, at))), `${site.id}: nobody close`).toBeGreaterThan(7);
      // Behind a gate they can't walk to everybody at once, but always to the horn.
      expect(wayTo(adventure.land, at, onSite(site, site.horn), 3), `${site.id}: walks`).not.toBeNull();
      adventure.moveTo(p, at.x, at.z);
    }
    for (const p of [ann, bo]) adventure.moveTo(p, FAR.x, FAR.z);
    w.run(200);
  }
  // The whole way there: she falls, and a moment later she stands at the way in.
  go(adventure, ann, 'harbour', [0, 0]); hurtPlayer(adventure, ann, 9999, 0); w.run(FALLS + 500);
  expect(far(ann, onSite(CAMP_SITES.find(s => s.id === 'harbour')!, GROUNDS.harbour.begins))).toBeLessThan(5);
}, 120_000);

it('no home and no camp is where somebody at a puzzle would be noticed', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), all = oldPuzzles(adventure);
  openTrail(adventure, 'done');
  // From the edge of a puzzle. People stand up to 4.6 from it, at its sign.
  const off = (at: { x: number; z: number }) => Math.min(...all.map(o => far(o, at) - Math.max(o.wide, o.deep) / 2));
  for (const home of densOf(adventure).finish().all) expect(off(home), `${home.kind} at ${home.x}, ${home.z}`).toBeGreaterThan(home.start ? 9.9 : home.post ? 17 : DENS.puzzle - 0.1);
  for (const site of CAMP_SITES) {
    go(adventure, ann, site.id, GROUNDS[site.id].begins); w.run(200);
    for (const foe of stagesOf(adventure).get(site.id)!.foesHere) expect(off(foe.home), `${foe.kind} in ${site.id}`).toBeGreaterThan(4.6 + Math.max(6.5, kindOf(foe).sight) + 2);
    adventure.moveTo(ann, FAR.x, FAR.z); w.run(200);
  }
}, 120_000);

it('runs a camp for several people, keeps what is beaten until night, and never doubles what stands there', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo');
  const stands = () => adventure.thingsOf('landmark').filter(t => t.state.camp).length, all = stands();
  expect(all).toBeGreaterThan(80);
  go(adventure, ann, 'harbour', GROUNDS.harbour.begins); w.run(500);
  const first = stagesOf(adventure).get('harbour')!, many = first.foesHere.length;
  expect(many).toBeGreaterThan(8);
  // Somebody else at the other end of the world changes nothing about it.
  go(adventure, bo, 'quiet', GROUNDS.quiet.begins); w.run(500);
  expect(stagesOf(adventure).size).toBe(2); expect(first.foesHere.length).toBe(many);
  const chest = adventure.thingsOf('camp_chest').find(c => c.state.camp === 'harbour')!, open = (p: Player) => { adventure.moveTo(p, chest.x + 1, chest.z + 1); adventure.receive(p, { t: 'use', id: chest.id } as never); };
  open(ann); expect(chest.id && adventure.things.get(chest.id)!.state.open).toBe(false);
  // Half of them: the others are there again after a walk, but not those.
  for (const imp of first.foesHere.slice(0, 3)) beat(imp);
  w.run(300); adventure.moveTo(ann, FAR.x, FAR.z); w.run(300);
  expect(stagesOf(adventure).has('harbour')).toBe(false); expect([...impsIn(adventure).values()].some(i => campAt(map, i.x, i.z)?.id === 'harbour')).toBe(false);
  go(adventure, ann, 'harbour', GROUNDS.harbour.begins); w.run(300);
  expect(stagesOf(adventure).get('harbour')!.foesHere.length).toBe(many - 3);
  for (const imp of stagesOf(adventure).get('harbour')!.foesHere) beat(imp);
  go(adventure, bo, 'harbour', [10, 15]); w.run(300);
  const had = [ann, bo].map(p => adventure.bag(p).blue_silk ?? 0); open(ann);
  // The same for both, and more than for one alone.
  const got = [ann, bo].map((p, i) => (adventure.bag(p).blue_silk ?? 0) - had[i]!);
  expect(got[0]).toBe(got[1]); expect(got[0]).toBeGreaterThan(CAMPS.harbour.gives.blue_silk!);
  // The treasure is the same for everyone, and doesn't grow with friends.
  expect([ann, bo].map(p => adventure.bag(p).golden_mane)).toEqual([1, 1]);
  // Also after the world was started again.
  const later = begin({ ...NEW_ADVENTURE, things: [...w.things.values()], notes: new Map(w.notes) } as never, w.now), cy = later.join('Cy');
  go(later.adventure, cy, 'harbour', GROUNDS.harbour.begins); later.run(300);
  expect(stagesOf(later.adventure).get('harbour')!.foesHere.length).toBe(0); expect(later.adventure.things.get(chest.id)!.state.open).toBe(true);
  expect(later.adventure.thingsOf('landmark').filter(t => t.state.camp).length).toBe(all);
  later.adventure.moveTo(cy, FAR.x, FAR.z); later.run(100); later.skip(nextNight(later.now) + 1000); go(later.adventure, cy, 'harbour', GROUNDS.harbour.begins); later.run(300);
  expect(stagesOf(later.adventure).get('harbour')!.foesHere.length).toBe(many); expect(later.adventure.things.get(chest.id)!.state.open).toBe(false);
}, 120_000);

it('opens a chest at the side of a camp only for whoever opened it, also once the camp is done', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), [side, other] = adventure.thingsOf('camp_chest').filter(c => c.state.camp === 'town').map(c => c.id) as [number, number], state = (id: number) => adventure.things.get(id)!.state.open, stage = () => stagesOf(adventure).get('town')!;
  const open = (id: number) => { const { x, z } = adventure.things.get(id)!; adventure.moveTo(ann, x + 1, z + 1); adventure.receive(ann, { t: 'use', id } as never); }, back = () => { adventure.moveTo(ann, FAR.x, FAR.z); w.run(200); go(adventure, ann, 'town', GROUNDS.town.begins); w.run(200); };
  go(adventure, ann, 'town', GROUNDS.town.begins); w.run(200); stage().foesHere.forEach(beat); w.run(200);
  open(side); expect(state(side)).toBe(true); back(); expect([state(side), state(other)]).toEqual([true, false]);
  stage().finish(); back(); expect([state(side), state(other)]).toEqual([true, false]);
  const has = () => adventure.bag(ann).blue_silk ?? 0, before = has();
  open(other); expect(has()).toBeGreaterThan(before); expect(state(other)).toBe(true);
}, 120_000);

it('lets Ondalo swap treasures of the camps only for a price of his, and only up close', () => {
  const { adventure, join } = begin(), ann = join('Ann'), at = traderSpot(map)!, ask = (treasure: unknown, way: unknown) => adventure.receive(ann, { t: 'ask', feature: 'trader', ask: { treasure, way } as never }), has = () => TREASURES.map(t => adventure.bag(ann)[t] ?? 0);
  adventure.remember(`canoe:rode:${adventure.key(ann)}`, true); adventure.give(ann, { golden_mane: 5 });
  ask('whirl_eye', 0); expect(has()).toEqual([5, 0, 0]);
  adventure.moveTo(ann, at.x + 2, at.z);
  for (const way of [1, 2, 3, -1, 0.5, '0', null, 'length']) ask('whirl_eye', way);
  for (const what of ['violet_silk', 'toString', null]) ask(what, 0);
  expect(has()).toEqual([5, 0, 0]);
  ask('whirl_eye', 0); ask('mountain_heart', 0); ask('mountain_heart', 0); expect(has()).toEqual([1, 1, 1]);
});
it('keeps the part of whoever lost their connection in a camp, once, but not of those who left long before', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo'), cy = w.join('Cy'), stage = () => stagesOf(adventure).get('harbour')!, acorns = (p: Player) => Object.values(adventure.bag(p)).reduce((sum, n) => sum + (n ?? 0), 0);
  for (const p of [ann, bo, cy]) go(adventure, p, 'harbour', GROUNDS.harbour.begins);
  w.run(300);
  const leave = (p: Player) => { adventure.left(p); w.world.leave(p.id); }, had = [acorns(ann), acorns(bo), acorns(cy)];
  leave(cy); w.skip(w.now + 4 * 60_000); w.run(100); leave(bo); w.run(1000);
  stage().finish(); w.run(300);
  const gained = acorns(ann) - had[0]!, back = w.join('Bo');
  expect(gained).toBeGreaterThan(0); expect(acorns(back) - had[1]!).toBe(gained);
  expect(acorns(w.join('Cy'))).toBe(had[2]);
  leave(back); expect(acorns(w.join('Bo')) - had[1]!).toBe(gained);
}, 120_000);

it('is full for a new night, also when somebody was in the middle of it as the night began', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), stage = () => stagesOf(adventure).get('harbour')!;
  go(adventure, ann, 'harbour', GROUNDS.harbour.begins); w.run(300);
  const many = stage().foesHere.length, [first] = stage().foesHere;
  for (const imp of stage().foesHere) if (imp !== first) beat(imp);
  w.run(300); w.skip(nextNight(w.now) + 1000); w.run(100); beat(first!); w.run(300);
  stage().finish(); adventure.moveTo(ann, FAR.x, FAR.z); w.run(300); go(adventure, ann, 'harbour', GROUNDS.harbour.begins); w.run(300);
  // Only the last group counts for the new night.
  expect(stage().done).toBe(false); expect(stage().foesHere.length).toBeGreaterThan(many / 2);
}, 120_000);

it('tells whoever comes to a camp later how it stands', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo'), heard: { t: string; done?: boolean }[] = [], news = adventure.news.bind(adventure);
  adventure.news = ((feature: string, data: { t: string }, player?: Player) => { if (feature === 'isles' && player === bo) heard.push(data); news(feature as never, data as never, player); }) as never;
  go(adventure, ann, 'watch', GROUNDS.watch.begins); w.run(500); expect(heard).toEqual([]);
  go(adventure, bo, 'watch', GROUNDS.watch.begins); w.run(200); expect(heard.map(n => n.t).sort()).toEqual(['asleep', 'state']);
  adventure.moveTo(bo, FAR.x, FAR.z); w.run(200); stagesOf(adventure).get('watch')!.finish(); w.run(200); heard.length = 0;
  go(adventure, bo, 'watch', GROUNDS.watch.begins); w.run(200); expect(heard.find(n => n.t === 'state')?.done).toBe(true);
}, 120_000);

it('keeps the chest of the Too-Quiet Camp shut until its whole alarm is over, also for whoever leaves, and leaves nothing of it behind', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), chest = adventure.thingsOf('camp_chest').find(c => c.state.camp === 'quiet')!, count = () => adventure.thingsOf('landmark').filter(t => t.state.camp === 'quiet').length, all = count(), has = () => adventure.bag(ann).golden_mane ?? 0, before = has();
  const stage = () => stagesOf(adventure).get('quiet')!, near = () => adventure.moveTo(ann, chest.x + 1, chest.z + 1), open = () => { near(); adventure.receive(ann, { t: 'use', id: chest.id } as never); };
  /** Somebody who beats whoever comes at once and can't fall. */
  const hold = (seconds: number) => { for (let i = 0; i < seconds * 2; i++) { near(); w.run(500); stage().foesHere.forEach(beat); } };
  go(adventure, ann, 'quiet', [0, -5.4]); w.run(300); expect(stage().foesHere).toHaveLength(1); stage().foesHere.forEach(beat); w.run(1000);
  expect(count()).toBeGreaterThan(all); hold(20); open(); expect(has()).toBe(before);
  // Away and back: the watchman is beaten, but the alarm begins again.
  adventure.moveTo(ann, FAR.x, FAR.z); w.run(300); expect(count()).toBe(all);
  go(adventure, ann, 'quiet', [0, -5.4]); w.run(3000); expect(stage().foesHere.length).toBeGreaterThan(0); open(); expect(has()).toBe(before);
  hold(95); open(); expect(has()).toBeGreaterThan(before);
  const got = has(); adventure.moveTo(ann, FAR.x, FAR.z); w.run(300); expect(count()).toBe(all);
  go(adventure, ann, 'quiet', [0, -5.4]); w.run(3000); expect(stage().foesHere).toHaveLength(0); open(); expect(has()).toBe(got);
}, 120_000);

it('lets out whoever is in the ice only once it breaks, keeps the chest shut until all five are beaten, and leaves those who fell away until the next night', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), site = CAMP_SITES.find(s => s.id === 'frozen')!, stage = () => stagesOf(adventure).get('frozen')!;
  openTrail(adventure, 'done');
  const chest = adventure.thingsOf('camp_chest').find(c => c.state.camp === 'frozen')!, ice = () => adventure.thingsOf('landmark').filter(t => t.state.camp === 'frozen' && /^ice(?!broken)/.test(String(t.state.look)));
  const breakIt = (thing: Thing) => { for (let i = 0; i < 9 && ice().includes(thing); i++) { stage()['targets'].get(thing.id)?.hit(ann, 1, 0, 0 as never); w.run(200); } }, open = () => { adventure.moveTo(ann, chest.x + 0.8, chest.z + 1); adventure.receive(ann, { t: 'use', id: chest.id } as never); };
  go(adventure, ann, 'frozen', [4, -4]); w.run(300); stage().foesHere.forEach(beat); w.run(1500);
  expect(ice()).toHaveLength(5); expect(stage().foesHere).toHaveLength(0); open(); expect(chest.state.open).toBe(false);
  breakIt([...ice()][0]!); expect(stage().foesHere).toHaveLength(1); stage().foesHere.forEach(beat); w.run(1500); expect(ice()).toHaveLength(4);
  // Freed, but not beaten: it is back in its ice once everyone has left.
  breakIt([...ice()][0]!); expect(ice()).toHaveLength(3); adventure.moveTo(ann, FAR.x, FAR.z); w.run(500);
  go(adventure, ann, 'frozen', [4, -4]); w.run(500); expect(ice()).toHaveLength(4); expect(stage().foesHere).toHaveLength(0);
  for (const thing of [...ice()]) { breakIt(thing); heal(adventure, ann, 500); } expect(stage().foesHere).toHaveLength(4); open(); expect(chest.state.open).toBe(false);
  const had = adventure.bag(ann).mountain_heart ?? 0; stage().foesHere.forEach(beat); w.run(1500); open(); expect(chest.state.open).toBe(true); expect(adventure.bag(ann).mountain_heart ?? 0).toBe(had + 3);
  expect(site.asIs).toBe(true);
}, 120_000);

it('has every camp within reach of the way that leads there, with no home of others in it', () => {
  const w = begin(), { adventure } = w, { land } = adventure;
  const reach = (site: (typeof CAMP_SITES)[number]) => {
    const end = site.joins.at(-1)!, from = land.nearestFree(end[0], end[1]), seen = new Set<string>(), all = [[Math.round(from.x * 2), Math.round(from.z * 2)]];
    for (const [a, b] of all) for (const [i, j] of [[a! + 1, b!], [a! - 1, b!], [a!, b! + 1], [a!, b! - 1]] as const) { const key = `${i},${j}`; if (seen.has(key) || Math.hypot(i / 2 - site.x, j / 2 - site.z) > 85 || !land.isFree(i / 2, j / 2, 0.35)) continue; seen.add(key); all.push([i, j]); }
    return (at: { x: number; z: number }) => all.some(([a, b]) => Math.hypot(a! / 2 - at.x, b! / 2 - at.z) < 1.6);
  };
  // The storm doors stay shut until somebody has beaten the Tollstorm, and there is no way around them.
  const ann = w.join('Ann'), late = CAMP_SITES.filter(s => s.id === 'barracks' || s.id === 'larder'), chestOf = (id: string) => adventure.thingsOf('camp_chest').find(c => c.state.camp === id)!;
  expect(late).toHaveLength(2);
  for (const site of late) { go(adventure, ann, site.id, GROUNDS[site.id].begins); w.run(300); expect(reach(site)(chestOf(site.id)), site.id).toBe(false); expect(reach(site)(onSite(site, [0, 34])), site.id).toBe(false); }
  adventure.give(ann, { storm_pearl: 1 }); w.run(1500);
  for (const site of late) { go(adventure, ann, site.id, GROUNDS[site.id].begins); w.run(300); expect(reach(site)(onSite(site, [0, 34])), `${site.id}: boss behind the gate`).toBe(false); }
  // Each light on the gate goes out with its group, and the gate opens with the last of them.
  for (const site of late) {
    go(adventure, ann, site.id, GROUNDS[site.id].begins); w.run(300);
    const stage = stagesOf(adventure).get(site.id)!, lights = () => adventure.thingsOf('landmark').filter(t => t.state.camp === site.id && t.state.look === 'stormdoor' && t.state.worn === 1).length;
    let lit = lights(); expect(lit).toBeGreaterThan(2);
    for (let i = 0; i < 40 && lit; i++) { const [foe] = stage.foesHere; if (!foe) break; beat(foe); w.run(200); expect(lights()).toBeLessThanOrEqual(lit); lit = lights(); expect(reach(site)(onSite(site, [0, 34])), `${site.id}: gate with ${lit} lights`).toBe(!lit); }
    expect(lit).toBe(0); expect(stage.says).toContain('gate at the top is open');
  }
  for (const site of CAMP_SITES) {
    const reached = reach(site);
    for (const chest of adventure.thingsOf('camp_chest').filter(c => c.state.camp === site.id)) expect(reached(chest), `${site.id}: chest`).toBe(true);
    expect(densOf(adventure).finish().all.every(d => inCamp(site, d.x, d.z) < -8), `${site.id}: homes`).toBe(true);
  }
}, 120_000);

it('takes people to a camp whose horn is blown, but nobody without a call, out of a fight or from the first trail', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo'), cy = w.join('Cy');
  openTrail(adventure, 'done');
  const horns = adventure.thingsOf('landmark').filter(t => t.state.look === 'callhorn'), horn = horns.find(t => t.state.camp === 'terraces')!;
  expect(horns.length).toBe(CAMP_SITES.length);
  // People can walk up to each of them, and nobody who lives there sees them doing it.
  for (const h of horns) { const at = adventure.land.nearestFree(h.x + 0.67, h.z + 0.74); expect([h.state.camp, Math.hypot(at.x - h.x, at.z - h.z) < 2]).toEqual([h.state.camp, true]); }
  const ask = (p: Player, what: object) => { adventure.receive(p, { t: 'ask', feature: 'rally', ask: what } as never); w.run(1500); }, isThere = (p: Player) => Math.hypot(p.x - horn.x, p.z - horn.z) < 4;
  adventure.moveTo(bo, FAR.x, FAR.z); adventure.moveTo(cy, FAR.x + 1, FAR.z);
  ask(bo, { come: 'terraces' }); ask(bo, { blow: horn.id }); ask(bo, { come: 'terraces' }); ask(bo, { come: 'nowhere' });
  expect(isThere(bo)).toBe(false);
  adventure.moveTo(ann, horn.x + 0.9, horn.z + 1); ask(ann, { blow: horn.id }); ask(bo, { come: 'terraces' });
  expect(isThere(bo)).toBe(true); expect(isThere(cy)).toBe(false);
  w.run(CALLS); ask(cy, { come: 'terraces' }); expect(isThere(cy)).toBe(false);
}, 120_000);

it('leads from the storm doors to all three late bosses, and gives everyone who was there their part once', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), bo = w.join('Bo'), here = [ann, bo], has = (item: 'rose_binding' | 'star_sapphire') => here.map(p => adventure.bag(p)[item] ?? 0);
  const boss = (kind: BossKind) => bossesOf(adventure).find(b => b.kind === kind)!, beatIt = (kind: BossKind) => {
    const silk = adventure.bag(ann).golden_silk ?? 0;
    for (let i = 0; i < 4000 && boss(kind).act !== 'beaten'; i++) { for (const p of here) { boss(kind)['hitBy'].add(p.id); heal(adventure, p, 500); } if (!boss(kind)['untouched']) boss(kind)['suffer'](ann.id, 400, 0, false); w.run(100); }
    expect(boss(kind).act, kind).toBe('beaten');
    // The win is kept together with the gift, never before it: a world that stops in between would otherwise give only the smaller one later.
    const late = kind === 'seamantis' ? 'midnight' : kind as LateKind;
    for (let i = 0; i < 90; i++) { w.run(100); expect(hasBeaten(adventure, ann, late), `${kind}: won with its gift`).toBe((adventure.bag(ann).golden_silk ?? 0) > silk); }
  };
  // What Ann's list of goals hears about whom she has beaten.
  let told: readonly string[] = []; const news = adventure.news.bind(adventure);
  adventure.news = ((feature: string, data: { late?: { beaten: readonly string[] } }, player?: Player) => { if (feature === 'goals' && player === ann) told = data.late?.beaten ?? []; news(feature as never, data as never, player); }) as never;
  openTrail(adventure, 'done'); for (const p of here) adventure.give(p, { needle: 1 });
  adventure.give(ann, { storm_pearl: 1 }); w.run(1500);
  for (const [id, kind, many] of [['barracks', 'knightshift', 0], ['larder', 'snufferer', 0]] as const) {
    const site = CAMP_SITES.find(s => s.id === id)!, into = () => { const from = onSite(site, [0, 11]), to = onSite(site, [0, 26]); return wayTo(adventure.land, adventure.land.nearestFree(from.x, from.z), to, 2) !== null; };
    for (const p of here) go(adventure, p, id, GROUNDS[id].begins); w.run(300);
    expect(into(), `${id}: gate`).toBe(false);
    for (const imp of stagesOf(adventure).get(id)!.foesHere) beat(imp);
    w.run(1500); expect(into(), `${id}: open gate`).toBe(true);
    for (const p of here) go(adventure, p, id, [0, 27]); w.run(3000);
    // Whoever falls there wakes up outside its door, and not at a waystone minutes away.
    const door = onSite(site, [0, -42]); expect(far(wakesAt(adventure, ann), door), `${kind}: wakes`).toBeLessThan(14);
    beatIt(kind); expect(has('rose_binding'), kind).toEqual([many, many]);
    expect(told, `${kind}: goals`).toContain(kind);
    for (const p of here) adventure.moveTo(p, FAR.x, FAR.z); w.run(1000);
  }
  expect(here.map(p => (['nightglass_halberd', 'moonwood_lantern', 'nightglass_daggers'] as const).map(id => adventure.hasLearned(p, id)))).toEqual([[true, true, false], [true, true, false]]);
  // Straight into the glade, as by a waystone: nobody finds the usual one there.
  for (const [away, long] of [[3, 4000]] as const) { for (const p of here) { const at = adventure.land.nearestFree(map.mantis!.x + away * 0.7, map.mantis!.z + away * 0.7); adventure.moveTo(p, at.x, at.z); } w.run(long); }
  expect(boss('seamantis')['late']).toBe('midnight');
  beatIt('seamantis'); expect(here.map(p => adventure.hasLearned(p, 'nightglass_daggers') && adventure.hasLearned(p, 'nightglass_shield'))).toEqual([true, true]);
}, 120_000);

it('lets Brightbeard wander the Giant Trees: he tells people that they are too weak, and dares whoever is ready', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), told: string[] = [], news = adventure.news.bind(adventure);
  adventure.news = ((feature: string, data: { kind?: string; more?: { roams?: { says?: string } } }, player?: Player) => { const says = data.kind === 'knightshift' && data.more?.roams?.says; if (says && !says.startsWith('Hmmm') && told.at(-1) !== says) told.push(says); news(feature as never, data as never, player); }) as never;
  openTrail(adventure, 'done'); adventure.moveTo(ann, 102, 411); w.run(2000);
  const him = () => bossesOf(adventure).find(b => b.kind === 'knightshift')!, until = (done: () => boolean, most = 60) => { for (let i = 0; i < most * 10 && !done(); i++) w.run(100); return done(); };
  expect(far(him(), him().home)).toBeGreaterThan(100); expect(far(him(), ann)).toBeGreaterThan(15);
  expect(until(() => told.length > 0)).toBe(true);
  expect(told[0]).toContain('too weak'); expect(far(him(), ann)).toBeLessThan(3.5);
  // She can walk right through him. He goes around her, and leaves her alone for some minutes.
  expect(adventure.land.canWalk(him().x, him().z)).toBe(true); let least = 9; for (let i = 0; i < 150; i++) { w.run(100); least = Math.min(least, far(him(), ann)); } expect(least).toBeGreaterThan(1.2); w.run(45_000); expect(told.length).toBe(1); expect(him().act).toBe('home');
  // He goes all the way around without getting stuck anywhere, with somebody always near enough to see him.
  const been = new Set<string>(); for (let i = 0; i < 420; i++) { w.run(1000); const at = him(), to = adventure.land.nearestFree(at.x + 15, at.z); adventure.moveTo(ann, to.x, to.z); been.add(`${Math.round(at.x / 12)} ${Math.round(at.z / 12)}`); }
  expect(been.size).toBeGreaterThan(18);
  // Too early in his yard she only hears it there, and nothing wakes him.
  adventure.remember('late:open', true); told.length = 0; go(adventure, ann, 'barracks', [0, 29]); w.run(2500);
  expect(him().act).toBe('home'); expect(far(him(), him().home)).toBe(0);
  // Whoever is ready comes first, also with Ann beside them: he dares them and is off to his yard, where he waits for them.
  highest(adventure, 'Bo'); const bo = w.join('Bo'); adventure.give(bo, { storm_pearl: 1 }); expect(levelOf(adventure, bo)).toBe(MOST_LEVEL);
  adventure.moveTo(ann, 101, 411); adventure.moveTo(bo, 103, 411); w.run(3000); w.skip(w.now + 15 * 60_000); told.length = 0;
  expect(until(() => told.length > 0, 90)).toBe(true); expect(told[0]).toContain('yard'); w.run(9000);
  expect(far(him(), him().home)).toBe(0); w.run(60_000); expect(far(him(), him().home)).toBe(0);
  for (const p of [ann, bo]) go(adventure, p, 'barracks', [0, 30]); w.run(1000); expect(him().act).toBe('rise');
}, 120_000);

it('lets Brightbeard beat the enemies that somebody fights, which brings nobody anything, and then tells them what he thinks', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), told: string[] = [], news = adventure.news.bind(adventure), did = new Set<string>();
  adventure.news = ((feature: string, data: { kind?: string; more?: { roams?: { says?: string; blow?: { act: string } } } }, player?: Player) => { const roams = data.kind === 'knightshift' ? data.more?.roams : undefined; if (roams?.blow) did.add(roams.blow.act); if (roams?.says && !roams.says.startsWith('Hmmm') && told.at(-1) !== roams.says) told.push(roams.says); news(feature as never, data as never, player); }) as never;
  const fights = (who: Player, lasts: number) => [0, 1, 2, 3, 4].flatMap(i => { const at = adventure.land.nearestFree(who.x + Math.sin(i * 1.25) * 5, who.z + Math.cos(i * 1.25) * 5), foe = spawnFoe(adventure, i % 2 ? 'cub' : 'imp', at.x, at.z, null, 0, lasts); if (foe) foe.target = who.id; return foe ? [foe] : []; });
  const until = (done: () => boolean, most = 60) => { for (let i = 0; i < most * 10 && !done(); i++) { heal(adventure, ann, 999); w.run(100); } return done(); };
  openTrail(adventure, 'done'); adventure.moveTo(ann, 102, 450); w.run(1500);
  const xp = adventure.recall('levels:xp:' + adventure.key(ann)), bag = JSON.stringify(adventure.bag(ann)), foes = fights(ann, 40); expect(foes.length).toBeGreaterThan(3);
  for (const foe of foes) foe.hitBy.add(adventure.key(ann));
  expect(until(() => told.length > 0)).toBe(true);
  expect(foes.every(f => f.hp === 0)).toBe(true); expect(did.size).toBeGreaterThan(1); expect(told[0]).toBe('Ah, you’re too weak to fight!');
  expect(adventure.recall('levels:xp:' + adventure.key(ann))).toBe(xp); expect(JSON.stringify(adventure.bag(ann))).toBe(bag);
  // Not again for some minutes, so nobody can have him do their fights.
  w.run(12_000); const more = fights(ann, 40); did.clear(); until(() => did.size > 0, 30); expect(did.size).toBe(0); expect(more.some(f => f.hp > 0)).toBe(true);
  // Whoever is strong enough for him is dared, and never called weak.
  highest(adventure, 'Bo'); const bo = w.join('Bo'); adventure.give(bo, { storm_pearl: 1 }); adventure.moveTo(ann, bo.x, bo.z); w.run(1500); w.skip(w.now + 15 * 60_000);
  // The choice of an outfit keeps people safe until they close it.
  outfits.ask!(adventure, bo, { choose: null }); w.run(4000); adventure.moveTo(bo, 102, 450); told.length = 0; did.clear();
  for (let i = 0; i < 900 && !told.length; i++) { heal(adventure, bo, 999); if (i % 50 === 0 && !did.size) fights(bo, 40); w.run(100); }
  expect(did.size).toBeGreaterThan(0); expect(told[0]).toContain('yard'); expect(told[0]).not.toContain('weak');
}, 120_000);

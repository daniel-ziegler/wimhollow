// The enemy camps with land of their own: the server runs them for everybody, and what is beaten stays so until the next night.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { CAMP_SITES, campAt, inCamp, onSite } from '../src/rules/camps-land';
import { STEP_MS } from '../src/rules/config';
import { nextNight } from '../src/rules/daytime';
import { densOf, impsIn } from '../src/rules/features/combat';
import { openTrail } from '../src/rules/features/guide';
import { CAMPS, stagesOf } from '../src/rules/features/camp-grounds';
import { CALLS } from '../src/rules/features/rally';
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
  return { adventure, run, join, things, notes, says, skip: (to: number) => { now = to; }, get now() { return now; } };
}
const beat = (imp: { hp: number; state: string }) => { imp.hp = 0; imp.state = 'dead'; };
const FAR = { x: map.spawn.x, z: map.spawn.z };
const go = (a: Adventure, p: Player, id: string, [r, u]: readonly [number, number]) => { const { x, z } = onSite(CAMP_SITES.find(s => s.id === id)!, [r, u]), at = a.land.nearestFree(x, z); a.moveTo(p, at.x, at.z); };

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
  // Also after the world was started again.
  const later = begin({ ...NEW_ADVENTURE, things: [...w.things.values()], notes: new Map(w.notes) } as never, w.now), cy = later.join('Cy');
  go(later.adventure, cy, 'harbour', GROUNDS.harbour.begins); later.run(300);
  expect(stagesOf(later.adventure).get('harbour')!.foesHere.length).toBe(0); expect(later.adventure.things.get(chest.id)!.state.open).toBe(true);
  expect(later.adventure.thingsOf('landmark').filter(t => t.state.camp).length).toBe(all);
  later.adventure.moveTo(cy, FAR.x, FAR.z); later.run(100); later.skip(nextNight(later.now) + 1000); go(later.adventure, cy, 'harbour', GROUNDS.harbour.begins); later.run(300);
  expect(stagesOf(later.adventure).get('harbour')!.foesHere.length).toBe(many); expect(later.adventure.things.get(chest.id)!.state.open).toBe(false);
}, 120_000);

it('keeps the chest of the Too-Quiet Camp shut until its whole alarm is over, also for whoever leaves, and leaves nothing of it behind', () => {
  const w = begin(), { adventure } = w, ann = w.join('Ann'), chest = adventure.thingsOf('camp_chest').find(c => c.state.camp === 'quiet')!, count = () => adventure.thingsOf('landmark').filter(t => t.state.camp === 'quiet').length, all = count(), has = () => adventure.bag(ann).beeswax ?? 0, before = has();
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

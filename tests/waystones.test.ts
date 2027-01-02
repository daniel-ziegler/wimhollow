// The waystones on the land that everyone plays on: each stands where people can get to, whoever falls wakes at the right one, and nobody travels without having bought it.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { densOf, drainPlayer, hurtPlayer, isDown, spawnFoe } from '../src/rules/features/combat';
import { DENS } from '../src/rules/features/dens';
import { beginStage } from '../src/rules/features/stages';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { far } from '../src/rules/numbers';
import type { Thing } from '../src/rules/things';
import { standsWell, stoneAt, WAYSTONE_IDS, type WaystoneId } from '../src/rules/waystones';
import { World } from '../src/rules/world';
import { openBeachGate } from '../src/rules/features/beach-gate';
import { pass } from '../src/rules/features/waystones-passed';
import { mender } from '../src/rules/features/mender';
import { MENDER_AT } from '../src/rules/mender';
import { waystones } from '../src/rules/features/waystones';
import { reached } from './all-lands';

it('takes people only to waystones they have bought, and wakes them at the one of the area', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), things = new Map<number, Thing>(), notes = new Map<string, Note>();
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: t => { things.set(t.id, structuredClone(t)); }, thingGone: id => { things.delete(id); }, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, value); } },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } }, stone = (id: WaystoneId) => adventure.thingsOf('waystone').find(t => t.state.stone === id)!;
  beginStage(adventure, you, 'trader', run);
  adventure.joined(you);
  expect(adventure.thingsOf('waystone').map(t => t.state.stone).sort()).toEqual([...WAYSTONE_IDS].sort());
  for (const id of WAYSTONE_IDS) {
    expect(far(stone(id), stoneAt(LANDS[WORLDS.divided](), id)), id).toBeLessThan(8);
    expect(densOf(adventure).all.filter(den => far(den, stone(id)) < DENS.waystone).map(den => den.kind), `homes of enemies at ${id}`).toEqual([]);
  }
  for (const door of adventure.thingsOf('moon_door')) adventure.change(door, { open: true });
  for (const bramble of adventure.thingsOf('bramble')) adventure.remove(bramble);
  openBeachGate(adventure);
  const canReach = reached(world.land);
  expect(WAYSTONE_IDS.filter(id => !canReach(stone(id), 2))).toEqual([]);

  const ask = (what: Record<string, unknown>) => { waystones.ask!(adventure, you, what); }, near = (id: WaystoneId) => far(you, stone(id)) < 4;
  adventure.give(you, { glow_gem: 20, glowcap: 40 });
  const before = adventure.bag(you).glow_gem!;
  // All at once only where the team tries things.
  ask({ all: true }); ask({ go: 'hollow' }); expect(near('hollow')).toBe(false); run(1500); expect(near('hollow')).toBe(false);
  // Ondalo's own costs nothing.
  run(500); expect(notes.get(`waystones:${adventure.key(you)}`)).toMatchObject({ bought: ['beach'] });
  // Behind the mist until that is gone.
  ask({ buy: 'storm' }); ask({ buy: 'constructor' }); expect(adventure.bag(you).glow_gem).toBe(before);
  // Only once they have been there.
  ask({ buy: 'hollow' }); expect(adventure.bag(you).glow_gem).toBe(before);
  const beside = { x: you.x, z: you.z }; adventure.moveTo(you, stone('hollow').x + 2, stone('hollow').z); run(600); adventure.moveTo(you, beside.x, beside.z); run(600);
  ask({ buy: 'hollow' }); ask({ buy: 'hollow' }); expect(adventure.bag(you).glow_gem).toBe(before - 3);
  ask({ go: 'hollow' }); expect(near('hollow')).toBe(false); run(1500); expect(near('hollow')).toBe(true);
  run(4000);
  hurtPlayer(adventure, you, 1, 0); adventure.moveTo(you, 262, 238);
  ask({ go: 'hollow' }); run(1500); expect(near('hollow')).toBe(false);

  const falls = (x: number, z: number) => { run(9000); adventure.moveTo(you, x, z); drainPlayer(adventure, you, 1000); expect(isDown(adventure, you)).toBe(true); run(3000); };
  const wakes: [WaystoneId, number, number][] = [['hollow', 310, 279], ['storm', -190, -168], ['foot', -168, 7], ['foot', -230, -60], ['giants', 128, 480], ['beach', 38.7, 317.7], ['silk', 160, 118]];
  // Only where they have run past themselves, and until then at the closest of those. Being powered doesn't count.
  falls(stone('birches').x + 12, stone('birches').z); expect(near('hollow')).toBe(true);
  falls(128, 480); expect(near('brook')).toBe(true);
  for (const [id] of wakes) pass(adventure, you, id);
  for (const [id, x, z] of wakes) { falls(x, z); expect(near(id), id).toBe(true); }
  run(9000); adventure.moveTo(you, stone('birches').x + 8, stone('birches').z); run(600); falls(stone('birches').x + 12, stone('birches').z); expect(near('birches')).toBe(true);
  // Whoever played before this was written down keeps those that they had been near.
  const passed = `waystones-passed:${adventure.key(you)}`; adventure.remember(passed, null);
  adventure.joined(you); expect(adventure.recall(passed)).toEqual(expect.arrayContaining(['beach', 'hollow', 'birches'])); expect(adventure.recall(passed)).not.toContain('glow');

  // Talking to the Mender gives each person the one beside her, for nothing.
  run(9000); const other = world.join('Other', 0), has = (p: typeof you) => (notes.get(`waystones:${adventure.key(p)}`) as { bought?: string[] } | undefined)?.bought ?? [];
  adventure.joined(other); adventure.moveTo(you, MENDER_AT.x + 3, MENDER_AT.z + 1); expect(has(you)).not.toContain('glow');
  mender.ask!(adventure, you, { met: true }); expect([has(you).includes('glow'), has(other).includes('glow')]).toEqual([true, false]);

  // Even an enemy right beside the stone leaves whoever wakes there alone, and goes for them anywhere else.
  const sees = () => { const foe = [1, -1].map(n => spawnFoe(adventure, 'whirl', you.x + 3 * n, you.z)).find(f => f)!; run(3000); const { target } = foe; foe.state = 'dead'; return target; };
  adventure.moveTo(you, stone('hollow').x + 1.5, stone('hollow').z + 1.5); run(1000);
  expect(sees()).toBe(null);
  adventure.moveTo(you, 310, 279); run(1000);
  expect(sees()).toBe(you.id);

  // The same world again, from what was written down. A stone that stands in the way of the canoes, as in worlds from before, moves onto the sand and stays yours.
  const wet = [...things.values()].find(t => t.state.stone === 'beach')!; wet.x = 15.5; wet.z = 207.5;
  // One that stood at the edge of its area goes to its new place too.
  const edge = [...things.values()].find(t => t.state.stone === 'birches')!, inside = { x: edge.x, z: edge.z }; edge.x = 443.5; edge.z = 113.5;
  const later = new Adventure(new World(LANDS[WORLDS.divided]()), { ...structuredClone(NEW_ADVENTURE), things: [...things.values()], nextThing: Math.max(...things.keys()) + 1, notes: [...notes] }, { now: () => now, moment: () => 0, random: seeded(2), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip }, false, true, true);
  expect(later.thingsOf('waystone').length).toBe(WAYSTONE_IDS.length);
  expect(far(later.thingsOf('waystone').find(t => t.state.stone === 'birches')!, inside)).toBeLessThan(2);
  expect(later.thingsOf('waystone').filter(t => !standsWell(later.land.map, t))).toEqual([]);
  expect(notes.get(`waystones:${adventure.key(you)}`)).toMatchObject({ bought: ['beach', 'hollow', 'glow'] });
}, 120_000);

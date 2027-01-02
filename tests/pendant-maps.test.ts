// The maps of the pendants with a power (rules/powers.ts), which open by level. They are on trial, so this file turns them on for itself.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { lift } from '../src/rules/features/levels';
import { usePowers } from '../src/rules/features/powers';
import { markTaught, teachOwn } from '../src/rules/features/teaching';
import { weaponMaps } from '../src/rules/features/weapon-maps';
import { beginStage } from '../src/rules/features/stages';
import { isRecipeOnTrial } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { biomeAt, MAP_IDS, opensAt, PENDANT_IDS, puzzleOf, WEAPON_MAPS } from '../src/rules/weapon-maps';
import { World } from '../src/rules/world';

it('sells the map of each pendant from its level on, and only whoever has it learns it', () => {
  expect(PENDANT_IDS.filter(id => MAP_IDS.includes(id) || !isRecipeOnTrial(id))).toEqual([]);
  usePowers();
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  adventure.remember('cook:any', true);
  beginStage(adventure, you, 'shrine', run); adventure.joined(you); run(2000);
  for (const id of PENDANT_IDS) { const at = puzzleOf(adventure.things.values(), id)!; expect(at, id).not.toBeNull(); expect(biomeAt(world.land, at.x, at.z), id).toBe(WEAPON_MAPS[id].biome); }
  expect(new Set(MAP_IDS.flatMap(id => WEAPON_MAPS[id].puzzle ?? [])).size).toBe(MAP_IDS.filter(id => WEAPON_MAPS[id].puzzle).length);

  const buy = (id: string) => { weaponMaps.ask!(adventure, you, { buy: id }); run(1100); }, knows = () => PENDANT_IDS.filter(id => adventure.hasLearned(you, id)), count = () => adventure.bag(you).starberry ?? 0;
  adventure.add('mapmaker', you.x + 1, you.z);
  lift(adventure, you, 3);
  // A puzzle that is solved without the map teaches no pendant, and the map makes up for that.
  teachOwn(adventure, you, WEAPON_MAPS.rush_pendant.puzzle!); run(1100); expect(knows()).toEqual([]);
  const had = count();
  buy('rush_pendant'); expect(knows()).toEqual(['rush_pendant']); expect(count()).toBe(had);
  // Only the first one is free.
  const reeds = adventure.bag(you).reed ?? 0; adventure.take(you, { reed: reeds, starberry: count() });
  buy('gather_pendant'); adventure.give(you, { reed: 30, starberry: 3, heartbeet: 2 });
  markTaught(adventure, you, WEAPON_MAPS.gather_pendant.puzzle!); run(1100); expect(knows()).toEqual(['rush_pendant']);
  buy('gather_pendant'); expect(knows()).toEqual(['rush_pendant', 'gather_pendant']);
  buy('giant_pendant'); lift(adventure, you, opensAt('giant_pendant')!); teachOwn(adventure, you, WEAPON_MAPS.giant_pendant.puzzle!); run(1100); expect(knows()).not.toContain('giant_pendant');
  buy('giant_pendant'); expect(knows()).toContain('giant_pendant');
});

// The maps that lead to weapons: each puzzle is there and teaches its own weapon, also to whoever solved it before it did, and nobody buys one for nothing, from afar, too early or twice.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE, type Note } from '../src/rules/adventure';
import { CAVE } from '../src/rules/cave';
import { beginStage } from '../src/rules/features/stages';
import { readyAt } from '../src/rules/features/levels';
import { changePuzzle } from '../src/rules/features/own-puzzles';
import { markTaught, teachOwn } from '../src/rules/features/teaching';
import { hasBeen, weaponMaps } from '../src/rules/features/weapon-maps';
import { LANDS, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import type { Thing } from '../src/rules/things';
import { biomeAt, BIOMES, isBiomeId, MAP_IDS, puzzleOf, WEAPON_MAPS } from '../src/rules/weapon-maps';
import { World } from '../src/rules/world';

it('leads to a puzzle for each weapon, and sells the way there only to whoever may have it', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS.divided]()), notes = new Map<string, Note>(), things = new Map<number, Thing>();
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
    now: () => now, moment: () => 0, random: seeded(1), keep: { thing: t => { things.set(t.id, structuredClone(t)); }, thingGone: id => { things.delete(id); }, bag: skip, recipe: skip, note: (key, value) => { notes.set(key, value); } },
    failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip,
  }, false, true, true);
  const you = world.join('You', 0), run = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } };
  // Solved before it taught this weapon: they learn it as soon as the world looks again.
  const old = puzzleOf(adventure.things.values(), 'bellringer')!;
  changePuzzle(adventure, you, old, { solved: true, gone: true, cave: CAVE.left }); markTaught(adventure, you, WEAPON_MAPS.bellringer.puzzle);
  beginStage(adventure, you, 'shrine', run);
  adventure.joined(you); run(2000);
  expect(MAP_IDS.filter(id => adventure.hasLearned(you, id))).toEqual(['bellringer']);

  const spots = MAP_IDS.map(id => { const at = puzzleOf(adventure.things.values(), id)!; expect(at, id).not.toBeNull(); expect(biomeAt(world.land, at.x, at.z), id).toBe(WEAPON_MAPS[id].biome); return `${WEAPON_MAPS[id].puzzle}`; });
  expect(new Set(spots).size).toBe(MAP_IDS.length);

  const buy = (id: string) => { weaponMaps.ask!(adventure, you, { buy: id }); }, own = () => (notes.get(`weapon-maps:${adventure.key(you)}`) as { own?: string[] } | undefined)?.own ?? [], berries = () => adventure.bag(you).starberry ?? 0;
  adventure.give(you, { reed: 60, starberry: 9, buckwheat: 9 });
  const had = berries();
  hasBeen(adventure, you, ['woods']);
  buy('harvest_sickle'); expect(own()).toEqual([]);
  adventure.add('mapmaker', you.x + 1, you.z);
  buy('silver_shield'); expect(own()).toEqual([]);
  hasBeen(adventure, you, Object.keys(BIOMES).filter(isBiomeId));
  buy('silver_shield'); buy('bellringer'); expect(own()).toEqual([]);
  buy('harvest_sickle'); buy('harvest_sickle'); expect(own()).toEqual(['harvest_sickle']); expect(berries()).toBe(had - 3);
  readyAt(adventure, you, WEAPON_MAPS.silver_shield.level);
  buy('silver_shield'); expect(own()).toEqual(['harvest_sickle', 'silver_shield']);

  // With or without a map, at any level.
  for (const id of MAP_IDS) { teachOwn(adventure, you, WEAPON_MAPS[id].puzzle); expect(adventure.hasLearned(you, id), id).toBe(true); }
});

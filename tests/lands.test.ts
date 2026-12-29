// The lands that saved worlds stand on: none of them ever changes, and on those people play, everything can be walked to.
import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { isHeld, treesOf } from '../src/rules/chopping';
import { USE_REACH } from '../src/rules/config';
import { Land as Playing, type Land } from '../src/rules/land';
import { ADVENTURES, HOME, LANDS, WORLDS, type LandName } from '../src/rules/lands';
import { fromMountain, GATE, mountainOf } from '../src/rules/mountain';
import { seeded, type WorldMap } from '../src/rules/map';
import { openBeachGate } from '../src/rules/features/beach-gate';
import { arrivalOn } from '../src/rules/waterfall';
import { World } from '../src/rules/world';
import { AdventureSave } from '../src/server/adventure-save';
import { readLand, writeLand } from '../src/server/land-file';
import { beginWith, isNew, makeNewWorld, type NewWorld } from '../src/server/new-world';
import { Room } from '../src/server/room';
import { Save, type Database, type Row } from '../src/server/save';
import { WildSave } from '../src/server/wild-save';

// If one of these fails, put that land back as it was and add the new one under a new name in lands.ts. A new name gets a line here.
const SUMS: Record<LandName, number> = {
  'valley-1': -993111183, 'forest-1': -22391621, 'forest-2': 1886184777, 'forest-3': -797040537, 'forest-4': 1943659495,
  'forest-5': -2101689550, 'forest-6': -1532680866, 'forest-7': 514835898, 'forest-8': -1376090704, 'forest-9': -1542556806,
  'forest-10': -1117914804, 'forest-11': -355717183, 'forest-12': -1741614850, 'forest-13': -818362931, 'forest-14': 124314917,
  // Nobody's save stands on the meadow, the yard or the rising puzzle's ground, so they may change.
  'meadow-1': 256311296, 'rising-1': 256311296, 'yard-1': -1479434728, 'forest-15': 920195921, 'forest-16': 394701066, 'wide-8': -792906838, 'wide-9': 1199401386, 'intro-1': -862137264, 'intro-2': 1179699212, 'wide-10': 266901637, 'intro-3': 1879915819, 'intro-4': -1647132548, 'gear-1': -1965765154, 'gear-2': -946713914, 'wide-1': 1411469803, 'wide-2': -1383838684, 'wide-3': -124317392, 'wide-4': -149533946, 'wide-5': -1527615175, 'wide-6': -1220366636, 'wide-7': 964096777, 'divided-1': 1751099032, 'divided-2': -1645899251, 'divided-3': -410884403, 'divided-5': -1159470355, 'divided-6': 1584830829, 'divided-7': 189367574,
};
function sumOf({ scenery, tiles, solids = [] }: WorldMap) {
  let sum = 0;
  for (const s of scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length + Math.round(s.radius * 1000)) | 0;
  for (const s of solids) sum = (Math.imul(sum, 31) + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + Math.round(s.radius * 1000)) | 0;
  for (const t of tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
  return sum;
}
it('no land ever changes, because saved worlds stand on it', () => {
  expect(Object.fromEntries(Object.entries(LANDS).map(([name, make]) => [name, sumOf(make())]))).toEqual(SUMS);
}, 180_000);
it('every tree, bush and rock has a number of its own, because saves remember felled ones by it', () => {
  for (const [name, make] of Object.entries(LANDS)) { const { scenery } = make(); expect(new Set(scenery.map(s => s.id)).size, name).toBe(scenery.length); }
}, 180_000);

/** Every half tile that can be walked to from where people arrive. The mountain is past the edge of the map, where x and z are below 0. */
function reached(land: Land) {
  const seen = new Set<string>(), key = (x: number, z: number) => `${x} ${z}`, from = arrivalOn(land.map);
  const next: [number, number][] = [[Math.round(from.x * 2) / 2, Math.round(from.z * 2) / 2]];
  for (let at = next.pop(); at; at = next.pop()) for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
    const x = at[0] + dx, z = at[1] + dz;
    if (seen.has(key(x, z)) || !land.isFree(x, z)) continue;
    seen.add(key(x, z)); next.push([x, z]);
  }
  return (spot: { x: number; z: number }, within: number) => {
    for (let x = Math.ceil((spot.x - within) * 2) / 2; x <= spot.x + within; x += 0.5) for (let z = Math.ceil((spot.z - within) * 2) / 2; z <= spot.z + within; z += 0.5)
      if (Math.hypot(x - spot.x, z - spot.z) <= within && seen.has(key(x, z))) return true;
    return false;
  };
}
function started(name: 'prototype' | 'gear' | 'wide' | 'intro' | 'divided') {
  const skip = () => {}, world = new World(LANDS[WORLDS[name]]());
  let roll = 7;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, false, name !== 'prototype');
  return { world, adventure };
}
it.each(['prototype', 'gear', 'wide', 'intro', 'divided'] as const)('everything in the world %s can be walked to once the brambles are gone and the moon door is open', name => {
  const { world, adventure } = started(name), { map } = world.land;
  for (const bramble of adventure.thingsOf('bramble')) adventure.remove(bramble);
  // Behind it is the market, with the tower that ends the alpha.
  for (const door of adventure.thingsOf('moon_door')) adventure.change(door, { open: true });
  // Ondalo's beach is shut off until somebody rides there in the canoe and opens its gate.
  openBeachGate(adventure);
  const canReach = reached(world.land), things = [...adventure.things.values()].filter(t => t.kind !== 'ruin_stone' && t.kind !== 'cave_stone');
  expect(things.length).toBeGreaterThan(50);
  // The middle of a fence garden is further from its edge than that of other things.
  expect(things.filter(t => !canReach(t, t.kind === 'garden' ? 4 : USE_REACH))).toEqual([]);
  for (const [what, spot] of Object.entries({ boss: map.boss, keyChest: map.keyChest, mantis: map.mantis, ram: map.ram })) if (spot) expect(canReach(spot, USE_REACH), what).toBe(true);
});
it('no closed place opens when people cut every tree that they can', () => {
  const { world: { land }, adventure } = started('wide'), things = [...adventure.things.values()], shut = () => { const canReach = reached(land); return things.filter(t => !canReach(t, 1)).map(t => `${t.kind} ${t.x} ${t.z}`); };
  const before = shut(), trees = [...treesOf(land).values()].filter(t => !isHeld(land, t));
  expect(before.length).toBeGreaterThan(0); expect(trees.length).toBeGreaterThan(5000);
  for (const tree of trees) land.felled.add(tree.id);
  // Something may be easier to get at from the side of a tree, but nothing behind brambles.
  const after = new Set(shut()), opened = before.filter(t => !after.has(t));
  expect(opened).toEqual([]);
});

it('starts the server on the same land from the file that the build makes', () => {
  const name = WORLDS[HOME], whole = LANDS[name](), quick = readLand(name, writeLand(name));
  for (const part of ['size', 'spawn', 'tiles', 'scenery', 'solids', 'boss', 'arena', 'places'] as const) expect(JSON.stringify((quick as WorldMap)[part]), part).toBe(JSON.stringify((whole as WorldMap)[part]));
  const random = seeded(1), spots = Array.from({ length: 20_000 }, () => [random() * 800 - 40, random() * 800 - 40] as const);
  const same = (a: object, b: object, path: string) => {
    for (const [key, one] of Object.entries(a)) {
      const other = (b as Record<string, unknown>)[key], here = `${path}.${key}`;
      if (here === 'wild.scenery') continue; // only drawing asks for it
      if (typeof one === 'function') expect(spots.find(([x, z]) => !Object.is(one(x, z), (other as typeof one)(x, z))), here).toBeUndefined();
      else if (one && typeof one === 'object') same(one, other as object, here); else expect(other, here).toBe(one);
    }
  };
  same(whole.wild!, quick.wild!, 'wild');
}, 60_000);

it('starts a new world the same way from the file that the build makes, whatever the time and chance', () => {
  const name = HOME, land = WORLDS[name], map = LANDS[land](), random = seeded(5);
  const saved = (made?: NewWorld) => {
    const sqlite = new DatabaseSync(':memory:'), db: Database = { run: (sql, ...values) => sqlite.prepare(sql).all(...values) as Row[], together: work => work() };
    expect(isNew(db)).toBe(true);
    const save = new Save(db), wild = new WildSave(db, land), adventure = new AdventureSave(db);
    if (made) beginWith(made, name, db, wild, adventure);
    // One that worked it out by itself is opened twice, because the other goes on like a world that slept.
    for (let opened = made ? 1 : 0; opened < 2; opened++) new Room(map, save, () => 1.8e12, wild, { ...ADVENTURES[name]!, save: adventure, random });
    expect(isNew(db)).toBe(false);
    return ['wild_land', 'wild_felled', 'wild_cleared', 'adventure_things', 'adventure_recipes', 'adventure_notes'].map(table => sqlite.prepare(`SELECT * FROM ${table} ORDER BY 1`).all());
  };
  expect(saved(JSON.parse(JSON.stringify(makeNewWorld(name, map))) as NewWorld)).toEqual(saved());
}, 60_000);

it('lets nobody shake at the cliffs of the mountain, and people slide along them onto the bridge', () => {
  const land = new Playing(LANDS[WORLDS.wide]());
  // Up the screen, against the cliff beside the bridge, from places a little apart: the shaking depended on where a step ended.
  for (let i = 0; i < 40; i++) {
    const at = fromMountain(GATE.u - 5 + i * 0.05, GATE.v + 1 + i * 0.013), body = { ...at, facing: 0 };
    for (let step = 0; step < 40; step++) land.stride(body, { dx: -0.707, dz: -0.707 });
    const { x, z } = body;
    for (let step = 0; step < 10; step++) { land.stride(body, { dx: -0.707, dz: -0.707 }); expect(Math.hypot(body.x - x, body.z - z)).toBeLessThan(0.02 * (step + 1)); }
  }
  const body = { ...fromMountain(GATE.u - 2.5, GATE.v + 1), facing: 0 };
  for (let step = 0; step < 40; step++) land.stride(body, { dx: 0, dz: -1 });
  expect(mountainOf({ mountain: true }).isBeyond(body.x, body.z)).toBe(true);
});

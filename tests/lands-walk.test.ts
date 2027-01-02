// On the lands where people play, everything can be walked to.
import type { Thing } from '../src/rules/things';
import { expect, it } from 'vitest';
import { isOnBridge } from '../src/rules/brook';
import { USE_REACH } from '../src/rules/config';
import { openBeachGate } from '../src/rules/features/beach-gate';
import { deckAt } from '../src/rules/decks';
import { spawnFoe } from '../src/rules/features/combat';
import { solidRadius } from '../src/rules/things';
import { reached, started } from './all-lands';

it.each(['prototype', 'gear', 'wide', 'intro', 'divided'] as const)('everything in the world %s can be walked to once the brambles are gone and the moon door is open', name => {
  const { world, adventure } = started(name), { map } = world.land;
  for (const bramble of adventure.thingsOf('bramble')) adventure.remove(bramble);
  // Behind it is the market, with the tower that ends the alpha.
  for (const door of adventure.thingsOf('moon_door')) adventure.change(door, { open: true });
  // Ondalo's beach is shut off until somebody rides there in the canoe and opens its gate.
  openBeachGate(adventure);
  // The chests of two camps are behind storm doors until the Tollstorm is beaten, which camps-world.test.ts tries before and after.
  const shut = (t: Thing) => t.kind === 'camp_chest' && (t.state.camp === 'barracks' || t.state.camp === 'larder');
  // Fences, boats and lamps of a camp may stand where nobody has to go. Its ways in are tried in camps-world.test.ts.
  const canReach = reached(world.land), things = [...adventure.things.values()].filter(t => t.kind !== 'ruin_stone' && t.kind !== 'cave_stone' && !(t.kind === 'landmark' && t.state.camp) && !shut(t));
  expect(things.length).toBeGreaterThan(50);
  // The middle of a fence garden is further from its edge than that of other things.
  expect(things.filter(t => !canReach(t, t.kind === 'garden' ? 4 : USE_REACH))).toEqual([]);
  for (const [what, spot] of Object.entries({ boss: map.boss, keyChest: map.keyChest, mantis: map.mantis, ram: map.ram })) if (spot) expect(canReach(spot, USE_REACH), what).toBe(true);
});

it('nobody gets caught along the sides of a bridge, or over them', () => {
  const { world, adventure } = started('divided'), { land } = world, held: string[] = [];
  // A stone that lay on one stopped people unseen, because bridges are drawn over it.
  expect([...adventure.things.values()].filter(t => solidRadius(t) > 0 && isOnBridge(land.map.wild!.decks, t.x, t.z, solidRadius(t)))).toEqual([]);
  for (const { x, z, cos, sin, long } of land.map.wild!.decks!.filter(d => d.long > 0)) for (const way of [-1, 1]) for (const side of [-1, 1]) for (const slant of [0.4, 0.8, 1.2]) {
    const along = way * Math.cos(slant), across = side * Math.sin(slant), body = { x: x - way * 4.5 * cos, z: z + way * 4.5 * sin, facing: 0 }, ramp = long - 2;
    const at = () => [(body.x - x) * cos - (body.z - z) * sin, (body.x - x) * sin + (body.z - z) * cos] as const;
    let off = 0;
    for (let step = 0; step < 400 && at()[0] * way < ramp; step++) { land.walk(body, { dx: along * cos + across * sin, dz: across * cos - along * sin }, true); off = Math.max(off, Math.abs(at()[1])); }
    if (at()[0] * way < ramp || off > 1) held.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${way} ${side} ${slant}`);
  }
  expect(held).toEqual([]);
});

it('people step onto the ramps of every bridge over a river from both sides, and nobody walks into deep water there', () => {
  const { land } = started('divided').world, wrong: string[] = [];
  for (const d of land.map.wild!.decks!.filter(d => d.long > 0)) for (const way of [-1, 1]) for (const side of [-1, 1]) {
    const spot = (along: number, across: number) => ({ x: d.x + way * along * d.cos + side * across * d.sin, z: d.z - way * along * d.sin + side * across * d.cos, facing: 0 }), name = `${d.x.toFixed(1)}, ${d.z.toFixed(1)}: ${way} ${side}`;
    const body = spot(d.long - 0.6, 1.9), to = spot(d.long - 0.6, 0);
    // At two bridges out of the start the cliff goes along one side of the ramp.
    if (land.wading(body.x, body.z) < 1) {
      for (let step = 0; step < 30 && Math.hypot(to.x - body.x, to.z - body.z) > 0.3; step++) land.walk(body, { dx: to.x - body.x, dz: to.z - body.z }, true);
      if (Math.hypot(to.x - body.x, to.z - body.z) > 0.3) wrong.push(`${name}: stopped`);
    }
    // Off the floor to that side, all along the bridge.
    for (let along = 0; along < d.long; along += 0.3) {
      const off = spot(along, 0), from = spot(0, 0), by = spot(0, 1), dx = by.x - from.x, dz = by.z - from.z;
      for (let step = 0; step < 20; step++) { land.walk(off, { dx, dz }, true); if (land.wading(off.x, off.z) >= 1) { wrong.push(`${name}: in the water at ${along.toFixed(1)}`); break; } }
    }
  }
  expect(wrong).toEqual([]);
});

it('nobody catches on the edge of water that they could walk along', () => {
  const { land } = started('divided').world, { size } = land.map, held: string[] = [], S = Math.SQRT1_2;
  let seed = 7, tried = 0;
  const any = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 400_000; i++) {
    const x = any() * size, z = any() * size, [dx, dz] = ([[1, 0], [-1, 0], [0, 1], [0, -1], [S, S], [S, -S], [-S, S], [-S, -S]] as const)[Math.floor(any() * 8)]!;
    // Right before deep water, with room to go on at 60 degrees to one side.
    if (!land.canWalk(x, z) || land.canWalk(x + dx * 0.25, z + dz * 0.25) || land.wading(x + dx * 0.25, z + dz * 0.25) < 1) continue;
    if (![1, -1].some(side => [0.15, 0.3, 0.45, 0.6].every(far => land.canWalk(x + (dx * 0.5 - side * dz * 0.866) * far, z + (dz * 0.5 + side * dx * 0.866) * far)))) continue;
    const body = { x, z, facing: 0 };
    for (let step = 0; step < 15; step++) land.walk(body, { dx, dz }, true);
    tried++;
    if (Math.hypot(body.x - x, body.z - z) < 0.25) held.push(`${x.toFixed(1)}, ${z.toFixed(1)}`);
  }
  // A few lie in real corners, as between the water and a rock. Before people slid at any slant, many were held.
  expect(tried).toBeGreaterThan(200);
  expect(held.length / tried, held.join(' | ')).toBeLessThan(0.02);
});

it('a bridge carries everyone from end to end, and enemies after somebody on it never stand in the river beside it', () => {
  let now = 1e12;
  const { world, adventure } = started('divided', () => now), { land } = world, decks = land.map.wild!.decks!.filter(d => d.long > 0), wrong: string[] = [];
  const ada = world.join('Ada', 0, { ...land.map.spawn, facing: 0 });
  adventure.joined(ada);
  for (const d of decks) {
    const at = (along: number) => ({ x: d.x + along * d.cos, z: d.z - along * d.sin }), name = `${d.x.toFixed(1)}, ${d.z.toFixed(1)}`;
    // Under the middle of most of them the tiles are water, and nothing could stand or land there.
    for (let along = -d.long + 0.1; along < d.long; along += 0.25) if (!land.dry(at(along).x, at(along).z) || land.wading(at(along).x, at(along).z) > 0) { wrong.push(`${name}: wet at ${along.toFixed(1)}`); break; }
  }
  // Two that enemies used to stand beside, with somebody walking to and fro on them.
  for (const d of [{ x: 197.2, z: 147 }, { x: 404.9, z: 327.3 }].map(spot => decks.find(one => Math.hypot(one.x - spot.x, one.z - spot.z) < 1)!)) for (const kind of ['imp', 'mender', 'hive'] as const) for (const [from, aside] of [[0, 0], [-d.long - 1.5, 3], [d.long + 1.5, -3]] as const) {
    const at = (along: number, across = 0) => ({ x: d.x + along * d.cos + across * d.sin, z: d.z - along * d.sin + across * d.cos }), start = at(from, aside), foe = spawnFoe(adventure, kind, start.x, start.z, { goal: at(0), reach: 0 });
    if (!foe) { if (from === 0) wrong.push(`${kind} has no room on ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`); continue; }
    let sunk = 0;
    for (let step = 0; step < 200; step++) {
      now += 50;
      const { x, z } = at((d.long - 0.5) * Math.sin(step / 40 + from));
      adventure.moveTo(ada, x, z); adventure.step();
      if (deckAt(decks, foe.x, foe.z) === 0 && !land.beyond(foe.x, foe.z) && land.wading(foe.x, foe.z) >= 0.99) sunk++;
    }
    if (sunk) wrong.push(`${kind} from ${from.toFixed(1)} at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}: ${sunk} steps in the river`);
    foe.hp = 0;
  }
  expect(wrong).toEqual([]);
});

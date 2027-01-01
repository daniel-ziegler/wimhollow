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
    const along = way * Math.cos(slant), across = side * Math.sin(slant), body = { x: x - way * 5 * cos, z: z + way * 5 * sin, facing: 0 };
    const at = () => [(body.x - x) * cos - (body.z - z) * sin, (body.x - x) * sin + (body.z - z) * cos] as const;
    let off = 0;
    for (let step = 0; step < 400 && at()[0] * way < long - 1; step++) { land.walk(body, { dx: along * cos + across * sin, dz: across * cos - along * sin }, true); off = Math.max(off, Math.abs(at()[1])); }
    if (at()[0] * way < long - 1 || off > 1) held.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${way} ${side} ${slant}`);
  }
  expect(held).toEqual([]);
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

// On the lands where people play, everything can be walked to.
import { expect, it } from 'vitest';
import { USE_REACH } from '../src/rules/config';
import { openBeachGate } from '../src/rules/features/beach-gate';
import { reached, started } from './all-lands';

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

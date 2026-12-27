// Trading with Ondalo: a message can't cheat, nothing is paid twice, and nobody loses what is in their larger bag.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { FEATURES } from '../src/rules/features';
import { roomOf } from '../src/rules/features/bag';
import { traderSpot } from '../src/rules/features/trader';
import { SPACES, spacesUsed, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.wide]();
function beside(bag: Items) {
  const keep = () => {}, world = new World(map), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true);
  const at = traderSpot(map)!, ada = world.join('Ada', 0, { x: at.x + 2, z: at.z, facing: 0 });
  adventure.joined(ada); adventure.give(ada, bag);
  return { world, adventure, ada, ask: (ask: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature: 'trader', ask: ask as never }) };
}

it('trades each thing once, for its price, and only up close', () => {
  const { adventure, ada, ask } = beside({ glow_gem: 9, glowcap: 9 });
  for (const trade of ['deeper_backpack', 'thorn_sword', 'toString', 5, null]) ask({ trade });
  expect(adventure.bag(ada)).toEqual({ glow_gem: 9, glowcap: 9 });
  ask({ home: true }); expect(ada.x).toBeLessThan(20);
  const { x, z } = ada; adventure.moveTo(ada, map.spawn.x, map.spawn.z); ask({ trade: 'homeward_button' }); expect(adventure.bag(ada).homeward_button).toBeUndefined();
  adventure.moveTo(ada, x, z); ask({ trade: 'homeward_button' }); ask({ trade: 'homeward_button' });
  expect(adventure.bag(ada)).toEqual({ glow_gem: 6, glowcap: 4, homeward_button: 1 });
  ask({ home: true }); expect(Math.hypot(ada.x - map.spawn.x, ada.z - map.spawn.z)).toBeLessThan(40);
});
it('has room for more with the Deeper Backpack', () => {
  const { adventure, ada, ask } = beside({ reed: 8, branch: 12, glow_gem: 4 }), before = roomOf(adventure, ada, 'stone');
  ask({ trade: 'deeper_backpack' });
  expect(roomOf(adventure, ada, 'stone')).toBeGreaterThanOrEqual(before + 9 * 20);
  adventure.give(ada, { stone: 1000 }); FEATURES.bag.step!(adventure);
  expect(spacesUsed(adventure.bag(ada), [])).toBeGreaterThan(SPACES); expect(roomOf(adventure, ada, 'stone')).toBe(0);
});

// The stone ruin near the start, and its tablet.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { fromRuin, hasRoom, ruin, ruinOf, SPOTS } from '../src/rules/features/ruin';
import { LANDS, WORLDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

function open(land: keyof typeof LANDS, before?: (adventure: Adventure) => void) {
  const skip = () => {}, notes = new Map<string, unknown>(), world = new World(LANDS[land]());
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => 1e12, random: () => 0.5, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key: string, value: unknown) => { notes.set(key, value); } }, tell: skip }, true);
  for (const kind of ['ruin', 'ruin_stone'] as const) for (const thing of adventure.thingsOf(kind)) adventure.remove(thing);
  adventure.remember('ruin:built', 0);
  before?.(adventure);
  ruin.open!(adventure);
  return { world, adventure, land: world.land, there: ruinOf(world.land.things.values()) };
}

describe('the ruin', () => {
  it('keeps away from what people built there, and has room elsewhere', () => {
    const { world, there } = open(WORLDS.prototype, adventure => { adventure.add('workbench', 55, 61); });
    expect(there).toMatchObject(SPOTS[1]!);
    expect(SPOTS.slice(2).some(spot => hasRoom(world.land, spot))).toBe(true);
  });
  it('lets someone out who left where a wall is now', () => {
    const { world, there } = open(WORLDS.prototype), back = world.join('Back', 0, { ...fromRuin(there!, 2.7, -2), facing: 0 });
    expect(world.land.isFree(back.x, back.z)).toBe(true);
  });
});

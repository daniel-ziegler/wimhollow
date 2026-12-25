// The stone ruin near the start, and its tablet.
import { describe, expect, it } from 'vitest';
import { letters } from '../src/client/view/ruin/letters';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { AT_TABLET, fromRuin, GATE, hasRoom, ruin, ruinOf, SPOTS, TABLET } from '../src/rules/features/ruin';
import { LANDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

const lands = ['forest-3', 'forest-4'] as const;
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
  it.each(lands)('stands by the pond on %s, and is built once', land => {
    const { adventure, there } = open(land);
    expect(there).toMatchObject(SPOTS[0]!);
    const stones = adventure.thingsOf('ruin_stone').length;
    ruin.open!(adventure);
    expect(adventure.thingsOf('ruin')).toHaveLength(1);
    expect(adventure.thingsOf('ruin_stone')).toHaveLength(stones);
  });
  it.each(lands)('has a clear way to the tablet and through the arch on %s', land => {
    const { land: ground, there } = open(land);
    for (const [x, z] of [[AT_TABLET.x, 1.3], [AT_TABLET.x, 2.3], [-1.1, 1.6], [0, GATE.z], [0, GATE.z + 0.8]] as const) {
      const spot = fromRuin(there!, x, z);
      expect(Math.min(...[...ground.things.values()].filter(t => t.kind === 'ruin_stone').map(t => Math.hypot(t.x - spot.x, t.z - spot.z) - (t.state.wide as number)))).toBeGreaterThan(0.3);
    }
  });
  it.each(lands)('keeps away from what people built there, and has room elsewhere on %s', land => {
    const { world, there } = open(land, adventure => { adventure.add('workbench', 55, 61); });
    expect(there).toMatchObject(SPOTS[1]!);
    expect(SPOTS.slice(2).some(spot => hasRoom(world.land, spot))).toBe(true);
  });
  it('leaves room beside the workbench and the lamp of the first worlds', () => {
    expect(open('forest-3', adventure => { adventure.add('workbench', 61, 60); }).there).toMatchObject(SPOTS[0]!);
  });
  it('lets someone out who left where a wall is now', () => {
    const { world, there } = open('forest-3'), back = world.join('Back', 0, { ...fromRuin(there!, 2.7, -2), facing: 0 });
    expect(world.land.isFree(back.x, back.z)).toBe(true);
  });
  it('has a shape for every letter on the tablet', () => {
    for (const line of TABLET) for (const letter of line.replaceAll(' ', '')) expect(letters(letter, 1).getAttribute('position').count).toBeGreaterThan(0);
  });
});

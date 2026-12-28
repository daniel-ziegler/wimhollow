// Tooltips are written from data (client/ui/effects.ts). Here the data is held against a fight, and nothing in it may be a text of its own.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// First, because it and elementals.ts need each other.
import { isPatch, TAG_IDS, type Element } from '../src/rules/patchwork';
import type { Does, Effect } from '../src/client/ui/effect';
import { patchEffects, stateEffects, tagEffects } from '../src/client/ui/effects';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { spawnFoe } from '../src/rules/features/combat';
import { soak, stacksOn } from '../src/rules/features/stacks';
import { ITEMS, type ItemId } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { SPIRIT } from '../src/rules/spirit';
import { World } from '../src/rules/world';
import { boardOfFeel, FEEL, sewnFeel } from '../src/rules/features/feel-try';
import { hearTags } from '../src/client/tags-shown';
import { gainsOf } from '../src/client/ui/gains';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x, z } = OPEN.spawn;
const STATES: readonly Element[] = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'];
let was = false;
beforeAll(() => { was = SPIRIT.on; SPIRIT.on = true; });
afterAll(() => { SPIRIT.on = was; });

function fight() {
  let now = 1e12;
  const world = new World(OPEN), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x, z, facing: 0 }); adventure.joined(ada);
  const foe = spawnFoe(adventure, 'cub', x, z + 1)!; foe.hp = 100_000;
  const run = (ms: number) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; foe.state = 'hurt'; world.step(STEP_MS); adventure.step(); } };
  return { run, foe, hit: (e: Element, damage = 10) => soak(adventure, ada, [e], [{ who: foe, damage }]), on: (e: Element) => stacksOn(adventure, foe, e) };
}
const says = <K extends Does['k']>(all: readonly Effect[], k: K) => all.map(e => e.does).find((d): d is Extract<Does, { k: K }> => d.k === k)!;

describe('what a tooltip says about stacks is what happens', () => {
  for (const element of STATES) it(element, () => {
    const all = stateEffects(element), { most, ms } = says(all, 'upto'), uses = element === 'lightning', f = fight();
    f.hit(element);
    expect(f.on(element)).toBe(says(all, 'stack').many);
    // A hit just before the end keeps every stack, and without one they are gone.
    f.run(ms - 200); expect(f.on(element)).toBe(1);
    f.hit(element); f.run(ms - 200); expect(f.on(element)).toBe(2);
    f.run(400); expect(f.on(element)).toBe(0);
    for (let i = 1; i <= most; i++) { f.hit(element); expect(f.on(element)).toBe(uses && i === most ? 0 : i); }
    if (!uses) { f.hit(element); expect(f.on(element)).toBe(most); }
  });
  it('Burn deals its part of the damage per second for each stack', () => {
    const f = fight(), part = JSON.stringify(stateEffects('fire')).match(/"part":([\d.]+)/)![1]!;
    // 10 damage each second for long enough that it is what people do in a second.
    for (let i = 0; i < 20; i++) { f.hit('fire'); f.run(1000); }
    const had = f.foe.hp; f.run(2000);
    expect((had - f.foe.hp) / 2).toBeCloseTo(10 * Number(part) * f.on('fire'), 0);
  });
});

/** Every string in an effect is a word of the generator, never a sentence. */
const texts = (what: unknown): string[] => (typeof what === 'string' ? [what] : what && typeof what === 'object' ? Object.values(what).flatMap(texts) : []);
it('effects have no text of their own', () => {
  const all = [...STATES.flatMap(e => stateEffects(e)), ...TAG_IDS.flatMap(tag => ([2, 4, 8] as const).flatMap(step => tagEffects(tag, step))), ...(Object.keys(ITEMS) as ItemId[]).flatMap(item => patchEffects(item))];
  expect(texts(all).filter(t => /\s/.test(t))).toEqual([]);
});
it('every patch says what it does', () => {
  expect((Object.keys(ITEMS) as ItemId[]).filter(item => isPatch(item) && !patchEffects(item).length)).toEqual([]);
});
// The small bonuses of Tags count from the start, but the page tells about Tags only later. Until then they have to be in the numbers.
it('the side panel leaves out no bonus of a Tag before Tags are shown', () => {
  const speed = () => gainsOf(boardOfFeel({ ...FEEL, ...sewnFeel('lightning2') })!).stats.find(s => s.sort === 'quicker')!;
  try {
    hearTags(true); expect(speed().own?.much ?? 0).toBeLessThan(speed().much);
    hearTags(false); expect(speed().own?.much).toBe(speed().much);
  } finally { hearTags(true); }
});

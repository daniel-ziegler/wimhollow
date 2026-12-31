// Tooltips are written from data (client/ui/effects.ts). Here the data is held against a fight, and nothing in it may be a text of its own.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildsNow } from '../src/client/builds';
// First, because it and elementals.ts need each other.
import { isPatch, pieceOf, TAG_IDS, type Element } from '../src/rules/patchwork';
import { linesOf, plainOf, type Does, type Effect } from '../src/client/ui/effect';
import { itemEffects, rightEffects, shiftOf } from '../src/client/ui/item-effects';
import { patchEffects, stateEffects, tagEffects } from '../src/client/ui/effects';
import { ELEMENTALS, type Bend } from '../src/rules/elementals';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { STEP_MS } from '../src/rules/config';
import { isWeapon, spawnFoe, WEAPONS, type Weapon } from '../src/rules/features/combat';
import { buildOf } from '../src/rules/features/build';
import { soak, stacksOn } from '../src/rules/features/stacks';
import { isShield, ITEMS, type ItemId } from '../src/rules/items';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { SPIRIT } from '../src/rules/spirit';
import { World } from '../src/rules/world';
import { boardOfFeel, sewnFeel } from '../src/rules/features/feel-try';
import { hearTags } from '../src/client/tags-shown';
import { gainsOf } from '../src/client/ui/gains';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x, z } = OPEN.spawn;
const ALL = Object.keys(ITEMS) as ItemId[];
const STATES: readonly Element[] = ['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'];
let was = false;
beforeAll(() => { was = SPIRIT.on; SPIRIT.on = true; });
afterAll(() => { SPIRIT.on = was; });

function fight(wears: readonly ItemId[] = []) {
  let now = 1e12;
  const world = new World(OPEN), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  const ada = world.join('Ada', 0, { x, z, facing: 0 }); adventure.joined(ada);
  for (const item of wears) adventure.give(ada, { [item]: 1 });
  const foe = spawnFoe(adventure, 'cub', x, z + 1)!; foe.hp = 100_000;
  const run = (ms: number, each = () => {}) => { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); foe.state = 'hurt'; world.step(STEP_MS); adventure.step(); } };
  return { run, foe, ada, adventure, hit: (e: Element, damage = 10) => soak(adventure, ada, [e], [{ who: foe, damage }]), on: (e: Element) => stacksOn(adventure, foe, e) };
}
const says = <K extends Does['k']>(all: readonly Effect[], k: K) => all.map(e => e.does).find((d): d is Extract<Does, { k: K }> => d.k === k)!;

describe('what a tooltip says about stacks is what happens', () => {
  for (const element of STATES) it(element, () => {
    const all = stateEffects(element), uses = element === 'lightning', { most, ms } = uses ? { most: all.map(e => e.when).find((w): w is { stacks: number } => typeof w === 'object' && 'stacks' in w)!.stacks, ms: says(all, 'stays').ms } : all.find(e => e.stacks)!.stacks!, f = fight();
    const { many } = says(all, 'stack'), away = most / (all.map(e => e.does).find(d => d.k === 'fades')?.by ?? Infinity) * 1000;
    f.hit(element);
    expect(f.on(element)).toBe(many);
    // A hit just before the end keeps every stack, and without one they are gone.
    f.run(ms - 200); expect(f.on(element)).toBe(many);
    f.hit(element); f.run(ms - 200); expect(f.on(element)).toBe(2 * many);
    f.run(400 + away); expect(f.on(element)).toBe(0);
    for (let i = many; i <= most; i += many) { f.hit(element); expect(f.on(element)).toBe(uses && i === most ? 0 : i); }
    if (!uses) { f.hit(element); expect(f.on(element)).toBe(most); }
  });
  it('Shadow makes only your enemy with the most stacks take more, and another one only once that is full as well', () => {
    const f = fight(), { part } = ELEMENTALS.shadow.hold.marks!, { most } = ELEMENTALS.shadow, other = spawnFoe(f.adventure, 'imp', f.foe.x + 4, f.foe.z)!;
    other.hp = f.foe.hp = 1e6; f.run(3000);
    const more = (who: typeof other) => { const had = who.hp; soak(f.adventure, f.ada, ['shadow'], [{ who, damage: 100 }]); return (had - who.hp) / 100; };
    for (let i = 0; i < 5; i++) more(f.foe);
    expect(more(other)).toBe(0);
    while (stacksOn(f.adventure, f.foe, 'shadow') < most) more(f.foe);
    expect(more(f.foe)).toBeCloseTo(part * most); expect(more(other)).toBe(0);
    while (stacksOn(f.adventure, other, 'shadow') < most) more(other);
    expect(more(f.foe)).toBeCloseTo(part * most); expect(more(other)).toBeCloseTo(part * most);
  });
  it('Burn deals its damage each second for each stack, however hard the hits are', () => {
    const each = (stateEffects('fire').map(e => e.does).find(d => d.k === 'damage') as { much: number }).much;
    for (const damage of [1, 50]) {
      const f = fight();
      for (let i = 0; i < 5; i++) f.hit('fire', damage);
      const had = f.foe.hp; f.run(4000);
      expect((had - f.foe.hp) / 4).toBeCloseTo(each * f.on('fire'), 0);
    }
  });
  it('With the Tinderbox, only a Finisher uses up all Burn, and deals its part of what was left', () => {
    const bends = [pieceOf('tinderbox')!.bends!], { part } = says(stateEffects('fire', bends), 'flares'), f = fight(['moonsliver', 'fire_patch', 'tinderbox', 'needle']), build = buildOf(f.adventure, f.ada), own = [...build.bends];
    (build as { bends: readonly Bend[] }).bends = bends;
    for (let i = 0; i < 20; i++) { f.hit('fire'); f.run(1000); }
    expect(f.on('fire')).toBe(5);
    const had = f.foe.hp; soak(f.adventure, f.ada, ['fire'], [{ who: f.foe, damage: 10 }], true);
    // The burn of five stacks, and all of their six seconds, because the blow itself put a stack on.
    expect(f.on('fire')).toBe(0); expect(had - f.foe.hp).toBeCloseTo(ELEMENTALS.fire.hold.burns!.rate * 5 * 6 * part, 0);
    (build as { bends: readonly Bend[] }).bends = own;
  });
});

describe('a right click deals what its tooltip says', () => {
  for (const item of ALL) {
    if (!isWeapon(item) || isShield(item) || !rightEffects(item).length) continue;
    it(item, () => {
      // Tapped, and next to the enemy, so what is only for held ones and for others further away doesn't count.
      const own = rightEffects(item).filter(e => !e.with && (!e.when || e.when === 'tap') && e.to !== 'others'), says = own.flatMap(({ does, times = 1 }) => (does.k === 'blows' ? does.each : does.k === 'damage' ? Array.from({ length: times }, () => does.much!) : does.k === 'toss' ? [does.much] : does.k === 'back' ? Array.from({ length: times }, () => (WEAPONS[item] as Weapon).special!.damage * does.part) : []));
      // Several arrows at once all meet whoever stands this close, in the same step, and each after the first does less.
      const volley = own.find(e => e.does.k === 'arrows'), arrows = volley?.does, fewer = own.find(e => e.does.k === 'fewer')?.does;
      if (arrows?.k === 'arrows' && fewer?.k === 'fewer') says[0]! *= 1 + (arrows.many - 1) * fewer.part;
      // The Wooden Bow does that three times.
      if (volley?.times) says.push(...Array.from({ length: volley.times - 1 }, () => says[0]!));
      const f = fight([item, 'blue_pendant']), took: number[] = [];
      f.run(30_000);
      let had = f.foe.hp;
      f.adventure.receive(f.ada, { t: 'ask', feature: 'abilities', ask: { press: 'offhand', dir: 0, x, z: z + 1.5 } } as never);
      f.run(4000, () => { if (f.foe.hp !== had) took.push(had - f.foe.hp); had = f.foe.hp; f.foe.x = x; f.foe.z = z + 1.5; });
      expect(took.map(Math.round)).toEqual(says.map(Math.round));
    });
  }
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

describe('every item', () => {
  // Also those of a trial.
  beforeAll(() => { buildsNow.stall = true; }); afterAll(() => { buildsNow.stall = false; });
  it('has data for its tooltip', () => {
    // Woven Boots only dash, which their numbers say.
    expect(ALL.filter(item => item !== 'leather_boots' && !itemEffects(item).length && !shiftOf(item))).toEqual([]);
  });
  it('has no text of its own', () => {
    // Names of things and places are no sentences.
    const named = (all: readonly Effect[]) => all.map(e => (e.does.k === 'source' || e.does.k === 'use' ? { ...e, does: e.does.k } : e));
    expect(texts(ALL.flatMap(item => [...named(itemEffects(item)), ...named(rightEffects(item, undefined, 'all'))])).filter(t => /\s/.test(t))).toEqual([]);
  });
  it('makes lines without a hole', () => {
    expect(ALL.flatMap(item => linesOf([...itemEffects(item), ...rightEffects(item, undefined, 'all')]).map(l => `${item}: ${plainOf(l.html)}`)).filter(line => /NaN|undefined|null|Infinity| {2}/.test(line))).toEqual([]);
  });
});
// The small bonuses of Tags count from the start, but the page tells about Tags only later. Until then they have to be in the numbers.
it('the side panel leaves out no bonus of a Tag before Tags are shown', () => {
  const speed = () => gainsOf(boardOfFeel(sewnFeel('lightning2'))!).stats.find(s => s.sort === 'quicker')!;
  try {
    hearTags(true); expect(speed().own?.much ?? 0).toBeLessThan(speed().much);
    hearTags(false); expect(speed().own?.much).toBe(speed().much);
  } finally { hearTags(true); }
});

// The numbers that tooltips and the board show for a piece with patches (client/ui/numbers.ts) are what the game really does.
import { describe, expect, it } from 'vitest';
import { numbersOf } from '../src/client/ui/numbers';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { DASH, STEP_MS } from '../src/rules/config';
import { buildOf, ELEMENTS, type SlotBuild } from '../src/rules/features/build';
import { drainPlayer, healthOf, hurtPlayer, spawnFoe, WEAPONS } from '../src/rules/features/combat';
import { LANDS } from '../src/rules/lands';
import type { WorldMap } from '../src/rules/map';
import { World, type Player } from '../src/rules/world';
import type { ItemId } from '../src/rules/items';
import { wornIn } from '../src/rules/patchwork';

const valley = LANDS['valley-1'](), OPEN: WorldMap = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] }, { x: X, z: Z } = OPEN.spawn;
const PENDANTS = Object.keys(ELEMENTS) as ItemId[];

function meadow() {
  let now = 1e12, roll = 7;
  const world = new World(OPEN), skip = () => {};
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => (roll = (roll * 16807) % 2147483647) / 2147483647, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }, true, true);
  return {
    adventure,
    join(name: string, x: number, z: number) { const p = world.join(name, 0, { x, z, facing: 0 }); adventure.joined(p); return p; },
    imp(x: number, z: number) { const imp = spawnFoe(adventure, 'cub', x, z)!; imp.hp = 1000; imp.state = 'hurt'; return imp; },
    run(ms: number, each = () => {}) { for (let t = 0; t < ms; t += STEP_MS) { now += STEP_MS; each(); world.step(STEP_MS); adventure.step(); } },
    now: () => now,
    dash: (p: Player) => { world.receive(p, DASH.steps.length, DASH.steps.map((_, i) => ({ dx: 0, dz: 1, dash: i + 1 }))); },
  };
}
/** Ada wears this. `attached` is the piece with a Bramble Thorn on it, and maybe a Twin Cherry. */
function wearing(item: ItemId, pendant: ItemId | null) {
  const m = meadow(), ada = m.join('Ada', X, Z);
  for (const i of [item, ...(pendant && pendant !== item ? [pendant] : [])]) m.adventure.give(ada, { [i]: 1 });
  m.run(200);
  return { m, ada };
}
const attached = (item: ItemId, { stronger = 1.2, twice = false, element = null }: Partial<SlotBuild>): SlotBuild => ({ item, element, stronger, twice, quicker: 1, bigger: 1, grudge: 1, mends: false });

describe('the numbers shown for a main hand', () => {
  for (const item of ['thorn_sword', 'harvest_sickle', 'acorn_maul'] as const) for (const pendant of [null, ...PENDANTS]) for (const twice of [false, true]) {
    it(`${item} with ${pendant ?? 'no pendant'}${twice ? ' and a Twin Cherry' : ''}`, () => {
      const { m, ada } = wearing(item, pendant), piece = attached(item, { element: pendant ? ELEMENTS[pendant]! : null, twice });
      Object.assign(buildOf(m.adventure, ada).slots.weapon!, piece);
      const shown = numbersOf(piece), foe = m.imp(X, Z + 1), took: number[] = [];
      for (const move of WEAPONS[item].moves) {
        const had = foe.hp;
        m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: m.now() } } as never);
        m.run(move.time, () => { foe.x = X; foe.z = Z + 1; ada.x = X; ada.z = Z; });
        took.push(Math.round((had - foe.hp) * 10) / 10);
      }
      m.run(1500, () => { foe.x = X; foe.z = Z + 1; });
      // A burn goes on into the next hit, so with fire only the sum is the same.
      const all = 1000 - foe.hp, sum = shown.deals!.reduce((a, b) => a + b, 0);
      expect(all).toBeCloseTo(sum, 1);
      if (pendant !== 'fire_pendant') took.forEach((n, i) => { expect(n).toBeCloseTo(shown.deals![i]!, 1); });
    });
  }
});

const total = (all: readonly number[] = []) => all.reduce((a, b) => a + b, 0);
/** Does `act` with this on, next to an enemy and a hurt friend. Returns what the enemy lost, what one further off lost, and what the friend got. */
function tried(item: ItemId, pendant: ItemId | null, twice: boolean, act: (m: ReturnType<typeof meadow>, ada: ReturnType<typeof wearing>['ada'], foe: ReturnType<ReturnType<typeof meadow>['imp']>) => void, friendAt = -1) {
  const { m, ada } = wearing(item, pendant), piece = attached(item, { element: pendant ? ELEMENTS[pendant]! : null, twice }), ben = m.join('Ben', X, Z + friendAt);
  m.run(100);
  Object.assign(buildOf(m.adventure, ada).slots[wornIn(item)!]!, piece);
  const foe = m.imp(X, Z + 1), far = m.imp(X, Z + 3.6);
  drainPlayer(m.adventure, ben, 60);
  const had = healthOf(m.adventure, ben).health;
  act(m, ada, foe);
  return { shown: numbersOf(piece), lost: 1000 - foe.hp, jumped: 1000 - far.hp, got: () => healthOf(m.adventure, ben).health - had };
}
const press = (m: ReturnType<typeof meadow>, ada: never, slot: string, z: number) => { m.adventure.receive(ada, { t: 'ask', feature: 'abilities', ask: { press: slot, dir: 0, x: X, z: Z + z } } as never); };

describe('the numbers shown for everything else', () => {
  for (const pendant of PENDANTS) for (const twice of [false, true]) it(`${pendant}, thrown${twice ? ' twice' : ''}`, () => {
    const { shown, lost } = tried(pendant, pendant, twice, (m, ada, foe) => {
      if (pendant === 'fire_pendant') m.adventure.receive(ada, { t: 'ask', feature: 'fireball', ask: { cast: 0 } } as never); else press(m, ada as never, 'pendant', 1);
      m.run(1500, () => { foe.x = X; foe.z = Z + 1; });
    });
    expect(lost).toBeCloseTo(total(shown.deals), 1);
  });
  for (const pendant of [null, ...PENDANTS]) for (const twice of [false, true]) it(`acorn_shield with ${pendant ?? 'no pendant'}${twice ? ' and a Twin Cherry' : ''}`, () => {
    const { shown, lost, jumped } = tried('acorn_shield', pendant, twice, (m, ada, foe) => {
      ada.face = 0; ada.facing = 0; press(m, ada as never, 'offhand', 1);
      hurtPlayer(m.adventure, ada, 5, Math.PI, 0, foe.id);
      m.run(1500, () => { foe.x = X; foe.z = Z + 1; });
    });
    expect(lost).toBeCloseTo(total(shown.deals), 1); expect(jumped).toBeCloseTo(total(shown.jumps), 1);
  });
  for (const pendant of [null, 'fire_pendant', 'lightning_pendant'] as const) it(`glow_lantern with ${pendant ?? 'no pendant'}`, () => {
    const { shown, lost } = tried('glow_lantern', pendant, false, (m, ada, foe) => { press(m, ada as never, 'offhand', 1); m.run(1000, () => { foe.x = X; foe.z = Z + 1; }); });
    expect(lost).toBeCloseTo(total(shown.deals), 1);
  });
  for (const item of ['leather_boots', 'clover_boots'] as const) for (const pendant of [null, ...PENDANTS]) it(`${item} with ${pendant ?? 'no pendant'}`, () => {
    const { shown, lost } = tried(item, pendant, false, (m, ada, foe) => {
      m.dash(ada);
      m.run(1500, () => { foe.x = X; foe.z = Z + 1.5; });
    });
    expect(lost).toBeCloseTo(total(shown.deals), 1);
  });
  for (const pendant of [null, ...PENDANTS]) it(`bloom_staff on an enemy with ${pendant ?? 'no pendant'}`, () => {
    const { shown, lost } = tried('bloom_staff', pendant, false, (m, ada, foe) => {
      m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: m.now(), at: [X, Z + 1] } } as never);
      m.run(3000, () => { foe.x = X; foe.z = Z + 1; });
    }, -6);
    expect(lost).toBeCloseTo(total(shown.deals), 1);
  });
  // Whoever is hurt gets some health back by themselves, so this looks at what weapons and dashes add to that.
  const alone = (() => { const { got } = tried('leather_boots', null, false, m => { m.run(6500); }); return got(); })();
  for (const [item, pendant] of [['harvest_sickle', null], ['harvest_sickle', 'life_pendant'], ['bloom_staff', null], ['bloom_staff', 'life_pendant'], ['clover_boots', null], ['clover_boots', 'life_pendant'], ['life_pendant', 'life_pendant']] as const)
    it(`health for a friend from ${item} with ${pendant ?? 'no pendant'}`, () => {
      const { shown, got } = tried(item, pendant, false, (m, ada, foe) => {
        const stay = () => { foe.x = X; foe.z = Z + 1; }, start = m.now();
        if (item === 'clover_boots') m.dash(ada);
        else if (item === 'life_pendant') press(m, ada as never, 'pendant', 1);
        else for (const move of WEAPONS[item].moves) { m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: m.now(), ...(item === 'bloom_staff' && { at: [X, Z - 1] }) } } as never); m.run(move.time, stay); }
        m.run(6500 - (m.now() - start), stay);
      }, item === 'clover_boots' ? 1 : -1);
      // The boots' own part of `heals` doesn't need a hit, and what grows does.
      expect(got() - alone).toBeCloseTo(total(shown.heals) + (item === 'clover_boots' ? shown.grows ?? 0 : 0), 0);
    });
  for (const item of ['thorn_sword', 'acorn_maul'] as const) for (const twice of [false, true]) it(`life that ${item} steals${twice ? ' with a Twin Cherry' : ''}`, () => {
    const mine = (pendant: ItemId | null) => {
      let had = 0, got = 0;
      const { shown } = tried(item, pendant, twice, (m, ada, foe) => {
        drainPlayer(m.adventure, ada, 40); had = healthOf(m.adventure, ada).health;
        for (const move of WEAPONS[item].moves) { m.adventure.receive(ada, { t: 'ask', feature: 'combat', ask: { punch: 0, seen: m.now() } } as never); m.run(move.time, () => { foe.x = X; foe.z = Z + 1; ada.x = X; ada.z = Z; }); }
        m.run(500); got = healthOf(m.adventure, ada).health - had;
      });
      return { shown, got };
    }, { shown, got } = mine('life_pendant');
    expect(got - mine(null).got).toBeCloseTo(total(shown.heals), 0);
  });
});

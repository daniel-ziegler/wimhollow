// Trading with Ondalo: a message can't cheat, nothing is paid twice, and nobody loses what is in their larger bag.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { FEATURES } from '../src/rules/features';
import { ROUND_MS } from '../src/rules/daytime';
import { DISHES } from '../src/rules/dishes';
import { roomOf } from '../src/rules/features/bag';
import { bookOf } from '../src/rules/features/cooking';
import { threaten } from '../src/rules/features/in-combat';
import { PACK_PRICES, traderSpot, WARES } from '../src/rules/features/trader';
import { HAS_STALL } from '../src/rules/builds';
import { WISHES } from '../src/rules/requests';
import { listItems, PACK_ITEMS, SPACES, spacesIn, spacesUsed, stackOf, type Items } from '../src/rules/items';
import { LANDS, WORLDS } from '../src/rules/lands';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.wide]();
function beside(bag: Items, now = () => 1e12) {
  const keep = () => {}, world = new World(map), adventure = new Adventure(world, NEW_ADVENTURE, { now, random: () => 0.5, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, false, true);
  const at = traderSpot(map)!, ada = world.join('Ada', 0, { x: at.x + 2, z: at.z, facing: 0 });
  adventure.joined(ada); adventure.give(ada, bag); adventure.remember(`canoe:rode:${adventure.key(ada)}`, true);
  return { world, adventure, ada, ask: (ask: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature: 'trader', ask: ask as never }) };
}

it('trades each thing once, for its price, and only up close', () => {
  const { adventure, ada, ask } = beside({ glow_gem: 9, glowcap: 9 });
  for (const trade of ['deeper_backpack', 'thorn_sword', 'toString', 5, null]) ask({ trade });
  expect(adventure.bag(ada)).toEqual({ glow_gem: 9, glowcap: 9 });
  const { x, z } = ada; adventure.moveTo(ada, map.spawn.x, map.spawn.z); ask({ trade: 'homeward_button' }); expect(adventure.bag(ada).homeward_button).toBeUndefined();
  adventure.moveTo(ada, x, z); ask({ trade: 'homeward_button' }); ask({ trade: 'homeward_button' });
  expect(adventure.bag(ada)).toEqual({ glow_gem: 6, glowcap: 4, homeward_button: 1 });
});
it('takes home whoever has the button and stands still for three seconds, and nobody in a fight', () => {
  let now = 1e12;
  const { adventure, ada } = beside({}, () => now), { x, z } = ada, go = (on = true) => adventure.receive(ada, { t: 'ask', feature: 'homeward', ask: { go: on } as never });
  const wait = (ms: number) => { for (const end = now + ms; now < end;) { now += 100; FEATURES.homeward.step!(adventure); } }, isHome = () => Math.hypot(ada.x - map.spawn.x, ada.z - map.spawn.z) < 40;
  const hit = () => threaten(adventure, ada);
  go(); wait(7000); expect(isHome()).toBe(false);
  adventure.give(ada, { homeward_button: 1 });
  go(); wait(1500); go(false); wait(4000); expect(isHome()).toBe(false);
  go(); wait(1500); adventure.moveTo(ada, x + 1, z); wait(4000); expect(isHome()).toBe(false);
  go(); wait(1500); hit(); wait(3500); go(); wait(1000); expect(isHome()).toBe(false); wait(6000); expect(isHome()).toBe(false);
  go(); wait(2900); expect(isHome()).toBe(false); wait(200); expect(isHome()).toBe(true);
});
it('has room for more with the Deeper Backpack', () => {
  const { adventure, ada, ask } = beside(WARES.deeper_backpack[0]), before = roomOf(adventure, ada, 'stone');
  ask({ trade: 'deeper_backpack' });
  // One from before there were three of them still counts as nine.
  expect(spacesIn({ deeper_backpack: 1 })).toBe(27); expect(roomOf(adventure, ada, 'stone')).toBeGreaterThanOrEqual(before + 9 * stackOf('stone'));
  adventure.give(ada, { stone: 3000 }); FEATURES.bag.step!(adventure);
  expect(spacesUsed(adventure.bag(ada), [])).toBeGreaterThan(SPACES); expect(roomOf(adventure, ada, 'stone')).toBe(0);
});
it('trades three backpacks and no more, and one message never pays for two', () => {
  const plenty = { reed: 90, branch: 90, glow_gem: 60, beeswax: 60, bell_petal: 60 }, { adventure, ada, ask } = beside(plenty), left: Items = { ...plenty };
  WARES.deeper_backpack.forEach((price, has) => {
    ask({ trade: 'deeper_backpack', has }); ask({ trade: 'deeper_backpack', has });
    for (const [item, count] of listItems(price)) left[item]! -= count;
    expect(adventure.bag(ada)).toEqual({ ...left, deeper_backpack: has + 1 });
  });
  for (const has of [3, 2, 0, -1, 'x']) ask({ trade: 'deeper_backpack', has });
  expect(adventure.bag(ada)).toEqual({ ...left, deeper_backpack: 3 }); expect(spacesIn(adventure.bag(ada))).toBe(45); expect(spacesIn({ deeper_backpack: 9 })).toBe(45);
});
it('gives for what it asks for once, and asks for the next thing in the morning', () => {
  let now = 1e12;
  const { adventure, ada } = beside({ starberry: 1 }, () => now), ask = (what: Record<string, unknown>) => adventure.receive(ada, { t: 'ask', feature: 'requests', ask: what as never });
  ask({ bring: 'garden' }); ask({ hear: true });
  const { x, z } = ada, first = WISHES.carrots, dish = WISHES.bowl;
  adventure.give(ada, { unicorn_carrot: first.many * 2, shining_dewberry_compote: 1 });
  for (const bring of ['toString', 'special', 3, null]) ask({ bring });
  adventure.moveTo(ada, map.spawn.x, map.spawn.z); ask({ bring: 'garden' }); expect(adventure.bag(ada).heartbeet_seed).toBeUndefined();
  adventure.moveTo(ada, x, z); ask({ bring: 'garden' }); ask({ bring: 'garden' }); ask({ hear: true }); ask({ bring: 'garden' });
  expect(adventure.bag(ada)).toMatchObject({ unicorn_carrot: first.many, heartbeet_seed: first.gives.heartbeet_seed });
  // A tasty dish brings twice as much.
  ask({ bring: 'simple' }); expect(adventure.bag(ada)).toMatchObject({ glowcap_seed: dish.gives.glowcap_seed! * 2 }); expect(adventure.bag(ada).shining_dewberry_compote).toBeUndefined();
  // The third one of all brings a page on top.
  now += ROUND_MS; adventure.give(ada, { glowcap: 5 }); ask({ bring: 'garden' });
  expect(adventure.bag(ada).glowcap).toBeUndefined(); expect(bookOf(adventure).pages.some(id => !DISHES[id].page && new Set(DISHES[id].mix).size > 1)).toBe(true);
});

it('sells the three backpacks in any order where they are on trial, and loses nobody a space', () => {
  const all: Items = { ...PACK_PRICES.golden_backpack }, { adventure, ada, ask } = beside(all);
  ask({ backpack: 'golden_backpack' }); expect(adventure.bag(ada)).toEqual(all); // Not on trial here.
  HAS_STALL.add(adventure);
  ask({ trade: 'deeper_backpack' }); for (const backpack of ['toString', 'thorn_sword', 5, null]) ask({ backpack }); expect(adventure.bag(ada)).toEqual(all);
  ask({ backpack: 'golden_backpack' }); expect(adventure.bag(ada)).toEqual({ golden_backpack: 1 });
  adventure.give(ada, PACK_PRICES.flax_backpack); ask({ backpack: 'golden_backpack' }); ask({ backpack: 'flax_backpack' });
  expect(adventure.bag(ada)).toEqual({ golden_backpack: 1, ...PACK_PRICES.flax_backpack }); expect(spacesIn(adventure.bag(ada))).toBe(spacesIn({ deeper_backpack: 3 }));
});

it('gives whoever has Deeper Backpacks the backpack with as many spaces', () => {
  for (const has of [1, 2, 3]) {
    const { adventure, ada } = beside({ deeper_backpack: has, reed: 5 }), before = spacesIn(adventure.bag(ada));
    HAS_STALL.add(adventure); adventure.joined(ada); adventure.joined(ada);
    expect(adventure.bag(ada)).toEqual({ deeper_backpack: has, reed: 5, [PACK_ITEMS[has - 1]!]: 1 }); expect(spacesIn(adventure.bag(ada))).toBe(before);
  }
});

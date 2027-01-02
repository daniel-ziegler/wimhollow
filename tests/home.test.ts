// Choosing a home for the Homeward Button: nobody can be stranded there or get past a closed way with it, the first choice is free and only once, and another one is paid once, beside whoever sells the button.
import { expect, it } from 'vitest';
import { westBy } from '../src/rules/moved';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { chosenHome, homeNear, HOMEWARD, isShutOff, MOVES } from '../src/rules/features/homeward';
import { FEATURES } from '../src/rules/features';
import { clearMist } from '../src/rules/features/mist';
import { setSpiritStage } from '../src/rules/features/stump-spirit-stage';
import { SPIRIT_AT } from '../src/rules/stump-spirit';
import { traderSpot } from '../src/rules/features/trader';
import { LANDS, WORLDS } from '../src/rules/lands';
import { fromMarket } from '../src/rules/market';
import { World } from '../src/rules/world';

const map = LANDS[WORLDS.divided](), at = traderSpot(map)!;
function begin() {
  let now = 1e12;
  const keep = () => {}, world = new World(map), adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: () => 0.5, cleared: keep, tell: keep, keep: { thing: keep, thingGone: keep, bag: keep, recipe: keep, note: keep } }, true, true);
  const ada = world.join('Ada', 0, { x: at.x + 2, z: at.z, facing: 0 });
  adventure.joined(ada); adventure.remember(`canoe:rode:${adventure.key(ada)}`, true);
  const ask = (what: object) => adventure.receive(ada, { t: 'ask', feature: 'homeward', ask: what as never });
  const wait = (ms: number) => { for (const end = now + ms; now < end;) { now += 100; FEATURES.homeward.step!(adventure); } };
  return { adventure, ada, ask, wait };
}

it('is only where people can stand and walk to everything else, and never behind a closed way', () => {
  const { adventure, ada } = begin(), { land } = adventure, isFree = (x: number, z: number) => land.isFree(x, z, undefined, false);
  for (const gate of adventure.thingsOf('beach_gate')) adventure.change(gate, { open: true });
  const every = (cleared: boolean) => {
    const homes: { x: number; z: number }[] = [];
    for (let z = -390; z < map.size; z += 29) for (let x = -390; x < map.size; x += 29) { const home = homeNear(adventure, ada, { x, z }, true); if (typeof home !== 'string') homes.push(home); }
    expect(homes.filter(home => !land.isFree(home.x, home.z) || isShutOff(land, home, cleared))).toEqual([]);
    return homes;
  };
  const few = every(false);
  expect(few.length).toBeGreaterThan(100);
  expect(homeNear(adventure, ada, fromMarket(0, 20, westBy(map)), true)).toBe('closed');
  clearMist(adventure);
  for (const door of adventure.thingsOf('moon_door')) adventure.change(door, { open: true });
  const homes = every(true);
  expect(homes.length).toBeGreaterThan(few.length);
  // All ground that can be walked to from the beach, in steps of half a tile, wading too.
  const start = land.nearestFree(at.x + 2, at.z), name = (x: number, z: number) => Math.round(x * 2) * 10000 + Math.round(z * 2), first = [Math.round(start.x * 2) / 2, Math.round(start.z * 2) / 2] as const, reached = new Set([name(...first)]), todo = [first];
  for (const [x, z] of todo) for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) { const to = [x + dx, z + dz] as const, n = name(...to); if (!reached.has(n) && (isFree(...to) || land.canWalk(...to))) { reached.add(n); todo.push(to); } }
  expect(homes.filter(home => ![0, 0.5].some(a => [0, 0.5].some(b => reached.has(name(Math.floor(home.x * 2) / 2 + a, Math.floor(home.z * 2) / 2 + b)))))).toEqual([]);
}, 120_000);

it('is chosen once for nothing, and then paid for once, beside the old spirit', () => {
  const { adventure, ada, ask, wait } = begin(), start = map.spawn, spot = homeNear(adventure, ada, { x: at.x + 6, z: at.z }, true), other = homeNear(adventure, ada, { x: at.x + 14, z: at.z - 8 }, true);
  if (typeof spot === 'string' || typeof other === 'string') throw new Error('No room on the beach');
  ask({ home: spot, all: true }); expect(chosenHome(adventure, ada)).toBeNull();
  adventure.give(ada, { homeward_button: 1, glow_gem: 20, branch: 40 });
  for (const home of [null, 5, {}, { x: 1e300, z: 0 }, { x: '1', z: 2 }, { x: NaN, z: 1 }]) ask({ home, tries: home, all: true });
  expect(chosenHome(adventure, ada)).toBeNull();
  // Where nobody has been.
  ask({ home: { x: start.x, z: start.z } }); expect(chosenHome(adventure, ada)).toBeNull();
  ask({ home: spot, all: true }); ask({ home: other, all: true }); expect(chosenHome(adventure, ada)).toEqual(spot);
  adventure.moveTo(ada, start.x, start.z); ask({ home: other, moves: true, all: true }); expect(chosenHome(adventure, ada)).toEqual(spot);
  ask({ go: true }); wait(HOMEWARD.goes + 200); expect(Math.hypot(ada.x - spot.x, ada.z - spot.z)).toBeLessThan(1);
  adventure.moveTo(ada, at.x + 2, at.z); ask({ home: other, moves: true, all: true }); expect(chosenHome(adventure, ada)).toEqual(spot);
  setSpiritStage(adventure, ada, 'done'); adventure.moveTo(ada, SPIRIT_AT.x + 2.8, SPIRIT_AT.z + 2.8); ask({ home: other, moves: true, all: true }); ask({ home: other, moves: true, all: true });
  expect(chosenHome(adventure, ada)).toEqual(other); expect(adventure.bag(ada)).toMatchObject({ glow_gem: 20 - MOVES.glow_gem, branch: 40 - MOVES.branch });
});

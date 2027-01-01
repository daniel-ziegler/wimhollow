// Houses: what makes one, that going in and out again brings no second buff, and that the stages begin right before a level.
import { describe, expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { piecesOf } from '../src/rules/features/first-room';
import { houses, type HouseNews } from '../src/rules/features/houses';
import { fromHome } from '../src/rules/features/fed';
import { beginStage } from '../src/rules/features/stages';
import { AWAY, buildingsIn, HOUSE_FROM, houseLevelAt } from '../src/rules/house-levels';
import { Land } from '../src/rules/land';
import { HOME, LANDS, WORLDS } from '../src/rules/lands';
import { seeded, type WorldMap } from '../src/rules/map';
import type { ThingKind, ThingState } from '../src/rules/things';
import { DIAGONAL } from '../src/rules/wall-forms';
import { World } from '../src/rules/world';

const grass: WorldMap = { size: 30, scenery: [], spawn: { x: 2, z: 2 }, tiles: Array(900).fill('grass') };
type Put = readonly [kind: ThingKind, x: number, z: number, state?: ThingState];
const all = (...puts: Put[]) => { const land = new Land(grass), things = puts.map(([kind, x, z, state = {}], i) => ({ id: i + 1, kind, x, z, state })); for (const t of things) land.putThing(t); return buildingsIn(land, things); };
const room = (x: number, z: number): Put[] => piecesOf({ x, z }).map(p => [p.kind, p.x, p.z, { turn: p.turn }]), roof = (x: number, z: number): Put[] => room(x, z).filter(p => p[0] === 'floor').map(p => ['roof', p[1], p[2]]);

describe('a house', () => {
  it('needs nine tiles, a door, walls and a roof', () => {
    expect(all(...room(10, 10)).map(h => h.lacks)).toEqual(['roof']);
    expect(all(...room(10, 10), ...roof(10, 10).slice(1)).map(h => h.lacks)).toEqual(['roof']);
    expect(all(...room(10, 10), ...roof(10, 10))).toMatchObject([{ lacks: null, tiles: 9, points: 0 }]);
    expect(all(...room(10, 10).filter(p => p[0] !== 'door'), ...roof(10, 10))).toEqual([]);
    // Two rooms that share a wall are one house, and a house turned by 45 degrees counts too, once it is large enough.
    const shared = [...room(10, 10), ...room(13, 10).filter(p => p[1] !== 13), ...roof(10, 10), ...roof(13, 10)];
    expect(all(...shared)).toMatchObject([{ lacks: null, tiles: 18 }]);
    const slanted: Put[] = [['floor', 12, 12, { form: DIAGONAL }], ['wall', 11.5, 11.5, { form: DIAGONAL, turn: 0 }], ['wall', 12.5, 12.5, { form: DIAGONAL, turn: 0 }], ['wall', 12.5, 11.5, { form: DIAGONAL, turn: 1 }], ['door', 11.5, 12.5, { form: DIAGONAL, turn: 1 }]];
    expect(all(...slanted).map(h => h.lacks)).toEqual(['small']);
  });
  it('may have an upper floor in place of a roof, with a terrace, and openings over its stairs', () => {
    const xs = [10, 11, 12, 13, 14, 15], zs = [10, 11, 12, 13, 14], spots = xs.flatMap(x => zs.map(z => [x + 0.5, z + 0.5] as const)), up = { story: 1 };
    const isCorner = (x: number, z: number) => x === 10.5 && z === 10.5, isStairs = (x: number, z: number) => x === 15.5 && z > 11 && z < 14;
    const ground: Put[] = [
      ...spots.filter(([x, z]) => !isCorner(x, z)).map(([x, z]): Put => ['floor', x, z]), ['wall', 10.5, 10.5, { form: DIAGONAL, turn: 0 }],
      ...xs.flatMap((x): Put[] => [...(x > 10 ? [['wall', x + 0.5, 10, { turn: 0 }] as Put] : []), [x === 12 ? 'door' : 'wall', x + 0.5, 15, { turn: 0 }]]),
      ...zs.flatMap((z): Put[] => [...(z > 10 ? [['wall', 10, z + 0.5, { turn: 1 }] as Put] : []), ['wall', 16, z + 0.5, { turn: 1 }]]),
      ['stairs', 15.5, 12.5, { tall: true, turn: 0 }],
    ];
    const floors = spots.filter(([x, z]) => !isCorner(x, z) && !isStairs(x, z)).map(([x, z]): Put => ['floor', x, z, up]);
    // A smaller room upstairs, with its own walls and roof. The rest up there is a terrace.
    const upstairs: Put[] = [...xs.map((x): Put => ['wall', x + 0.5, 13, { turn: 0, ...up }]), ...spots.filter(([, z]) => z < 13).map(([x, z]): Put => ['roof', x, z, up])];
    expect(all(...ground)).toMatchObject([{ lacks: 'roof', begun: false }]);
    expect(all(...ground, ...floors, ...upstairs)).toMatchObject([{ lacks: null, bare: 0 }]);
    expect(all(...ground, ...floors)).toMatchObject([{ lacks: null }]);
    // Without the floor over the front rows, it says how much is missing there.
    expect(all(...ground, ...floors.filter(([, , z]) => z < 13), ...upstairs)).toMatchObject([{ lacks: 'roof', begun: true, bare: 9 }]);
    expect(all(...ground, ...roof(10, 10), ...roof(13, 10), ...floors.filter(([, , z]) => z > 13))).toMatchObject([{ lacks: null }]);
  });
  it('counts more of the same less, and nothing outside', () => {
    const chairs = (n: number, x = 11.5): Put[] => Array.from({ length: n }, () => ['furniture', x, 11.5, { piece: 'oak_seat' }]), points = (...more: Put[]) => all(...room(10, 10), ...roof(10, 10), ...more)[0]!.points;
    expect(points(...chairs(1))).toBeGreaterThan(points(...chairs(2)) - points(...chairs(1)));
    expect(points(...chairs(9))).toBe(points(...chairs(4)));
    expect(points(...chairs(1, 14))).toBe(0);
  });
});

it('gives what people picked once they leave, and not again right away', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS[HOME]]()), heard: HouseNews[] = [];
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), {
      now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
      failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: m => { if (m.t === 'news' && m.feature === 'houses') heard.push(m.news as unknown as HouseNews); },
    }, false, true, true);
  const you = world.join('You', 0), wait = (ms: number) => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } }, last = () => heard.at(-1)!;
  beginStage(adventure, you, 'house', wait);
  adventure.joined(you);
  wait(1500);
  expect(last()).toMatchObject({ by: true, inside: false, house: { level: 1, points: 13 } });
  const out = { x: you.x, z: you.z };
  adventure.add('furniture', out.x - 0.4, out.z - 2.6, { piece: 'oak_light', way: 0, on: 0 });
  wait(1500);
  expect(last().house!.level).toBe(2);
  houses.ask!(adventure, you, { pick: 'brisk_walk' });
  houses.ask!(adventure, you, { pick: 'full_heart' });
  expect(last().picks).toEqual(['brisk_walk']);
  const go = (inside: boolean) => { adventure.moveTo(you, out.x, inside ? out.z - 2 : out.z + 2); wait(500); };
  go(true); go(false);
  expect(last().on).toBeNull();
  go(true); wait(AWAY.rests); go(false);
  expect(last().on!.ids).toEqual(['brisk_walk']);
  expect([fromHome(you).walks, you.quick]).toEqual([0.1, expect.closeTo(1.1, 1)]);
  const { left } = last().on!;
  wait(5000); go(true); go(false);
  expect(last().on!.left).toBeLessThan(left - 5000);
  wait(AWAY.lasts[0]);
  expect([last().on, fromHome(you).walks]).toEqual([null, 0]);
}, 120_000);

it('has a large house just below the highest level', () => {
  let now = 1e12;
  const skip = () => {}, world = new World(LANDS[WORLDS[HOME]]());
  const adventure = new Adventure(world, structuredClone(NEW_ADVENTURE), { now: () => now, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip }, false, true, true);
  const you = world.join('You', 0);
  beginStage(adventure, you, 'large-house', ms => { for (let t = 0; t < ms; t += 50) { now += 50; world.step(50); adventure.step(); } });
  const house = buildingsIn(adventure.land, [...adventure.things.values()]).find(h => h.many.upstairs)!, next = HOUSE_FROM.at(-1)! - house.points;
  expect([house.lacks, houseLevelAt(house.points)]).toEqual([null, HOUSE_FROM.length - 1]);
  expect(next).toBeLessThanOrEqual(4);
}, 120_000);

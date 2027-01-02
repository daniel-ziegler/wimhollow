// Nobody can walk a path that something stands on, and nobody sees it while trying a change elsewhere. On the land that everyone plays on, every path is free, except for what belongs there.
import { expect, it } from 'vitest';
import { Adventure, NEW_ADVENTURE } from '../src/rules/adventure';
import { GRANDS } from '../src/rules/areas-map';
import { CLIMB_SHRINES } from '../src/rules/climb';
import { climbPath } from '../src/rules/climb-paths';
import { LANDS, STAYED, WORLDS } from '../src/rules/lands';
import { seeded } from '../src/rules/map';
import { mountainPath } from '../src/rules/mountain-path';
import { ruinSolidsOf } from '../src/rules/small-ruins';
import { solidRadius } from '../src/rules/things';
import { World } from '../src/rules/world';

/** In tiles from the middle of a path, which reaches about one to each side. */
const FREE = 0.8;
/** Bridges, the two old gates under the giant trees, a gate that a path goes through, a boat where one ends at a lake, and the camp that lies across the pass. */
const BELONGS = /bridge|^giants-ruin1$|^landmark ((gatearch|boat) |\w+ of pass$)/;
/** Flat on the ground, where the homelands' people walk, so nobody is in the way of them. */
const PRINTS = /^(paw|boot)prints$/;

it('leaves every path free', () => {
  const skip = () => {}, { map, land } = (() => { const world = new World(LANDS[WORLDS.divided]()); return { map: world.land.map, land: world }; })();
  const adventure = new Adventure(land, structuredClone(NEW_ADVENTURE), { now: () => 1e12, moment: () => 0, random: seeded(1), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip }, failed: (_, error) => { throw error; }, cleared: skip, felled: skip, grown: skip, tell: skip }, false, true, true);
  // The ways that camps have of their own may have a chest or a tent on them, so this asks for those of the land without camps.
  const { felled } = land.land, later = mountainPath(map), ways = LANDS[STAYED]().wild!.path, path = (x: number, z: number) => later.reduce((least, [a, b]) => Math.min(least, Math.hypot(a - x, b - z)), Math.min(ways(x, z), climbPath(x, z)));
  const keyOf = (id: number) => { const s = map.scenery.find(o => o.id === id); return s?.kind === 'grand' ? GRANDS[s.look!]!.key : `${s?.kind}`; };
  const found = [
    ...map.scenery.filter(s => s.radius > 0 && !felled.has(s.id)).map(s => ({ what: `${s.kind} ${s.id}`, x: s.x, z: s.z, radius: s.radius })),
    // Without a number they are the edges of steps and cliffs.
    ...(map.solids ?? []).filter(s => s.of !== undefined && !felled.has(s.of) && path(s.x, s.z) - s.radius < FREE).map(s => ({ what: `${keyOf(s.of!)}`, x: s.x, z: s.z, radius: s.radius })),
    ...ruinSolidsOf(map).map(s => ({ what: 'small ruin', ...s })),
    ...CLIMB_SHRINES.map(s => ({ what: 'shrine', ...s, radius: 0.62 })),
    ...(['waystone', 'landmark', 'camp_chest', 'ore_rock', 'hideaway'] as const).flatMap(kind => adventure.thingsOf(kind)).filter(t => !PRINTS.test(String(t.state.look))).map(t => ({ what: `${t.kind} ${String(t.state.stone ?? `${String(t.state.look)} of ${String(t.state.camp)}`)}`, x: t.x, z: t.z, radius: solidRadius(t) ?? 0 })),
  ];
  expect(found.filter(s => !BELONGS.test(s.what) && path(s.x, s.z) - s.radius < FREE).map(({ what, x, z }) => `${what} at ${x.toFixed(1)}, ${z.toFixed(1)}`)).toEqual([]);
}, 60_000);

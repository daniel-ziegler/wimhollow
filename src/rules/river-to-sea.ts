// The Boulder Brook from the sea on. It began at a spring in the grass, and now its water comes in from the bay below that and runs on through the same bends. Three more bridges go over it where the ones from before are far apart.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer look needs a new layer and a new name in lands.ts.
import { listsKnown } from './ahead';
import { GRANDS } from './areas-map';
import { bridgeAt, sidesOf, type Bridge, type River } from './brook';
import { SEA, type Coast } from './coast';
import { WADE } from './config';
import { CHUNK, noise, type Wild } from './forest';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { along } from './trail';

type Point = readonly [x: number, z: number];
const length = (x: number, z: number) => Math.sqrt(x * x + z * z), held = (n: number) => Math.min(1, Math.max(0, n)), smooth = (n: number) => { const t = held(n); return t * t * (3 - 2 * t); };
const SIN = 0.6691, COS = 0.7431; // the camera is turned by 42 degrees

/** From far out in the bay to just before the old spring. */
const FROM_SEA: readonly Point[] = [[392, 722], [385, 709], [377, 697], [367, 689], [356, 689], [346, 685], [341, 676], [336, 667], [328, 661]];
/** Where it comes in, with the sand there. The coast around it was a cliff before. */
const MOUTH = { x: 377, z: 694, wide: 15, inland: 7, reach: 34, round: 14 } as const;
/** How far its water reaches to each side: on land, and where it meets the sea. */
const HALF = { land: 2.5, sea: 3.7, over: 20 } as const;
/** Two over its first stretch, and one in the widest gap further down. */
const BRIDGES: readonly { readonly x: number; readonly z: number; readonly turn: Bridge }[] = [{ x: 357.2, z: 689, turn: 3 }, { x: 325, z: 652.3, turn: 5 }, { x: 163.9, z: 343.4, turn: 5 }];
const FIRST = 2_200_000;

/** The same river with that in front. */
function longer(river: River): River {
  const spring = river.course[0]!, ahead = along([...FROM_SEA, spring, river.course[3]!], 9).slice(0, FROM_SEA.length * 9), many = ahead.length;
  let course: Point[] = [...ahead, ...river.course];
  // Evened out, as the rest of it is, so that the two meet without a corner.
  for (let k = 0; k < 5; k++) course = course.map(([x, z], i): Point => { const a = course[i - 1], b = course[i + 1]; return a && b && i < many ? [x / 2 + (a[0] + b[0]) / 4, z / 2 + (a[1] + b[1]) / 4] : [x, z]; });
  const run = course.reduce<number[]>((all, [x, z], i) => { const b = course[i - 1]; all.push(b ? all[i - 1]! + length(x - b[0], z - b[1]) : 0); return all; }, []), { ride } = river;
  return { ...river, course, run, comes: true, ...(ride && { ride: { ...ride, from: ride.from + run[many]! } }) };
}

export function withRiverToSea(land: WorldMap): WorldMap {
  const old = land.wild!, sea = old.coast!, { size } = land, river = longer(old.river!), fresh = river.course.slice(0, FROM_SEA.length * 9 + 3);
  const xs = fresh.map(p => p[0]), zs = fresh.map(p => p[1]), WEST = Math.min(...xs) - 12, EAST = Math.max(...xs) + 12, NORTH = Math.min(...zs) - 12, SOUTH = Math.max(...zs) + 12;
  /** Tiles to the middle of the new stretch. */
  const toMiddle = (x: number, z: number) => {
    if (x < WEST || x > EAST || z < NORTH || z > SOUTH) return 99;
    let near = 99;
    for (let i = 1; i < fresh.length; i++) { const [ax, az] = fresh[i - 1]!, [bx, bz] = fresh[i]!, dx = bx - ax, dz = bz - az, t = held(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); near = Math.min(near, length(ax + dx * t - x, az + dz * t - z)); }
    return near;
  };
  const toMouth = (x: number, z: number) => length(x - MOUTH.x, z - MOUTH.z), atMouth = (x: number, z: number) => toMouth(x, z) < MOUTH.reach;
  /** Tiles to its bank, before the corners at the sea are made round. */
  const bank = (x: number, z: number) => {
    const off = toMiddle(x, z); if (off > 12) return 99;
    const wide = HALF.land + (HALF.sea - HALF.land) * smooth(1 - (sea.land(x, z) - 2) / HALF.over), rough = held((sea.land(x, z) - 3) / 6);
    let near = off - wide - ((noise(x * 0.12, z * 0.12, 985) - 0.5) * 0.9 + (noise(x * 0.8, z * 0.8, 986) - 0.5) * 0.4) * rough;
    for (const b of BRIDGES) { const far = length(x - b.x, z - b.z); if (far < 8) near = Math.max(near, off - 2.1 - Math.max(0, far - 2.6) * 0.3); }
    return near;
  };
  const rounded = (x: number, z: number) => {
    if (!atMouth(x, z)) return 0;
    const near = sea.land(x, z); if (near > MOUTH.round + 9) return 0;
    const both = Math.max(0, MOUTH.round - Math.abs(near - Math.min(9, bank(x, z)))) / MOUTH.round;
    return both * both * MOUTH.round * 0.25 * smooth((MOUTH.reach - toMouth(x, z)) / 8);
  };

  // ---- the sea there, which is low below a cliff and comes up to the sand ----
  const toSand = (x: number, z: number) => toMouth(x, z) - MOUTH.wide - 5 * (noise(x / 9 + 60, z / 9 + 60, 995) - 0.5);
  const landAt = (x: number, z: number) => (atMouth(x, z) ? sea.land(x, z) - rounded(x, z) : sea.land(x, z));
  const wet = (x: number, z: number, near: number, rim: number) => { const k = held(-toSand(x, z) / 3); return held((rim * (1 - k) - near) / (0.05 + (WADE - 0.05) * k)); };
  const coast: Coast = {
    ...sea, land: landAt, rounded: (x, z) => Math.max(sea.rounded(x, z), rounded(x, z)),
    sand: (x, z) => { const out = -toSand(x, z); return out < -4 ? sea.sand(x, z) : Math.max(sea.sand(x, z), Math.min(out * 0.8, MOUTH.inland - landAt(x, z)) + (noise(x / 3.2 + 60, z / 3.2 + 60, 873) - 0.5) * 2.6); },
    level: (x, z) => Math.max(sea.level(x, z), SEA.low + (SEA.beach - SEA.low) * smooth(1 - (toSand(x, z) - 2) / 13)),
    wading: (x, z) => { if (!atMouth(x, z)) return sea.wading(x, z); const deep = landAt(x, z); return deep > 1 ? 0 : wet(x, z, deep * 0.4 / Math.max(0.1, length(landAt(x + 0.2, z) - landAt(x - 0.2, z), landAt(x, z + 0.2) - landAt(x, z - 0.2))), 0); },
    laid: (x, z) => { if (!atMouth(x, z)) return sea.laid(x, z); const deep = landAt(x, z); return deep > 1 ? 0 : wet(x, z, deep, 0.6); },
  };
  const water = (x: number, z: number) => { const near = bank(x, z); return near > 20 && !atMouth(x, z) ? 99 : near - rounded(x, z); };
  const shore = (x: number, z: number) => Math.min(old.shore(x, z), water(x, z));
  // No way of any kind runs there, apart from the bridges.
  const dry = (of: (x: number, z: number) => number) => (x: number, z: number) => (water(x, z) < 0.9 ? 99 : of(x, z));

  // ---- bridges, and room for all of it ----
  const added = BRIDGES.map(({ x, z, turn }, i): Scenery => ({ id: FIRST + i, kind: 'grand', x, z, radius: -1, size: 1, look: GRANDS.findIndex(g => g.key === `brook-bridge${turn + 1}`) }));
  const sides = BRIDGES.flatMap(({ x, z, turn }, i): Solid[] => sidesOf(turn).map(([a, b, radius]) => ({ x: x + a, z: z + b, radius, of: FIRST + i })));
  const stays = (s: Scenery) => {
    const far = BRIDGES.reduce((least, b) => Math.min(least, length(b.x - s.x, b.z - s.z)), 99), near = water(s.x, s.z);
    if ((near > 12 && far > 20 && toMouth(s.x, s.z) > MOUTH.wide + 12) || s.kind === 'vine' || (s.kind === 'grand' && s.radius === -1)) return true;
    const tree = s.kind === 'oak' || s.kind === 'hollowtree', foot = s.kind === 'grand' ? Math.max(0.5, GRANDS[s.look!]!.foot) : 0;
    if (near < (tree ? 1.8 : foot + 0.9) || far < (tree ? 9.5 : 8) + foot || (toMouth(s.x, s.z) < MOUTH.wide + 4 && coast.sand(s.x, s.z) > (tree ? -2 : -0.6)) || landAt(s.x, s.z) < (tree ? 2.4 : 1.2)) return false;
    // No treetop hides the water, the sand or a bridge.
    if (tree) for (let up = 2; up <= 7; up++) { const x = s.x - SIN * up, z = s.z - COS * up; if (BRIDGES.some(b => length(b.x - x, b.z - z) < 9) || (up < 6 && (water(x, z) < 0 || (toMouth(x, z) < MOUTH.wide && coast.sand(x, z) > 0)))) return false; }
    return true;
  };
  const known = new Map<number, Scenery[]>(), gone = new Set<number>(), scenery = (listsKnown() ? [] : land.scenery.filter(s => stays(s) || (gone.add(s.id), false))).concat(added);
  const wild: Wild = {
    ...old, shore, coast, river, path: dry(old.path), ...(old.earthen && { earthen: dry(old.earthen) }), decks: [...old.decks ?? [], ...BRIDGES.map(b => bridgeAt(b.x, b.z, b.turn))],
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let all = known.get(key); if (!all) known.set(key, all = [...old.scenery(cx, cz).filter(stays), ...added.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)]); return all; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5;
    if (water(x, z) < -0.1) return 'water';
    if (!atMouth(x, z)) return tile;
    return coast.laid(x, z) > 0.1 || (landAt(x, z) < 1.4 && coast.sand(x, z) < 0) ? 'water' : tile === 'water' ? 'grass' : tile;
  });
  return { ...land, tiles, scenery, wild, solids: [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...sides] };
}

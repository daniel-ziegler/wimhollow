// What grows on the ground of each area, and how its grass and light differ from the rest of its biome. Only for looks, so it can be changed at any time.
import { finished } from '../ahead';
import * as THREE from 'three';
import { AREAS, type AreaId } from '../../../rules/areas-map';
import type { People } from '../../../rules/countries';
import { chance, noise, type Wild } from '../../../rules/forest';
import { STYLE, type PlantKind } from '../forest/style';
import { PRETTIER } from '../prettier';

type Plant = readonly [kind: PlantKind, color: number];
const patch = (x: number, z: number, wide: number, salt: number) => noise(x / wide + 50, z / wide + 50, salt);
const LITTLE: readonly Plant[] = [['daisy', 0], ['poppy', 0], ['lupin', 0], ['foxglove', 0], ['wild', 0], ['daisy', 1], ['iris', 1]];
/** The flowers of the start in small drifts. More of them for a lower `from`. */
function drifts(x: number, z: number, roll: number, from: number): Plant | null {
  if (roll >= 0.5) return null;
  let best: Plant | null = null, most = from;
  LITTLE.forEach((plant, i) => { const v = patch(x, z, 1.9, 200 + i * 13); if (v > most) { most = v; best = plant; } });
  return best;
}
const AMONG_BIRCHES: readonly Plant[] = [['poppy', 0], ['daisy', 0], ['foxglove', 1], ['wild', 0], ['daisy', 1]];

/** South of here nobody comes by in the canoe or on the way to it. The main path keeps what it has. */
const BESIDE = 380;
/** Between the boulders: clumps of fern with open grass around them, and long drifts of blue and violet irises with some white ones. */
function amongBoulders(x: number, z: number, roll: number, shore: number): Plant | null {
  const blue = patch(x, z, 5.2, 61), edge = patch(x, z, 1.7, 62), fern = patch(x, z, 2.6, 40);
  if (blue + (edge - 0.5) * 0.35 > (shore < 2.5 ? 0.5 : 0.6)) return roll < 0.46 ? ['iris', patch(x, z, 3.4, 63) > 0.5 ? 2 : 1] : roll > 0.975 ? ['iris', 0] : null;
  if (fern > 0.64) return roll < 0.3 ? ['fern', 0] : null;
  return fern < 0.27 && roll < 0.42 ? ['wild', 0] : patch(x, z, 2.2, 64) > 0.74 && roll < 0.42 ? ['daisy', 1] : null;
}

/** What grows at a spot of an area instead of grass. roll: a number by chance from 0 to 1. */
const GROWS: Record<AreaId, (x: number, z: number, roll: number, shore: number) => Plant | null> = {
  giants: (x, z, roll) => drifts(x, z, roll, sunSpot(x, z) > 0.5 ? 0.7 : 0.8) ?? (patch(x, z, 3.4, 3) > 0.57 && roll < 0.28 ? ['fern', 0] : patch(x, z, 2.6, 9) > 0.68 && roll < 0.22 ? ['broad', 0] : roll > 0.994 ? ['daisy', 0] : null),
  birches: (x, z, roll) => {
    const own = drifts(x, z, roll, 0.86), n = patch(x, z, 4.4, 14), m = patch(x, z, 2, 33);
    if (own && own[0] !== 'lupin') return own;
    if (n > 0.28 && m > 0.24) { if (roll < 0.56) return ['lupin', 0]; if (roll > 0.955) return AMONG_BIRCHES[Math.floor(chance(Math.floor(x * 1.2), Math.floor(z * 1.2), 8) * 5)]!; }
    return m > 0.72 && roll < 0.24 ? ['fern', 0] : n < 0.2 && roll < 0.3 ? ['wild', 0] : null;
  },
  // Fewer small flowers and ferns than elsewhere, so that the large ones show.
  flowers: (x, z, roll) => drifts(x, z, roll, 0.82) ?? (patch(x, z, 2.6, 6) > 0.76 && roll < 0.3 ? ['fern', 0] : patch(x, z, 2.2, 40) < 0.27 && roll < 0.3 ? ['broad', 0] : null),
  brook: (x, z, roll, shore) => {
    if (PRETTIER.brook && z > BESIDE) return amongBoulders(x, z, roll, shore);
    const n = patch(x, z, 2.6, 12), m = patch(x, z, 2.2, 40);
    if (shore < 1.4 && n > 0.6 && roll < 0.3) return ['iris', 0];
    return m > 0.5 && roll < 0.3 ? ['fern', 0] : m < 0.24 && roll < 0.4 ? ['wild', 0] : n < 0.24 && roll < 0.3 ? ['broad', 0] : null;
  },
  caps: (x, z, roll) => { const m = patch(x, z, 2.4, 19); return patch(x, z, 2.8, 5) > 0.66 && roll < 0.4 ? ['dusktuft', 0] : m > 0.68 && roll < 0.4 ? ['snowbell', 0] : m < 0.24 && roll < 0.35 ? ['duskfern', 0] : null; },
  glow: (x, z, roll) => (patch(x, z, 2.8, 5) > 0.62 && roll < 0.4 ? ['duskfern', 0] : patch(x, z, 2.2, 19) > 0.68 && roll < 0.4 ? ['spire', 0] : null),
  shelves: (x, z, roll) => { const m = patch(x, z, 2.4, 19); return patch(x, z, 2.8, 5) > 0.62 && roll < 0.4 ? ['duskfern', 0] : m > 0.7 && roll < 0.4 ? ['dusktuft', 0] : m < 0.22 && roll < 0.4 ? ['spire', 1] : null; },
  puffs: (x, z, roll) => { const m = patch(x, z, 2.4, 19); return patch(x, z, 3, 5) > 0.66 && roll < 0.42 ? ['dusktuft', 0] : m > 0.7 && roll < 0.4 ? ['spire', 0] : m < 0.3 && roll < 0.3 ? ['snowbell', 1] : null; },
};
type Grower = (x: number, z: number, roll: number, shore: number) => Plant | null;
/** What grows in the homelands of those who changed it (rules/countries.ts). Everywhere else the area's own plants stay. */
const AMONG: { readonly [P in People]?: Grower } = {
  // Golden bracken in wide drifts, with open grass between them and hardly any flowers.
  cubs: (x, z, roll) => {
    const gold = patch(x, z, 4.2, 71);
    if (gold > 0.5) return roll < 0.3 || roll > 0.9 ? ['bracken', 0] : null;
    return gold < 0.3 && roll < 0.2 ? ['fern', 0] : roll > 0.992 ? ['poppy', 0] : null;
  },
  // More flowers than anywhere else, in wide fields of one kind each.
  bees: (x, z, roll) => {
    const kind = patch(x, z, 5.5, 72), much = patch(x, z, 2.1, 73);
    if (much < 0.3) return roll < 0.14 ? ['daisy', 0] : null;
    return roll < 0.5 ? (kind > 0.58 ? ['poppy', 0] : kind > 0.44 ? ['daisy', 0] : ['lupin', 0]) : roll > 0.97 ? ['foxglove', 0] : null;
  },
  nets: (x, z, roll, shore) => (shore < 4 && patch(x, z, 2.4, 74) > 0.42 && roll < 0.4 ? ['reed', 0] : patch(x, z, 3, 75) > 0.64 && roll < 0.3 ? ['broad', 0] : null),
  dancers: (x, z, roll) => { const m = patch(x, z, 2.6, 76); return m > 0.5 && roll < 0.42 ? ['snowbell', 0] : m < 0.28 && roll < 0.3 ? ['dusktuft', 0] : null; },
  // Trodden down by many feet: short grass, and plants only in a few clumps.
  shields: (x, z, roll) => (patch(x, z, 2.2, 77) > 0.74 && roll < 0.4 ? ['spire', 1] : null),
  imps: (x, z, roll) => (patch(x, z, 2.2, 78) > 0.76 && roll < 0.4 ? ['dusktuft', 0] : null),
  // The old street grows over.
  watch: (x, z, roll) => { const m = patch(x, z, 3.2, 79); return m > 0.52 && roll < 0.44 ? ['fern', 0] : m < 0.24 && roll < 0.3 ? ['broad', 0] : null; },
  pandas: (x, z, roll) => { const m = patch(x, z, 3.4, 80); return m > 0.46 && roll < 0.4 ? ['broad', 0] : m < 0.26 && roll < 0.3 ? ['fern', 0] : null; },
};
/** The plant of an area at a spot, null for grass, or undefined outside all areas. */
export function floraAt(wild: Wild, x: number, z: number, roll: number, shore: number): Plant | null | undefined {
  const n = wild.area?.(x, z) ?? -1;
  // Toward its edge an area gives way, one plant after another.
  if (n < 0 || wild.deep!(x, z) < 3.5 * chance(Math.floor(x * 1.7), Math.floor(z * 1.7), 811)) return undefined;
  // In a homeland its own plants take the place of most others, one after another toward its edge.
  const own = wild.country?.(x, z) ?? 0;
  if (own > 0 && chance(Math.floor(x * 1.3), Math.floor(z * 1.3), 813) < own) { const grows = AMONG[wild.people!(x, z)!]; if (grows) return grows(x, z, roll, shore); }
  return GROWS[AREAS[n]!.id](x, z, roll, shore);
}

const PLACE = Object.fromEntries(AREAS.map((a, i) => [a.id, i])) as Record<AreaId, number>;
/** How much of an area is at a spot, from 0 to 1. */
export const shareOf = (wild: Wild | undefined, id: AreaId, x: number, z: number) => (wild?.area?.(x, z) === PLACE[id] ? Math.min(1, wild.deep!(x, z) / 7) : 0);

/** The higher, the less sun gets through. */
const SUNNY = 0.595;
/** Where the sun gets through between the giant trees, from 0 to 1. Noise alone makes crosses and bars along the tiles, so two turned ones are mixed, and bent. */
export const sunSpot = (x: number, z: number) => {
  const a = x + (noise(x * 0.35, z * 0.35, 823) - 0.5) * 3, b = z + (noise(x * 0.35, z * 0.35, 824) - 0.5) * 3;
  const mixed = (noise(a * 0.2 + b * 0.13 + 7, b * 0.2 - a * 0.13 + 3, 821) + noise(a * 0.1 - b * 0.24 + 40, b * 0.1 + a * 0.24 + 40, 825)) / 2;
  return Math.min(1, Math.max(0, (mixed + (noise(x * 0.9, z * 0.9, 822) - 0.5) * 0.08 - SUNNY) * 18 + 0.5));
};
/** How much sun reaches the ground: 1 everywhere but under the giant trees. */
export const sunUnder = (wild: Wild, x: number, z: number) => { const k = shareOf(wild, 'giants', x, z); return k <= 0 ? 1 : 1 - Math.min(1, k * 1.6) * (1 - sunSpot(x, z)); };

const GRASS: { readonly [A in AreaId]?: readonly number[] } = {
  giants: [0x4f9455, 0x66a555, 0x3f8453, 0x2f7050], caps: [0x8465aa, 0xa07fbe, 0x70529a, 0x5c4488], glow: [0x6460b4, 0x7a7ac6, 0x5550a2, 0x474492], shelves: [0x8468a6, 0xa184b8, 0x715696, 0x614886], puffs: [0x8965be, 0xa47fd1, 0x7452ab, 0x5e4198],
};
/** What the grass of a homeland is multiplied by, in red, green and blue: dry and golden for the cubs, trodden and dusty for the imps, and fresh green for the pandas. */
const TINTS: Readonly<Record<People, readonly number[]>> = {
  cubs: [1.8, 1.24, 0.8], bees: [1.32, 1.14, 0.84], nets: [1.02, 1.3, 1.12], dancers: [1.3, 1.02, 1.12], shields: [1.24, 1.2, 0.8], imps: [1.5, 1.18, 0.8], watch: [0.92, 1.16, 1.08], pandas: [0.8, 1.55, 0.72],
  band: [1, 1, 1], flock: [1, 1, 1], moles: [1, 1, 1],
};
const TILES = 2; // for each point of the picture
/** What the color of the grass is multiplied by everywhere. A half of what a point can hold is no change. */
export const grassTints = (...of: Parameters<typeof tintsSlowly>): THREE.DataTexture => finished(tintsSlowly(...of));
/** The same in small parts, a few rows each. */
export function* tintsSlowly(wild: Wild, start: number, tiles: number, lighter: (x: number, z: number) => number = () => 1): Generator<void, THREE.DataTexture> {
  const side = Math.ceil(tiles / TILES), data = new Uint8Array(side * side * 4).map((_, i) => (i % 4 === 3 ? 0 : 128)), light = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const by = AREAS.map(({ id, hollow }) => { const own = GRASS[id], usual = hollow ? STYLE.hollow.grass : STYLE.grass; return own && [0, 1, 2].map(i => own.reduce((sum, c, k) => sum + light(c)[i]! / light(usual[k]!)[i]!, 0) / own.length); });
  if (wild.area) for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
    if (!i && j % 8 === 0) yield;
    const x = start + (i + 0.5) * TILES, z = start + (j + 0.5) * TILES, tint = by[wild.area(x, z)], light = lighter(x, z), own = wild.country?.(x, z) ?? 0, theirs = own > 0 ? TINTS[wild.people!(x, z)!] : null;
    if (!tint && light === 1 && !own) continue;
    const k = tint ? Math.min(1, wild.deep!(x, z) / 5) : 0;
    for (let c = 0; c < 3; c++) data[(j * side + i) * 4 + c] = Math.min(255, Math.round(128 * light * (1 + ((tint?.[c] ?? 1) - 1) * k) * (1 + ((theirs?.[c] ?? 1) - 1) * own)));
  }
  // The sand of the beaches, for `sandy` in paint.ts.
  if (wild.coast) for (let j = 0; j < side; j++) { if (j % 8 === 0) yield; for (let i = 0; i < side; i++) data[(j * side + i) * 4 + 3] = Math.min(255, Math.max(0, (wild.coast.sand(start + (i + 0.5) * TILES, start + (j + 0.5) * TILES) + 4) * 32)); }
  const map = new THREE.DataTexture(data, side, side, THREE.RGBAFormat);
  map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return map;
}

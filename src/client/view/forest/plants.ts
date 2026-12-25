// Which small plants grow where. They're only for looks, so unlike trees they can be changed at any time.
import { chance, CHUNK, noise, type Wild } from '../../../rules/forest';
import { MOST_PLANTS, type PlantKind } from './style';

export const PLANTS = ['grass', 'fern', 'broad', 'lupin', 'foxglove', 'daisy', 'wild', 'reed', 'poppy', 'iris', 'lily', 'boulder', 'pad'] as const satisfies readonly PlantKind[];
/** Usual width and height of the whole drawing, in tiles. */
export const SIZES: Record<PlantKind, [number, number]> = {
  grass: [0.75, 0.58], fern: [1.55, 1.2], broad: [1.25, 1.05], lupin: [1.05, 1.15], foxglove: [1, 1.3], daisy: [0.8, 0.74], wild: [0.9, 0.8], reed: [0.95, 1.4],
  poppy: [0.8, 0.8], iris: [0.85, 0.95], lily: [0.42, 0.42], boulder: [0.6, 0.55], pad: [0.55, 0.55],
};
export const MOST_PEOPLE = 6;
export const NUMBERS = 4; // stored for each plant: x, z, kind and petal color, and one random number
const INDEX = Object.fromEntries(PLANTS.map((k, i) => [k, i])) as Record<PlantKind, number>;
/** This many plants on each tile are the ones that make a place what it is. More are only grass. */
const LEADING = 7;
const LYING = 1; // how many at the end of the list lie flat on the water
export const FIRST_LYING = PLANTS.length - LYING;

export interface Bed { data: Uint16Array<ArrayBuffer>; /** How many to draw for 0, 1, 2... plants on each tile. */ upTo: number[] }

type Flowers = readonly [kind: PlantKind, color: number, thick: number];
const MEADOW: readonly Flowers[] = [['lupin', 0, 0.6], ['lupin', 1, 0.6], ['foxglove', 0, 0.5], ['daisy', 0, 0.75], ['daisy', 1, 0.6], ['wild', 0, 0.65], ['wild', 1, 0.65], ['poppy', 0, 0.6], ['iris', 0, 0.4], ['iris', 1, 0.4]];
const SHADY: readonly Flowers[] = [['iris', 1, 0.35], ['foxglove', 1, 0.3], ['daisy', 0, 0.3], ['wild', 0, 0.3]];
const DRIFT = 3.6; // tiles between the middles of neighboring drifts

/** Flowers grow in drifts, each of one kind and color. This is the drift at a spot, if there is one. */
function driftAt(x: number, z: number, woods: number, path: number): Flowers | null {
  const wx = x + (noise(x * 0.6, z * 0.6, 21) - 0.5) * 2.4, wz = z + (noise(x * 0.6, z * 0.6, 22) - 0.5) * 2.4, i = Math.floor(wx / DRIFT), j = Math.floor(wz / DRIFT);
  let near = 9, a = 0, b = 0;
  for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) {
    const far = Math.hypot((u + chance(u, v, 23)) * DRIFT - wx, (v + chance(u, v, 24)) * DRIFT - wz) / (1.35 + 1.1 * chance(u, v, 25));
    if (far < near) { near = far; a = u; b = v; }
  }
  // Meadows come and go. Paths are lined with flowers nearly all the way.
  const often = woods > 0.6 ? 0.25 : path < 3 ? 0.85 : 0.35 + 0.8 * noise(x * 0.09, z * 0.09, 55);
  if (near > 1 || chance(a, b, 26) > often) return null;
  const list = woods > 0.6 ? SHADY : MEADOW;
  return list[Math.floor(chance(a, b, 27) * list.length)]!;
}

const REACH = 3; // tiles that a cleared tile is felt around it
const ACROSS = CHUNK + REACH * 2;
const SOFT = 1.1; // how round the edges of cleared ground are, in tiles
const EDGE = 0.42; // lower puts the edge further out

/** Which tiles in and around a chunk are cleared. */
export function clearedAround(cx: number, cz: number, isCleared: (tx: number, tz: number) => boolean): Uint8Array {
  return Uint8Array.from({ length: ACROSS * ACROSS }, (_, i) => +isCleared(cx * CHUNK - REACH + (i % ACROSS), cz * CHUNK - REACH + Math.floor(i / ACROSS)));
}
/**
 * How bare the ground is at any point of that chunk, from 0 to 1. The edge of the grass is at a half.
 * Clearing is saved in square tiles. This blurs them together, so that what you see has round, uneven edges.
 */
export function clearing(cx: number, cz: number, tiles: Uint8Array): (x: number, z: number) => number {
  if (!tiles.includes(1)) return () => 0;
  return (x, z) => {
    const px = x - cx * CHUNK + REACH, pz = z - cz * CHUNK + REACH, tx = Math.floor(px), tz = Math.floor(pz);
    let sum = 0;
    for (let j = Math.max(0, tz - 2); j <= Math.min(ACROSS - 1, tz + 2); j++) for (let i = Math.max(0, tx - 2); i <= Math.min(ACROSS - 1, tx + 2); i++)
      if (tiles[j * ACROSS + i]) sum += Math.exp(-((px - i - 0.5) ** 2 + (pz - j - 0.5) ** 2) / SOFT ** 2);
    return Math.min(1, Math.max(0, (sum / (Math.PI * SOFT ** 2) + (noise(x * 0.9, z * 0.9, 41) - 0.5) * 0.16) * 0.5 / EDGE));
  };
}

/** Grows one chunk. They come in layers, one plant a tile each time, so drawing fewer thins them evenly. */
export function growBed(wild: Wild, cx: number, cz: number, bareness: (x: number, z: number) => number): Bed {
  const data = new Uint16Array(CHUNK * CHUNK * MOST_PLANTS * NUMBERS), upTo = [0];
  const tiles = Array.from({ length: CHUNK * CHUNK }, (_, i) => {
    const x = cx * CHUNK + (i % CHUNK), z = cz * CHUNK + Math.floor(i / CHUNK);
    return { x, z, woods: wild.woods(x + 0.5, z + 0.5), path: wild.path(x + 0.5, z + 0.5), shore: wild.shore(x + 0.5, z + 0.5),
      rocky: noise(x * 0.35, z * 0.35, 63), ferny: noise(x * 0.21, z * 0.21, 31), which: noise(x * 0.12, z * 0.12, 55) };
  });
  let n = 0;
  for (let layer = 0; layer < MOST_PLANTS; layer++) {
    for (const t of tiles) {
      const salt = 100 + layer * 4, dx = chance(t.x, t.z, salt), dz = chance(t.x, t.z, salt + 1), roll = chance(t.x, t.z, salt + 2);
      if (bareness(t.x + dx, t.z + dz) > 0.5 || (t.path < 2.2 && wild.path(t.x + dx, t.z + dz) < 1.1)) continue;
      const shore = t.shore < 2 ? wild.shore(t.x + dx, t.z + dz) : t.shore, wet = shore < 0.2;
      let kind: PlantKind = 'grass', color = 0;
      if (wet) {
        if (layer >= LEADING) continue;
        if (shore > -0.45 && t.rocky > 0.4 && roll < 0.4) kind = 'boulder';
        else if (shore < -0.7 && t.rocky > 0.5 && roll < 0.36) { kind = roll < 0.12 ? 'lily' : 'pad'; if (layer > 3) continue; }
        else continue;
      } else if (layer < LEADING) {
        const drift = shore > 0.6 ? driftAt(t.x + dx, t.z + dz, t.woods, t.path) : null;
        if (t.shore < 1.3 && t.rocky < 0.6 && roll < 0.2) kind = 'reed';
        else if (drift) { if (roll < drift[2]) [kind, color] = drift; }
        else if ((t.woods > 0.3 || t.shore < 2.4) && t.ferny > 0.46 && noise(t.x * 0.8, t.z * 0.8, 32) > 0.42 && roll < 0.24) { kind = t.which > 0.42 ? 'fern' : 'broad'; }
        else if (roll > 0.992) kind = 'daisy';
      }
      data.set([(t.x - cx * CHUNK + dx) / CHUNK * 65535, (t.z - cz * CHUNK + dz) / CHUNK * 65535, INDEX[kind] * 4 + color, chance(t.x, t.z, salt + 3) * 65535], n * NUMBERS);
      n++;
    }
    upTo.push(n);
  }
  return { data: data.slice(0, n * NUMBERS), upTo };
}

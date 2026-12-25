// Which small plants grow where. They're only for looks, so unlike trees they can be changed at any time.
import { chance, CHUNK, noise, type Wild } from '../../../rules/forest';
import { MOST_PLANTS, type PlantKind } from './style';

export const PLANTS = ['grass', 'fern', 'broad', 'lupin', 'foxglove', 'daisy', 'wild', 'reed'] as const satisfies readonly PlantKind[];
/** Usual width and height of the whole drawing, in tiles. */
export const SIZES: Record<PlantKind, [number, number]> = {
  grass: [0.55, 0.5], fern: [1.15, 0.95], broad: [0.85, 0.72], lupin: [0.95, 1.05], foxglove: [0.9, 1.1], daisy: [0.62, 0.6], wild: [0.7, 0.66], reed: [0.8, 1.15],
};
export const MOST_PEOPLE = 6;
export const NUMBERS = 4; // stored for each plant: x, z, kind and petal color, and one random number
const INDEX = Object.fromEntries(PLANTS.map((k, i) => [k, i])) as Record<PlantKind, number>;
/** This many plants on each tile are the ones that make a place what it is. More are only grass. */
const LEADING = 5;

export interface Bed { data: Uint16Array<ArrayBuffer>; /** How many to draw for 0, 1, 2... plants on each tile. */ upTo: number[] }

/** Grows one chunk. They come in layers, one plant a tile each time, so drawing fewer thins them evenly. */
export function growBed(wild: Wild, cx: number, cz: number, isCleared: (tx: number, tz: number) => boolean): Bed {
  const data = new Uint16Array(CHUNK * CHUNK * MOST_PLANTS * NUMBERS), upTo = [0];
  const tiles = Array.from({ length: CHUNK * CHUNK }, (_, i) => {
    const x = cx * CHUNK + (i % CHUNK), z = cz * CHUNK + Math.floor(i / CHUNK);
    return { x, z, bare: isCleared(x, z), woods: wild.woods(x + 0.5, z + 0.5), path: wild.path(x + 0.5, z + 0.5), shore: wild.shore(x + 0.5, z + 0.5),
      ferny: noise(x * 0.21, z * 0.21, 31), bloom: noise(x * 0.17 + 50, z * 0.17, 77), which: noise(x * 0.09, z * 0.09, 55), color: Math.min(2, Math.floor(noise(x * 0.13, z * 0.13, 91) * 3.6 - 0.3)) };
  });
  let n = 0;
  for (let layer = 0; layer < MOST_PLANTS; layer++) {
    for (const t of tiles) {
      const salt = 100 + layer * 4, dx = chance(t.x, t.z, salt), dz = chance(t.x, t.z, salt + 1), roll = chance(t.x, t.z, salt + 2);
      if (t.bare || (t.path < 2.2 && wild.path(t.x + dx, t.z + dz) < 1.1) || (t.shore < 2 && wild.shore(t.x + dx, t.z + dz) < 0.2)) continue;
      let kind: PlantKind = 'grass';
      if (layer < LEADING) {
        if (t.shore < 1.3 && roll < 0.25) kind = 'reed';
        else if ((t.woods > 0.35 || t.shore < 2.2) && t.ferny > 0.42 && roll < 0.3) kind = t.which > 0.5 ? 'fern' : roll < 0.12 ? 'fern' : 'broad';
        else if (t.woods < 0.75 && t.bloom > 0.6 && roll < 0.55) kind = t.which > 0.58 ? 'lupin' : t.which > 0.5 ? 'foxglove' : t.which > 0.36 ? 'daisy' : 'wild';
        else if (roll > 0.985) kind = 'daisy';
      }
      data.set([(t.x - cx * CHUNK + dx) / CHUNK * 65535, (t.z - cz * CHUNK + dz) / CHUNK * 65535, INDEX[kind] * 4 + Math.max(0, t.color), chance(t.x, t.z, salt + 3) * 65535], n * NUMBERS);
      n++;
    }
    upTo.push(n);
  }
  return { data: data.slice(0, n * NUMBERS), upTo };
}

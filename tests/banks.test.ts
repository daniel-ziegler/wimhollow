// The banks around the Mushroom Hollow and at the Birch Grove can be walked and ridden up and down everywhere, and the cliffs stay shut.
import { expect, it } from 'vitest';
import { withoutBanks } from '../src/rules/divided-land';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';
import { crosses, passable } from '../src/rules/steed';

const map = LANDS[WORLDS.divided]!(), land = new Land(map), drops = map.wild!.drops!, banks = drops.filter(d => d.bank);
/** Walks straight from one place for so many tiles, and says how far it came and how far any step went back. */
function walk(x: number, z: number, dx: number, dz: number, far: number) {
  const body = { x, z, facing: 0 };
  let back = 0;
  for (let step = 0; step < 200 && (body.x - x) * dx + (body.z - z) * dz < far; step++) { const was = { ...body }; land.walk(body, { dx, dz }, true); back = Math.max(back, (was.x - body.x) * dx + (was.z - body.z) * dz); }
  return { came: (body.x - x) * dx + (body.z - z) * dz, back };
}
/** Something that grows or stands there, or water. Anything else that stops people would be the old rock. */
const isTaken = (x: number, z: number) => {
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
    const tx = Math.floor(x) + a, tz = Math.floor(z) + b;
    if (land.standing(tx, tz).length || land.roundOn(tx, tz).some(s => (s as { of?: number }).of !== undefined) || (Math.abs(a) < 2 && Math.abs(b) < 2 && map.tiles[tz * map.size + tx] === 'water')) return true;
  }
  return false;
};

it.each([0, 1])('people and the Spirit Mount go up and down bank %i anywhere without being held or shaken', n => {
  const { rim } = banks[n]!, held: string[] = [];
  let tried = 0;
  for (let i = 1; i < rim.length - 1; i++) {
    const [x, z] = rim[i]!, [a, b] = rim[i - 1]!, [c, d] = rim[i + 1]!, long = Math.hypot(c - a, d - b);
    for (const way of [1, -1]) for (const [dx, dz] of [[(d - b) / long, (a - c) / long], [1, 0], [0, 1], [0.7071, 0.7071], [0.7071, -0.7071]] as const) {
      const u = dx * way, v = dz * way, from = { x: x - u * 4, z: z - v * 4 };
      if (Array.from({ length: 17 }, (_, k) => isTaken(from.x + u * k / 2, from.z + v * k / 2)).includes(true)) continue;
      tried++; const { came, back } = walk(from.x, from.z, u, v, 8);
      if (came < 8 || back > 1e-6 || !crosses(land, from, { x: from.x + u * 8, z: from.z + v * 8 }) || !passable(land, x, z)) held.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${came.toFixed(1)}, ${back}`);
    }
  }
  expect(held).toEqual([]); expect(tried).toBeGreaterThan(rim.length);
});
it('all the rock of the banks is gone, and nothing else', () => {
  const left = withoutBanks(map, map.solids!), kept = new Set(left), gone = map.solids!.filter(s => !kept.has(s)), rims = banks.flatMap(d => d.rim), near = (s: { x: number; z: number }, far: number) => rims.some(([x, z]) => Math.hypot(x - s.x, z - s.z) < far);
  expect(left.filter(s => s.of === undefined && near(s, 4))).toEqual([]);
  expect(gone.length).toBeGreaterThan(1000);
  expect(gone.filter(s => !near(s, 6))).toEqual([]);
  // The cliff around the beach still stops people.
  for (const d of drops.filter(d => !d.bank)) for (const [x, z] of d.rim) for (const s of gone) if (Math.hypot(x - s.x, z - s.z) < 2) throw new Error(`rock at ${x}, ${z} is gone`);
});

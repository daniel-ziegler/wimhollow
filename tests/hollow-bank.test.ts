// The bank around the Mushroom Hollow can be walked up and down everywhere, and the cliffs stay shut.
import { expect, it } from 'vitest';
import { withoutBanks } from '../src/rules/divided-land';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS } from '../src/rules/lands';

const map = LANDS[WORLDS.divided]!(), land = new Land(map), drops = map.wild!.drops!, bank = drops.find(d => d.bank)!;
/** Walks straight from one place for so many tiles, and says how far it came and how much its steps differed. */
function walk(x: number, z: number, dx: number, dz: number, far: number) {
  const body = { x, z, facing: 0 };
  let back = 0;
  for (let step = 0; step < 200 && (body.x - x) * dx + (body.z - z) * dz < far; step++) { const was = { ...body }; land.walk(body, { dx, dz }, true); back = Math.max(back, (was.x - body.x) * dx + (was.z - body.z) * dz); }
  return { came: (body.x - x) * dx + (body.z - z) * dz, back };
}
const along = bank.rim.slice(1, -1).map(([x, z], i) => { const [a, b] = bank.rim[i]!, [c, d] = bank.rim[i + 2]!, long = Math.hypot(c - a, d - b); return { x, z, nx: (d - b) / long, nz: -(c - a) / long }; });

it('people walk up and down the bank anywhere without being held or shaken', () => {
  let tried = 0; const held: string[] = [];
  for (const { x, z, nx, nz } of along) for (const way of [1, -1]) for (const [dx, dz] of [[nx * way, nz * way], [Math.round(nx * way), Math.round(nz * way)]] as const) {
    const long = Math.hypot(dx, dz); if (!long) continue;
    const u = dx / long, v = dz / long, from = { x: x - u * 4, z: z - v * 4 };
    // Trees, bushes and rocks still stop people, so only ways without any count.
    if (Array.from({ length: 33 }, (_, i) => land.isFree(from.x + u * i / 4, from.z + v * i / 4, 0.35)).includes(false)) continue;
    tried++; const { came, back } = walk(from.x, from.z, u, v, 8);
    if (came < 8 || back > 1e-6) held.push(`${x.toFixed(1)}, ${z.toFixed(1)}: ${came.toFixed(1)}, ${back}`);
  }
  expect(held).toEqual([]); expect(tried).toBeGreaterThan(along.length);
});
it('only the rock of the bank is gone', () => {
  const left = new Set(withoutBanks(map, map.solids!)), gone = map.solids!.filter(s => !left.has(s));
  expect(gone.length).toBeGreaterThan(500);
  expect(gone.filter(s => !bank.rim.some(([x, z]) => Math.hypot(x - s.x, z - s.z) < 4.5))).toEqual([]);
  // The step down to the Birch Grove and the cliff around the beach still stop people.
  for (const d of drops.filter(d => !d.bank)) for (const [x, z] of d.rim) for (const s of gone) if (Math.hypot(x - s.x, z - s.z) < 2) throw new Error(`rock at ${x}, ${z} is gone`);
});

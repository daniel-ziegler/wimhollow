import { expect, test } from 'vitest';
import { growBed, NUMBERS, PLANTS, SIZES, solidsUnder } from '../src/client/view/forest/plants';
import { stanceOf, trunkCovers, TRUNK_LOOKS } from '../src/client/view/forest/trunks';
import { branchesUnder } from '../src/rules/features/gathering-spots';
import { CHUNK } from '../src/rules/forest';
import { MOST_PLANTS } from '../src/client/view/forest/style';
import { LANDS } from '../src/rules/lands';

// Only how the forest looks, but easy to break without noticing.
test.each(['forest-1', 'forest-2'] as const)('no plant grows out of a rock, a trunk, a bush or a stone at the shore in %s', name => {
  const map = LANDS[name](), wild = map.wild!, across = map.size / CHUNK, inside: string[] = [];
  const solids = map.scenery.flatMap(s => (s.kind === 'oak' ? trunkCovers(s, stanceOf(s)) : solidsUnder(s))), all: { kind: string; x: number; z: number; size: number }[] = [];
  for (let cz = 0; cz < across; cz++) for (let cx = 0; cx < across; cx++) {
    const near = solids.filter(s => Math.abs(s.x - (cx + 0.5) * CHUNK) < CHUNK && Math.abs(s.z - (cz + 0.5) * CHUNK) < CHUNK);
    const { data, upTo } = growBed(wild, cx, cz, () => 0, near, MOST_PLANTS);
    for (let i = 0; i < upTo.at(-1)!; i++) {
      const [x, z, look, size] = data.subarray(i * NUMBERS) as unknown as [number, number, number, number], kind = PLANTS[look >> 2]!;
      const plant = { kind, x: (cx + x / 65535) * CHUNK, z: (cz + z / 65535) * CHUNK, size: size / 65535 };
      all.push(plant);
      if (near.some(s => Math.hypot(s.x - plant.x, s.z - plant.z) < s.r)) inside.push(`${kind} at ${plant.x.toFixed(1)}, ${plant.z.toFixed(1)}`);
    }
  }
  // The small stones are drawn with the plants, so their neighbors can be in the next chunk.
  const key = (x: number, z: number) => Math.floor(x) * 1000 + Math.floor(z), byTile = new Map<number, typeof all>();
  for (const p of all) if (p.kind !== 'boulder') { const k = key(p.x, p.z), here = byTile.get(k); if (here) here.push(p); else byTile.set(k, [p]); }
  const stones = all.filter(p => p.kind === 'boulder');
  for (const s of stones) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const p of byTile.get(key(s.x + dx, s.z + dz)) ?? [])
    if (Math.hypot(s.x - p.x, s.z - p.z) < SIZES.boulder[0] * 0.45 * (0.78 + 0.44 * s.size)) inside.push(`${p.kind} in a stone at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}`);
  expect(stones.length).toBeGreaterThan(50);
  expect(all.length).toBeGreaterThan(100_000);
  expect(inside).toEqual([]);
});

test('roots stay off the spots where branches lie, and the trees differ', () => {
  const oaks = LANDS['forest-2']().scenery.filter(s => s.kind === 'oak'), looks = oaks.map(stanceOf);
  const covered = oaks.filter((tree, i) => branchesUnder(tree).some(b => trunkCovers(tree, looks[i]!).some(c => Math.hypot(b.x - c.x, b.z - c.z) < c.r)));
  expect(covered.length).toBe(0);
  expect(new Set(looks.map(s => s.look)).size).toBe(TRUNK_LOOKS);
  expect(new Set(looks.map(s => s.turn.toFixed(3))).size).toBeGreaterThan(oaks.length * 0.9);
});

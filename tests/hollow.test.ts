import { describe, expect, it } from 'vitest';
import { glowcapSpots, hollowness, PLACES, spotAt } from '../src/rules/hollow';
import { Land } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';

const map = LANDS['forest-2'](), old = LANDS['forest-1'](), land = new Land(map);

/** Every half tile that can be reached on foot from the start. */
function reached(from: Land) {
  const { spawn, size } = from.map, seen = new Set<number>(), next: [number, number][] = [[spawn.x, spawn.z]], key = (x: number, z: number) => z * 2 * 1000 + x * 2;
  while (next.length) {
    const [x, z] = next.pop()!;
    for (const [a, b] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]] as const) {
      const k = key(x + a, z + b);
      if (seen.has(k) || x + a < 0 || z + b < 0 || x + a >= size || z + b >= size || !from.isFree(x + a, z + b)) continue;
      seen.add(k); next.push([x + a, z + b]);
    }
  }
  return (x: number, z: number) => seen.has(key(Math.round(x * 2) / 2, Math.round(z * 2) / 2));
}

describe('the Mushroom Hollow', () => {
  const canReach = reached(land);

  it('leaves the rest of the forest as it was, so a saved world could move here', () => {
    const before = new Map(old.scenery.map(s => [s.id, s]));
    for (const s of map.scenery) if (s.id < 100_000) expect(s).toEqual(before.get(s.id));
    old.tiles.forEach((tile, i) => { if (hollowness((i % old.size) + 0.5, Math.floor(i / old.size) + 0.5) === 0) expect(map.tiles[i]).toBe(tile); });
  });
  it('gives everything its own number, and never one from the old forest', () => {
    expect(new Set(map.scenery.map(s => s.id)).size).toBe(map.scenery.length);
    for (const s of map.scenery) if (s.look !== undefined) expect(s.id).toBeGreaterThanOrEqual(100_000);
  });
  it('never changes what it grows, because saved worlds will stand on it', () => {
    // If this fails after the Hollow is in the game, put it back as it was and add the new land under a new name in lands.ts.
    let sum = 0;
    for (const s of map.scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length + Math.round(s.radius * 1000)) | 0;
    for (const t of map.tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
    expect(sum).toBe(1886184777);
  });
  it('can be walked to from the start, and through under both arches', () => {
    for (const { x, z } of [PLACES.boss, PLACES.cairns, PLACES.chest, spotAt(0.3, 3.8), spotAt(-11, 6.4), spotAt(0, 18)]) expect(canReach(x, z)).toBe(true);
  });
  it('lets people wade a little way into a pool, slower, and out again', () => {
    const { x, z } = spotAt(-8.6, 3), to = spotAt(-8.6, -2), far = Math.hypot(to.x - x, to.z - z), body = { x, z, facing: 0 }, dx = (to.x - x) / far, dz = (to.z - z) / far;
    const steps: number[] = [];
    for (let i = 0; i < 60; i++) { const before = { ...body }; land.walk(body, { dx, dz }); steps.push(Math.hypot(body.x - before.x, body.z - before.z)); }
    expect(land.wading(body.x, body.z)).toBeGreaterThan(0.6);
    expect(land.wading(body.x, body.z)).toBeLessThan(1);
    expect(land.isFree(body.x, body.z)).toBe(false); // nothing can be put there
    expect(steps.find(s => s > 0 && s < steps[0]! * 0.7)).toBeDefined();
    for (let i = 0; i < 40; i++) land.walk(body, { dx: -dx, dz: -dz });
    expect(land.wading(body.x, body.z)).toBe(0);
  });
  it('is blocked by the vine where it lies on the ground', () => expect(land.isFree(spotAt(4.4, 3.8).x, spotAt(4.4, 3.8).z)).toBe(false));
  it('keeps the open places open', () => {
    const { boss, cairns } = PLACES, open = (x: number, z: number) => land.isFree(x, z, 0.3) && map.tiles[Math.floor(z) * map.size + Math.floor(x)] === 'grass';
    for (let a = 0; a < 40; a++) for (const far of [0.3, 0.7, 0.93]) expect(open(boss.x + Math.cos(a) * boss.radius * far, boss.z + Math.sin(a) * boss.radius * far)).toBe(true);
    for (let r = -cairns.wide / 2 + 0.3; r < cairns.wide / 2; r += 0.5) for (let u = -cairns.deep / 2 + 0.3; u < cairns.deep / 2; u += 0.5) { const { x, z } = spotAt(12 + r, -8 + u); expect(open(x, z)).toBe(true); }
  });
  it('has glowcaps that anyone can get to, and only here', () => {
    const spots = glowcapSpots((x, z) => land.isFree(x, z, 0.35));
    expect(spots.length).toBeGreaterThan(8);
    for (const { x, z } of spots) { expect(hollowness(x, z)).toBeGreaterThan(0.5); expect([-0.5, 0, 0.5].some(a => [-0.5, 0, 0.5].some(b => canReach(x + a, z + b)))).toBe(true); }
    expect(old.wild!.hollow).toBeUndefined();
  });
});

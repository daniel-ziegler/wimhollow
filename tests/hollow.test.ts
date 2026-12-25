import { describe, expect, it } from 'vitest';
import { FAR, glowcapSpots, HOLLOW_FIRST, hollowness as anyHollowness, NEAR, placesIn, spotAt as anySpot } from '../src/rules/hollow';
import { Land } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import { BEYOND_FIRST, FAMILIES_BEYOND } from '../src/rules/hollow-beyond';
import { TO_HOLLOW } from '../src/rules/trail';

const map = LANDS['forest-2'](), old = LANDS['forest-1'](), land = new Land(map);
const PLACES = placesIn(NEAR), spotAt = (right: number, up: number) => anySpot(NEAR, right, up), hollowness = (x: number, z: number) => anyHollowness(NEAR, x, z);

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
    const spots = glowcapSpots(NEAR, (x, z) => land.isFree(x, z, 0.35));
    expect(spots.length).toBeGreaterThan(8);
    for (const { x, z } of spots) { expect(hollowness(x, z)).toBeGreaterThan(0.5); expect([-0.5, 0, 0.5].some(a => [-0.5, 0, 0.5].some(b => canReach(x + a, z + b)))).toBe(true); }
    expect(old.wild!.hollow).toBeUndefined();
  });
});

describe('the Hollow a walk away', () => {
  const wide = LANDS['forest-4'](), there = new Land(wide), places = placesIn(FAR), before = LANDS['forest-3']();
  it('keeps the old forest and its numbers, and gives everything new its own', () => {
    const known = new Map([...old.scenery, ...before.scenery.filter(s => s.id < HOLLOW_FIRST)].map(s => [s.id, s]));
    for (const s of wide.scenery) if (s.x < old.size && s.z < old.size && s.id < HOLLOW_FIRST) expect(s).toEqual(known.get(s.id));
    expect(new Set(wide.scenery.map(s => s.id)).size).toBe(wide.scenery.length);
    old.tiles.forEach((tile, i) => { const x = i % old.size, z = Math.floor(i / old.size); if (anyHollowness(FAR, x + 0.5, z + 0.5) === 0) expect(wide.tiles[z * wide.size + x]).toBe(tile === 'water' && Math.hypot(x - NEAR.x, z - NEAR.z) < 20 ? 'grass' : tile); });
    expect(wide.spawn).toEqual(old.spawn);
  });
  it('is a good walk from the start, whole, and with every place in reach', () => {
    const canReach = reached(there);
    expect(Math.hypot(FAR.x - wide.spawn.x, FAR.z - wide.spawn.z)).toBeGreaterThan(90);
    for (const s of wide.scenery) if (s.id >= HOLLOW_FIRST) expect(Math.max(s.x, s.z)).toBeLessThan(wide.size - 16);
    for (const { x, z } of [places.boss, places.cairns, places.chest, anySpot(FAR, 0.3, 3.8), anySpot(FAR, -11, 6.4)]) expect(canReach(x, z)).toBe(true);
    expect(glowcapSpots(FAR, (x, z) => there.isFree(x, z, 0.35)).length).toBeGreaterThan(8);
  });
  it('looks the same as before: both pools have the same shore', () => {
    for (let r = -14; r < 6; r += 0.7) for (let u = -9; u < 3; u += 0.7) { const a = anySpot(NEAR, r, u), b = anySpot(FAR, r, u); expect(wide.wild!.shore(b.x, b.z)).toBeCloseTo(map.wild!.shore(a.x, a.z), 6); }
  });
  it('never changes what it grows, because saved worlds will stand on it', () => {
    let sum = 0;
    for (const s of wide.scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length + Math.round(s.radius * 1000)) | 0;
    for (const t of wide.tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
    expect(sum).toBe(1943659495);
  });
});

describe('the path to the Hollow', () => {
  const before = LANDS['forest-4'](), after = LANDS['forest-5'](), there = new Land(after);
  it('only takes away what is in its way, and moves nothing', () => {
    const known = new Map(before.scenery.map(s => [s.id, s]));
    for (const s of after.scenery) expect(s).toEqual(known.get(s.id));
    expect(before.scenery.length - after.scenery.length).toBeLessThan(15);
    after.tiles.forEach((tile, i) => { if (tile !== before.tiles[i]) expect([before.tiles[i], tile]).toEqual(['grass', 'path']); });
    expect(after).toMatchObject({ size: before.size, spawn: before.spawn, keyChest: before.keyChest, boss: before.boss });
  });
  it('can be walked along from the start into the Hollow without a detour', () => {
    const at = { ...after.spawn, facing: 0 };
    for (const [x, z] of TO_HOLLOW) for (let steps = 0; Math.hypot(x - at.x, z - at.z) > 0.6; steps++) {
      if (steps > 100) throw new Error(`stuck at ${at.x}, ${at.z}`);
      const far = Math.hypot(x - at.x, z - at.z);
      there.walk(at, { dx: (x - at.x) / far, dz: (z - at.z) / far });
      expect(after.wild!.path(at.x, at.z)).toBeLessThan(2);
    }
    expect(anyHollowness(FAR, at.x, at.z)).toBe(1);
  });
  it('never changes, because saved worlds will stand on it', () => {
    let sum = 0;
    for (const s of after.scenery) sum = (Math.imul(sum, 31) + s.id) | 0;
    for (const t of after.tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
    expect(sum).toBe(-1149125052);
  });
});

describe('the bigger Hollow', () => {
  const before = LANDS['forest-5'](), after = LANDS['forest-6'](), there = new Land(after), places = placesIn(FAR);
  const tileOf = (land: typeof after, x: number, z: number) => land.tiles[z * land.size + x];
  it('leaves the first part and the forest around it as they were', () => {
    const known = new Map(before.scenery.map(s => [s.id, s])), now = new Map(after.scenery.map(s => [s.id, s]));
    expect(now.size).toBe(after.scenery.length);
    for (const s of after.scenery) if (s.x < before.size && s.z < before.size && s.id < BEYOND_FIRST) expect(s).toEqual(known.get(s.id));
    for (const s of before.scenery) if (s.id >= HOLLOW_FIRST) expect(now.get(s.id)).toEqual(s);
    for (let z = 0; z < before.size; z++) for (let x = 0; x < before.size; x++) if (after.wild!.hollow!(x + 0.5, z + 0.5) === 0 || anyHollowness(FAR, x + 0.5, z + 0.5) > 0) expect(tileOf(after, x, z)).toBe(tileOf(before, x, z));
    expect(after).toMatchObject({ spawn: before.spawn, keyChest: before.keyChest, boss: before.boss });
    expect(after.wild!.hollowAt).toEqual(before.wild!.hollowAt);
  });
  it('is about four times as big, just as far from the start, and clear of the mist', () => {
    const area = (land: typeof after) => { let tiles = 0, near = 999, edge = 999; for (let z = 0; z < land.size; z++) for (let x = 0; x < land.size; x++) if (land.wild!.hollow!(x + 0.5, z + 0.5) > 0.5) { tiles++; near = Math.min(near, Math.hypot(x - land.spawn.x, z - land.spawn.z)); edge = Math.min(edge, land.size - x, land.size - z); } return { tiles, near, edge }; };
    const was = area(before), is = area(after);
    expect(is.tiles / was.tiles).toBeGreaterThan(3.5); expect(is.tiles / was.tiles).toBeLessThan(4.5);
    expect(is.near).toBeGreaterThan(was.near - 4);
    expect(is.edge).toBeGreaterThan(14);
  });
  it('can be walked everywhere, with glowcaps in the new part', () => {
    const canReach = reached(there), middle = after.wild!.hollowBeyond!;
    for (const { x, z } of [places.boss, places.cairns, places.chest, middle, anySpot(middle, 1.5, -11.1), anySpot(middle, 18, -7.4), anySpot(middle, -22, -22), anySpot(middle, 30, -14)]) expect(canReach(x, z)).toBe(true);
    expect(glowcapSpots(middle, (x, z) => there.isFree(x, z, 0.35), FAMILIES_BEYOND).length).toBeGreaterThan(8);
  });
  it('never changes, because saved worlds will stand on it', () => {
    let sum = 0;
    for (const s of after.scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3) | 0;
    for (const t of after.tiles) sum = (Math.imul(sum, 31) + t.charCodeAt(0)) | 0;
    expect(sum).toBe(894686335);
  });
});

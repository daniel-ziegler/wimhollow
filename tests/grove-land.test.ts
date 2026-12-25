// The clearing deep in the forest, and what it leaves alone.
import { describe, expect, it } from 'vitest';
import { CLEARING } from '../src/rules/grove-land';
import { hollowness, NEAR } from '../src/rules/hollow';
import { LANDS } from '../src/rules/lands';

describe('the clearing', () => {
  const old = LANDS['forest-2'](), map = LANDS['forest-3']();
  it('leaves the rest of the forest as it was, so a saved world could move here', () => {
    const before = new Map(old.scenery.map(s => [s.id, s]));
    for (const s of map.scenery) if (s.id < 90_000 || s.id >= 100_000) expect(s).toEqual(before.get(s.id));
    expect(map.tiles).toEqual(old.tiles);
    const kept = new Set(map.scenery.map(s => s.id));
    // Trees went only near the gardens, and nothing at all changed in the Hollow.
    for (const s of old.scenery) if (!kept.has(s.id)) { expect(hollowness(NEAR, s.x, s.z)).toBe(0); expect(Math.hypot(s.x - CLEARING.x, s.z - CLEARING.z)).toBeLessThan(28); }
    for (const s of map.scenery) if (!before.has(s.id)) expect(hollowness(NEAR, s.x, s.z)).toBe(0);
  });
  it('gives every tree its own number, also in the chunks that are drawn', () => {
    expect(new Set(map.scenery.map(s => s.id)).size).toBe(map.scenery.length);
    const drawn = new Set<number>();
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) for (const s of map.wild!.scenery(x, z)) if (s.x >= 0 && s.z >= 0 && s.x < map.size && s.z < map.size) drawn.add(s.id);
    for (const s of map.scenery) expect(drawn.has(s.id)).toBe(true);
  });
  it('never changes what it grows, because saved worlds stand on it', () => {
    // If this fails once the clearing is in the game, put it back as it was and add the new land under a new name in lands.ts.
    let sum = 0;
    for (const s of map.scenery) sum = (Math.imul(sum, 31) + s.id * 7 + Math.round(s.x * 1000) + Math.round(s.z * 1000) * 3 + s.kind.length + Math.round(s.radius * 1000)) | 0;
    expect(sum).toBe(1735377343);
  });
});

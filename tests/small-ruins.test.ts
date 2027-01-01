// Nobody else would notice a small ruin whose stone can't be reached.
import { expect, it } from 'vitest';
import drawings from '../src/client/view/small-ruins/drawing.json';
import { Land } from '../src/rules/land';
import { LANDS } from '../src/rules/lands';
import { SMALL_RUINS, smallRuinsOn } from '../src/rules/small-ruins';

it('lets people walk up to the stone in every small ruin', () => {
  const land = new Land(LANDS['divided-7']()), stones = drawings as unknown as Record<string, { middle: readonly [number, number, number] }>;
  expect(smallRuinsOn(land.map)).toHaveLength(SMALL_RUINS.length);
  for (const { id, x, z } of smallRuinsOn(land.map)) {
    const { middle } = stones[id]!, seen = new Set<string>(), next: [number, number][] = [];
    // From all around it, in steps of a fifth of a tile.
    for (let a = 0; a < 6.28; a += 0.16) next.push([Math.round((x + Math.cos(a) * 7) * 5), Math.round((z + Math.sin(a) * 7) * 5)]);
    let least = Infinity;
    while (next.length) {
      const [i, j] = next.pop()!, key = `${i},${j}`;
      if (seen.has(key) || Math.hypot(i / 5 - x, j / 5 - z) > 8 || !land.canWalk(i / 5, j / 5)) continue;
      seen.add(key); least = Math.min(least, Math.hypot(i / 5 - x - middle[0] / 100, j / 5 - z - middle[2] / 100));
      next.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
    expect(least, id).toBeLessThan(1.8);
  }
}, 60_000);

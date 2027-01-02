// The shape of a roof over slanting walls while people lay it piece by piece.
import { expect, it } from 'vitest';
import { awayAt, cutsIn, cutsOf, Roofs, roofWord } from '../src/rules/roofs';
import type { Thing, ThingKind, ThingState } from '../src/rules/things';

it('a roof never falls through the walls of a house with slanting walls, whichever pieces of it are there', () => {
  let id = 0;
  const thing = (kind: ThingKind, x: number, z: number, state: ThingState = {}): Thing => ({ id: ++id, kind, x, z, state: { style: 'thatch', turn: 0, ...state } });
  // Nine tiles wide, with a bay on both sides between slanting walls.
  const walls = [0.5, 1.5, 7.5, 8.5].flatMap(x => [1, 4].map(z => thing('wall', x, z))).concat([3.5, 4.5, 5.5].flatMap(x => [0, 5].map(z => thing('wall', x, z))), [1.5, 2.5, 3.5].flatMap(z => [0, 9].map(x => thing('wall', x, z, { turn: 1 }))),
    ([[2.5, 0.5, 0], [6.5, 0.5, 1], [2.5, 4.5, 1], [6.5, 4.5, 0]] as const).map(([x, z, turn]) => thing('wall', x, z, { form: 1, turn })));
  const bay = (x: number) => Math.max(0, Math.min(1, x - 2, 7 - x)), isInside = (x: number, z: number) => z > 1 - bay(x) && z < 4 + bay(x);
  const all: [number, number][] = [];
  for (let x = 0.5; x < 9; x++) for (let z = 0.5; z < 5; z++) if ((z > 1 && z < 4) || (x > 2 && x < 7)) all.push([x, z]);
  const fallsAt = (spots: readonly (readonly [number, number])[]) => {
    const tiles = spots.map(([x, z]) => thing('roof', x, z)), roofs = new Roofs(tiles, cutsOf([...walls, ...tiles], tiles)), low: string[] = [];
    for (const tile of tiles) {
      const [own, others] = cutsIn(roofWord(roofs, tile));
      if (bay(tile.x) === 0.5 && (tile.z < 1 || tile.z > 4)) expect(own, `the slanting wall cuts ${tile.x},${tile.z}`).toHaveLength(1);
      for (let i = -0.4; i < 0.5; i += 0.2) for (let k = -0.4; k < 0.5; k += 0.2) {
        if (!isInside(tile.x + i, tile.z + k)) continue;
        const high = Math.min(awayAt(roofs, tile, { x: tile.x + i, z: tile.z + k }), ...[...own, ...others].map(({ x, z, goes, planes }) => Math.max(...[i - x, x - i, k - z, z - k].flatMap((far, n) => (goes[n] ? [far + 0.5 - goes[n]!] : [])), ...planes.map(p => p.x * i + p.z * k - p.far))));
        if (high < -0.01) low.push(`${tile.x},${tile.z}`);
      }
    }
    return low;
  };
  expect(fallsAt(all)).toEqual([]);
  // The two that people ran into: a corner beside a slanting wall, at the back and at the front.
  expect(fallsAt([[2.5, 0.5], [3.5, 0.5], [1.5, 1.5], [0.5, 1.5]])).toEqual([]);
  expect(fallsAt([[2.5, 4.5], [1.5, 3.5], [0.5, 3.5]])).toEqual([]);
  let seed = 7; const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 150; n++) { const part = roll(); expect(fallsAt(all.filter(() => roll() < part))).toEqual([]); }
});

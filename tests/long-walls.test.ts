// A slanting wall of the building tray is two straight walls in line. It has to close the corners of a turned house, in houses built before it too, or they get holes.
import { expect, test } from 'vitest';
import { halvesOf, isSlantedHere, middleFor, otherHalf } from '../src/client/long-walls';
import type { Land } from '../src/rules/land';
import type { Thing } from '../src/rules/things';

let id = 0;
const wall = (x: number, z: number, turn: number, form = 0): Thing => ({ id: ++id, kind: 'wall', x, z, state: { turn, form } });
const landOf = (all: Thing[]) => ({ level: 0, thingsOn: (x: number, z: number) => all.filter(t => Math.floor(t.x) === x && Math.floor(t.z) === z) }) as unknown as Land;

// Two walls that end at (-1, 0) and (1, 0), which the corner between them parts.
const corner = [wall(-1.5, 0.5, 0, 1), wall(1.5, 0.5, 1, 1)];

test('One piece closes the corner of a turned house exactly', () => {
  const land = landOf(corner);
  expect(isSlantedHere(land, { x: 0, z: 0 })).toBe(true);
  for (const at of [{ x: 0.3, z: 0.2 }, { x: -0.4, z: -0.3 }, { x: 0.1, z: 0.45 }]) expect(middleFor(land, at, 0, { x: 0, z: 0 })).toEqual({ x: 0, z: 0 });
  expect(halvesOf({ x: 0, z: 0 }, 0)).toEqual([{ x: -0.5, z: 0 }, { x: 0.5, z: 0 }]);
});
test('A gap as long as one wall, as older houses have, takes one', () => {
  expect(middleFor(landOf([wall(-0.5, 0.5, 0, 1), wall(1.5, 0.5, 1, 1)]), { x: 0.5, z: 0.1 }, 0, { x: 0, z: 0 })).toBeNull();
});
test('The two halves belong together, and a house along the grid has none', () => {
  const a = wall(-0.5, 0, 0), b = wall(0.5, 0, 0), land = landOf([...corner, a, b]);
  expect(otherHalf(land, a)).toBe(b); expect(otherHalf(land, b)).toBe(a);
  const row = [0, 1, 2, 3].map(i => wall(i + 0.5, 0, 0));
  expect(otherHalf(landOf(row), row[1]!)).toBeNull();
});

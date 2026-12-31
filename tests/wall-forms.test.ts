// Slanting and curved walls: nobody gets through them, and they close a home as straight ones do.
import { describe, expect, it } from 'vitest';
import { planFor } from '../src/rules/features/building-plan';
import { homesIn, isHome } from '../src/rules/homes';
import { Land } from '../src/rules/land';
import { covers, floorAt } from '../src/rules/spots';
import type { ThingKind } from '../src/rules/things';
import { CURVE, DIAGONAL, LARGE_CURVE, LARGE_CURVE_45, tilesThrough, type Form } from '../src/rules/wall-forms';

type Part = readonly [x: number, z: number, form: Form, turn: number];
/** Around the corner at 20, 20: a small and a large circle, a diamond, and a house with a different piece at each corner. `inside` says whether a spot is in there, from the middle. */
const RINGS: Record<string, { parts: readonly Part[]; inside(dx: number, dz: number): boolean }> = {
  'small circle': { parts: [[20.5, 20.5, CURVE, 0], [20.5, 19.5, CURVE, 1], [19.5, 19.5, CURVE, 2], [19.5, 20.5, CURVE, 3]], inside: (x, z) => Math.hypot(x, z) < 1 },
  'large circle': { parts: [[21, 21, LARGE_CURVE, 0], [21, 19, LARGE_CURVE, 1], [19, 19, LARGE_CURVE, 2], [19, 21, LARGE_CURVE, 3]], inside: (x, z) => Math.hypot(x, z) < 2 },
  'large circle, turned': { parts: [[20, 21, LARGE_CURVE_45, 0], [21, 20, LARGE_CURVE_45, 1], [20, 19, LARGE_CURVE_45, 2], [19, 20, LARGE_CURVE_45, 3]], inside: (x, z) => Math.hypot(x, z) < Math.SQRT2 },
  diamond: { parts: [[21.5, 20.5, DIAGONAL, 0], [20.5, 21.5, DIAGONAL, 0], [21.5, 19.5, DIAGONAL, 1], [20.5, 18.5, DIAGONAL, 1], [18.5, 19.5, DIAGONAL, 0], [19.5, 18.5, DIAGONAL, 0], [18.5, 20.5, DIAGONAL, 1], [19.5, 21.5, DIAGONAL, 1]], inside: (x, z) => Math.abs(x) + Math.abs(z) < 2 },
  // 4 by 4 tiles. Its corners are a large curve, a diagonal, a small curve and a plain one.
  house: { parts: [[21, 21, LARGE_CURVE, 0], [21.5, 18.5, DIAGONAL, 1], [18.5, 18.5, CURVE, 2], [20.5, 18, 0, 0], [19.5, 18, 0, 0], [22, 19.5, 0, 1], [18, 19.5, 0, 1], [18, 20.5, 0, 1], [18, 21.5, 0, 1], [18.5, 22, 0, 0], [19.5, 22, 0, 0]], inside: (x, z) => Math.max(Math.abs(x), Math.abs(z)) < 2 && (x < 0 || z < 0 || Math.hypot(x, z) < 2) && x - z < 3 && (x > -1 || z > -1 || Math.hypot(x + 1, z + 1) < 1) },
};
const NOBODY: { x: number; z: number }[] = [];
function build(parts: readonly Part[], kind: ThingKind = 'wall') {
  const land = new Land({ size: 40, scenery: [], spawn: { x: 5, z: 5 }, tiles: Array(1600).fill('grass') });
  parts.forEach(([x, z, form, turn], i) => {
    const plan = planFor(land, NOBODY, kind as 'wall', x, form || turn ? z : z + 0.01, form, turn);
    expect(plan, `${x} ${z}`).toMatchObject({ x, z, turn });
    land.putThing({ id: i + 1, kind, x, z, state: { form, turn } });
  });
  return land;
}

describe.each(Object.entries(RINGS))('a %s', (_, { parts, inside }) => {
  it('lets nobody out or in, walking, dashing or shooting', () => {
    for (const kind of ['wall', 'stone_wall'] as const) {
      const land = build(parts, kind);
      for (let d = 0; d < 360; d += 5) for (const aside of [0, 0.3, -0.45]) {
        const a = d * Math.PI / 180, dx = Math.cos(a), dz = Math.sin(a), out = { x: 20 - dz * aside, z: 20 + dx * aside, facing: 0 }, into = { x: 20 + dx * 4 - dz * aside, z: 20 + dz * 4 + dx * aside, facing: 0 };
        for (let i = 0; i < 60; i++) {
          const dash = i % 12 < 4 ? { dash: i % 12 + 1 } : {};
          land.walk(out, { dx, dz, ...dash }); land.walk(into, { dx: -dx, dz: -dz, ...dash });
          expect(inside(out.x - 20, out.z - 20), `out at ${d} degrees, ${aside}`).toBe(true);
          expect(inside(into.x - 20, into.z - 20), `in at ${d} degrees, ${aside}`).toBe(false);
        }
        expect(land.canShoot({ x: 20, z: 20 }, { x: 20 + dx * 4, z: 20 + dz * 4 }, 0.05)).toBe(false);
      }
    }
  });
  it('is a safe home with a light in it, just as far as its walls, until a piece is taken', () => {
    const land = build(parts), light = { id: 99, kind: 'lantern' as const, x: 20.2, z: 20.2, state: {} }, homes = homesIn(land, [...land.things.values(), light]);
    for (let x = -3.05; x < 3.1; x += 0.13) for (let z = -3.05; z < 3.1; z += 0.13) expect(isHome(homes, { x: 20 + x, z: 20 + z }), `${x} ${z}`).toBe(inside(x, z));
    for (const gone of land.things.values()) expect(homesIn(land, [...land.things.values(), light].filter(t => t !== gone)).size, `without ${gone.id}`).toBe(0);
  });
  it('takes no second wall through any of its own', () => {
    const land = build(parts);
    for (const [x, z, form, turn] of parts) if (form) {
      expect(planFor(land, NOBODY, 'wall', x, z, form, turn)).toBe(null);
      expect(planFor(land, NOBODY, 'stone_wall', x, z, form, turn)).toBe(null);
      for (const at of tilesThrough({ x, z, state: { form, turn } })) expect(planFor(land, NOBODY, 'wall', at.x + 0.5, at.z + 0.5, form === DIAGONAL ? CURVE : DIAGONAL, 0)).toBe(null);
    }
  });
});

it('a curve can be turned where it stands', () => {
  const land = build([[21, 21, LARGE_CURVE, 0]]), curve = land.things.get(1)!;
  expect(planFor(land, NOBODY, 'wall', 21.2, 20.8, LARGE_CURVE, 3)).toMatchObject({ x: 21, z: 21, turn: 3, instead: curve });
  land.deleteThing(1);
  for (const [x, z] of [[20, 20], [21, 20], [20, 21], [21, 21]] as const) expect(land.thingsOn(x, z)).toEqual([]);
});

describe('a floor turned by 45 degrees', () => {
  const field = () => new Land({ size: 40, scenery: [], spawn: { x: 5, z: 5 }, tiles: Array(1600).fill('grass') });
  const lay = (land: Land, id: number, x: number, z: number, form: Form = DIAGONAL) => { const plan = planFor(land, NOBODY, 'floor', x, z, form); if (plan) land.putThing({ id, kind: 'floor', x: plan.x, z: plan.z, state: form ? { form, turn: 0 } : {} }); return plan; };
  it('covers the ground without gaps or overlaps beside others, and refuses those out of line', () => {
    const land = field();
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) expect(lay(land, 100 + i * 10 + j, 20 + i + j, 20 + i - j)).toMatchObject({ form: DIAGONAL });
    for (let x = -1.95; x < 2; x += 0.13) for (let z = -1.95; z < 2; z += 0.13) expect([...land.things.values()].filter(f => covers(f, { x: 20 + x, z: 20 + z }))).toHaveLength(1);
    expect(lay(land, 1, 21, 20)).toBe(null); expect(lay(land, 1, 20, 20)).toBe(null);
    // A straight one fits under half of one, and not where two hide it.
    expect(lay(land, 1, 20.5, 20.5, 0)).toBe(null); expect(lay(land, 1, 24.5, 20.5, 0)).toMatchObject({ x: 24.5, z: 20.5 });
    expect(floorAt(land, { x: 24.9, z: 20.9 })?.id).toBe(1); expect(floorAt(land, { x: 24.1, z: 20.1 })?.id).not.toBe(1);
  });
  it('has diagonal walls and a door around it that close a home, and lets people through only when the door is open', () => {
    const land = field(), sides = [[20.5, 20.5, 0], [19.5, 19.5, 0], [20.5, 19.5, 1], [19.5, 20.5, 1]] as const;
    lay(land, 1, 20, 20);
    sides.forEach(([x, z, turn], i) => { expect(planFor(land, NOBODY, 'wall', x, z, DIAGONAL, turn)).not.toBe(null); land.putThing({ id: 10 + i, kind: 'wall', x, z, state: { form: DIAGONAL, turn } }); });
    expect(planFor(land, NOBODY, 'door', 20.5, 20.5, DIAGONAL, 0)?.instead?.id).toBe(10);
    expect(planFor(land, NOBODY, 'door', 20.5, 20.5, DIAGONAL, 1)).toBe(null);
    for (const open of [false, true]) {
      land.deleteThing(10); land.putThing({ id: 10, kind: 'door', x: 20.5, z: 20.5, state: { form: DIAGONAL, turn: 0, open } });
      const at = { x: 20, z: 20, facing: 0 };
      for (let i = 0; i < 40; i++) land.walk(at, { dx: Math.SQRT1_2, dz: Math.SQRT1_2 });
      expect(at.x + at.z > 41).toBe(open);
      expect(homesIn(land, [...land.things.values(), { id: 99, kind: 'lantern', x: 20.1, z: 20.1, state: {} }]).size).toBeGreaterThan(0);
    }
  });
});

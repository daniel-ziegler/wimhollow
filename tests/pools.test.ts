// The low pools of the Hot Springs: people get into each of them and out again from anywhere in it, and nobody else gets in.
import { expect, test } from 'vitest';
import { LANDS, WORLDS } from '../src/rules/lands';
import { Land } from '../src/rules/land';
import { fromMountain } from '../src/rules/mountain';
import { World } from '../src/rules/world';
import { RIM } from '../src/rules/pools';

const land = new Land(LANDS[WORLDS.divided]!()), WAYS = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)] as const);
const ABOUT = [[218, -38.8], [260, -46.8], [186, -50.8]] as const, MIDDLES = [[5.2, 2.2], [-6.6, 4.9], [-12.8, 4.6]] as const;
const isIn = (b: { x: number; z: number }) => land.shoreOfPool(b.x, b.z) > RIM.sunk, isOut = (b: { x: number; z: number }) => !land.bathes(b) && land.canWalk(b.x, b.z);
const goes = (at: { x: number; z: number }, [dx, dz]: readonly [number, number], there: (b: { x: number; z: number }) => boolean, person = true, steps = 200) => { const b = { ...at, facing: 0 }; for (let i = 0; i < steps; i++) { land.walk(b, { dx, dz }, person); if (there(b)) return true; } return false; };

test('people climb into every low pool and out again, and enemies stay outside', () => {
  const stuck: string[] = [];
  for (const [u, v] of ABOUT) for (const [a, b] of MIDDLES) {
    const middle = fromMountain(u + a, v + b); expect(isIn(middle), `${u} ${a}`).toBe(true);
    // From below on the screen they walk up into it.
    const below = land.nearestFree(...(Object.values(fromMountain(u + a, v + b + 5)) as [number, number])), way = [middle.x - below.x, middle.z - below.z] as const, far = Math.hypot(...way), to = [way[0] / far, way[1] / far] as const;
    expect(goes(below, to, isIn), `into ${u} ${a}`).toBe(true); expect(goes(below, to, isIn, false), `an enemy into ${u} ${a}`).toBe(false);
  }
  let spots = 0;
  for (const [u, v] of ABOUT) for (let a = -16; a < 13; a += 0.37) for (let b = -3; b < 8.6; b += 0.37) {
    const at = fromMountain(u + a, v + b); if (!land.bathes(at) || !land.canWalk(at.x, at.z, true)) continue;
    spots++; const ways = WAYS.filter(way => goes(at, way, isOut)).length; if (ways < 2) stuck.push(`${(u + a).toFixed(1)}, ${(v + b).toFixed(1)}: ${ways}`);
  }
  expect(stuck).toEqual([]); expect(spots).toBeGreaterThan(100);
  // Whoever left in a pool is there again when they come back.
  const at = fromMountain(218 + 5.2, -38.8 + 2.2), back = new World(land.map).join('Ann', 0, { ...at, facing: 0 });
  expect([back.x, back.z]).toEqual([at.x, at.z]);
});

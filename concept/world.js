// A quiet meadow with one ruin in each field, grown by the game's own forest code.
import { chance, noise } from '../src/rules/forest';
import { RUINS } from './ruins.js';

const SIZE = 176, CHUNK = 8, APART = 27, ROW = 5, ROWS = 40, A = 42 * Math.PI / 180;
export const RIGHT = { x: Math.cos(A), z: -Math.sin(A) }, DOWN = { x: Math.sin(A), z: Math.cos(A) };
const mid = SIZE / 2;
/** Each ruin's middle, along a line that runs across the screen. */
export const SITES = RUINS.map((r, i) => { const d = (i % ROW - (ROW - 1) / 2) * APART, v = (Math.floor(i / ROW) - .5) * ROWS; return { ...r, x: Math.round(mid + RIGHT.x * d + DOWN.x * v), z: Math.round(mid + RIGHT.z * d + DOWN.z * v) }; });
/** Turned toward the camera, but not all the way, so that you see one side too. */
export const TURN = A - .36;
const c = Math.cos(TURN), s = Math.sin(TURN);
export const toWorld = (site, x, z) => ({ x: site.x + x * c + z * s, z: site.z - x * s + z * c });
export const toLocal = (site, x, z) => { const dx = x - site.x, dz = z - site.z; return [dx * c - dz * s, dx * s + dz * c]; };

export function meadow() {
  for (const site of SITES) site.ruin = site.make(TURN);
  const bath = SITES.find(r => r.id === 'bath'), pool = bath.ruin.pool;
  const near = (x, z) => { let best = 99, at = SITES[0]; for (const t of SITES) { const d = Math.hypot(x - t.x, z - t.z); if (d < best) { best = d; at = t; } } return [best, at]; };
  const shore = (x, z) => { const [px, pz] = toLocal(bath, x, z), dx = Math.abs(px) - pool.x, dz = Math.abs(pz - (pool.z0 + pool.z1) / 2) - (pool.z1 - pool.z0) / 2; return Math.max(dx, dz); };
  // Drawn a little wider than it is, so that the tiles around it cover its bank.
  const drawn = (x, z) => { const s = shore(x, z) - .36; return s > -.02 ? s + .3 : s; };
  /** How far across and down the screen a spot is, from the middle of the nearer row of ruins. */
  const spot = (x, z) => { const u = (x - mid) * RIGHT.x + (z - mid) * RIGHT.z, v = (x - mid) * DOWN.x + (z - mid) * DOWN.z, row = v < 0 ? 0 : 1; return { u, v: v - (row - .5) * ROWS, row }; };
  // One sandy path passes in front of each row, with a short way up to each ruin and one between the rows.
  const path = (x, z) => {
    const { u, v, row } = spot(x, z), i = row * ROW + Math.max(0, Math.min(ROW - 1, Math.round(u / APART + (ROW - 1) / 2)));
    const main = Math.abs(v - 6.6 - (noise(u * .16, .5, 9) - .5) * 1.6), [lx, lz] = toLocal(SITES[i], x, z), from = { deco: 3.5, moon: 3.6, bath: 4.2, glass: 3, roman: 3.3, gothic: 3, shrine: 3.4, woodland: 2.9 }[SITES[i].id] ?? 2.6;
    const way = lz > from && v < 6.6 ? Math.abs(lx - (noise(lz * .5, 2, i) - .5) * .5) + .25 : 99;
    const between = row ? (v < 6.6 ? Math.abs(u - APART / 2 - (noise(v * .12, 7.5, 4) - .5) * 3) : 99) : (v > 6.6 ? Math.abs(u - APART / 2 - (noise((v - ROWS) * .12, 7.5, 4) - .5) * 3) : 99);
    return Math.min(main * 1.35, way, between * 1.35);
  };
  const woods = (x, z) => { const { v } = spot(x, z), [d] = near(x, z); return v < -9 || (d > 11.5 && Math.abs(v - 7) > 4) ? .8 : 0.1; };
  const scenery = (cx, cz) => {
    const found = [];
    for (let slot = 0; slot < 8; slot++) {
      const a = cx * 2 + slot % 2, b = cz * 2 + (slot >> 1 & 1), tree = slot < 4, k = tree ? .2 : .05, wide = tree ? .6 : .9;
      const x = (a + k + wide * chance(a, b, 31 + slot * 16)) * 4, z = (b + k + wide * chance(a, b, 32 + slot * 16)) * 4, roll = chance(a, b, 33 + slot * 16), scale = chance(a, b, 34 + slot * 16);
      const { v } = spot(x, z), [d] = near(x, z), id = 100000 + (cz * 40 + cx) * 8 + slot;
      if (path(x, z) < 2 || d < 7) continue;
      if (tree) { if ((v < -9.5 || (d > 12 && (v < 2 || v > 18))) && roll < .85) found.push({ id, kind: 'oak', x, z, radius: .35, size: .8 + scale * .45 }); }
      else if (found.some(f => Math.hypot(f.x - x, f.z - z) < 1.5)) continue;
      else if (d > 8 && (v < 0 || d > 13) && roll < (v < -7 ? .4 : .07)) found.push({ id, kind: roll < .02 ? 'rock' : 'bush', x, z, radius: .45, size: .8 + scale * .5 });
    }
    return found;
  };
  const tiles = [], all = [];
  for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) tiles.push(shore(x + .5, z + .5) < -.1 ? 'water' : 'grass');
  for (let cz = 0; cz < SIZE / CHUNK; cz++) for (let cx = 0; cx < SIZE / CHUNK; cx++) all.push(...scenery(cx, cz));
  let id = 0; const bare = [];
  for (const t of SITES) { for (const [x, z, r] of t.ruin.feet) all.push({ id: id++, kind: 'rock', ...toWorld(t, x, z), radius: r, size: 1 }); for (const [x, z, r] of t.ruin.bare) bare.push({ ...toWorld(t, x, z), r }); }
  return { bare, map: { size: SIZE, tiles, scenery: all, spawn: { x: SITES[0].x, z: SITES[0].z }, wild: { path, shore: drawn, woods, scenery } }, shore };
}

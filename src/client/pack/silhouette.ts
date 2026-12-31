// The outline of each weapon as a picture of distances, so that what an element puts on it fits its real shape: the tip of a sword, the crescent of the sickle, the head of a hammer.
// It comes from the very shape that is drawn in the hand, so a new or changed weapon needs nothing here.
import * as THREE from 'three';
import type { WeaponName } from '../../rules/features/combat';
import { SIZE } from '../view/people';
import { coreOf } from './stone';
import { clamp } from '../../rules/numbers';

/** Which parts of a weapon burn, in tiles along it from the hand: what strikes, and not the grip that people hold. Anything else burns from `USUAL` on. */
const BURNS: { readonly [W in WeaponName]?: readonly (readonly [from: number, to: number])[] } = {
  greatsword: [[0.42, 9]], frostfang: [[0.42, 9]], nightglass_halberd: [[0.42, 9]], harvest_sickle: [[0.5, 9]], acorn_maul: [[0.48, 9]], bellringer: [[0.34, 9]], edelweiss_spear: [[0.98, 9]],
  willow_bow: [[-9, -0.2], [0.2, 9]], ramhorn_bow: [[-9, -0.2], [0.2, 9]],
};
const USUAL = [[0.2, 9]] as const;
/** The size of one point of the picture and the room around the weapon in it, in tiles, and the furthest distance that it can say. */
const CELL = 0.025, ROOM = 0.2;
export const FURTHEST = 0.4;

const BLANK = new THREE.DataTexture(new Uint8Array(4), 1, 1);

export interface Silhouette {
  /** Red: how far outside the outline a point is, from -FURTHEST to FURTHEST. Green and blue: the middle of the weapon and half its width at that height, as parts of the picture's width. */
  map: THREE.DataTexture;
  /** What the picture shows, in tiles from the hand: left, right, low, high. */
  box: THREE.Vector4;
  /** Each part that burns, from its lower to its upper end. */
  parts: readonly (readonly [low: number, high: number])[];
  /** How thick it is from the side, as a part of how wide it is from the front. */
  thick: number;
}

/** shape: as it is held, with the hand in 0 and in the figure's own units. */
function trace(weapon: WeaponName, shape: THREE.BufferGeometry): Silhouette {
  // Of a weapon with a stone only that counts, and nothing is drawn around its outline.
  const core = coreOf(weapon); if (core) { const { y, wide, tall } = core; return { map: BLANK, box: new THREE.Vector4(-wide, wide, y - tall, y + tall), parts: [[y - tall, y + tall]], thick: 1 }; }
  const at = shape.getAttribute('position'), { index } = shape, burns = BURNS[weapon] ?? USUAL, inside = (y: number) => burns.findIndex(([from, to]) => y >= from && y <= to);
  const parts = burns.map(() => [Infinity, -Infinity] as [number, number]); let left = Infinity, right = -Infinity, deep = 0;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) * SIZE, y = at.getY(i) * SIZE, part = parts[inside(y)]; if (!part) continue;
    part[0] = Math.min(part[0], y); part[1] = Math.max(part[1], y); left = Math.min(left, x); right = Math.max(right, x); deep = Math.max(deep, Math.abs(at.getZ(i) * SIZE));
  }
  const low = Math.min(...parts.map(p => p[0])), high = Math.max(...parts.map(p => p[1])), box = new THREE.Vector4(left - ROOM, right + ROOM, low - ROOM, high + ROOM);
  const wide = Math.ceil((box.y - box.x) / CELL), tall = Math.ceil((box.w - box.z) / CELL), full = new Uint8Array(wide * tall);
  const fill = (cx: number, cy: number) => { if (cx >= 0 && cy >= 0 && cx < wide && cy < tall && inside(box.z + (cy + 0.5) * CELL) >= 0) full[cy * wide + cx] = 1; };
  const X = [0, 0, 0], Y = [0, 0, 0], many = index ? index.count : at.count;
  for (let i = 0; i < many; i += 3) {
    for (let k = 0; k < 3; k++) { const n = index ? index.getX(i + k) : i + k; X[k] = (at.getX(n) * SIZE - box.x) / CELL; Y[k] = (at.getY(n) * SIZE - box.z) / CELL; fill(Math.floor(X[k]!), Math.floor(Y[k]!)); }
    const [ax, bx, cx] = X as [number, number, number], [ay, by, cy] = Y as [number, number, number], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(tall - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(wide - 1, Math.max(ax, bx, cx)); x++) {
      const px = x + 0.5, py = y + 0.5, u = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area, v = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area; if (u >= 0 && v >= 0 && u + v <= 1) fill(x, y);
    }
  }
  const out = spread(full, wide, tall, 1), within = spread(full, wide, tall, 0), far = even(out.map((d, i) => (full[i] ? 0.5 - within[i]! : d - 0.5) * CELL), wide, tall), data = new Uint16Array(wide * tall * 4), half1 = THREE.DataUtils.toHalfFloat;
  // The middle and the width of each row. Rows with nothing in them take those of the nearest one, and all are evened out, so that what winds around it doesn't jump.
  const rows = Array.from({ length: tall }, (_, y) => { let a = wide, b = -1; for (let x = 0; x < wide; x++) if (full[y * wide + x]) { a = Math.min(a, x); b = x; } return b < 0 ? null : { middle: (a + b + 1) / 2, half: (b + 1 - a) / 2 }; });
  const near = rows.map((row, y) => { for (let d = 0; !row && d < tall; d++) row = rows[y - d] ?? rows[y + d] ?? null; return row ?? { middle: wide / 2, half: 2 }; });
  for (let y = 0; y < tall; y++) {
    let middle = 0, half = 0, n = 0; for (let d = -5; d <= 5; d++) { const row = near[y + d]; if (row) { middle += row.middle; half += row.half; n++; } }
    for (let x = 0; x < wide; x++) { const i = y * wide + x; data.set([half1(clamp(far[i]! / FURTHEST / 2 + 0.5)), half1(middle / n / wide), half1(half / n / wide), half1(1)], i * 4); }
  }
  const map = new THREE.DataTexture(data, wide, tall, THREE.RGBAFormat, THREE.HalfFloatType); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  return { map, box, parts, thick: Math.max(0.3, Math.min(1, deep * 2 / (right - left))) };
}
/** The points of the picture would show as small steps in every flame, so each distance is evened out with those around it. */
function even(d: Float32Array, wide: number, tall: number): Float32Array {
  const pass = (from: Float32Array, dx: number, dy: number) => from.map((_, i) => { const x = i % wide, y = (i - x) / wide; let sum = 0; for (let k = -2; k <= 2; k++) sum += from[Math.min(tall - 1, Math.max(0, y + k * dy)) * wide + Math.min(wide - 1, Math.max(0, x + k * dx))]!; return sum / 5; });
  return pass(pass(pass(pass(d, 1, 0), 0, 1), 1, 0), 0, 1);
}
/** How many points each one is from the nearest that is `like` this. */
function spread(full: Uint8Array, wide: number, tall: number, like: 0 | 1): Float32Array {
  const d = new Float32Array(wide * tall), get = (x: number, y: number) => (x < 0 || y < 0 || x >= wide || y >= tall ? 1e6 : d[y * wide + x]!), D = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = full[i] === like ? 0 : 1e6;
  for (let y = 0; y < tall; y++) for (let x = 0; x < wide; x++) d[y * wide + x] = Math.min(get(x, y), get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + D, get(x + 1, y - 1) + D);
  for (let y = tall - 1; y >= 0; y--) for (let x = wide - 1; x >= 0; x--) d[y * wide + x] = Math.min(get(x, y), get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + D, get(x - 1, y + 1) + D);
  return d;
}

const known = new Map<WeaponName, Silhouette>();
/** Traced once for each weapon, when it is first needed. */
export const silhouetteOf = (weapon: WeaponName, shape: THREE.BufferGeometry): Silhouette => known.get(weapon) ?? known.set(weapon, trace(weapon, shape)).get(weapon)!;

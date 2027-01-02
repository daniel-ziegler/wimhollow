// What makes a roof more than its tiles: straw instead of tiles, and what people put on one: a window that comes out of it, and chimneys.
import * as THREE from 'three';
import type { Cut } from '../../rules/house';
import { COLORS } from './palette';
import { bare, put } from './shapes';
import { soft, turned, type Tones } from './soft';
import { box, PANE, plate, roll, shade, within, type Look, type P } from './house';

const { iron } = COLORS;
type High = (x: number, z: number) => number;
const DARK_STRAW = 0x8f6229;
/** Leaves only what is inside a convex outline. */
function inside(line: readonly P[], of: readonly P[]): P[] {
  const cx = of.reduce((s, p) => s + p[0], 0) / of.length, cz = of.reduce((s, p) => s + p[1], 0) / of.length;
  let left = [...line];
  of.forEach((b, i) => { const a = of.at(i - 1)!; let nx = a[1] - b[1], nz = b[0] - a[0]; if ((cx - a[0]) * nx + (cz - a[1]) * nz < 0) { nx = -nx; nz = -nz; } if (left.length > 2 && Math.hypot(nx, nz) > 1e-6) left = within(left, nx, nz, a[0] * nx + a[1] * nz); });
  return left;
}
const ROWS = 4, ACROSS = 6;
/**
 * Bundles of straw in rows on a slope, each with a rounded end that lies on the row below. dx and dz: down the slope.
 * They are counted from the middle of the tile, so they go on in the next one. eaves: how far down it ends without a neighbor, where a last, thicker row hangs over.
 */
export function strawOn(line: readonly P[], high: High, dx: number, dz: number, colors: readonly number[], long = 1, eaves: number | null = null): THREE.BufferGeometry[] {
  const all: THREE.BufferGeometry[] = [], R = 1 / ROWS * (long > 1 ? long * ROWS / 6 : 1), W = long / Math.round(ACROSS * long), us = line.map(([x, z]) => x * dx + z * dz), vs = line.map(([x, z]) => x * dz - z * dx), at = (u: number, v: number): P => [u * dx + v * dz, u * dz - v * dx];
  const tongue = (u: number, v: number, reach: number, w = W): P[] => [at(u, v + 0.004), at(u, v + w - 0.004), at(u + reach * 0.72, v + w - 0.004), at(u + reach * 0.92, v + w * 0.76), at(u + reach, v + w / 2), at(u + reach * 0.92, v + w * 0.24), at(u + reach * 0.72, v + 0.004)];
  for (let row = Math.floor(Math.min(...us) / R) - 1; row * R < Math.max(...us) - 1e-6; row++) for (let k = Math.floor(Math.min(...vs) / W) - 1; k * W < Math.max(...vs) - 1e-6; k++) {
    const low = row * R, seed = roll(((row % ROWS) + ROWS) % ROWS + 3, ((k % 6) + 6) % 6), shape = inside(tongue(low, k * W + (row % 2 ? W / 2 : 0), R * (1.3 + 0.14 * seed)), line);
    if (shape.length < 3 || spread(shape) < 1e-4) continue;
    all.push(bare(plate(shape, (x, z) => high(x, z) + 0.008 + 0.05 * (x * dx + z * dz - low) / R, (x, z) => high(x, z) - 0.02, shade(colors[Math.floor(seed * colors.length)]!, 0.94 + 0.1 * roll(k, row + 5)))));
  }
  const brim = eaves === null ? [] : vs.filter((_, i) => us[i]! > eaves - 0.02);
  if (eaves !== null && Math.max(...brim) - Math.min(...brim) > 0.02) for (let k = 0, w = W * 0.95, from = Math.min(...brim), n = Math.max(1, Math.round((Math.max(...brim) - from) / w)); k < n; k++) { const wide = (Math.max(...brim) - from) / n; all.push(bare(plate(tongue(eaves - 0.2, from + k * wide, 0.27, wide), (x, z) => high(x, z) + 0.045, (x, z) => high(x, z) - 0.15, shade(colors[2]!, 1 + 0.08 * roll(k, 2))))); }
  return all;
}
const spread = (line: readonly P[]) => Math.abs(line.reduce((sum, [x, z], i) => { const [a, b] = line.at(i - 1)!; return sum + a * z - x * b; }, 0)) / 2;
/** The roll of straw on a ridge, from one point to another, with rounded ends of straw hanging down on both sides where it is level. */
export function strawRidge([ax, ay, az]: readonly [number, number, number], [bx, by, bz]: readonly [number, number, number], slope: number, colors: readonly number[]): THREE.BufferGeometry[] {
  const long = Math.hypot(bx - ax, by - ay, bz - az), all: THREE.BufferGeometry[] = [], tones: Tones = [shade(colors[3]!, 0.72), colors[3]!, colors[2]!];
  const bar = soft(new THREE.CylinderGeometry(0.1, 0.1, long + 0.02, 10).rotateX(Math.PI / 2), tones);
  all.push(bare(put(bar, [(ax + bx) / 2, (ay + by) / 2 + 0.045, (az + bz) / 2], [-Math.atan2(by - ay, Math.hypot(bx - ax, bz - az)), Math.atan2(bx - ax, bz - az), 0])));
  if (Math.abs(by - ay) > 0.01) return all;
  const flat = Math.hypot(bx - ax, bz - az), wx = (bx - ax) / flat, wz = (bz - az) / flat, n = Math.max(1, Math.round(flat / 0.25)), w = flat / n;
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const out = (a: number, d: number): P => [ax + wx * a + wz * s * d, az + wz * a - wx * s * d], a = k * w, away: High = (x, z) => ay - slope * Math.abs((x - ax) * wz - (z - az) * wx);
    all.push(bare(plate([out(a + 0.006, 0), out(a + w - 0.006, 0), out(a + w - 0.006, 0.2), out(a + w * 0.78, 0.29), out(a + w / 2, 0.325), out(a + w * 0.22, 0.29), out(a + 0.006, 0.2)], (x, z) => away(x, z) + 0.085, (x, z) => away(x, z) + 0.02, shade(k % 2 ? colors[3]! : colors[1]!, 0.96))));
  }
  return all;
}

/** Stones or bricks in rows around a stack, each a little different. */
function stack(wide: number, from: number, to: number, tones: readonly Tones[], each: number): THREE.BufferGeometry[] {
  const all = [box(wide - 0.05, to - from, wide - 0.05, [shade(tones[0]![0], 0.8), shade(tones[0]![0], 0.9), tones[0]![0]], [0, (from + to) / 2, 0])], rows = Math.round((to - from) / each), h = (to - from) / rows;
  for (let i = 0; i < rows; i++) for (let side = 0; side < 4; side++) {
    const cut = (i + side) % 2 ? 0.62 : 0.4;
    for (const [n, [a, b]] of ([[0, cut], [cut, 1]] as const).entries()) all.push(put(box((b - a) * (wide - 0.012) - 0.008, h - 0.008, 0.09, tones[(i + n) % tones.length]!, [((a + b) / 2 - 0.5) * (wide - 0.012), from + (i + 0.5) * h, wide / 2 - 0.03], 0, 0.92 + 0.16 * roll(i * 3 + n, side), 0.02), [0, 0, 0], [0, side * Math.PI / 2, 0]));
  }
  return all;
}
const CLAY: Tones = [0x9c4a34, 0xd9704e, 0xf2a07a], BRICK: readonly Tones[] = [[0x8a4632, 0xc4714f, 0xe29a74], [0x80402e, 0xb66546, 0xd48c68]];
const pot = (x: number, y: number, r = 0.1): THREE.BufferGeometry => put(soft(turned([[0, 0], [r * 1.15, 0], [r * 0.9, r * 0.5], [r * 0.85, r * 1.5], [r * 1.1, r * 1.8], [r * 1.1, r * 2.1], [r * 0.8, r * 2.1], [r * 0.7, r * 1.2], [0, r * 1.2]], 18, 20), CLAY), [x, y, 0]);
/** A chimney through the roof, which is this high in its middle and falls by `down` until the side of the chimney. */
function chimneyOn(cut: Cut, look: Look, high: number, down: number): THREE.BufferGeometry[] {
  if (cut === 'pipe') {
    const metal: Tones = [shade(iron, 0.75), shade(iron, 1.15), shade(iron, 1.7)], tube = (r: number, a: number, b: number, r2 = r) => soft(new THREE.CylinderGeometry(r2, r, b - a, 18).translate(0, (a + b) / 2, 0), metal);
    return [tube(0.085, high - down - 0.1, high + 0.62), tube(0.17, high - down * 0.6 - 0.08, high + 0.1, 0.1), tube(0.1, high + 0.36, high + 0.4), ...[0, 1, 2].map(i => box(0.02, 0.12, 0.02, metal, [Math.cos(i * 2.1) * 0.07, high + 0.67, Math.sin(i * 2.1) * 0.07])), tube(0.17, high + 0.71, high + 0.83, 0.015)];
  }
  const brick = cut === 'brick', wide = brick ? 0.46 : 0.5, top = high + (brick ? 0.72 : 0.66), base = look.base;
  return [...stack(wide, high - down - 0.12, top, brick ? BRICK : [base], brick ? 0.13 : 0.17), box(wide + 0.12, 0.08, wide + 0.12, brick ? BRICK[1]! : base, [0, top + 0.03, 0], 0, 1.03), ...(brick ? [box(wide + 0.04, 0.07, wide + 0.04, base, [0, top + 0.1, 0]), pot(-0.11, top + 0.12, 0.075), pot(0.11, top + 0.12, 0.075)] : [pot(0, top + 0.06)])];
}

/** Lets the light fall on a small hump of straw almost as on the slope around it, so that its sides don't turn gray. */
function calmer(shape: THREE.BufferGeometry): void {
  const n = shape.getAttribute('normal'), v = new THREE.Vector3(), slope = new THREE.Vector3(0, 1.1, 0.95);
  for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i).multiplyScalar(1.5).add(slope).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
}
/** How far in front of the middle of its tile the window of a roof is, and how far its own roof reaches over it. */
const FACE = 0.34, LIP = 0.13;
/**
 * A window that comes out of a slope, looking down it. On straw the straw goes over it in one soft curve, and on tiles it has a small gable.
 * high: the roof in the middle of the tile, which falls by `slope` toward +z.
 */
function dormerShape(look: Look, high: number, slope: number): THREE.BufferGeometry[] {
  const straw = look.style === 'thatch', all: THREE.BufferGeometry[] = [], plane = (z: number) => high - slope * z, foot = plane(FACE), { tones, trim, bar, roof } = look;
  const HALF = straw ? 0.76 : 0.46, crest = straw ? 0.86 : 0.78;
  const over = (x: number) => (straw ? crest * Math.exp(-((Math.abs(x) / 0.48) ** 3)) : crest - Math.abs(x) * 1.02), top: High = (x, z) => foot + over(x) + (FACE - z) * (straw ? 0.12 : 0) + 0.02;
  // Its roof goes back into the slope, where it ends.
  const back = -(crest / Math.max(0.3, slope) + 0.12) + FACE, front = FACE + LIP, strips = straw ? 14 : 2;
  for (let i = 0; i < strips; i++) {
    const a = -HALF + 2 * HALF * i / strips, b = a + 2 * HALF / strips, line: P[] = [[a, back], [b, back], [b, front], [a, front]];
    all.push(bare(plate(line, (x, z) => top(x, z) - 0.005, (x, z) => top(x, z) - (straw ? 0.14 : 0.1), straw ? DARK_STRAW : shade(roof[0]!, 0.5))));
    if (!straw) {
      // Tiles in rows down each side, as large as those of the roof once the window is grown.
      const s = i ? 1 : -1, R = 0.155, L = 0.147;
      for (let row = 0; row < 3; row++) for (let k = 0; k * L < front - back; k++) { const tile = inside([[s * row * R, back + k * L + (row % 2) * L / 2 - L / 2], [s * (row + 1) * R - s * 0.01, back + k * L + (row % 2) * L / 2 - L / 2], [s * (row + 1) * R - s * 0.01, back + k * L + (row % 2) * L / 2 + L / 2 - 0.01], [s * row * R, back + k * L + (row % 2) * L / 2 + L / 2 - 0.01]], line); if (tile.length > 2 && spread(tile) > 1e-4) all.push(bare(plate(tile, (x, z) => top(x, z) + 0.01 + 0.035 * (Math.abs(x) - row * R) / R, (x, z) => top(x, z) - 0.03, shade(roof[(row + k + i) % roof.length]!, 0.96 + 0.08 * roll(row, k))))); }
    }
  }
  if (straw) { all.push(...strawOn([[-HALF, back], [HALF, back], [HALF, front], [-HALF, front]], top, 0, 1, roof, 1, front)); all.forEach(calmer); }
  else { const ends = FACE - (over(0.36) - 0.03) / Math.max(0.3, slope); all.push(bare(box(0.08, 0.06, front - back + 0.02, [shade(roof[0]!, 0.7), roof[0]!, roof[0]!], [0, top(0, 0) + 0.025, (front + back) / 2]))); for (const s of [-1, 1]) all.push(plate([[s * 0.36, ends], [s * 0.3, ends], [s * 0.3, FACE], [s * 0.36, FACE]], x => top(x, 0) - 0.05, (_x, z) => plane(z) - 0.06, tones[0]![1])); }
  // The wall in front, and its window.
  const half = straw ? 0.6 : 0.35, xs = Array.from({ length: 17 }, (_, i) => -half + 2 * half * i / 16), wall = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-half, foot - 0.12), ...xs.map(x => new THREE.Vector2(x, Math.max(foot - 0.1, foot + over(x) - 0.06))), new THREE.Vector2(half, foot - 0.12)]), { depth: 0.08, bevelEnabled: false }).translate(0, 0, FACE - 0.08);
  wall.computeVertexNormals(); all.push(bare(soft(wall, tones[0]!)));
  const w = straw ? 0.25 : 0.19, sill = foot + 0.07, spring = sill + (straw ? 0.28 : 0.22), arch = (r: number, low: number, z: number, deep: number, of: Tones) => { const s = new THREE.Shape(); s.moveTo(-r, low); s.lineTo(r, low); s.lineTo(r, spring); s.absarc(0, spring, r, 0, Math.PI, false); s.lineTo(-r, low); const g = new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, z); g.computeVertexNormals(); return soft(g, of); };
  all.push(arch(w + 0.045, sill - 0.03, FACE - 0.02, 0.05, trim), bare(arch(w, sill, FACE + 0.02, 0.02, PANE)), box(0.042, spring + w - sill, 0.03, bar, [0, (sill + spring + w) / 2, FACE + 0.045]), box(w * 2, 0.042, 0.028, bar, [0, spring, FACE + 0.045]), box(w * 2 + 0.2, 0.06, 0.14, trim, [0, sill - 0.03, FACE + 0.03]));
  return all;
}

/** How much larger roof windows and chimneys are than they were first drawn, because Becca found them too small on a large house. Windows on straw were wide already. */
const WINDOW = 1.5, STRAW_WINDOW = 1.2, CHIMNEY = 1.5;
/** Larger around a spot, which stays where it is. */
const grown = (shape: THREE.BufferGeometry, by: number, [x, y, z]: readonly [number, number, number]) => shape.translate(-x, -y, -z).scale(by, by, by).translate(x, y, z);
/** What someone put on this tile of roof. high: the roof in its middle. way: which way it falls, in radians, 0 being toward +z, or null on a ridge. */
export function onRoof(cut: Cut, look: Look, high: number, slope: number, way: number | null): THREE.BufferGeometry[] {
  // A window grows from the foot of its wall, which lies on the slope, and a chimney from the middle of its tile.
  if (cut === 'dormer') return way === null ? [] : dormerShape(look, high, slope).map(p => put(grown(p, look.style === 'thatch' ? STRAW_WINDOW : WINDOW, [0, high - slope * FACE, FACE]), [0, 0, 0], [0, way, 0]));
  return cut === 'chimney' || cut === 'brick' || cut === 'pipe' ? chimneyOn(cut, look, high, slope * 0.27).map(p => put(grown(p, CHIMNEY, [0, high, 0]), [0, 0, 0], [0, way ?? 0, 0])) : [];
}
export const strawUnder = (line: readonly P[], high: High) => bare(plate(line, (x, z) => high(x, z) - 0.002, (x, z) => high(x, z) - 0.19, DARK_STRAW));

// Doors and windows with a round top in a frame of stones, as on a thatched cottage. They come in every style: the leaf has the color of its doors, and the stones that of its foot.
import * as THREE from 'three';
import type { Cut } from '../../rules/house';
import { bare, fine, put } from './shapes';
import { soft, type Tones } from './soft';
import { box, PANE, roll, TALL, type Half, type Look } from './house';

/** The hole in the wall: its middle, half its width, where its round part begins and how high that is. */
interface Hole { mid: number; half: number; spring: number; rise: number }
const STONES = 0.13;
const holeOf = (long: number, other: Half): Hole => (other ? { mid: other * long / 2, half: long - 0.15, spring: 0.92, rise: 0.56 } : { mid: 0, half: long / 2 - 0.14, spring: 1.02, rise: Math.min(0.42, long / 2 - 0.14) });
const topOf = ({ mid, half, spring, rise }: Hole, x: number, less = 0) => spring + (rise - less) * Math.sqrt(Math.max(0, 1 - ((x - mid) / (half - less)) ** 2));
/** A flat piece with this outline, this thick around the middle of the wall. */
function sheet(points: readonly (readonly [number, number])[], thick: number, tones: Tones, z = 0): THREE.BufferGeometry {
  const flat = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: false }).translate(0, 0, z - thick / 2);
  flat.computeVertexNormals();
  return soft(flat, tones);
}
const between = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
/** Stones up both sides of a hole and around its top. from and to: which part of it, along x. */
function stonesAround(hole: Hole, from: number, to: number, foot: number, deep: number, tones: Tones, wide = STONES): THREE.BufferGeometry[] {
  const { mid, half, spring, rise } = hole, all: THREE.BufferGeometry[] = [], out = half + wide / 2 - 0.02;
  for (const s of [-1, 1]) if (mid + s * half > from && mid + s * half < to) {
    const n = Math.max(1, Math.round((spring - foot) / 0.25));
    for (let i = 0; i < n; i++) { const w = wide + (i % 2 ? 0 : 0.035); all.push(box(w, (spring - foot) / n - 0.008, deep, tones, [mid + s * (half - 0.02 + w / 2), foot + (i + 0.5) * (spring - foot) / n, 0], 0, 0.92 + 0.16 * roll(i, s + 3), 0.03)); }
  }
  const count = Math.max(5, Math.round((half + rise) * 1.6 / 0.17)) | 1;
  for (let i = 0; i < count; i++) {
    const a = Math.PI * (i + 0.5) / count, x = mid + Math.cos(a) * out, key = i === count >> 1, tall = wide + (key ? 0.05 : i % 2 ? 0.02 : 0);
    if (x < from || x > to) continue;
    const next = Math.PI / count, ends = [a - next / 2, a + next / 2].map(t => [Math.cos(t) * out, Math.sin(t) * (rise + wide / 2 - 0.02)] as const), long = Math.hypot(ends[0]![0] - ends[1]![0], ends[0]![1] - ends[1]![1]), lean = Math.atan2(ends[0]![1] - ends[1]![1], ends[0]![0] - ends[1]![0]);
    all.push(put(box(long - 0.008, tall, deep + (key ? 0.03 : 0), tones, [0, 0, 0], 0, 0.92 + 0.16 * roll(i, 9), 0.03), [x, spring + Math.sin(a) * (rise + wide / 2 - 0.02), 0], [0, 0, lean]));
  }
  return all;
}

/** What never moves of an arched door: the wall around the hole, its stones, and the beam that goes on from the walls beside it. */
export function archShape({ tones, trim, base }: Look, long: number, other: Half): THREE.BufferGeometry[] {
  const hole = holeOf(long, other), { mid, half } = hole, L = long / 2, top = TALL - 0.12, a = Math.max(-L, mid - half), b = Math.min(L, mid + half);
  const outline: [number, number][] = [[-L, top], ...(a > -L + 1e-6 ? [[-L, 0], [a, 0]] as [number, number][] : []), ...between(a, b, 16).map((x): [number, number] => [x, topOf(hole, x)]), ...(b < L - 1e-6 ? [[b, 0], [L, 0]] as [number, number][] : []), [L, top]];
  return [bare(sheet(outline, 0.14, tones[0]!)), ...stonesAround(hole, -L - 0.01, L + 0.01, 0, 0.27, base), box(long + 0.02, 0.15, 0.25, trim, [0, TALL - 0.055, 0], 0, 0.96)];
}

/** What fills it, from its hinge at 0. at: where a point this far from the hinge is along x, `hinge` being where that is in the wall. */
export function archLeaf(cut: Cut, long: number, other: Half, hinge: number, at: (far: number) => number, { door, bar }: Look, metal: Tones): { parts: THREE.BufferGeometry[]; wide: number } {
  const hole = holeOf(long, other), wide = other ? long - 0.155 : hole.half * 2 - 0.01, low = 0.05, parts: THREE.BufferGeometry[] = [], mid = at(wide / 2), IN = 0.012;
  /** A piece from one distance to another, up to the arch or to a height. */
  const piece = (a: number, b: number, from: number, deep: number, tones: Tones, less = IN, to = 9, by = 1) => { const xs = between(at(a), at(b), 8), dark = tones.map(c => new THREE.Color(c).multiplyScalar(by).getHex()) as unknown as Tones; return sheet([[xs[0]!, from], ...xs.map((x): [number, number] => [x, Math.max(from + 0.01, Math.min(to, topOf(hole, x + hinge, less)))]), [xs.at(-1)!, from]], deep, dark); };
  const bx = (a: number, b: number, from: number, to: number, deep: number, tones: Tones, by = 1) => box(b - a, to - from, deep, tones, [at((a + b) / 2), (from + to) / 2, 0], 0, by);
  /** The rim of the leaf along the arch. */
  const rim = (thick: number, deep: number, tones: Tones) => { const xs = between(at(0), at(wide), 18); return sheet([...xs.map((x): [number, number] => [x, topOf(hole, x + hinge, IN)]), ...xs.reverse().map((x): [number, number] => [x, topOf(hole, x + hinge, IN) - thick])], deep, tones); };
  const S = 0.1, glass = (from: number) => {
    parts.push(bare(piece(S, wide - S, from, 0.02, PANE, 0.08)), rim(0.1, 0.09, door), bx(0, S, low, topOf(hole, at(S / 2) + hinge, 0.02), 0.09, door), bx(wide - S, wide, low, topOf(hole, at(wide - S / 2) + hinge, 0.02), 0.09, door));
    const high = topOf(hole, mid + hinge, 0.06); parts.push(fine(box(0.045, high - from, 0.05, bar, [mid, (high + from) / 2, 0]), 0.4), fine(bx(S, wide - S, from + (high - from) * 0.42 - 0.022, from + (high - from) * 0.42 + 0.022, 0.048, bar), 0.4));
  };
  if (cut === 'archpanel') {
    const split = 0.62, tall = topOf(hole, mid + hinge, IN);
    parts.push(piece(0.01, wide - 0.01, low, 0.05, door, IN, 9, 0.85), bx(0, S, low, topOf(hole, at(S / 2) + hinge, 0.02), 0.09, door), bx(wide - S, wide, low, topOf(hole, at(wide - S / 2) + hinge, 0.02), 0.09, door), rim(0.09, 0.09, door), bx(S, wide - S, low, low + 0.11, 0.088, door), bx(S, wide - S, split - 0.05, split + 0.05, 0.088, door), box(0.08, tall - low - 0.04, 0.086, door, [mid, (tall + low) / 2, 0]));
    for (const [a, b] of [[S + 0.035, wide / 2 - 0.075], [wide / 2 + 0.075, wide - S - 0.035]] as const) if (b - a > 0.05) parts.push(bx(a, b, low + 0.145, split - 0.085, 0.075, door, 1.08), piece(a, b, split + 0.085, 0.075, door, 0.15, 9, 1.08));
  } else if (cut === 'archglass') { parts.push(bx(S, wide - S, low, 0.46, 0.07, door, 0.92), bx(S, wide - S, 0.46, 0.54, 0.09, door)); glass(0.54); }
  else if (cut === 'archdutch') {
    const split = 0.8, rise = split - low - 0.24, run = wide - 2 * S, lean = Math.atan2(rise, run);
    parts.push(bx(0.01, wide - 0.01, low, split - 0.03, 0.055, door, 0.88), bx(S, wide - S, low, low + 0.1, 0.088, door), bx(S, wide - S, split - 0.12, split - 0.03, 0.088, door));
    for (const s of [-1, 1]) parts.push(put(box(Math.hypot(rise, run), 0.07, 0.085, metal, [0, 0, 0]), [mid, low + 0.1 + rise / 2, 0], [0, 0, s * lean]));
    glass(split + 0.02); parts.push(bx(-0.01, wide + 0.01, split - 0.03, split + 0.03, 0.17, bar));
  } else {
    // Planks with iron straps and a small round window.
    const n = 4, r = Math.min(0.125, wide * 0.18), y = 1.02;
    for (let i = 0; i < n; i++) parts.push(piece(i * wide / n + 0.0035, (i + 1) * wide / n - 0.0035, low, 0.08, door, IN, 9, i % 2 ? 1.05 : 0.96));
    for (const k of [0.32, other ? 1.24 : 0.74]) parts.push(bx(0.01, wide * 0.72, k - 0.035, k + 0.035, 0.105, metal));
    parts.push(bare(soft(new THREE.CylinderGeometry(r, r, 0.1, 24).rotateX(Math.PI / 2).translate(mid, y, 0), PANE)), soft(new THREE.TorusGeometry(r, 0.028, 8, 26).scale(1, 1, 2).translate(mid, y, 0), bar), box(0.02, r * 2, 0.108, bar, [mid, y, 0]));
  }
  return { parts, wide };
}

/** A window with a round top in stones. The wall, this thick, has a square hole, whose corners this fills. A wooden frame follows the arch, and a cross fills it. */
export function archWindow({ half, low, high }: { half: number; low: number; high: number }, deep: number, { tones, bar, trim, base }: Look, wall: number): THREE.BufferGeometry[] {
  const hole: Hole = { mid: 0, half: half - 0.02, spring: high - half + 0.02, rise: half - 0.02 }, xs = between(-half + 0.02, half - 0.02, 20), RIM = 0.045, BAR = 0.055, r = hole.half, level = low + (high - low) * 0.5;
  const line = (of: THREE.Path, less: number, foot: number) => { of.moveTo(r - less, foot); of.lineTo(r - less, hole.spring); of.absarc(0, hole.spring, r - less, 0, Math.PI, false); of.lineTo(less - r, foot); of.closePath(); return of; };
  const ring = new THREE.Shape(); line(ring, 0, low); ring.holes.push(line(new THREE.Path(), RIM, low + RIM));
  const frame = new THREE.ExtrudeGeometry(ring, { depth: 0.09, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -0.045); frame.computeVertexNormals();
  return [bare(sheet([[-half, high], [-half, low], [-half + 0.02, low], ...xs.map((x): [number, number] => [x, topOf(hole, x)]), [half - 0.02, low], [half, low], [half, high]], wall, tones[0]!)), bare(sheet([[-r, low], ...xs.map((x): [number, number] => [x, topOf(hole, x)]), [r, low]], 0.02, PANE)),
    bare(soft(frame, bar)), bare(box(BAR, high - low - 0.04, 0.075, bar, [0, (low + high) / 2, 0])), bare(box(r * 2 - 0.02, BAR, 0.073, bar, [0, level, 0])), ...stonesAround(hole, -half - 1, half + 1, low, deep, base, 0.09), box(half * 2 + 0.26, 0.09, deep + 0.08, trim, [0, low - 0.02, 0])];
}

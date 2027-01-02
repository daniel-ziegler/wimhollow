// Air that somebody big blows out of a small mouth: a few broad strokes that leave the mouth together, spread out, come down to where people stand, and roll up at their ends, with large leaves in them. The Pandragon's (view/features/bosses.ts).
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { aboveYou } from '../mountain/ground';
import type { Tint } from './looks';
import type { RibbonPoint, Wind } from './wind';

const HEART: Tint = [new THREE.Color(0xffffff), new THREE.Color(0xeafaf6)];
/** from: the mouth. way, arc, far: where it blows, `arc` to each side. side: half of its breadth in tiles where it goes straight ahead. at: when it began. */
export interface BreathOf { from: THREE.Vector3; way: number; arc: number; side: number; far: number; at: number; seed: number; tint: Tint }
const RUNS = 430, FADES = 300, CURL = 0.66;
export const BREATH_LASTS = (RUNS + FADES) * 1.4;

/** Draws it for one picture. */
export function breath(air: Wind, { from, way, arc, side, far, at, seed, tint }: BreathOf, now: number) {
  const many = arc ? 7 : 3;
  for (let i = 0; i < many; i++) {
    const own = (i * 0.618 + seed) % 1, thin = i % 2 === 1, t = (now - at) / RUNS - 0.22 * own * (thin ? 1 : 0.5); if (t <= 0) continue;
    const head = 1 - (1 - clamp(t)) ** 2, tail = smooth(clamp((t * RUNS - RUNS * 0.5) / (RUNS * 0.5 + FADES))); if (tail >= 0.99) continue;
    const q = many > 1 ? i / (many - 1) * 2 - 1 : 0, out = far * (thin ? mix(0.62, 0.8, own) : mix(0.84, 0.96, own)), turns = q < 0 ? -1 : 1, low = 0.35 + 0.5 * own, roll = (arc ? 1.25 : 0.6) * (thin ? 0.6 : mix(0.8, 1.1, own));
    const ahead = way + q * arc * 0.9, fx = Math.sin(ahead), fz = Math.cos(ahead);
    const where = (u: number) => {
      // It sways a little on its way out, and its end rolls up like a fern.
      const on = Math.min(1, u / CURL), r = (out - roll) * on, aside = q * side * Math.min(1, on * 3) + Math.sin(on * 5.2 + own * 6) * (arc ? 0.42 : 0.14) * on;
      let f = r, g = aside;
      if (u > CURL) { const e = (u - CURL) / (1 - CURL), a = e * 4.6, w = roll * (1 - 0.62 * e); f += Math.sin(a) * w; g += turns * (roll - Math.cos(a) * w); }
      const x = from.x + fx * f + fz * g, z = from.z + fz * f - fx * g;
      return new THREE.Vector3(x, mix(from.y, aboveYou(x, z) + low, smooth(clamp(on * 1.7))), z);
    };
    const show = (paint: Tint, much: number, a: number, b: number, broad: number, first: number) => {
      const points: RibbonPoint[] = [], parts = 34; let gone = 0;
      for (let k = 0; k <= parts; k++) {
        const s = k / parts, u = mix(a, b, s), p = where(u); if (k) gone += points[k - 1]!.p.distanceTo(p);
        points.push({ p, gone, age: first + 0.4 * (1 - s) + 0.35 * clamp((t - 0.8) / 0.9), wide: broad * (s < 0.7 ? (s / 0.7) ** 1.2 : 1 - ((s - 0.7) / 0.3) ** 1.9) * (0.25 + 0.75 * Math.min(1, u * 1.7)) });
      }
      air.ribbon(points, much, own + first, paint);
    };
    const much = smooth(clamp(t * 7)) * (thin ? 0.7 : 1), wide = arc ? 0.5 : 0.3;
    show(tint, much * 0.9, tail, head, wide * (thin ? 0.42 : 1), 0.05);
    if (!thin) show(HEART, much, mix(tail, head, 0.45), mix(tail, head, 0.97), wide * 0.22, -0.3);
  }
}

/** What it breathes in: from where, in tiles around `from`, which is its mouth. age: how long already, in seconds. share: how much of it is over. */
export interface DrawnIn { from: THREE.Vector3; way: number; arc: number; far: number; age: number; share: number }
/** The air that goes along: long strokes that come off the grass, bend together and end in its mouth. */
export function inhale(air: Wind, { from, way, arc, far, age, share }: DrawnIn, tint: Tint) {
  for (let i = 0; i < 8; i++) {
    const own = (i * 0.618) % 1, t = age * (1.15 + 0.5 * share) + own, turn = Math.floor(t), head = (t - turn) * 1.4, tail = Math.max(0, head - 0.42), q = (((i + turn * 3) % 8) / 7 * 2 - 1) * 0.88; if (tail >= 1 || turn === 0 && own > 0.5) continue;
    const points: RibbonPoint[] = []; let gone = 0;
    for (let k = 0; k <= 22; k++) {
      const s = k / 22, u = Math.min(1, mix(tail, Math.min(1, head), s)), r = far * (0.94 - 0.2 * own) * (1 - u ** 1.35), a = way + q * arc * (1 - 0.25 * u) + 0.1 * Math.sin(u * 5 + own * 9), x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r, p = new THREE.Vector3(x, mix(aboveYou(x, z) + 0.25, from.y, smooth(clamp(u * 1.5 - 0.5))), z);
      if (k) gone += points[k - 1]!.p.distanceTo(p); points.push({ p, gone, age: 0.1 + 0.4 * (1 - s), wide: 0.3 * Math.sin(Math.PI * s ** 0.8) * (1 - 0.55 * u) });
    }
    air.ribbon(points, smooth(clamp(age * 5)) * (0.45 + 0.4 * share), own, tint);
  }
}

/** Large leaves that the breath carries along, tumbling. Each has a dark rim, so that they show on grass. */
const LEAVES = 150;
export const leafShape = () => {
  const P: number[] = [], C: number[] = [], rows = 7;
  const add = (wide: number, long: number, y: number, c: readonly [number, number, number]) => { const at = (i: number, s: number) => { const t = i / rows; return [s * wide * Math.sin(Math.PI * t ** 0.8), y + 0.12 * Math.sin(Math.PI * t), (t - 0.5) * long] as const; }; for (let i = 0; i < rows; i++) for (const v of [at(i, -1), at(i, 1), at(i + 1, 1), at(i, -1), at(i + 1, 1), at(i + 1, -1)]) { P.push(...v); C.push(...c); } };
  add(0.33, 1.18, 0, [0.22, 0.34, 0.2]); for (const y of [0.015, -0.015]) { add(0.25, 0.98, y, [1, 1, 1]); add(0.03, 0.8, y * 1.6, [0.62, 0.74, 0.55]); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
};
export class BlownLeaves {
  readonly mesh = new THREE.InstancedMesh(leafShape(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), LEAVES);
  private readonly one = new THREE.Object3D(); private readonly paint: readonly THREE.Color[];
  constructor(colors: readonly number[]) { this.paint = colors.map(c => new THREE.Color(c)); this.mesh.setColorAt(0, this.paint[0]!); this.mesh.count = 0; this.mesh.frustumCulled = false; }
  /** draws: where it breathes in from now, and the leaves that come with that. */
  frame(breaths: readonly BreathOf[], now: number, draws: DrawnIn | null = null) {
    let n = 0; const { one, mesh } = this;
    if (draws) for (let i = 0; i < 42; i++) {
      // Each lies in the grass, is picked up, and is in its mouth faster and faster.
      const own = (i * 0.618) % 1, other = (i * 0.414) % 1, third = (i * 0.733) % 1, t = draws.age / (0.75 + 0.3 * other) - 0.9 * third; if (t <= 0 || t >= 1) continue;
      const { from } = draws, r = draws.far * mix(0.3, 0.95, own) * (1 - t ** 1.8), a = draws.way + (other * 2 - 1) * draws.arc * 0.92 + 0.14 * Math.sin(t * 5 + own * 20) * (1 - t), x = from.x + Math.sin(a) * r, z = from.z + Math.cos(a) * r;
      one.position.set(x, mix(aboveYou(x, z) + 0.15 + 1.1 * Math.sin(Math.PI * t) * third, from.y, smooth(clamp(t * 1.9 - 0.9))), z); one.rotation.set(t * 8 + own * 6, a + t * 6, t * 5 + other * 6);
      one.scale.setScalar(mix(0.7, 1.1, third) * smooth(clamp(t * 6)) * smooth(clamp((1 - t) * 4))); one.updateMatrix(); mesh.setMatrixAt(n, one.matrix); mesh.setColorAt(n++, this.paint[i % this.paint.length]!);
    }
    for (const { from, way, arc, side, far, at, seed } of breaths) for (let i = 0; i < (arc ? 30 : 11) && n < LEAVES; i++) {
      const own = (i * 0.618 + seed) % 1, other = (i * 0.414 + seed * 5) % 1, third = (i * 0.733 + seed * 9) % 1, t = clamp(((now - at) / BREATH_LASTS - 0.16 * other) / 0.84); if (t <= 0 || t >= 1) continue;
      const r = far * mix(0.45, 1, own) * (1 - (1 - t) ** 2.4), a = way + (other * 2 - 1) * arc * 0.95, g = (third * 2 - 1) * side + Math.sin(t * 7 + own * 20) * 0.35 * t, x = from.x + Math.sin(a) * r + Math.cos(a) * g, z = from.z + Math.cos(a) * r - Math.sin(a) * g;
      one.position.set(x, mix(from.y, aboveYou(x, z) + mix(0.9, 0.15, t) + 0.6 * third * (1 - t), smooth(clamp(t * 3))), z); one.rotation.set(t * 9 + own * 6, a + t * 8 * (third - 0.5), t * 6 + other * 6);
      one.scale.setScalar(mix(0.75, 1.2, third) * smooth(clamp(t * 8)) * smooth(clamp((1 - t) * 5))); one.updateMatrix(); mesh.setMatrixAt(n, one.matrix); mesh.setColorAt(n++, this.paint[i % this.paint.length]!);
    }
    mesh.count = n; if (!n) return; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
  }
}

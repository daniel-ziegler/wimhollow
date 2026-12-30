// The petals of light that the Wooden Staff puts around people. They are flung out with its blast, are drawn back in, and weave around the body on two bands that cross, each with a trail of light.
import { fewer, hush, share, small } from '../others';
import * as THREE from 'three';
import type { Element } from '../../rules/features/build';
import { clamp } from '../../rules/numbers';
import { fourOf } from '../makings/mix';
import type { Tint } from './wind/looks';
import type { RibbonPoint, Wind } from './wind/wind';

export interface PetalLook { size: number; out: number; turns: number; weaves: number; glow: number }
/** shade and light: of a petal from its foot to its tip. dust: the stars that fly up where they burst. */
interface Colors { petal: readonly THREE.Color[]; glow: THREE.Color; dust: readonly THREE.Color[]; tint: Tint }
const c = (hex: number) => new THREE.Color(hex), WHITE = c(0xffffff);
/** Moonlit pearl, from lilac to mint, with the gold of the staff's own light between them. */
const OWN: Colors = { petal: [c(0xb795ff), c(0x8df0dc), c(0xffe48a)], glow: c(0xc4aaff), dust: [c(0xfff6c8), c(0xe0d4ff), c(0xc6fff0)], tint: [c(0xfaf4ff), c(0xa98cf5)] };
const made = new Map<Element, Colors>();
function colorsOf(element: Element | null): Colors {
  if (!element) return OWN;
  let own = made.get(element);
  if (!own) { const [deep, middle, light, core] = fourOf(element).map(c) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color]; made.set(element, own = { petal: [middle, light, middle.clone().lerp(light, 0.5)], glow: middle, dust: [light, core, middle], tint: [light, deep] }); }
  return own;
}

/** One petal, 1 long along y from its foot, cupped and bent back at its tip. It is clear at the foot and bright along its edge. */
function petalShape() {
  const at: number[] = [], colors: number[] = [], index: number[] = [], A = 6, L = 9;
  for (let j = 0; j <= L; j++) for (let i = 0; i <= A; i++) {
    const v = j / L, u = i / A * 2 - 1, wide = 0.36 * Math.sin(Math.PI * v ** 0.72) ** 0.8 * (1 - 0.12 * Math.max(0, 1 - Math.abs(u) * 3) * v), edge = Math.max(Math.abs(u) ** 3, v ** 6);
    at.push(u * wide, v - (1 - Math.abs(u)) ** 2 * 0.08 * v ** 5, 0.16 * u * u + 0.24 * v * v - 0.1 * Math.sin(Math.PI * v)); const light = 0.8 + 0.2 * edge; colors.push(light, light, light, clamp(0.62 + 0.4 * v + 0.35 * edge));
  }
  for (let j = 0; j < L; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; index.push(p, p + 1, q + 1, p, q + 1, q); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  return shape;
}
/** A flat fan of rings, soft toward its edge. */
function glowShape() {
  const at = [0, 0, 0], colors = [1, 1, 1, 0.75], index: number[] = [], parts = 20, rings = [[0.25, 0.42], [0.55, 0.13], [1, 0]] as const;
  for (const [r, alpha] of rings) for (let i = 0; i < parts; i++) { const a = i / parts * Math.PI * 2; at.push(Math.sin(a) * r, Math.cos(a) * r, 0); colors.push(1, 1, 1, alpha); }
  for (let i = 0; i < parts; i++) { const j = (i + 1) % parts; index.push(0, 1 + i, 1 + j); for (let k = 0; k < rings.length - 1; k++) { const p = 1 + k * parts, q = p + parts; index.push(p + i, q + i, q + j, p + i, q + j, p + j); } }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  return shape;
}
/** Four thin points. */
function starShape() {
  const s = new THREE.Shape(); s.moveTo(0, 1); for (const [x, y, a, b] of [[0.13, 0.13, 1, 0], [0.13, -0.13, 0, -1], [-0.13, -0.13, -1, 0], [-0.13, 0.13, 0, 1]] as const) { s.lineTo(x, y); s.lineTo(a, b); }
  return new THREE.ShapeGeometry(s);
}

/** Whose they are now. at: when they came. until: when they go. */
export interface Circle { at: number; until: number; element: Element | null; /** Somebody else has them, so they are smaller and glow less (client/others.ts). */ quiet: boolean }
interface Star { at: number; lasts: number; size: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; color: THREE.Color }
/** One that flies off as they burst. */
interface Loose { at: number; from: THREE.Vector3; way: number; far: number; seed: number; colors: Colors; quiet: boolean }
const MANY = 6, MOST = 120, STARS = 160, TAIL = 520, POINTS = 22, FLIES = 520;
/** They are flung out this far, and are back at the body after so many milliseconds. */
const FLUNG = 2.1, BACK = 620;
/** Their trails begin only here, or they would all start in one point. */
const SETS_OFF = 110;

export class MagicPetals {
  readonly group = new THREE.Group();
  private readonly petals = this.many(petalShape(), MOST, { side: THREE.DoubleSide });
  private readonly glows = this.many(glowShape(), MOST, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthTest: false });
  private readonly points = this.many(starShape(), STARS, {});
  private stars: Star[] = [];
  private loose: Loose[] = [];
  private readonly one = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly look: PetalLook) { this.petals.renderOrder = 6; this.glows.renderOrder = 5; this.points.renderOrder = 7; }
  private many(shape: THREE.BufferGeometry, most: number, more: THREE.MeshBasicMaterialParameters) {
    const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, ...more }), most);
    if (!shape.getAttribute('color')) shape.setAttribute('color', new THREE.Float32BufferAttribute(Array<number>(shape.getAttribute('position').count * 3).fill(1), 3));
    mesh.setColorAt(0, new THREE.Color()); mesh.frustumCulled = false; mesh.count = 0; this.group.add(mesh); return mesh;
  }
  clear() { this.stars = []; this.loose = []; }
  /** Where one of them is, seen from the middle of whoever it circles. */
  private place(i: number, now: number, at: number, to = new THREE.Vector3()) {
    const { out, turns, weaves } = this.look, band = i % 2 ? Math.PI : 0, a = now / 1000 * turns * Math.PI * 2 + i / MANY * Math.PI * 2, t = clamp((now - at) / BACK);
    // Out fast, then drawn in along a spiral.
    const flung = Math.sin(Math.PI * Math.min(1, t ** 0.55)) * (FLUNG - out) * (t < 1 ? 1 : 0), r = out * clamp(t * 4) + flung + 0.07 * Math.sin(now / 410 + i), turn = a - flung * 0.9;
    return to.set(Math.sin(turn) * r, 0.72 + weaves * Math.sin(a * 2 + band) * clamp(t * 2), Math.cos(turn) * r);
  }
  /** They fly off to all sides. */
  burst(at: { x: number; z: number }, { at: since, element, quiet }: Circle, far: number, now: number) {
    const colors = colorsOf(element); hush(quiet);
    for (let i = 0; i < MANY; i++) {
      const from = this.place(i, now, since); this.loose.push({ at: now, from: new THREE.Vector3(at.x + from.x, from.y, at.z + from.z), way: Math.atan2(from.x, from.z), far, seed: i, colors, quiet });
      for (let k = fewer(5); k > 0; k--) this.star(at.x + from.x, from.y, at.z + from.z, 2.4, now, colors);
    }
  }
  private star(x: number, y: number, z: number, speed: number, now: number, colors: Colors) {
    if (this.stars.length >= STARS || this.calm.matches) return;
    const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7);
    this.stars.push({ at: now, lasts: 420 + Math.random() * 420, size: 0.05 + Math.random() * 0.06, x, y, z, vx: Math.sin(a) * v, vy: (Math.random() - 0.35) * 0.7, vz: Math.cos(a) * v, color: colors.dust[Math.floor(Math.random() * colors.dust.length)]! });
  }
  private n = 0;
  private put(at: THREE.Vector3, size: number, color: THREE.Color, glow: THREE.Color, facing: THREE.Quaternion) {
    if (this.n >= MOST) return;
    const { one } = this; one.updateMatrix(); this.petals.setMatrixAt(this.n, one.matrix); this.petals.setColorAt(this.n, color);
    one.position.copy(at); one.quaternion.copy(facing); one.scale.setScalar(size * 0.95 * this.look.glow); one.updateMatrix(); this.glows.setMatrixAt(this.n, one.matrix); this.glows.setColorAt(this.n++, this.color.copy(glow).multiplyScalar(0.4 * share()));
  }
  frame(now: number, worn: Iterable<readonly [Circle, { x: number; z: number }]>, air: Wind, facing: THREE.Quaternion) {
    const { size } = this.look, { one } = this, at = new THREE.Vector3(), mix = new THREE.Color(); this.n = 0;
    for (const [circle, who] of worn) {
      hush(circle.quiet);
      const colors = colorsOf(circle.element), left = (circle.until - now) / 1000, ends = clamp(left / 0.3), fades = left < 1.5 ? 0.82 + 0.18 * Math.sin(now / 60) : 1;
      for (let i = 0; i < MANY; i++) {
        const grown = clamp((now - circle.at) / 140) * ends * fades * size * small(); if (grown <= 0) continue;
        this.place(i, now, circle.at, at); at.x += who.x; at.z += who.z;
        // The tip leads a little upward and the inside looks at the body, and it rocks like something that floats.
        one.position.copy(at); one.rotation.set(-0.35 + 0.35 * Math.sin(now / 430 + i * 2.1), Math.atan2(at.x - who.x, at.z - who.z), 0.95 + 0.3 * Math.sin(now / 610 + i * 1.3), 'YXZ'); one.scale.setScalar(grown); one.translateY(-0.5 * grown);
        // Its color wanders, like light on a soap bubble.
        const k = (now / 1900 + i / MANY * colors.petal.length) % colors.petal.length, j = Math.floor(k);
        mix.copy(colors.petal[j]!).lerp(colors.petal[(j + 1) % colors.petal.length]!, k - j).lerp(WHITE, 0.12 + 0.12 * Math.sin(now / 240 + i * 1.9));
        this.put(at, grown, mix, colors.glow, facing);
        const points = Array.from({ length: POINTS }, (_, p): RibbonPoint => { const back = p / (POINTS - 1), then = Math.max(Math.min(now, circle.at + SETS_OFF), now - back * TAIL), spot = this.place(i, then, circle.at); return { p: spot.add(new THREE.Vector3(who.x, 0, who.z)), gone: back * 1.3, age: back * 0.5, wide: 0.11 * size * 2 * (1 - back) ** 0.8 + 0.004 }; });
        if (now - circle.at > SETS_OFF + 20) air.ribbon(points.reverse(), 0.85 * ends, 0.2 + i * 0.13, colors.tint);
      }
    }
    this.loose = this.loose.filter(l => now - l.at < FLIES);
    for (const l of this.loose) {
      hush(l.quiet);
      const t = (now - l.at) / FLIES, go = 1 - (1 - t) ** 3, way = l.way + go * 0.7, grown = size * (1 - t ** 3) * 1.1 * small();
      const where = (g: number, to: THREE.Vector3) => { const w = l.way + g * 0.7; return to.set(l.from.x + Math.sin(w) * l.far * g, l.from.y + 0.35 * Math.sin(Math.PI * g), l.from.z + Math.cos(w) * l.far * g); };
      where(go, at); one.position.copy(at); one.rotation.set(1.1, way, now / 90 + l.seed, 'YXZ'); one.scale.setScalar(grown); this.put(at, grown, l.colors.petal[l.seed % l.colors.petal.length]!, l.colors.glow, facing);
      air.ribbon(Array.from({ length: POINTS }, (_, p): RibbonPoint => { const back = 1 - p / (POINTS - 1); return { p: where(Math.max(0, go - back * 0.45), new THREE.Vector3()), gone: back * 1.4, age: t, wide: 0.13 * size * 2 * (1 - back) + 0.004 }; }), 0.7 * (1 - t), l.seed * 0.17, l.colors.tint);
    }
    hush(false);
    this.stars = this.stars.filter(s => now - s.at < s.lasts);
    this.stars.forEach((s, i) => {
      const t = (now - s.at) / s.lasts, k = (now - s.at) / 1000, slows = (1 - Math.exp(-3 * k)) / 3;
      one.position.set(s.x + s.vx * slows, s.y + s.vy * k - 0.35 * k * k, s.z + s.vz * slows); one.quaternion.copy(facing); one.scale.setScalar(Math.max(0.001, s.size * Math.sin(Math.PI * t) * (0.75 + 0.5 * Math.sin(now / 45 + i)) * 2)); one.updateMatrix();
      this.points.setMatrixAt(i, one.matrix); this.points.setColorAt(i, s.color);
    });
    this.petals.count = this.glows.count = this.n; this.points.count = this.stars.length;
    for (const mesh of [this.petals, this.glows, this.points]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
  }
}

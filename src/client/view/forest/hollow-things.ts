// What stands in the Mushroom Hollow besides its trees: spotted mushrooms, strange plants, the giant vine and fireflies.
// They are solid shapes with ink lines, so the world's light and shadows fall on them as on everything else.
import * as THREE from 'three';
import { PLAYER_RADIUS } from '../../../rules/config';
import { FAMILIES, HEADROOM, ODD, SHOOT, spotAt, VINE, VINE_WIDE, along, type Spot } from '../../../rules/hollow';
import { BEYOND_FIRST, SWARMS_BEYOND } from '../../../rules/hollow-beyond';
import { partsOf, SWARMS_WIDER } from '../../../rules/hollow-wide';
import { chance, type Wild } from '../../../rules/forest';
import { seeded, type Scenery } from '../../../rules/map';
import { ahead } from '../ahead';
import { Batch, underneath } from '../ink';
import type { Look } from '../land';
import { tintOf } from './night';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import { bare, boulder, join, part } from '../shapes';
import { soft, times, toward, type Corner } from '../soft';
import { NEW } from './new';

type Three = readonly [number, number, number];
const v = (p: Three) => new THREE.Vector3(...p);
const UP = new THREE.Vector3(0, 1, 0);
const place = ([x, y, z]: Three = [0, 0, 0], [rx, ry, rz]: Three = [0, 0, 0], size: Three | number = 1) =>
  new THREE.Matrix4().compose(v([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : v(size));
const ball = (a = 12, b = 8) => (NEW ? new THREE.SphereGeometry(1, a * 2, b * 2) : new THREE.SphereGeometry(1, a, b));
const lathe = (points: readonly (readonly [number, number])[], sides = 18) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), NEW ? sides * 3 : sides);

/** A bending tube through some points, open at both ends. */
function tube(points: readonly THREE.Vector3[], wide: (t: number) => number, rows: number, sides: number) {
  if (NEW) { rows = Math.round(rows * 1.8); sides = Math.max(8, Math.round(sides * 1.8)); }
  const curve = new THREE.CatmullRomCurve3([...points]), frame = curve.computeFrenetFrames(rows), at: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const p = curve.getPointAt(i / rows), r = wide(i / rows);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2, q = p.clone().addScaledVector(frame.normals[i]!, Math.cos(a) * r).addScaledVector(frame.binormals[i]!, Math.sin(a) * r);
      at.push(q.x, q.y, q.z);
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); index.push(a, b, a + sides, a + sides, b, b + sides); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
  return shape;
}
const horn = (points: readonly Three[], wide: (t: number) => number, rows: number, sides: number) => tube(points.map(v), wide, rows, sides);

/** A thick leaf that rises from its foot and bends over, toward +z. */
function blade(long: number, wide: number) {
  const shape = ball(8, 8).rotateX(Math.PI / 2), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) + 1) / 2, k = Math.sqrt(Math.max(0, Math.sin(Math.PI * t ** 0.8))), x = p.getX(i);
    p.setXYZ(i, x * wide * k, p.getY(i) * 0.02 + x * x * wide * 0.25 + Math.sin(t * 2.6) * long * 0.32, t * long);
  }
  return shape;
}

// ---- concept art: soft tones ----
const grainy = (x: number, y: number) => { const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, f = u * u * (3 - 2 * u), g = w * w * (3 - 2 * w); return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g; };
/** Shade goes toward the Hollow's violet and light toward a warm pale tone, so that every plant shares the light of its trees. */
function tonesOf(color: number, light = 1): [number, number, number] {
  const c = new THREE.Color(color), deep = c.clone().multiplyScalar(0.3).lerp(new THREE.Color(0x2a1a58), 0.42), pale = c.clone().multiplyScalar(1.25).lerp(new THREE.Color(0xffe6e0), 0.2 * light);
  return [deep.getHex(), c.clone().lerp(new THREE.Color(0x5a3c98), 0.07).getHex(), pale.getHex()];
}
type Paint = (c: Corner) => void;
/** Darker toward the foot of the part and a little uneven. */
const usual = (shape: THREE.BufferGeometry): Paint => { shape.computeBoundingBox(); const { min, max } = shape.boundingBox!, tall = Math.max(0.05, max.y - min.y); return c => { const up = (c.p.y - min.y) / tall, k = (0.57 + 0.57 * THREE.MathUtils.smoothstep(up, 0, 0.85)) * (0.94 + 0.12 * grainy(c.p.x * 6 + c.p.z * 5, c.p.y * 5)); times(c, k, k, k ** 0.8); }; };

/** A broad leaf for the vine, folded a little along its middle, toward +z. */
const leafy = (long: number, wide: number) => { const g = blade(long, wide), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) * 0.35); return g; };

/** Collects the parts of one shape. Bright parts shine in the shade too. */
class Sculpt {
  private readonly solid: THREE.BufferGeometry[] = [];
  private readonly bright: THREE.BufferGeometry[] = [];
  private readonly nightly: THREE.BufferGeometry[] = [];
  constructor(private readonly base = new THREE.Matrix4()) {}
  add(shape: THREE.BufferGeometry, color: number, at?: THREE.Matrix4, paint?: Paint) { this.solid.push(this.made(shape, color, at, paint)); }
  glow(shape: THREE.BufferGeometry, color: number, at?: THREE.Matrix4) { this.bright.push(this.made(shape, color, at)); }
  /** A mark on a surface, without an ink line. */
  mark(shape: THREE.BufferGeometry, color: number, at?: THREE.Matrix4) { this.solid.push(bare(this.made(shape, color, at, NEW ? () => {} : undefined))); }
  /** A mark that shines at night. */
  nightMark(shape: THREE.BufferGeometry, color: number, at?: THREE.Matrix4) { this.nightly.push(bare(this.made(shape, color, at))); }
  private made(shape: THREE.BufferGeometry, color: number, at?: THREE.Matrix4, paint?: Paint) { if (at) shape.applyMatrix4(at); const g = part(shape.applyMatrix4(this.base), color); return NEW ? soft(g, tonesOf(color), paint ?? usual(g)) : g; }
  batches() { return [...(this.solid.length ? [new Batch(join(this.solid))] : []), ...(this.bright.length ? [new Batch(join(this.bright), true)] : []), ...(this.nightly.length ? [new Batch(join(this.nightly), 'night')] : [])]; }
}

// ---- mushrooms ----
const CAPS = [0xe8647c, 0xee7488, 0xe05c78] as const;
/** Its cap is 1 wide to each side. `tall` is how high the cap's rim is. */
function mushroom(look: number, tall: number, big: boolean) {
  const s = new Sculpt(), random = seeded(300 + look), between = (a: number, b: number) => a + (b - a) * random();
  const lean = between(-0.1, 0.1) * tall, dome = between(0.64, 0.78), stem = big ? 0.23 : 0.27, spots = big ? 22 : 11;
  s.add(horn([[0, -0.1, 0], [lean * 0.1, tall * 0.35, 0], [lean * 0.6, tall * 0.72, 0], [lean, tall + 0.12, 0]], t => stem * (1.35 - 1.1 * t + 0.62 * t * t + (t < 0.12 ? (0.12 - t) * 2.2 : 0)), big ? 12 : 7, big ? 14 : 9), 0xf0dcdc);
  const cap = place([lean, tall, 0], [between(0, 0.14), 0, between(-0.12, 0.12)]), sides = big ? 30 : 18;
  if (big) s.add(lathe([[0.24, -0.3], [0.37, -0.37], [0.39, -0.34], [0.25, -0.2]], 18), 0xfbe9dc, cap);
  s.add(lathe([[0, 0.1], [0.3, 0.08], [0.7, 0.02], [0.95, -0.07]].map(([x, y]) => [x!, y!] as const).reverse(), sides), 0xa8466c, cap);
  const rim: [number, number][] = [[0.95, -0.07], [1, -0.05]], steps = big ? 10 : 7;
  for (let i = 0; i <= steps; i++) { const a = (i / steps) * Math.PI / 2; rim.push([Math.max(0, Math.cos(a) + (i ? 0 : 0.01)), Math.sin(a) * dome]); }
  s.add(lathe(rim, sides), CAPS[look % CAPS.length]!, cap);
  const used: { at: THREE.Vector3; r: number }[] = [];
  for (let i = 0; i < spots; i++) {
    const a = Math.asin(Math.min(0.98, 0.1 + (1 - (i + 0.4) / spots) * 0.92)), turn = i * 2.39996 + between(-0.3, 0.3), r = (big ? 0.115 : 0.16) * between(0.65, 1.3);
    const at = v([Math.cos(a) * Math.cos(turn), Math.sin(a) * dome, Math.cos(a) * Math.sin(turn)]);
    if (used.some(u => u.at.distanceTo(at) < (u.r + r) * 1.12)) continue;
    used.push({ at, r });
    const facing = new THREE.Quaternion().setFromUnitVectors(UP, v([at.x, at.y / dome / dome, at.z]).normalize());
    s.nightMark(ball(10, 5), 0xfff1dc, cap.clone().multiply(new THREE.Matrix4().compose(at, facing, v([r, r * 0.22, r]))));
  }
  return s.batches();
}

// ---- strange plants ----
const DEW = 0xb9fbe2;
const strange: Record<(typeof ODD)[number], () => Batch[]> = {
  /** A stalk that rolls up like a fern tip, with glowing drops along the curl. */
  lullcoil() {
    const s = new Sculpt(place([0, 0, 0], [0, 0.75, 0])), h = 2.8, q = h * 0.24, points: Three[] = [[0, -0.1, 0], [-0.12, h * 0.3, 0], [-0.1, h * 0.62, 0]];
    for (let i = 0; i <= 16; i++) { const a = Math.PI - (i / 16) * Math.PI * 3.4, k = q * (1 - (i / 16) * 0.82); points.push([q - 0.02 + Math.cos(a) * k, h * 0.8 + Math.sin(a) * k, i * 0.012]); }
    s.add(horn(points, t => h * 0.05 * (1 - t * 0.62), 60, 8), 0x3d9a9c);
    const curve = new THREE.CatmullRomCurve3(points.map(v));
    for (let i = 0; i < 7; i++) {
      const o = curve.getPointAt(0.44 + i * 0.052), long = h * (0.07 + 0.05 * (i % 3));
      s.add(horn([[o.x, o.y, o.z + 0.03], [o.x + 0.01, o.y - long * 0.5, o.z + 0.09], [o.x, o.y - long, o.z + 0.1]], () => 0.013, 4, 4), 0x2a6272);
      s.glow(lathe([[0, -1.1], [0.55, -0.95], [0.8, -0.5], [0.62, 0.1], [0.2, 0.65], [0, 0.8]], 8), DEW, place([o.x, o.y - long - 0.05, o.z + 0.1], [0, 0, 0], h * 0.032));
    }
    for (let i = 0; i < 9; i++) { const o = curve.getPointAt(0.06 + i * 0.04); s.add(blade(h * 0.15, h * 0.045), 0x59b3a4, place([o.x, o.y, o.z], [-0.35, (i % 2 ? 1 : -1) * 1.35, 0])); }
    for (let i = 0; i < 7; i++) s.add(blade(h * 0.27, h * 0.075), i % 2 ? 0x2f7f83 : 0x3f9693, place([0, 0, 0], [-0.2, i * 0.9 + 0.3, 0]));
    return s.batches();
  },
  /** A round-bellied pitcher with a lit mouth and curling feelers. */
  gulpbell() {
    const s = new Sculpt(place([0, 0, 0], [0, 0.73, 0]));
    s.add(lathe(new THREE.SplineCurve([[0, -0.05], [0.3, 0], [0.47, 0.24], [0.5, 0.46], [0.4, 0.74], [0.27, 0.98], [0.29, 1.12], [0.45, 1.24]].map(p => new THREE.Vector2(...p))).getPoints(18).map(p => [Math.max(0, p.x), p.y] as const), 22), 0xc2549c);
    s.add(lathe([[0.44, 1.22], [0.53, 1.24], [0.545, 1.3], [0.47, 1.33], [0.4, 1.28]], 22), 0xffd98a);
    s.glow(lathe([[0.42, 1.28], [0.26, 1.13], [0, 1.08]], 18), 0x3fb5a6);
    for (let i = 0; i < 17; i++) { const y = 0.16 + (i / 17) * 0.66, a = i * 2.39996, q = y < 0.46 ? 0.42 + Math.sin(y * 3.4) * 0.085 : 0.5 - (y - 0.46) * 0.4, big = 0.05 + 0.02 * (i % 3); s.mark(ball(8, 5), 0xf6b3d4, place([Math.sin(a) * q, y, Math.cos(a) * q], [0, a, 0], [big, big + 0.01, 0.03])); }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + 0.25, x = Math.sin(a), z = Math.cos(a);
      if (z > 0.45) continue; // none in front of its mouth
      const points = [[0.5, 1.27], [0.72, 1.42], [0.86, 1.7], [0.76, 1.92], [0.62, 1.86]].map(([q, y]): Three => [x * q!, y!, z * q!]);
      s.add(horn(points, t => 0.035 * (1 - t * 0.55), 10, 6), 0x8a4fb0); s.glow(ball(8, 6), DEW, place(points[4], [0, 0, 0], 0.062));
    }
    for (let i = 0; i < 8; i++) s.add(blade(0.75, 0.2), i % 2 ? 0x3a7f98 : 0x4f9fae, place([0, 0, 0], [-0.12, i * 0.785 + 0.2, 0]));
    return s.batches();
  },
  /** Thin stalks, each holding a small ringed planet. */
  moonreed() {
    const s = new Sculpt(place([0, 0, 0], [0, 0.73, 0])), random = seeded(9);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4 + 0.5, d = 0.12 + 0.09 * i, h = (2.35 - 0.33 * i) * (0.92 + random() * 0.16), x = Math.cos(a) * d, z = Math.sin(a) * d * 0.7, tipX = Math.cos(a) * (0.3 + 0.13 * i), tipZ = Math.sin(a) * 0.3, q = 0.25 - 0.022 * i;
      s.add(horn([[x, -0.05, z], [x * 1.1, h * 0.45, z], [tipX * 0.8, h * 0.8, tipZ], [tipX, h, tipZ]], t => 0.036 * (1 - t * 0.5), 9, 6), 0x5b4fb0);
      const at = place([tipX, h + q * 0.7, tipZ], [0.35, 0, random() * 0.8 - 0.4], q);
      s.glow(ball(16, 11), i % 2 ? 0x8fc6ec : 0xb4e4f4, at); s.add(new THREE.TorusGeometry(1.62, 0.17, 5, 26).rotateX(Math.PI / 2).scale(1, 0.35, 1), 0xf8c468, at);
    }
    for (let i = 0; i < 8; i++) s.add(blade(0.62, 0.085), i % 2 ? 0x6a5fc4 : 0x7f78d6, place([0, 0, 0], [-0.75, i * 0.8, 0]));
    return s.batches();
  },
  /** Open tubes with a lit inside. */
  pipes() {
    const s = new Sculpt(place([0, 0, 0], [0, 0.73, 0])), random = seeded(15);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996, d = Math.sqrt(i) * 0.19, h = (1.25 - 0.11 * i) * (0.85 + random() * 0.25), w = 0.13 + random() * 0.05, at = place([Math.cos(a) * d, -0.05, Math.sin(a) * d], [Math.sin(a) * 0.24 + 0.1, 0, -Math.cos(a) * 0.24]);
      s.add(lathe([[w * 0.7, 0], [w * 0.72, h * 0.4], [w * 0.92, h * 0.85], [w * 1.25, h], [w * 1.12, h + w * 0.16], [w * 0.85, h - 0.01]], 12), i % 3 ? 0x5f7ce0 : 0x7f9bf0, at);
      s.glow(lathe([[w * 0.95, h + 0.005], [w * 0.6, h - 0.05], [0, h - 0.06]], 12), 0xf2a548, at);
      for (let j = 1; j < 4; j++) s.mark(new THREE.TorusGeometry(w * (0.76 + 0.05 * j), w * 0.07, 4, 12), 0xa9bcff, at.clone().multiply(place([0, h * j * 0.21, 0], [Math.PI / 2, 0, 0])));
    }
    return s.batches();
  },
  /** A low star of thick arms around a gold eye. */
  starmaw() {
    const s = new Sculpt(place([0, 0, 0], [0.12, 0.73, 0]));
    for (const [count, long, high, color, turn] of [[9, 1, 0.42, 0xb84a92, 0], [7, 0.72, 0.72, 0xe06aa8, 0.3]] as const) for (let i = 0; i < count; i++) {
      const a = (i / count) * 6.283 + turn, points = [[0.1, 0.12], [long * 0.45, high * 0.62], [long * 0.85, high * 0.78], [long * 1.05, high * 1.25], [long * 0.94, high * 1.6]].map(([q, y]): Three => [Math.sin(a) * q!, y!, Math.cos(a) * q!]);
      s.add(horn(points, t => 0.115 * (1 - t * 0.72), 10, 7), color); s.glow(ball(8, 6), DEW, place(points[4], [0, 0, 0], 0.06));
    }
    s.glow(ball(16, 11), 0xf2b848, place([0, 0.3, 0], [0, 0, 0], [0.27, 0.24, 0.27])); s.mark(ball(12, 8), 0x4a2458, place([0, 0.42, 0.1], [0, 0, 0], [0.13, 0.14, 0.13])); s.glow(ball(6, 5), 0xffffff, place([-0.05, 0.53, 0.17], [0, 0, 0], 0.04));
    return s.batches();
  },
};

// ---- the giant vine ----
/** Old stems wound around each other, with knots, hooked thorns, roots, leaves and curling tips. In world places, around `from`. */
function vine(at: Spot, from: Spot, points: typeof VINE, wide: number, taper: readonly [number, number], detail: number) {
  const s = new Sculpt(place([-from.x, 0, -from.z])), random = seeded(points.length), between = (a: number, b: number) => a + (b - a) * random();
  const line = new THREE.CatmullRomCurve3(Array.from({ length: 121 }, (_, i) => v(along(at, points, i / 120)))); line.arcLengthDivisions = 600;
  const side = (c: THREE.Curve<THREE.Vector3>, t: number) => new THREE.Vector3().crossVectors(c.getTangentAt(t), UP).normalize();
  const around0 = (c: THREE.Curve<THREE.Vector3>, t: number, a: number, far: number) => around(c, t, a, far);
  const around = (c: THREE.Curve<THREE.Vector3>, t: number, a: number, far: number) => { const x = side(c, t), y = new THREE.Vector3().crossVectors(x, c.getTangentAt(t)).normalize(); return x.multiplyScalar(Math.cos(a) * far).addScaledVector(y, Math.sin(a) * far); };
  // The middle line itself is crooked, by less than walking into it would show.
  const long = line.getLength(), bends = Math.round(long * 1.6);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: bends + 1 }, (_, i) => line.getPointAt(i / bends).add(around(line, i / bends, i * 2.3 + between(-0.9, 0.9), wide * between(0.05, 0.45))))); curve.arcLengthDivisions = 600;
  const lump = (t: number, k: number) => 1 + 0.13 * Math.sin(t * long * 1.9 + k) + 0.09 * Math.sin(t * long * 4.3 + k * 2) + 0.06 * Math.sin(t * long * 9 + k * 5);
  const thin = (t: number) => taper[0] + (taper[1] - taper[0]) * t, radius = (t: number) => wide * lump(t, 0) * thin(t);
  const strand = (at: (t: number) => THREE.Vector3, r: (t: number) => number, rows: number, sides: number, color: number) => s.add(tube(Array.from({ length: rows / 2 + 1 }, (_, i) => at((i * 2) / rows)), r, rows, sides), color);
  const rows = Math.round(long * detail / 2) * 2;
  if (NEW) { newVine(); return s.batches(); }
  strand(t => curve.getPointAt(t), radius, rows, 9, 0x2a6f70);
  for (const [twist, start, thick, out, color] of [[3.1, 0, 0.5, 0.92, 0x3a8a80], [-4.4, 2, 0.34, 1.08, 0x235c64], [5.6, 4, 0.24, 1.12, 0x5fae98]] as const)
    strand(t => curve.getPointAt(t).add(around(curve, t, start + (t * long / twist) * 6.283 + 0.7 * Math.sin(t * long * 0.9 + start), radius(t) * out * (1 + 0.16 * Math.sin(t * long * 1.3 + start)))), t => wide * thick * lump(t, start + 1) * thin(t), rows, 6, color);

  /** Concept art: old stems grown into each other. Every stem is smooth, with long grain, dark where it lies against its neighbors, and stained by the ground where it touches it. */
  function newVine() {
    // A calmer middle line than the older drawing has, and directions around it that never flip where the vine climbs.
    const K = Math.round(long * 1.1), curve = new THREE.CatmullRomCurve3(Array.from({ length: K + 1 }, (_, i) => line.getPointAt(i / K).add(around0(line, i / K, i * 2.3 + between(-0.7, 0.7), wide * between(0.05, 0.3))))); curve.arcLengthDivisions = 600;
    const F = 400, ways: THREE.Vector3[][] = [];
    for (let i = 0; i <= F; i++) { const way = curve.getTangentAt(i / F), last = ways[i - 1]?.[0], x = last ? last.clone().addScaledVector(way, -last.dot(way)).normalize() : new THREE.Vector3().crossVectors(way, UP).normalize(); ways.push([x, new THREE.Vector3().crossVectors(x, way).normalize()]); }
    const frameAt = (t: number) => { const k = Math.min(F - 0.001, Math.max(0, t * F)), i = Math.floor(k); return [0, 1].map(n => ways[i]![n]!.clone().lerp(ways[i + 1]![n]!, k - i).normalize()) as [THREE.Vector3, THREE.Vector3]; };
    const spun = (t: number, a: number, far: number) => { const [x, y] = frameAt(t); return x.multiplyScalar(Math.cos(a) * far).addScaledVector(y, Math.sin(a) * far); };
    /** The same, but with a quarter turn always the side that faces up. */
    const around = (_: unknown, t: number, a: number, far: number) => around0(curve, t, a, far);
    const lump = (t: number, k: number) => 1 + 0.07 * Math.sin(t * long * 1.3 + k) + 0.05 * Math.sin(t * long * 3.1 + k * 2), radius = (t: number) => wide * lump(t, 0) * thin(t);
    const twists = [[4.6, 0, 0.56, 0.72, 0x34837a], [5.4, 2.4, 0.44, 0.84, 0x2c7076], [-7, 4, 0.27, 1.02, 0x4a9c8c], [-9.5, 1, 0.15, 1.14, 0x66ad98]] as const;
    const angle = (t: number, twist: number, start: number) => start + ((t * long) / twist) * 6.283 + 0.7 * Math.sin(t * long * 0.9 + start), soil = new THREE.Color(0x3a2670), moss = new THREE.Color(0x8a6cc0);
    const N = 300, middle = Array.from({ length: N + 1 }, (_, i) => curve.getPointAt(i / N)), axis = (t: number) => { const k = Math.min(N - 0.001, Math.max(0, t * N)), i = Math.floor(k); return middle[i]!.clone().lerp(middle[i + 1]!, k - i); };
    const stained = (c: Corner) => { const y = c.p.y; if (y < 0.55) { const k = 1 - THREE.MathUtils.smoothstep(y + 0.12 * grainy(c.p.x * 5, c.p.z * 5), 0.05, 0.5); toward(c, soil, 0.62 * k); times(c, 1 - 0.28 * k); } };
    /** `own` is the angle at which this stem lies, or null for the one in the middle. */
    const grown = (at: (t: number) => THREE.Vector3, r: (t: number) => number, color: number, sides: number, own: ((t: number) => number) | null, k: number) => {
      const R = Math.round(long * 15), line2 = new THREE.CatmullRomCurve3(Array.from({ length: Math.round(long * 3) + 1 }, (_, i, a = Math.round(long * 3)) => at(i / a))), pos: number[] = [], idx: number[] = [], tones: [number, number, number][] = [];
      for (let i = 0; i <= R; i++) {
        const t = i / R, p = line2.getPoint(t), way = line2.getTangent(t), x0 = frameAt(t)[0], x = x0.addScaledVector(way, -x0.dot(way)).normalize(), y = new THREE.Vector3().crossVectors(x, way).normalize(), center = axis(t), out = p.clone().sub(center), far = out.length() || 1;
        for (let j = 0; j < sides; j++) {
          const a = (j / sides) * Math.PI * 2, dir = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
          const g = grainy(t * long * 1.1 + k * 9, (j < sides / 2 ? j : sides - j) * (5.2 / sides) * 4 + k * 3), g2 = grainy(t * long * 1.5 + k * 5, (j < sides / 2 ? j : sides - j) * (own ? 0.55 : 0.5) + 40);
          const ridge = 1 + 0.07 * Math.cos(a * 5 + t * long * 0.8 + k) + 0.05 * (g - 0.5), q = p.clone().addScaledVector(dir, r(t) * ridge);
          pos.push(q.x, q.y, q.z);
          let dark = 1;
          if (own) dark = 0.42 + 0.58 * THREE.MathUtils.smoothstep(dir.dot(out) / far, -0.75, 0.35);
          else for (const [twist, start, thick] of twists) { const b = angle(t, twist, start), d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); dark = Math.min(dark, 0.45 + 0.55 * THREE.MathUtils.smoothstep(d, thick * 0.75, thick * 0.75 + 0.75)); }
          tones.push([dark * (0.76 + 0.48 * g) * (0.74 + 0.5 * g2), dir.y, g]);
        }
      }
      for (let i = 0; i < R; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides); idx.push(a, a + sides, b, a + sides, b + sides, b); }
      const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); shape.setIndex(idx);
      // The corners' own tones, looked up by place, because the shape is taken apart on the way.
      const key = (x: number, y: number, z: number) => `${Math.round(x * 5000)},${Math.round(y * 5000)},${Math.round(z * 5000)}`, look = new Map<string, [number, number, number]>();
      tones.forEach((tone, i) => look.set(key(Math.fround(Math.fround(pos[i * 3]!) - from.x), Math.fround(pos[i * 3 + 1]!), Math.fround(Math.fround(pos[i * 3 + 2]!) - from.z)), tone));
      s.add(shape, color, undefined, c => { const tone = look.get(key(c.p.x, c.p.y, c.p.z)); if (tone) { times(c, tone[0], tone[0], tone[0] ** 0.75); if (tone[1] > 0.35) toward(c, moss, 0.16 * THREE.MathUtils.smoothstep(tone[1], 0.35, 0.9) * THREE.MathUtils.smoothstep(tone[2], 0.45, 0.75)); } stained(c); });
    };
    grown(t => curve.getPointAt(t), t => radius(t) * 0.86, 0x2b6c70, 52, null, 0);
    for (const [twist, start, thick, out, color] of twists) grown(t => curve.getPointAt(t).add(spun(t, angle(t, twist, start), radius(t) * out * (1 + 0.1 * Math.sin(t * long * 1.3 + start)))), t => wide * thick * lump(t, start + 1) * thin(t), color, 28, () => 0, start + 1);
    const facing2 = (at: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, size = 1) => { const top = y.clone().normalize(), x = new THREE.Vector3().crossVectors(top, z).normalize(), front = new THREE.Vector3().crossVectors(x, top); return new THREE.Matrix4().makeBasis(x.multiplyScalar(size), top.multiplyScalar(size), front.multiplyScalar(size)).setPosition(at); };
    const small = Math.min(1, wide * 2.6), n = (each: number, draw: (t: number, i: number) => void) => { const m = Math.floor(long * each); for (let i = 0; i < m; i++) { const t = (i + 0.2 + 0.6 * random()) / m; if (curve.getPointAt(t).y > 0) draw(t, i); } };
    // Small thorns in the stem's own color with a dusty pink tip.
    n(0.9, t => { const way = around(curve, t, between(0.2, 2.9), 1), size = between(0.45, 0.85) * small, m = facing2(curve.getPointAt(t).addScaledVector(way, radius(t) * 0.98), way, curve.getTangentAt(t), size), tip = new THREE.Color(0xc98fb8), root = new THREE.Vector3().setFromMatrixPosition(m); root.x -= from.x; root.z -= from.z;
      s.add(horn([[0, -0.05, 0], [0, 0.17, 0.01], [0, 0.32, 0.08], [0, 0.38, 0.2]], k => 0.11 * (1 - k) + 0.004, 6, 6), 0x3f8a80, m, c => toward(c, tip, 0.85 * THREE.MathUtils.smoothstep(c.p.distanceTo(root) / size, 0.08, 0.34))); });
    // Leaves in twos and threes, each dark at its foot and lighter at its tip.
    n(0.62, (t, i) => {
      const count = 2 + (i % 2);
      for (let q = 0; q < count; q++) {
        const way = around(curve, t, between(0.9, 2.7), 1), out = way.clone().addScaledVector(curve.getTangentAt(t), (q - (count - 1) / 2) * 1.5 + between(-0.3, 0.3)).normalize(), size = between(0.42, 0.85) * small, foot = curve.getPointAt(t).addScaledVector(way, radius(t) * 0.92), own = foot.clone(); own.x -= from.x; own.z -= from.z;
        s.add(leafy(size, size * 0.42), i % 3 ? 0x43958c : 0x6fae9f, facing2(foot, UP.clone().addScaledVector(out, -out.y), out), c => { const k = c.p.distanceTo(own) / size, d = 0.55 + 0.62 * THREE.MathUtils.smoothstep(k, 0, 0.85); times(c, d, d, d ** 0.8); });
      }
    });
    let rooted = -9, hung = -9;
    for (let i = 6; i <= 294; i++) {
      const t = i / 300, p = curve.getPointAt(t), far = t * long;
      if (p.y > 0 && p.y < 0.75 && far - rooted > 0.75) {
        rooted = far;
        for (const e of [-1, 1]) {
          const x = side(curve, t).multiplyScalar(e), k = between(0.5, 0.95), slip = between(-0.5, 0.5), way = curve.getTangentAt(t), a = p.clone().addScaledVector(x, wide * 0.55), b = p.clone().addScaledVector(x, wide + 0.2 * k).addScaledVector(way, slip * 0.4).setY(0.17), c = p.clone().addScaledVector(x, wide + 0.65 * k).addScaledVector(way, slip).setY(-0.08);
          s.add(tube([a, b, c], q => wide * 0.33 * (1 - q * 0.75), 8, 7), e > 0 ? 0x2a6a70 : 0x34807a, undefined, stained);
        }
      }
      if (p.y > 1.7 && far - hung > 0.8) {
        hung = far;
        const drop = between(0.35, 0.85), sway = between(-0.16, 0.16), top = p.y - radius(t) * 0.9;
        s.add(horn([[p.x, top + 0.12, p.z], [p.x + sway, top - drop * 0.5, p.z], [p.x + sway * 0.4, top - drop, p.z + 0.04]], q => 0.045 * (1 - q * 0.6), 7, 5), 0x3a8a80);
        for (const q of [0.35, 0.62]) { const l = 0.2; s.add(leafy(l, l * 0.5), 0x5aa596, place([p.x + sway * 0.9, top - drop * q, p.z], [0.9, q > 0.5 ? 1.9 : -0.5, 0])); }
        s.glow(ball(8, 6), DEW, place([p.x + sway * 0.4, top - drop - 0.05, p.z + 0.04], [0, 0, 0], [0.065, 0.09, 0.065]));
      }
    }
    if (wide > 0.3) for (const t of [0.14, 0.33, 0.44, 0.6, 0.88]) {
      const o = curve.getPointAt(t).addScaledVector(around(curve, t, 1.57, 1), radius(t) * 0.8), curl: Three[] = [[0, -0.1, 0], [0.05, 0.35, 0]], big = between(0.75, 1.1);
      for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI * 2.7, k = 0.3 * (1 - (i / 12) * 0.75); curl.push([0.36 + Math.cos(a) * k, 0.62 + Math.sin(a) * k, i * 0.01]); }
      s.add(horn(curl, k => 0.066 * (1 - k * 0.65), 34, 7), 0x4f9f90, place([o.x, o.y, o.z], [0, 0.733, 0], big));
    }
  }

  /** Turns a shape's top along y and its front near z. */
  const facing = (at: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, size = 1) => { const top = y.clone().normalize(), x = new THREE.Vector3().crossVectors(top, z).normalize(), front = new THREE.Vector3().crossVectors(x, top); return new THREE.Matrix4().makeBasis(x.multiplyScalar(size), top.multiplyScalar(size), front.multiplyScalar(size)).setPosition(at); };
  const small = Math.min(1, wide * 2.6), spread = (each: number, draw: (t: number, i: number) => void) => { const n = Math.floor(long * each); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if (curve.getPointAt(t).y > 0) draw(t, i); } };
  spread(0.3, t => {
    const way = around(curve, t, between(0.1, 1.5), 1), m = facing(curve.getPointAt(t).addScaledVector(way, radius(t) * 0.8), way, curve.getTangentAt(t), wide * thin(t) * between(0.45, 0.85));
    s.add(boulder(1, random() * 9), 0x2f7a76, m.clone().multiply(place([0, 0, 0], [0, 0, 0], [1, 0.8, 1])));
    s.add(new THREE.TorusGeometry(0.42, 0.13, 5, 12), 0x6db79d, m.clone().multiply(place([0, 0.72, 0], [Math.PI / 2, 0, 0]))); s.mark(ball(8, 5), 0x173f4c, m.clone().multiply(place([0, 0.7, 0], [0, 0, 0], [0.3, 0.1, 0.3])));
  });
  spread(0.8, t => { const way = around(curve, t, between(0.2, 2.9), 1); s.add(horn([[0, 0, 0], [0, 0.17, 0.01], [0, 0.32, 0.08], [0, 0.38, 0.2]], k => 0.1 * (1 - k) + 0.004, 5, 6), 0xd9a3c4, facing(curve.getPointAt(t).addScaledVector(way, radius(t) * 0.95), way, curve.getTangentAt(t), between(0.6, 1.25) * small)); });
  spread(0.5, (t, i) => {
    const way = around(curve, t, between(1.8, 2.6), 1), out = way.clone().addScaledVector(curve.getTangentAt(t), between(-0.6, 0.6)).normalize(), size = between(0.5, 1) * small;
    s.add(blade(size, size * 0.32), i % 3 ? 0x3d9088 : 0x69b8a0, facing(curve.getPointAt(t).addScaledVector(way, radius(t) * 0.9), UP.clone().addScaledVector(out, -out.y), out));
  });
  // Roots grip the ground, and shoots with glowing tips hang from the high arches.
  let rooted = -9, hung = -9;
  for (let i = 6; i <= 294; i++) {
    const t = i / 300, p = curve.getPointAt(t), far = t * long;
    if (p.y > 0 && p.y < 0.6 && far - rooted > 1.1) {
      rooted = far;
      for (const e of [-1, 1]) {
        const x = side(curve, t).multiplyScalar(e), k = between(0.5, 0.8), slip = between(-0.4, 0.4), along2 = curve.getTangentAt(t), a = p.clone().addScaledVector(x, wide * 0.6), b = p.clone().addScaledVector(x, wide + 0.2 * k).addScaledVector(along2, slip * 0.4).setY(0.2), c = p.clone().addScaledVector(x, wide + 0.6 * k).addScaledVector(along2, slip).setY(-0.06);
        s.add(tube([a, b, c], q => wide * 0.3 * (1 - q * 0.8), 6, 6), e > 0 ? 0x2a6f70 : 0x3a8a80);
      }
    }
    if (p.y > 2.6 && far - hung > 1.3) {
      hung = far;
      const drop = between(0.35, 0.6), sway = between(-0.12, 0.12), top = p.y - radius(t) * 0.9;
      s.add(horn([[p.x, top + 0.1, p.z], [p.x + sway, top - drop * 0.5, p.z], [p.x + sway * 0.4, top - drop, p.z + 0.04]], q => 0.05 * (1 - q * 0.6), 5, 5), 0x3a8a80); s.glow(ball(8, 6), DEW, place([p.x + sway * 0.4, top - drop - 0.05, p.z + 0.04], [0, 0, 0], [0.075, 0.1, 0.075]));
    }
  }
  if (wide > 0.3) for (const t of [0.14, 0.33, 0.44, 0.88]) {
    const o = curve.getPointAt(t).addScaledVector(around(curve, t, 1.57, 1), radius(t) * 0.8), curl: Three[] = [[0, 0, 0], [0.05, 0.35, 0]];
    for (let i = 0; i <= 12; i++) { const a = Math.PI - (i / 12) * Math.PI * 2.7, k = 0.3 * (1 - (i / 12) * 0.75); curl.push([0.36 + Math.cos(a) * k, 0.62 + Math.sin(a) * k, i * 0.01]); }
    s.add(horn(curl, k => 0.062 * (1 - k * 0.6), 30, 6), 0x5fae98, place([o.x, o.y, o.z], [0, 0.733, 0], 1.05));
  }
  return s.batches();
}

/** The shadow straight under the parts of the vine that people can walk below. It shows how high the vine is there. */
function shadeUnder(middle: Spot, points: typeof VINE) {
  const at: number[] = [], index: number[] = [], STEPS = 260;
  for (let i = 0; i <= STEPS; i++) {
    const [x, y, z] = along(middle, points, i / STEPS), [a, , b] = along(middle, points, (i - 0.5) / STEPS), [c, , d] = along(middle, points, (i + 0.5) / STEPS), long = Math.hypot(c - a, d - b) || 1;
    // Thins out to nothing where the vine comes down.
    const wide = VINE_WIDE * 1.05 * Math.min(1, Math.max(0, (y - VINE_WIDE - HEADROOM + 0.5) / 0.6)) * (1 + 0.12 * Math.sin(i * 0.9) + 0.08 * Math.sin(i * 2.3));
    for (const side of [-1, 1]) at.push(x - ((d - b) / long) * wide * side, 0, z + ((c - a) / long) * wide * side);
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
  const mesh = new THREE.Mesh(shape, underneath);
  mesh.frustumCulled = false; mesh.renderOrder = -0.5; // on the grass, and before everything solid
  return mesh;
}

// ---- fireflies ----
/** Loose groups: middle, how many, and how far apart. */
const SWARMS: readonly (readonly [right: number, up: number, count: number, spread: number])[] = [[-8.6, -2, 7, 2.6], [0.4, 4.4, 5, 1.7], [9.6, -1.6, 4, 1.8], [-8, 13, 5, 2.4], [6.5, 12, 5, 2.4], [-3, -14.5, 5, 4], [14.5, 5.5, 3, 1.4], [-13, -11, 3, 1.8]];
/** Pools of light on the ground under what glows. */
const LIGHTS: readonly (readonly [right: number, up: number, wide: number, color: number])[] = [[0.4, 3.4, 2.6, 0xc070e0], [2.6, -0.6, 2, 0xe0a060], [-3.2, -0.9, 2, 0x60b0d0], [8.4, -1, 1.9, 0xe0a050], [3.2, -4.6, 1.8, 0xe070b0], [-14, -2.5, 2, 0x50c0a0], [-9, 13.5, 1.8, 0x60b0d0], [5.5, 13, 1.8, 0x50c0a0], [-13.5, -12.5, 1.6, 0xe070b0]];

/** What lights up around it at night: the strange plants, the mushrooms, and flowers in a few dark corners. wide is how far it reaches. */
const LAMPS: readonly (readonly [right: number, up: number, high: number, wide: number, color: keyof typeof LAMPLIGHT])[] = [
  [-3.2, -0.9, 1.6, 3.1, 'blue'], [-9, 13.5, 1.6, 3, 'blue'], [2.6, -0.6, 1.2, 2.9, 'gold'], [8.4, -1, 1, 2.8, 'gold'], [3.2, -4.6, 0.5, 2.4, 'pink'], [-13.5, -12.5, 0.5, 2.2, 'pink'],
  [-14, -2.5, 1.7, 2.8, 'mint'], [5.5, 13, 1.7, 2.8, 'mint'], [0.4, 3.6, 0.6, 2.4, 'violet'], [-11.2, 6.3, 1.6, 2.6, 'mint'], [7.2, 3, 2.4, 2.6, 'mint'],
];
/** Those of the newer part follow what stands there: the light on the ground, how high the lamp hangs, how far it reaches, and its color. */
const SHINES: Record<(typeof ODD)[number], readonly [ground: number, high: number, wide: number, color: keyof typeof LAMPLIGHT]> =
  { lullcoil: [0x50c0a0, 1.7, 2.8, 'mint'], gulpbell: [0xe0a060, 1.2, 2.9, 'gold'], moonreed: [0x60b0d0, 1.6, 3.1, 'blue'], pipes: [0xe0a050, 1, 2.8, 'gold'], starmaw: [0xe070b0, 0.5, 2.4, 'pink'] };
const oddBeyond = (scenery: readonly Scenery[]) => scenery.filter(s => s.kind === 'odd' && s.id >= BEYOND_FIRST);
const lampsOf = (at: Spot, scenery: readonly Scenery[]): Lamp[] => [
  ...LAMPS.map(([right, up, y, wide, color]) => ({ ...spotAt(at, right, up), y, wide, color: LAMPLIGHT[color] })),
  ...scenery.filter(s => s.kind === 'mushroom' && s.look === 0).map(s => ({ x: s.x, y: 0.5, z: s.z, wide: 1.6 + s.size * 1.05, color: LAMPLIGHT.rose })),
  ...FAMILIES.map(([right, up, , size]) => ({ ...spotAt(at, right, up), y: 0.3, wide: 1.1 + size * 1.9, color: LAMPLIGHT.rose })),
  ...oddBeyond(scenery).map(s => { const [, y, wide, color] = SHINES[ODD[s.look!]!]; return { x: s.x, y, z: s.z, wide, color: LAMPLIGHT[color] }; }),
  ...scenery.filter(s => s.kind === 'mushroom' && s.look !== 0 && s.size > 0.34 && s.id >= BEYOND_FIRST).map(s => ({ x: s.x, y: 0.3, z: s.z, wide: 1.1 + s.size * 1.9, color: LAMPLIGHT.rose })),
];
function lights(at: Spot, wild: Wild, scenery: readonly Scenery[], right: THREE.Vector3, up: THREE.Vector3) {
  const random = seeded(41), spots: number[] = [], colors: number[] = [];
  for (const [r, u, wide, color] of LIGHTS) { const { x, z } = spotAt(at, r, u); spots.push(x, 0.02, z, -wide); colors.push(...new THREE.Color(color).convertLinearToSRGB().toArray()); }
  for (const s of oddBeyond(scenery)) { spots.push(s.x, 0.02, s.z, -1.9); colors.push(...new THREE.Color(SHINES[ODD[s.look!]!][0]).convertLinearToSRGB().toArray()); }
  for (const [from, swarms] of [[at, SWARMS], [wild.hollowBeyond, SWARMS_BEYOND], [wild.hollowWider, SWARMS_WIDER]] as const) for (const [r, u, count, spread] of from ? swarms : []) for (let i = 0; i < count; i++) { const { x, z } = spotAt(from!, r + (random() * 2 - 1) * spread, u + (random() * 2 - 1) * spread * 0.75); spots.push(x, 0.6 + random() * 1.5, z, 0.3 + random() * 0.16); colors.push(...tintOf(chance(i, Math.round(r * 10 + u), 93))); }
  const card = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry(), time = { value: 0 };
  shape.index = card.index; shape.setAttribute('position', card.getAttribute('position'));
  shape.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4)); shape.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(colors), 3));
  const paint = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: { uTime: time, uRight: { value: right }, uUp: { value: up }, uDark: SKY.uDark },
    // A size below 0 means a light lying on the ground. The others fly, each on its own small round, and blink slowly. By day they are all gold.
    vertexShader: /* glsl */`in vec4 aSpot; in vec3 aTint; uniform float uTime, uDark; uniform vec3 uRight, uUp; out vec2 vAt; out vec3 vTint; flat out float vFlat, vLit;
      void main() { vLit = 1.; vAt = position.xy; float k = aSpot.x*3.7 + aSpot.z*5.1; vFlat = step(aSpot.w, 0.); vec3 p = aSpot.xyz; vTint = aTint;
        if (vFlat > .5) p += vec3(position.x, 0., position.y)*-aSpot.w;
        else { vTint = mix(vec3(1., .82, .44), aTint, uDark); p += vec3(sin(uTime*.5 + k)*.5, sin(uTime*.9 + k*2.)*.22, cos(uTime*.43 + k*1.3)*.5) + (uRight*position.x + uUp*position.y)*aSpot.w*(1. + .4*uDark); vLit = .4 + .6*smoothstep(-.5, .4, sin(uTime*1.1 + k*4.)); }
        gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: /* glsl */`uniform float uDark; in vec2 vAt; in vec3 vTint; flat in float vFlat, vLit; out vec4 o;
      void main() { float d = length(vAt); if (d > 1.) discard; if (vFlat > .5) { o = vec4(vTint*.2*(1. - d*d)*(1. - d*d), 0.); return; }
        float heart = smoothstep(.42, .06, d), a = max(.6*(1. - d)*(1. - d), heart)*vLit; o = vec4(mix(vTint, vec3(1., .97, .74), heart*(1. - .5*uDark))*a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(shape, paint);
  mesh.frustumCulled = false; mesh.renderOrder = 3;
  return { mesh, time };
}

// ---- brushing past ----
const TOUCH = 0.7; // tiles from its solid middle where a plant feels someone
const SPRING = 70, SLOWS = 13; // how fast it swings, and how soon that dies down
/** One plant or mushroom that leans away from whoever walks by and settles back, without swinging to and fro. */
interface Swaying { x: number; z: number; reach: number; most: number; base: THREE.Matrix4; leanX: number; leanZ: number; speedX: number; speedZ: number; still: boolean }
const swaying = (s: Scenery, base: THREE.Matrix4): Swaying => {
  const big = s.kind === 'mushroom' && s.size > 0.9;
  return { x: s.x, z: s.z, reach: Math.max(s.radius + TOUCH, big ? s.size * 0.75 : 0), most: big ? 0.08 : s.kind === 'mushroom' ? 0.2 : 0.15, base, leanX: 0, leanZ: 0, speedX: 0, speedZ: 0, still: true };
};
/** Moves one on by a moment. Returns whether it has to be drawn in a new place. */
function sway(s: Swaying, walkers: Look['walkers'], elapsed: number): boolean {
  let toX = 0, toZ = 0;
  for (const p of walkers) {
    const dx = s.x - p.x, dz = s.z - p.z, far = Math.max(0, Math.hypot(dx, dz) - Math.max(0, p.r - PLAYER_RADIUS));
    if (far > s.reach || far < 0.01) continue;
    const push = s.most * Math.min(1, (s.reach - far) / 0.45) / far;
    toX += dx * push; toZ += dz * push;
  }
  if (s.still && !toX && !toZ) return false;
  // In short steps, so that a slow picture can't make it swing wildly.
  for (let left = Math.min(elapsed, 0.1); left > 0; left -= 0.016) {
    const t = Math.min(left, 0.016);
    s.speedX += ((toX - s.leanX) * SPRING - s.speedX * SLOWS) * t; s.speedZ += ((toZ - s.leanZ) * SPRING - s.speedZ * SLOWS) * t;
    s.leanX += s.speedX * t; s.leanZ += s.speedZ * t;
  }
  s.still = !toX && !toZ && Math.hypot(s.leanX, s.leanZ) < 0.002 && Math.hypot(s.speedX, s.speedZ) < 0.01;
  if (s.still) s.leanX = s.leanZ = s.speedX = s.speedZ = 0;
  return true;
}
const axis = new THREE.Vector3(), lean = new THREE.Matrix4(), spot = new THREE.Vector3();
/** Its place, tipped over at the foot. A quick swing also squeezes it a little. */
function leaning(s: Swaying, out: THREE.Matrix4) {
  const far = Math.hypot(s.leanX, s.leanZ), squeeze = 1 - Math.min(0.03, Math.hypot(s.speedX, s.speedZ) * 0.018);
  out.copy(s.base);
  if (far < 1e-5) return;
  spot.setFromMatrixPosition(s.base);
  out.setPosition(0, 0, 0).premultiply(lean.makeRotationAxis(axis.set(s.leanZ / far, 0, -s.leanX / far), far)).premultiply(lean.makeScale(2 - squeeze, squeeze, 2 - squeeze)).setPosition(spot);
}

const NEAR = 24; // tiles around the picture where these are made ready

interface Kind { at: { x: number; z: number; r: number }[]; places: THREE.Matrix4[]; swaying: Swaying[]; make: () => Batch[]; batches: Batch[] | null }

/** Everything here. It is made soon after the page opens, or when you come near it before that, one for each picture drawn so that walking stays smooth. */
export class HollowThings {
  readonly group = new THREE.Group();
  private readonly kinds: Kind[] = [];
  readonly lamps: readonly Lamp[];
  private readonly glow;
  private readonly under;

  constructor(wild: Wild, scenery: readonly Scenery[], { right, up }: { right: THREE.Vector3; up: THREE.Vector3 }) {
    const at = wild.hollowAt!, [, ...newer] = partsOf(wild);
    const kind = (items: readonly Scenery[], make: () => Batch[]) => {
      const places = items.map(s => place([s.x, 0, s.z], [0, s.kind === 'mushroom' ? (s.id * 2.4) % 6.283 : 0, 0], s.size));
      if (items.length) this.kinds.push({ at: items.map(s => ({ x: s.x, z: s.z, r: 4 })), places, swaying: items.map((s, i) => swaying(s, places[i]!.clone())), make, batches: null });
    };
    for (const [look, tall, big] of [[0, 1.75, true], [1, 1.5, false], [2, 1.2, false], [3, 0.95, false]] as const) kind(scenery.filter(s => s.kind === 'mushroom' && s.look === look), () => mushroom(look, tall, big));
    ODD.forEach((name, look) => kind(scenery.filter(s => s.kind === 'odd' && s.look === look), strange[name]));
    for (const [middle, points, wide, taper, detail] of [[at, VINE, VINE_WIDE, [1.2, 0.75], 3.4], [at, SHOOT, 0.22, [1.1, 0.45], 6], ...newer.map(part => [part.at, part.vine, VINE_WIDE, [0.9, 1.1], 3.4] as const)] as const) {
      // In a sunny spot, because the light on all of it is that of the place it stands.
      const from = middle === at ? spotAt(at, 0.3, 3.8) : spotAt(middle, 9, middle === wild.hollowBeyond ? -10.5 : -13.5);
      this.kinds.push({ at: points.map(p => ({ ...spotAt(middle, p[0], p[1]), r: 6 })), places: [place([from.x, 0, from.z])], swaying: [], make: () => vine(middle, from, points, wide, taper, detail), batches: null });
    }
    this.lamps = lampsOf(at, scenery);
    this.glow = lights(at, wild, scenery, right, up);
    this.under = partsOf(wild).map(part => shadeUnder(part.at, part.vine));
    this.group.add(this.glow.mesh, ...this.under);
    for (const kind of this.kinds) ahead(() => this.ready(kind));
  }

  private ready(kind: Kind): readonly Batch[] {
    if (kind.batches) return kind.batches;
    kind.batches = kind.make();
    for (const b of kind.batches) { b.place(kind.places); b.group.visible = false; this.group.add(b.group); }
    return kind.batches;
  }

  frame({ focus, wide, tall, seconds, walkers, elapsed }: Look) {
    this.glow.time.value = seconds % 1000;
    let made = false;
    for (const kind of this.kinds) {
      const far = Math.min(...kind.at.map(a => Math.hypot(a.x - focus.x, a.z - focus.z) - a.r)), reach = Math.hypot(wide, tall * 1.6) / 2;
      if (!kind.batches && !made && far < Math.max(reach, NEAR)) {
        made = true;
        this.ready(kind);
      }
      for (const b of kind.batches ?? []) b.group.visible = far < reach;
      if (!kind.batches || far >= reach) continue;
      let moved = false;
      kind.swaying.forEach((s, i) => { if (sway(s, walkers, elapsed)) { leaning(s, kind.places[i]!); moved = true; } });
      if (moved) for (const b of kind.batches) b.place(kind.places);
    }
  }

  dispose() { this.group.clear(); for (const shade of this.under) shade.geometry.dispose(); this.glow.mesh.geometry.dispose(); this.glow.mesh.material.dispose(); }
}

// The small cave that a solved puzzle opens: outside a grassy mound with a door of old stone, inside a round room from the time when people and spirits built things together. cave.ts draws them.
// x goes right on the screen, z toward the camera. The middle of the room is at 0,0,0, one tile is 1.
import * as THREE from 'three';
import { INSIDE, MOUTH } from '../../../rules/cave';
import { noise } from '../../../rules/forest';
import { clamp } from '../../../rules/numbers';
import { bare, put } from '../shapes';
import { cut, petal, rings, soft, surface, toward, tube, turned, type Corner, type Three, type Tones } from '../soft';

type Shape = THREE.BufferGeometry;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), C = (c: number) => new THREE.Color(c), TAU = Math.PI * 2;
const rnd = (i: number, s: number) => noise(i * 7.31 + s * 3.7, s * 11.13 + i * 1.7, 911);
export const GRASS: Tones = [0x2f7a4a, 0x55a552, 0x86c25c], EARTH: Tones = [0x5b3c34, 0x8a5f48, 0xb08660], STONE: Tones = [0x6d6379, 0xa89a92, 0xd2c4ac], ROOT: Tones = [0x4a322c, 0x7a5442, 0xa67c5a], LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62];
/** In the cave: rock and paving in the shade, old bronze, and what the spirits' light is made of. */
export const ROCK: Tones = [0x2b2546, 0x473d68, 0x6b5f8e], SLAB: Tones = [0x3f3860, 0x635a86, 0x9087ac], PAVING: Tones = [0x3a3358, 0x5a5078, 0x7d739a], BRONZE: Tones = [0x7a4a3a, 0xc08a4c, 0xf2cf88], CLAY: Tones = [0x7a4048, 0xb46a58, 0xe0a07c];
export const SPIRIT = 0x9af2ff;
export const MOSS = [0x4c7a44, 0x7da548, 0xa6c25c] as const, INNER_MOSS = [0x23585a, 0x3a8474, 0x62ae88] as const;
export const tint = (c: Corner, [deep, main, pale]: readonly [number, number, number], share = 1) => { c.deep.lerp(C(deep), share); c.main.lerp(C(main), share); c.pale.lerp(C(pale), share); };

/** Where the machine's crystal floats. Its light is painted onto everything around it. */
export const CRYSTAL = { x: 0, y: 1.62, z: -0.35 } as const;
const lit = (shape: Shape): Shape => {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), tones = ['aDeep', 'color', 'aPale'].map(name => shape.getAttribute(name)), p = V(0, 0, 0), way = V(0, 0, 0), c = new THREE.Color(), glow = [C(0x3f86b4), C(0x7fdcec), C(0xd4fcff)];
  for (let i = 0; i < at.count; i++) {
    way.set(CRYSTAL.x, CRYSTAL.y, CRYSTAL.z).sub(p.fromBufferAttribute(at, i));
    const far = way.length(), turned = clamp(0.35 + 0.65 * way.normalize().dot(p.fromBufferAttribute(n, i))), share = clamp(1.15 - far / 3.1) ** 1.5 * turned * 0.62;
    tones.forEach((t, k) => { c.fromBufferAttribute(t!, i).lerp(glow[k]!, share); t!.setXYZ(i, Math.max(k ? 0 : 0.002, c.r), c.g, c.b); });
  }
  return shape;
};

/** A rock with flat sides and worn edges, as the boulders of the land. */
export const stone = ([x, y, z]: Three, size: Three, seed: number, tones: Tones = STONE, moss = 0.5, turn: Three = [0, 0, 0], sharp = 26, colors: readonly [number, number, number] = MOSS) => {
  const planes = Array.from({ length: 15 }, (_, i) => { const up = 1 - 2 * (i + 0.5) / 15, a = i * 2.4 + rnd(i, seed + 2) * 1.1, f = Math.sqrt(1 - up * up); return { n: V(Math.cos(a) * f, up, Math.sin(a) * f), h: 0.78 + 0.24 * rnd(i, seed + 4) }; });
  return put(soft(rings(26, 40, (t, a) => {
    const f = Math.sin(t * Math.PI), d = V(-Math.cos(a) * f, -Math.cos(t * Math.PI), Math.sin(a) * f), sum = planes.reduce((s, { n, h }) => s + Math.max(0, d.dot(n) / h) ** sharp, 0);
    return d.multiplyScalar(sum ** (-1 / sharp)).multiply(V(...size));
  }), tones, c => { if (moss > 0 && c.n.y + 1.5 * (noise(c.p.x * 4.2 + seed, c.p.z * 4.2 + seed, 915) - 0.5) > 1.12 - moss * 0.45) tint(c, colors); }), [x, y, z], turn);
};
/** A cut stone with worn edges, a little crooked. */
export const hewn = ([x, y, z]: Three, [w, h, d]: Three, seed: number, tones: Tones = STONE, turn: Three = [0, 0, 0], moss = 0.35, colors: readonly [number, number, number] = MOSS, crooked = 0.05) => {
  const p = 9, own = crooked * (rnd(seed, 71) - 0.5);
  return put(soft(rings(30, 44, (t, a) => {
    const f = Math.sin(t * Math.PI), q = V(-Math.cos(a) * f, -Math.cos(t * Math.PI), Math.sin(a) * f), k = (Math.abs(q.x) ** p + Math.abs(q.y) ** p + Math.abs(q.z) ** p) ** (-1 / p);
    q.multiplyScalar(k);
    const worn = 1 - 0.1 * noise(q.x * 2.3 + seed, q.y * 2.3 + q.z * 1.7 + seed, 931) ** 2;
    return V(q.x * w / 2 * worn, q.y * h / 2 * worn, q.z * d / 2 * worn);
  }), tones, c => { const m = c.n.y + 1.4 * (noise(c.p.x * 5 + seed, c.p.z * 5 + c.p.y * 3 + seed, 933) - 0.5); if (moss > 0 && m > 1.15 - moss * 0.5) tint(c, colors); }), [x, y, z], [turn[0] + own, turn[1] + own, turn[2] + own]);
};
const tuft = (x: number, y: number, z: number, long = 0.3, tones: Tones = LEAF, turn = 0) => [-0.6, -0.1, 0.35, 0.8].map((bow, i) => put(soft(petal({ long: long * (0.8 + 0.12 * i), wide: 0.075, bend: 0.5 }), tones), [x, y, z], [0.4, turn + bow, 0]));
const fern = (x: number, y: number, z: number, size: number, turn = 0) => Array.from({ length: 7 }, (_, i) => put(put(soft(petal({ long: size, wide: size * 0.3, bend: 0.9, lobes: 7, tip: 2 }), [0x255f45, 0x3f8c52, 0x74b25c]), [0, 0, 0.04], [0.75, 0, 0]), [x, y, z], [0, turn + i * TAU / 7, 0]));
const flower = (x: number, y: number, z: number, tones: Tones, size = 0.1) => [...Array.from({ length: 5 }, (_, i) => put(put(soft(petal({ long: size, wide: size * 0.8, bend: 0.3, tip: 0.9, rows: 4 }), tones), [0, 0, size * 0.15], [1.2, 0, 0]), [x, y, z], [0, i * TAU / 5, 0])), put(soft(new THREE.SphereGeometry(size * 0.3, 8, 6), [0xb87a28, 0xe8ae48, 0xfadb8c]), [x, y + 0.02, z])];
const shroom = (x: number, y: number, z: number, size: number) => ({ stem: put(soft(turned([[0, 0], [0.09, 0.02], [0.06, 0.25], [0.05, 0.4]], 8, 12), [0x8a7fae, 0xcfc4e0, 0xf4eefa]), [x, y, z], [0, 0, 0.1], size), cap: put(soft(turned([[0, 0.56], [0.14, 0.52], [0.26, 0.4], [0.27, 0.35], [0, 0.37]], 10, 18), [0x2a9aa8, 0x6ee4de, 0xd8fff4]), [x, y, z], [0, 0, 0.1], size) });
/** A flat ribbon along points on a plane, for a carved line that shines. `on` puts the plane's points into the room. */
export const line = (points: readonly (readonly [number, number])[], wide: number, on: (x: number, y: number) => THREE.Vector3, closed = false) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)), closed, 'centripetal'), n = Math.max(6, points.length * 6), at: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = curve.getPoint(i / n), d = curve.getTangent(i / n), end = closed ? 1 : Math.min(1, 0.35 + 5 * Math.min(i, n - i) / n);
    for (const side of [1, -1]) at.push(...on(p.x - d.y * side * wide / 2 * end, p.y + d.x * side * wide / 2 * end).toArray());
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  return bare(soft(g, [0x58c8e6, SPIRIT, 0xe8ffff]));
};
export const circle = (x: number, y: number, r: number, many = 10, from = 0, to = TAU) => Array.from({ length: many }, (_, i) => { const a = from + (to - from) * i / (to - from >= TAU ? many : many - 1); return [x + Math.sin(a) * r, y + Math.cos(a) * r] as const; });

// ---- outside ----
const DOOR = { wide: 0.86, tall: 1.2, z: MOUTH.z } as const; // half its width, and where its round top begins
/** Where the slab stands, a little behind the sill. The slot in the floor that it sinks into shows as a dark gap in front of it. */
export const SLOT = DOOR.z - 0.4;
const MOUND = { x: 3.4, y: 2.95, z: 2.85, at: -0.7 } as const;
/** How far a point is from the mound before it is hollowed. Below 0 is inside. */
const hillAt = (p: THREE.Vector3) => (Math.hypot(p.x / MOUND.x, Math.max(-0.2, p.y) / MOUND.y, (p.z - MOUND.at) / MOUND.z) - 1) * 2.7 + 0.95 * (noise(p.x * 0.7 + 7, p.z * 0.7 + p.y * 0.5, 951) - 0.5) + 0.12 * (noise(p.x * 2.6, p.z * 2.6 + p.y * 2, 952) - 0.5);
/** The grassy mound, hollowed at the door. */
function mound(): Shape[] {
  const field = (p: THREE.Vector3) => {
    const hill = hillAt(p), front = p.z - DOOR.z + 0.02 + 0.25 * Math.max(0, p.y - 1.9);
    const way = Math.max(Math.hypot(p.x, Math.max(0, p.y - DOOR.tall)) - DOOR.wide - 0.12, DOOR.z - 1.5 - p.z);
    return cut(cut(hill, front, 0.35), -way, 0.12);
  };
  const hill = soft(surface(field, [-4.5, -0.2, -4.4], [4.5, 3.5, 3], 0.13), GRASS, c => {
    const g = c.n.y * 1.5 + 0.9 * (noise(c.p.x * 2.4, c.p.z * 2.4 + c.p.y * 2, 953) - 0.5);
    if (g < 0.5) tint(c, EARTH as unknown as readonly [number, number, number]);
    const lush = noise(c.p.x * 0.9 + 30, c.p.z * 0.9, 954); if (g >= 0.5 && lush > 0.55) toward(c, C(0x9fcf60), (lush - 0.55) * 1.2);
  });
  // 6 more in the light tone gives it the uneven steps of light that boulders have, see ink.ts.
  const pale = hill.getAttribute('aPale'); for (let i = 0; i < pale.count; i++) pale.setX(i, pale.getX(i) + 6);
  return [hill];
}
const highOf = (x: number, z: number) => { let y = 3.6; const p = V(x, y, z); while (y > 0 && hillAt(p) > 0) p.y = y -= 0.03; return y; };
/** The stones around the door. */
function arch(): Shape[] {
  const out: Shape[] = [], z = DOOR.z + 0.02;
  for (const side of [-1, 1]) for (const [i, h] of [0.42, 0.36, 0.4].entries()) out.push(hewn([side * (DOOR.wide + 0.2 + 0.03 * (i % 2)), [0.2, 0.61, 1.01][i]!, z + 0.02 * i], [0.46, h, 0.56], i * 3 + side + 20, STONE, [0, side * 0.08, 0], 0.4));
  const many = 7;
  for (let i = 0; i < many; i++) { const a = (i + 0.5) / many * Math.PI - Math.PI / 2, r = DOOR.wide + 0.21, key = i === 3; out.push(hewn([Math.sin(a) * r, DOOR.tall + Math.cos(a) * r + (key ? 0.07 : 0), z + (key ? 0.07 : 0.01)], [0.42, key ? 0.6 : 0.46, key ? 0.64 : 0.54], i + 40, STONE, [0, 0, -a], 0.5)); }
  // Earth over the arch, so that no gap shows behind it.
  out.push(hewn([0.1, 2.24, z - 0.42], [1.5, 0.5, 0.5], 90, GRASS, [0, 0, 0], 0));
  for (const [x, y, zz, w, h, d, s] of [[-1.7, 0.3, 0.05, 0.55, 0.5, 0.5, 1], [1.72, 0.34, 0.08, 0.6, 0.55, 0.5, 4], [-2.35, 0.2, -0.25, 0.42, 0.34, 0.42, 7], [2.45, 0.2, -0.3, 0.44, 0.36, 0.42, 9], [-1.5, 0.95, -0.2, 0.42, 0.34, 0.36, 12], [1.55, 1.05, -0.22, 0.4, 0.36, 0.34, 15], [-1.15, 0.12, 0.62, 0.24, 0.17, 0.22, 18], [1.5, 0.1, 0.72, 0.2, 0.14, 0.18, 21], [3.2, 0.2, -1.0, 0.4, 0.34, 0.4, 24], [-3.0, 0.25, -0.95, 0.5, 0.42, 0.46, 27], [-2.35, 1.25, -1.15, 0.62, 0.42, 0.5, 61], [2.5, 1.0, -1.1, 0.6, 0.46, 0.5, 64], [-2.95, 0.55, -2.1, 0.6, 0.5, 0.6, 67], [3.15, 0.45, -2.2, 0.55, 0.5, 0.55, 70], [1.75, highOf(1.75, -1.0) - 0.05, -2.95, 0.55, 0.34, 0.45, 73]] as const) out.push(stone([x, y, DOOR.z + zz], [w, h, d], s, STONE, 0.55));
  for (const [x, zz, w, s] of [[0, 0.42, 1.45, 3], [0.1, 0.92, 1.2, 5]] as const) out.push(hewn([x, 0.03, z + zz], [w, 0.12, 0.42], s + 60, STONE, [0, 0.04 * s - 0.15, 0], 0.2));
  // The sill in front of the door, behind which it sinks. It hides where the dark within ends.
  out.push(hewn([0, 0.02, z + 0.12], [DOOR.wide * 2 + 0.12, 0.15, 0.4], 95, STONE, [0, 0, 0], 0.15, MOSS, 0));
  return out;
}
function growing(): Shape[] {
  const root = (p: Three[], r: number) => soft(tube(p, t => r * Math.min(1, 0.25 + t * 4) * (1 - 0.62 * t), 26, 12), ROOT, c => { if (c.n.y + 1.6 * (noise(c.p.x * 5, c.p.z * 5 + c.p.y * 4, 956) - 0.5) > 0.9) tint(c, MOSS); }), z = DOOR.z;
  const out = [
    root([[0.45, highOf(0.45, z - 1.3) - 0.12, z - 1.3], [0.5, highOf(0.5, z - 0.8) + 0.05, z - 0.8], [0.62, 2.5, z - 0.05], [0.95, 2.0, z + 0.22], [1.32, 1.3, z + 0.3], [1.28, 0.6, z + 0.42], [1.5, -0.08, z + 0.7]], 0.17), root([[0.15, highOf(0.15, z - 1.2) - 0.12, z - 1.2], [0, highOf(0, z - 0.7) + 0.05, z - 0.7], [-0.25, 2.5, z], [-0.85, 2.05, z + 0.24], [-1.32, 1.45, z + 0.24], [-1.36, 0.75, z + 0.4], [-1.75, -0.08, z + 0.62]], 0.15),
    root([[1.0, 1.9, z + 0.22], [1.55, 1.62, z + 0.05], [2.1, 1.0, z + 0.12], [2.5, -0.08, z + 0.4]], 0.09), root([[-0.5, 2.25, z + 0.18], [-0.42, 1.95, z + 0.42], [-0.5, 1.62, z + 0.4]], 0.045), root([[0.3, 2.45, z + 0.02], [0.36, 2.05, z + 0.42], [0.28, 1.72, z + 0.42]], 0.04),
  ];
  out.push(...fern(-2.0, 0, z + 0.55, 0.55, 0.3), ...fern(2.15, 0, z + 0.62, 0.5, 1), ...fern(-3.55, 0, z - 0.7, 0.6, 2), ...fern(-1.1, highOf(-1.1, -1) - 0.1, -1, 0.4, 0.5));
  for (let i = 0; i < 70; i++) { const a = i * 2.4 + rnd(i, 3), d = Math.sqrt((i + 0.5) / 70) * 0.95, x = Math.sin(a) * d * MOUND.x, zz = MOUND.at + Math.cos(a) * d * MOUND.z; if (zz > z - 0.7) continue; out.push(...tuft(x, highOf(x, zz) - 0.05, zz, 0.2 + 0.14 * rnd(i, 5), i % 3 ? [0x3a8a4c, 0x62b058, 0x94cb64] : LEAF, i)); }
  const P: Tones = [0x8a4a9c, 0xc08ad4, 0xecc8f2], W: Tones = [0xb7b2d2, 0xf4f0f6, 0xffffff];
  for (const [i, [x, zz]] of ([[-1.9, -1.2], [-1.6, -0.95], [-2.15, -0.85], [1.2, -1.6], [1.5, -1.4], [0.2, -1.5], [2.3, -0.9], [2.55, -1.15], [-0.6, -2.0], [-0.3, -1.8]] as const).entries()) out.push(...flower(x, highOf(x, zz) + 0.1, zz, i % 4 < 2 ? W : P, 0.12));
  return out;
}
/** The door, with the old spirits' sign carved into it, in a rim of old bronze. It sinks into the ground, and comes up again behind whoever leaves for good. */
export const doorSlab = (): { solid: Shape[]; glow: Shape[] } => {
  const on = (x: number, y: number) => V(x, y, 0.17), slab = soft(rings(6, 48, (t, a) => {
    const far = t < 0.17 ? t / 0.17 : t > 0.83 ? (1 - t) / 0.17 : 1, front = t < 0.5 ? 1 : -1, d = V(Math.cos(a), Math.sin(a), 0), w = DOOR.wide + 0.02, h = DOOR.tall;
    const r = d.y >= 0 ? w : Math.min(w / Math.max(1e-4, Math.abs(d.x)), h / Math.max(1e-4, Math.abs(d.y)));
    return V(d.x * r * far, h + d.y * r * far, front * (t > 0.3 && t < 0.7 ? 0.1 : 0.15));
  }), [0x978a94, 0xcabcae, 0xe9dec6]);
  const w = DOOR.wide - 0.1, over = Array.from({ length: 13 }, (_, i): Three => { const a = Math.PI * i / 12; return [-Math.cos(a) * w, DOOR.tall + Math.sin(a) * w, 0.14]; });
  const rim = soft(tube([[-w, 0.02, 0.14], [-w, 0.6, 0.14], ...over, [w, 0.6, 0.14], [w, 0.02, 0.14]], () => 0.055, 60, 10), BRONZE);
  const studs = [-1, 1].flatMap(s => [0.32, 0.95].map(y => put(soft(new THREE.SphereGeometry(0.075, 12, 8), BRONZE), [s * w, y, 0.17], [0, 0, 0])));
  // A spiral that grows out of the ground like a young fern, in a ring that is open below, with a drop of light at each side and above.
  const y = 1.14, spiral = Array.from({ length: 22 }, (_, i) => { const a = i * 0.5 - 1.08, r = 0.025 + i * 0.0108; return [Math.sin(a) * r, y + Math.cos(a) * r] as const; });
  const drop = (a: number) => line([[Math.sin(a) * 0.51, y + Math.cos(a) * 0.51], [Math.sin(a) * 0.62, y + Math.cos(a) * 0.62]], 0.06, on);
  return { solid: [slab, rim, ...studs], glow: [
    line(spiral, 0.06, on), line(circle(0, y, 0.41, 20, -2.55, 2.55), 0.04, on), line([[0.02, 0.78], [-0.01, 0.55], [0, 0.32]], 0.055, on),
    ...[-1, 1].map(s => line([[s * 0.03, 0.42], [s * 0.15, 0.5], [s * 0.25, 0.46], [s * 0.24, 0.38], [s * 0.18, 0.39]], 0.04, on)), ...[-1.5, -0.75, 0, 0.75, 1.5].map(drop),
  ] };
};
/** A flat arch like the door's, `w` to each side, with its round top beginning at `tall`. */
const archway = (w: number, tall: number, z: number, y = 0.02) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w, tall); s.absarc(0, tall, w, 0, Math.PI, false); s.closePath(); return new THREE.ShapeGeometry(s, 20).translate(0, y, z); };
const flat = (shape: Shape, color: number) => bare(soft(shape, [color, color, color]));
/** The way in: a dark porch, at its end a smaller arch of stones, and behind that the light of the crystal in clean steps. Each step is an arch of its own, as if one door came after the other. */
function wayIn(): Shape[] {
  const w = DOOR.wide * 2, back = DOOR.z - 0.95, near = back + 0.2, wall = new THREE.PlaneGeometry(w, 2).translate(0, 1, back + 0.02), floor = new THREE.PlaneGeometry(w, 1.1).rotateX(-Math.PI / 2).translate(0, 0.03, back + 0.55);
  const sides = [-1, 1].map(s => new THREE.PlaneGeometry(1.0, 2).rotateY(-s * Math.PI / 2).translate(s * (DOOR.wide - 0.01), 1, back + 0.5));
  const out = [...[wall, ...sides].map(s => flat(s, 0x241c46)), flat(floor, 0x2c2856)];
  // The light, and what of it falls on the floor.
  for (const [k, color] of [0x2c5f92, 0x4aa6c8, 0x8ee6ee].entries()) out.push(flat(archway(0.5 - 0.13 * k, 0.42 - 0.05 * k, near - 0.12 + 0.01 * k), color));
  for (const [k, color] of [0x35407c, 0x3f6fa2].entries()) { const s = new THREE.Shape(); s.moveTo(-0.46 + 0.16 * k, 0); s.lineTo(0.46 - 0.16 * k, 0); s.lineTo(0.8 - 0.26 * k, 0.85); s.lineTo(-0.8 + 0.26 * k, 0.85); s.closePath(); const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); g.setIndex([...(g.index!.array)].reverse()); g.computeVertexNormals(); out.push(flat(g.translate(0, 0.04 + 0.01 * k, near), color)); }
  // The slot that the door sinks into.
  out.push(flat(new THREE.PlaneGeometry(w, 0.52).rotateX(-Math.PI / 2).translate(0, 0.055, SLOT + 0.1), 0x1d162c));
  // The crystal floats there, small and far away.
  out.push(bare(put(soft(new THREE.OctahedronGeometry(0.13, 0), [0xc8fbff, 0xf0ffff, 0xffffff]), [0, 0.5, near - 0.02], [0, 0.5, 0], [0.75, 1.35, 0.75])));
  return out;
}
/** What makes the door a friendly one: the smaller arch in the porch, ivy that hangs into it with glowing buds, and mushrooms that shine on both sides. */
function welcome(): { solid: Shape[]; glow: Shape[] } {
  const solid: Shape[] = [], glow: Shape[] = [], near = DOOR.z - 0.75, front = DOOR.z + 0.34, SHADE: Tones = [0x3a3a70, 0x5c6498, 0x8fa6cc];
  // The top of the sunken door, flush with the floor, so that people walk over stone and not over a pit.
  solid.push(hewn([0, 0.045, SLOT], [DOOR.wide * 2 - 0.04, 0.07, 0.24], 105, SHADE, [0, 0, 0], 0, MOSS, 0));
  for (const side of [-1, 1]) for (const [i, y] of [0.13, 0.36].entries()) solid.push(hewn([side * 0.6, y, near], [0.22, 0.24, 0.2], 110 + i * 2 + side, SHADE, [0, 0, 0], 0));
  for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI - Math.PI / 2; solid.push(hewn([Math.sin(a) * 0.6, 0.46 + Math.cos(a) * 0.6, near], [0.24, 0.24, 0.2], 120 + i, SHADE, [0, 0, -a], 0)); }
  for (const [i, [x, long]] of ([[-0.72, 0.62], [-0.5, 0.36], [-0.14, 0.24], [0.2, 0.34], [0.52, 0.46], [0.74, 0.74]] as const).entries()) {
    const top = DOOR.tall + Math.sqrt(Math.max(0, (DOOR.wide + 0.1) ** 2 - x * x)), z = front - 0.02, sway = 0.05 * (i % 2 ? 1 : -1);
    solid.push(soft(tube([[x, top, z - 0.06], [x + sway, top - long * 0.5, z + 0.03], [x, top - long, z]], () => 0.016, 12, 6), LEAF));
    for (let k = 0; k * 0.12 < long; k++) { const s = k % 2 ? 1 : -1; solid.push(put(soft(petal({ long: 0.17, wide: 0.13, bend: 0.4, tip: 1.2 }), i % 2 ? LEAF : [0x3f8c50, 0x66b35c, 0x9dd26e]), [x + sway * Math.sin(k * 0.12 / long * Math.PI), top - k * 0.12 - 0.02, z + 0.03], [0.5, 0, s * 2.1])); }
    glow.push(put(soft(turned([[0, 0.09], [0.035, 0.075], [0.05, 0.03], [0.062, -0.02], [0, 0]], 8, 12), [0x5cc6e2, SPIRIT, 0xecffff]), [x, top - long - 0.05, z + 0.02], [0, 0, 0]));
  }
  for (const [x, z, size] of [[-1.42, 0.86, 1.05], [-1.68, 1.02, 0.7], [-1.2, 1.04, 0.55], [1.12, 0.98, 0.95], [1.34, 1.12, 0.6]] as const) { const { stem, cap } = shroom(x, 0, DOOR.z + z, size); solid.push(stem); glow.push(cap); }
  const PINK: Tones = [0xc8648c, 0xf094b4, 0xffd0dc], WHITE: Tones = [0xb7b2d2, 0xf4f0f6, 0xffffff];
  for (const [i, a] of [-1.15, -0.95, -0.5, 0.62, 1.0, 1.2].entries()) { const r = DOOR.wide + 0.36; solid.push(...flower(Math.sin(a) * r, DOOR.tall + Math.cos(a) * r, front - 0.02, i % 2 ? WHITE : PINK, 0.1 + 0.02 * (i % 3))); }
  return { solid, glow };
}
export const outside = () => { const { solid, glow } = welcome(); return { solid: [...mound(), ...arch(), ...growing(), ...solid], glow: wayIn(), sign: [...glow, line(Array.from({ length: 14 }, (_, i) => { const a = i * 0.62, r = 0.03 + i * 0.0095; return [Math.sin(a) * r, DOOR.tall + DOOR.wide + 0.29 + Math.cos(a) * r] as const; }), 0.045, (x, y) => V(x, y, DOOR.z + 0.42))] }; };

// ---- inside ----
const { wide: WIDE, deep: DEEP, z: MIDDLE } = INSIDE;
/** How high the wall is this way around the room: cut away in front, where it would hide the room. 0 is toward the camera. */
export const wallHigh = (a: number) => { const back = (1 - Math.cos(a)) / 2; return 0.16 + 2.5 * THREE.MathUtils.smoothstep(back, 0.18, 0.72); };
const MOUTH_TURN = 0.36;
/** Around the ellipse of the floor, `out` tiles past its edge. */
const around = (a: number, out = 0) => V(Math.sin(a) * (WIDE + out), 0, MIDDLE + Math.cos(a) * (DEEP + out));
function wall(): Shape[] {
  // Up the inside, over the top and out into the dark.
  const rows = 26, sides = 150, at: number[] = [], index: number[] = [];
  for (let j = 0; j <= sides; j++) {
    const a = MOUTH_TURN + (TAU - 2 * MOUTH_TURN) * j / sides, h = wallHigh(a) * (1 + 0.16 * (noise(Math.sin(a) * 2.6 + 9, Math.cos(a) * 2.6, 961) - 0.5));
    for (let i = 0; i <= rows; i++) {
      const t = i / 18, y = i <= 18 ? h * t : h + 0.05 * Math.sin((i - 18) / 8 * Math.PI), lumps = 0.42 * (noise(Math.sin(a) * 4.5 + 3, Math.cos(a) * 4.5 + y * 1.5, 962) - 0.4) + 0.16 * (noise(Math.sin(a) * 12, Math.cos(a) * 12 + y * 4, 963) - 0.5);
      const own = i <= 18 ? -lumps * Math.min(1, h) * Math.sin(Math.PI * (0.15 + 0.8 * t)) - 0.3 * Math.max(0, t - 0.6) * Math.min(1, h / 2) : (i - 18) / 8 * 0.75 - 0.12 * Math.min(1, h / 2), p = around(a, own);
      at.push(p.x, y, p.z);
      if (i < rows && j < sides) { const k = j * (rows + 1) + i; index.push(k, k + 1, k + rows + 1, k + 1, k + rows + 2, k + rows + 1); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  // The inside faces the room.
  const n = g.getAttribute('normal'); if (V(0, 0, 0).fromBufferAttribute(n, 75 * (rows + 1) + 5).z < 0) { g.setIndex(index.reverse()); g.computeVertexNormals(); }
  return [bare(soft(g, ROCK, c => {
    const top = c.n.y > 0.55 && c.p.y > 0.1;
    if (top) tint(c, [0x241c30, 0x33283c, 0x463850]);
    else { const m = noise(c.p.x * 2.1 + 4, c.p.y * 2.1 + c.p.z * 2, 964); if (m > 0.6 && c.p.y < 1.6) tint(c, INNER_MOSS, clamp((m - 0.6) * 6) * 0.8); if (Math.sin(c.p.y * 7 + 2.2 * noise(c.p.x * 1.2, c.p.z * 1.2, 965)) > 0.82) toward(c, C(0x8a7fb0), 0.3); }
  }))];
}
function floor(): Shape[] {
  const disk = new THREE.CircleGeometry(1, 64); disk.rotateX(-Math.PI / 2); disk.scale(WIDE + 0.12, 1, DEEP + 0.12); disk.translate(0, 0.025, MIDDLE);
  const porch = new THREE.PlaneGeometry(MOUTH.wide * 2 + 0.3, 1.3); porch.rotateX(-Math.PI / 2); porch.translate(0, 0.024, MOUTH.z - 0.1);
  // Earth around it, so that no grass shows at the door.
  const earth = new THREE.CircleGeometry(5, 40).rotateX(-Math.PI / 2).translate(0, 0.012, 0);
  const out: Shape[] = [bare(soft(earth, [0x1a1526, 0x221b30, 0x2a2239])), bare(soft(disk, [0x2c2442, 0x43385c, 0x574a70])), bare(soft(porch, [0x2c2442, 0x43385c, 0x574a70]))];
  // Paving in rings around the machine, worn and with gaps.
  const pave = (r0: number, r1: number, many: number, seed: number) => { for (let i = 0; i < many; i++) {
    if (rnd(i, seed) < 0.09) continue;
    const from = (i + 0.04 + 0.05 * rnd(i, seed + 1)) / many * TAU, to = (i + 0.97) / many * TAU, r = (r0 + r1) / 2, mid = (from + to) / 2, x = CRYSTAL.x + Math.sin(mid) * r, z = CRYSTAL.z + Math.cos(mid) * r;
    if ((x / (WIDE - 0.1)) ** 2 + ((z - MIDDLE) / (DEEP - 0.12)) ** 2 > 0.94 && !(Math.abs(x) < 0.7 && z > 0)) continue;
    const corner = (k: number, round: number) => { const s = Math.floor(k) % 4, f = k - Math.floor(k), [a0, q0] = [[from, r0], [to, r0], [to, r1], [from, r1]][s]!, [a1, q1] = [[to, r0], [to, r1], [from, r1], [from, r0]][s]!, a = a0! + (a1! - a0!) * f, q = q0! + (q1! - q0!) * f, p = V(CRYSTAL.x + Math.sin(a) * q, 0, CRYSTAL.z + Math.cos(a) * q); return p.lerp(V(x, 0, z), round); };
    const high = 0.055 + 0.03 * rnd(i, seed + 3);
    out.push(soft(rings(5, 32, (t, a) => { const k = a / TAU * 4, bow = 0.05 * Math.abs(Math.cos(a * 2)) ** 6; const p = corner(k, t < 0.45 ? 0.02 + bow : t < 0.7 ? 0.05 + bow : 0.12 + (t - 0.7) / 0.3 * 0.88); p.y = 0.02 + (t < 0.45 ? t / 0.45 * high * 0.7 : high * (t < 0.7 ? 0.9 : 1)); return p; }), PAVING, c => { const m = noise(c.p.x * 3 + 8, c.p.z * 3, 966); if (m > 0.64) tint(c, INNER_MOSS, 0.75); else toward(c, C(0x9087ac), 0.3 * rnd(i, seed + 5)); }));
  } };
  pave(0.75, 1.22, 9, 81); pave(1.27, 1.78, 14, 84); pave(1.83, 2.36, 19, 87); pave(2.41, 2.95, 24, 90);
  return out;
}
/** Three old slabs in the back wall. What is cut into them shines: people and a great spirit building something together, feeding a lantern, and the lantern holding off a storm. */
function mural(): { solid: Shape[]; glow: Shape[] } {
  const solid: Shape[] = [], glow: Shape[] = [];
  const slab = (x: number, z: number, w: number, h: number, turn: number, seed: number, draw: (add: (points: readonly (readonly [number, number])[], wide?: number, closed?: boolean) => void) => void) => {
    const base = 0.3, m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z), on = (u: number, v: number) => V(u, base + v, 0.187).applyMatrix4(m);
    solid.push(hewn([x, base + h / 2, z], [w, h, 0.36], seed, SLAB, [0, turn, 0], 0.35, INNER_MOSS, 0), hewn([x + Math.sin(turn) * 0.1, 0.17, z + Math.cos(turn) * 0.1], [w + 0.16, 0.3, 0.5], seed + 5, PAVING, [0, turn, 0], 0.3, INNER_MOSS));
    draw((points, wide = 0.036, closed = false) => glow.push(line(points, wide, on, closed)));
  };
  type Add = (points: readonly (readonly [number, number])[], wide?: number, closed?: boolean) => void;
  const person = (add: Add, x: number, y: number, s: number, arm: number) => { add(circle(x, y + 0.36 * s, 0.07 * s), 0.03, true); add([[x - 0.1 * s, y], [x - 0.05 * s, y + 0.24 * s], [x + 0.05 * s, y + 0.24 * s], [x + 0.1 * s, y]], 0.03); add([[x, y + 0.2 * s], [x + arm * 0.12 * s, y + 0.24 * s], [x + arm * 0.22 * s, y + 0.34 * s]], 0.028); };
  const tower = (add: Add, x: number, y: number, s: number) => { add([[x - 0.13 * s, y], [x - 0.07 * s, y + 0.42 * s]]); add([[x + 0.13 * s, y], [x + 0.07 * s, y + 0.42 * s]]); add([[x, y + 0.42 * s], [x - 0.11 * s, y + 0.58 * s], [x, y + 0.78 * s], [x + 0.11 * s, y + 0.58 * s], [x, y + 0.42 * s]], 0.036); };
  slab(0, -2.32, 1.86, 2.02, 0, 101, add => {
    // The spirit, a big drop of light with two eyes, and its arms around all of them.
    add([[0, 1.88], [-0.1, 1.68], [-0.25, 1.46], [-0.27, 1.24], [-0.14, 1.08], [0, 1.04], [0.14, 1.08], [0.27, 1.24], [0.25, 1.46], [0.1, 1.68], [0, 1.88]], 0.045);
    add([[-0.1, 1.38], [-0.1, 1.28]], 0.05); add([[0.1, 1.38], [0.1, 1.28]], 0.05);
    for (const s of [-1, 1]) { add([[s * 0.27, 1.26], [s * 0.52, 1.22], [s * 0.7, 1.0], [s * 0.72, 0.76]], 0.04); add([[s * 0.42, 1.6], [s * 0.56, 1.7]], 0.032); add([[s * 0.44, 1.42], [s * 0.62, 1.44]], 0.032); }
    add([[0, 0.98], [0, 0.88]], 0.03); add(circle(0, 0.56, 0.2, 12), 0.036, true); add(circle(0, 0.56, 0.08, 8), 0.03, true);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add([[Math.sin(a) * 0.2, 0.56 + Math.cos(a) * 0.2], [Math.sin(a) * 0.28, 0.56 + Math.cos(a) * 0.28]], 0.036); }
    person(add, -0.5, 0.2, 1, 1); person(add, 0.5, 0.2, 1, -1); person(add, -0.73, 0.2, 0.7, 1); person(add, 0.73, 0.2, 0.7, -1); add([[-0.8, 0.14], [0, 0.12], [0.8, 0.14]], 0.028);
  });
  slab(-1.55, -1.98, 1.02, 1.62, 0.42, 131, add => { tower(add, 0.16, 0.24, 1.25); person(add, -0.26, 0.24, 1.05, 1); add([[0.02, 0.72], [-0.02, 0.78], [0.02, 0.84], [0.06, 0.78], [0.02, 0.72]], 0.03); for (const [x, y] of [[-0.08, 1.38], [0.16, 1.46], [0.4, 1.38]] as const) add([[0.16 + (x - 0.16) * 0.62, 1.24 + (y - 1.24) * 0.45], [x, y]], 0.032); add([[-0.4, 0.18], [0.4, 0.18]], 0.028); });
  slab(1.55, -1.98, 1.02, 1.62, -0.42, 161, add => { tower(add, -0.02, 0.24, 1.0); add(circle(-0.02, 0.24, 0.42, 9, -1.4, 1.4).map(([x, y]) => [x, y + 0.3] as const), 0.032); for (const [y, s] of [[1.36, 1], [1.2, 0.85]] as const) add(Array.from({ length: 9 }, (_, i) => [-0.4 * s + i * 0.1 * s, y + 0.05 * Math.sin(i * 1.9)] as const), 0.034); for (const [x, y] of [[-0.36, 0.98], [0.34, 1.02], [0.38, 0.6], [-0.4, 0.62]] as const) for (const a of [0, 1.05, 2.1]) add([[x - Math.sin(a) * 0.06, y - Math.cos(a) * 0.06], [x + Math.sin(a) * 0.06, y + Math.cos(a) * 0.06]], 0.024); add([[-0.4, 0.18], [0.4, 0.18]], 0.028); });
  return { solid, glow };
}
/** What moves of the machine, each around its own middle: the bronze rings, the big cog under them and the small one beside it, the crystal, and the splinters around that. */
interface Moving { rings: Shape[]; cogs: { shape: Shape; at: Three }[]; gem: Shape; shards: { shape: Shape; far: number; up: number }[] }
/** What the old people and the spirits built: a foot of stone and bronze that still turns, with a crystal afloat in its rings. */
function machine(): { solid: Shape[]; moving: Moving } {
  const { x, y, z } = CRYSTAL, on = (s: Shape, h = 0) => put(s, [x, h, z]);
  const cog = (r: number, teeth: number, thick: number) => soft(rings(5, teeth * 8, (t, a) => { const far = t < 0.25 ? t / 0.25 : t > 0.75 ? (1 - t) / 0.25 : 1, q = Math.cos(a * teeth), k = r * (1 + 0.13 * Math.max(-1, Math.min(1, q * 3))) * far; return V(-Math.cos(a) * k, (t - 0.5 < 0 ? -1 : 1) * thick * (t > 0.3 && t < 0.7 ? 0.8 : 1), Math.sin(a) * k); }), BRONZE, c => { if (noise(c.p.x * 5 + 3, c.p.z * 5, 971) > 0.6) toward(c, C(0x6aa892), 0.55); });
  const patina = (c: Corner) => { if (noise(c.p.x * 6 + 3, c.p.z * 6 + c.p.y * 5, 972) > 0.58) toward(c, C(0x5fa394), 0.6); };
  const solid = [
    on(soft(turned([[0, 0], [0.66, 0], [0.68, 0.1], [0.6, 0.18], [0.56, 0.2], [0, 0.2]], 14, 40), SLAB, c => { if (noise(c.p.x * 3, c.p.z * 3 + c.p.y * 3, 973) > 0.6) tint(c, INNER_MOSS); })),
    on(soft(turned([[0.3, 0.28], [0.32, 0.34], [0.23, 0.46], [0.2, 0.66], [0.26, 0.82], [0.4, 0.92], [0.42, 1.0], [0.34, 1.02], [0.2, 0.96], [0, 0.94]], 24, 32), SLAB)), on(soft(new THREE.TorusGeometry(0.235, 0.04, 8, 28).rotateX(Math.PI / 2), BRONZE, patina), 0.56), on(soft(new THREE.TorusGeometry(0.415, 0.04, 8, 32).rotateX(Math.PI / 2), BRONZE, patina), 0.97),
    put(soft(turned([[0, 0], [0.07, 0], [0.06, 0.32], [0, 0.34]], 6, 12), BRONZE), [x + 0.68, 0, z + 0.28]),
    // Pipes that run to the slabs.
    ...([[[-0.5, 0.1, -0.35], [-0.9, 0.1, -0.9], [-1.25, 0.12, -1.35], [-1.38, 0.3, -1.6]], [[0.5, 0.1, -0.4], [0.9, 0.1, -0.95], [1.25, 0.12, -1.35], [1.38, 0.3, -1.6]], [[0, 0.1, -0.85], [0, 0.1, -1.4], [0, 0.14, -1.95]]] as readonly Three[][]).map(p => soft(tube(p, () => 0.07, 18, 10), BRONZE, patina)),
    ...([[-0.9, 0.1, -0.9, 0.68], [0.9, 0.1, -0.95, -0.68], [0, 0.1, -1.35, 0]] as const).map(([px, py, pz, turn]) => put(soft(new THREE.TorusGeometry(0.075, 0.03, 7, 16), BRONZE), [px, py, pz], [0, turn, 0])),
  ];
  const gem = soft(turned([[0, -0.34], [0.2, -0.02], [0.2, 0.06], [0, 0.34]], 6, 6), [0x3fb4d8, 0x9af2ff, 0xf4ffff]);
  // The crystal's light is painted onto them where they stand, and then they come to their own middle.
  const free = (shape: Shape, [a, b, c]: Three, tilt: Three = [0, 0, 0]) => lit(put(shape, [a, b, c], tilt)).translate(-a, -b, -c), big: Three = [x, 0.26, z], small: Three = [x + 0.68, 0.32, z + 0.28];
  return { solid, moving: {
    rings: ([[0.56, 0.42, 0.25], [0.46, -0.75, -0.3]] as const).map(([r, tilt, turn]) => free(soft(new THREE.TorusGeometry(r, 0.032, 8, 48), BRONZE, patina), [x, y, z], [tilt, turn, 0])),
    cogs: [{ shape: free(cog(0.5, 14, 0.05), big), at: big }, { shape: free(cog(0.23, 9, 0.045), small), at: small }], gem,
    shards: ([[0.32, 0.32, 0.05], [0.29, 0.42, 0.04], [0.17, 0.52, 0.035], [0.26, -0.36, 0.03], [0.4, 0.08, 0.035]] as const).map(([far, up, r]) => ({ far, up, shape: soft(turned([[0, -r * 1.6], [r, 0], [0, r * 1.6]], 4, 6), [0x3fb4d8, 0x9af2ff, 0xf4ffff]) })),
  } };
}
/** What people left there, and what has grown since. */
function left(): { solid: Shape[]; glow: Shape[] } {
  const solid: Shape[] = [], glow: Shape[] = [];
  const jar = (x: number, z: number, s: number, tones: Tones, lean = 0) => solid.push(put(soft(turned([[0, 0], [0.16, 0.01], [0.27, 0.2], [0.24, 0.38], [0.12, 0.5], [0.13, 0.56], [0.17, 0.6], [0.09, 0.57], [0, 0.4]], 22, 26), tones, c => { if (c.p.y > 0.24 && c.p.y < 0.31) toward(c, C(0xf2cf88), 0.7); }), [x, 0.05, z], [0, 0.4, lean], s));
  jar(-2.35, -0.95, 0.95, CLAY); jar(-2.55, -0.45, 0.7, [0x4a4a78, 0x7a80b0, 0xb4bcdc]); jar(-2.08, -0.62, 0.55, CLAY, 0.0);
  // A shelf of rolled notes and tablets.
  solid.push(hewn([2.32, 0.62, -0.95], [0.95, 0.1, 0.42], 201, SLAB, [0, -0.95, 0], 0.2, INNER_MOSS), hewn([2.14, 0.3, -1.25], [0.14, 0.56, 0.32], 203, SLAB, [0, -0.95, 0], 0), hewn([2.5, 0.3, -0.68], [0.14, 0.56, 0.32], 205, SLAB, [0, -0.95, 0], 0));
  for (const [i, [x, y, z]] of ([[2.14, 0.74, -1.12], [2.24, 0.74, -1.0], [2.2, 0.86, -1.06]] as const).entries()) solid.push(put(soft(new THREE.CylinderGeometry(0.065, 0.065, 0.4, 14, 3).rotateX(Math.PI / 2), [0x9a7a5c, 0xe0c69a, 0xfdf0cc], c => { if (Math.abs(c.p.z) < 0.04) toward(c, C(0xb8434a), 0.85); }), [x, y, z], [0, 0.6 + 0.05 * i, 0]));
  solid.push(hewn([2.5, 0.86, -0.68], [0.34, 0.4, 0.07], 207, [0x4d4470, 0x7a709c, 0xaaa2c4], [-0.2, -0.95, 0], 0));
  // Fallen stones in the corners, crystals and glowing mushrooms between them.
  for (const [x, y, z, w, h, d, s] of [[-2.62, 0.16, 0.12, 0.3, 0.26, 0.28, 31], [2.62, 0.18, 0.0, 0.34, 0.28, 0.3, 34], [-1.95, 0.1, 0.72, 0.2, 0.15, 0.2, 37], [1.98, 0.12, 0.74, 0.26, 0.2, 0.22, 40], [2.2, 0.08, 0.42, 0.14, 0.1, 0.14, 43], [-2.35, 0.1, 0.46, 0.17, 0.13, 0.17, 46]] as const) solid.push(stone([x, y, z], [w, h, d], s, ROCK, 0.5, [0, 0, 0], 26, INNER_MOSS));
  const spike = (x: number, y: number, z: number, s: number, lean: number, turn: number) => glow.push(put(soft(turned([[0, 0], [0.5, 0.02], [0.62, 1.5], [0.36, 2.1], [0, 2.4]], 8, 6), [0x4a5cc0, 0x7f9cf0, 0xd0e4ff]), [x, y, z], [0, turn, lean], s));
  spike(-2.75, 0.2, -0.05, 0.16, 0.35, 0); spike(-2.6, 0.22, 0.05, 0.2, 0, 0.5); spike(-2.45, 0.15, 0.12, 0.12, -0.45, 0.2); spike(2.7, 0.24, -0.1, 0.18, -0.1, 0.4); spike(2.55, 0.22, 0.0, 0.13, 0.4, 0);
  for (const [x, z, s] of [[-1.72, 0.8, 0.6], [-1.58, 0.92, 0.42], [-2.12, 0.5, 0.5], [1.72, 0.86, 0.62], [2.3, 0.3, 0.55], [2.42, 0.2, 0.38], [-1.02, -1.75, 0.5], [0.98, -1.78, 0.6], [1.1, -1.66, 0.4]] as const) { const { stem, cap } = shroom(x, 0.05, z, s); solid.push(stem); glow.push(cap); }
  // Roots come through the ceiling's edge.
  for (const [a, h, r, sway] of [[2.35, 1.35, 0.06, 0.1], [2.5, 0.9, 0.04, -0.1], [2.62, 0.55, 0.03, 0.05], [3.9, 1.2, 0.055, -0.12], [3.75, 0.7, 0.035, 0.1], [4.35, 1.0, 0.045, 0.05], [1.95, 1.05, 0.05, 0.08], [3.42, 0.5, 0.03, 0.04], [2.86, 0.42, 0.028, 0]] as const) {
    const top = wallHigh(a), p = around(a, 0.3), q = around(a, -0.28), low = around(a + sway * 0.5, -0.3);
    solid.push(soft(tube([[p.x, top + 0.04, p.z], [q.x, top + 0.02, q.z], [low.x, top - h * 0.5, low.z], [q.x + sway, top - h, q.z + 0.05]], t => r * (1 - 0.75 * t), 14, 8), [0x3a2838, 0x64465a, 0x92707e]));
  }
  return { solid, glow };
}
/** The bands of light that whirl up around the crystal, from the floor to over it: wide below, and close together at the top. Around its middle, from the ground. */
export function whirl(): Shape {
  const at: number[] = [], index: number[] = [], many = 60;
  for (const [k, reach, wide] of [[0, 1, 0.2], [1, 0.86, 0.13], [2, 1.08, 0.17], [3, 0.72, 0.09]] as const) for (let i = 0; i <= many; i++) {
    const t = i / many, a = k * TAU / 4 + t * TAU * 1.25, r = reach * (0.2 + 0.95 * (1 - t) ** 1.3), y = 0.12 + 2.35 * t, half = wide * Math.sin(Math.PI * t) ** 0.8 / 2, n = at.length / 3;
    at.push(Math.sin(a) * r, y - half, Math.cos(a) * r, Math.sin(a) * r, y + half, Math.cos(a) * r);
    if (i < many) index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  return g;
}
export function inside(): { solid: Shape[]; glow: Shape[]; ground: Shape[]; moving: Moving } {
  const old = mural(), stands = machine(), rest = left();
  return { ground: [...wall(), ...floor()].map(lit), solid: [old, stands, rest].flatMap(p => p.solid).map(lit), glow: [...old.glow, ...rest.glow], moving: stands.moving };
}

// The hollow logs that people look into: an old trunk that fell, with the bark of the oaks, a broken end and moss. There are three, so that they aren't all alike.
// finds.ts draws them. All sizes are in tiles, and each lies along z with its open end toward +z before it is turned.
import * as THREE from 'three';
import { chance, noise } from '../../../rules/forest';
import { clamp } from '../../../rules/numbers';
import type { Spot } from '../../../rules/spots';
import { BARK } from '../forest/bark';
import { STYLE } from '../forest/style';
import { custom, marks, SOLID, STEPS } from '../ink';
import { bare, fine, join, put, trimmed } from '../shapes';
import { petal, rings, soft, toward, tube, turned, type Tones } from '../soft';

type Shape = THREE.BufferGeometry;
type At = readonly [number, number, number];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = Math.PI / 2;
const { smoothstep } = THREE.MathUtils;
const LEAF: Tones = [0x2f7446, 0x4a9a54, 0x7cba62], FERN: Tones = [0x1f5648, 0x2f7a4e, 0x5fa456], GOLD: Tones = [0xb87a28, 0xe8ae48, 0xfadb8c], CUP: Tones = [0x5a3a2c, 0x8a5d42, 0xb08562], BERRY: Tones = [0x9c3563, 0xd05c8c, 0xee9bb4], DRY: Tones = [0x8a5a24, 0xcf9140, 0xeec06c], WOOD: Tones = [0x60423c, 0x906548, 0xa67a56];
const GRASS: readonly Tones[] = [[0x3f8a4e, 0x4c9854, 0x62aa56], [0x4c9854, 0x62aa56, 0x78b954], [0x3a8451, 0x4c9854, 0x5ca655]];
/** What a corner is made of, for the paint below. Anything else, such as a leaf, has the light of every solid thing. */
const PLAIN = 0, OUTSIDE = 1, BROKEN = 2, INSIDE = 3, SPLIT = 4, MOSS = 5;

interface Log {
  readonly long: number; readonly wide: number; /** Which way its open end points: 0 is toward +z, and 0.73 toward the camera. */ readonly turn: number; /** How far its middle lies to one side. */ readonly bend: number;
  /** How far the upper side is broken away at the open end. */ readonly gone: number;
  /** How much wider its foot is, where its roots were. */ readonly foot: number;
  /** Broken branches: how far along, which way around, how long and how thick. */ readonly stubs: readonly (readonly [t: number, a: number, long: number, wide: number])[];
  readonly ferns: readonly (readonly [x: number, z: number, size: number])[];
  /** Shelves of fungus on the bark, and small mushrooms: how far along, which way around and how wide. */ readonly shelves: readonly (readonly [t: number, a: number, wide: number])[]; readonly caps: readonly (readonly [t: number, a: number, size: number])[];
  readonly cushions: readonly (readonly [t: number, a: number, size: number])[]; readonly seed: number;
}
export const LOGS: readonly Log[] = [
  { long: 2.05, wide: 0.47, turn: 1.5, bend: 0.12, gone: 0.1, foot: 0.12, stubs: [[0.42, 1.15, 0.34, 0.12]], ferns: [[-0.52, 0.12, 1], [0.6, -0.5, 0.85]], shelves: [[0.36, 2.72, 0.17], [0.45, 2.9, 0.21], [0.54, 2.66, 0.14]], caps: [], cushions: [[0.22, 1.7, 1], [0.62, 1.35, 0.8], [0.7, 1.9, 0.6]], seed: 3 },
  { long: 1.95, wide: 0.49, turn: 0.1, bend: -0.16, gone: 0.16, foot: 0.5, stubs: [[0.62, 2.2, 0.2, 0.1]], ferns: [[0.62, 0.05, 1]], shelves: [], caps: [[0.5, 1.0, 1], [0.56, 0.78, 0.75], [0.45, 0.72, 0.6]], cushions: [[0.4, 1.5, 0.9], [0.66, 1.7, 0.7]], seed: 11 },
  { long: 2.1, wide: 0.5, turn: 1.02, bend: 0.08, gone: 0.62, foot: 0.06, stubs: [], ferns: [[-0.6, -0.3, 0.95]], shelves: [[0.3, 0.25, 0.16], [0.38, 0.42, 0.12]], caps: [[0.34, 2.3, 0.8], [0.28, 2.05, 0.6]], cushions: [[0.18, 1.4, 1], [0.36, 1.8, 0.7]], seed: 23 },
];
/** Always the same one in the same place. */
export const logAt = ({ x, z }: Spot) => Math.floor(chance(Math.round(x * 100), Math.round(z * 100), 983) * LOGS.length);
/** What it covers on the ground, so that grass grows right up to it. */
export const logCovers = (at: Spot): { x: number; z: number; r: number }[] => {
  const { long, wide, turn } = LOGS[logAt(at)]!;
  return [-0.38, -0.13, 0.13, 0.38, 0.62].map(t => ({ x: at.x + Math.sin(turn) * t * long, z: at.z + Math.cos(turn) * t * long, r: t > 0.5 ? 0.2 : wide * 0.72 }));
};

const made = (shape: Shape, tones: Tones, kind: number, of: (l: THREE.Vector3) => At): Shape => {
  const l = shape.getAttribute('aLocal').clone(), list = new Float32Array(l.count * 4), v = V(0, 0, 0);
  for (let i = 0; i < l.count; i++) { const [x, y, z] = of(v.fromBufferAttribute(l as THREE.BufferAttribute, i)); list.set([x, y, z, kind], i * 4); }
  const done = soft(shape, tones);
  done.setAttribute('aWood', new THREE.BufferAttribute(list, 4));
  return done;
};
/** Seen from within. */
const inward = (shape: Shape): Shape => {
  const list = shape.index!, n = shape.getAttribute('normal');
  for (let i = 0; i < list.count; i += 3) { const a = list.getX(i); list.setX(i, list.getX(i + 1)); list.setX(i + 1, a); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return shape;
};
const same = ({ x, y, z }: THREE.Vector3): At => [x, y, z];

/** One log. open: somebody took out what was in it. */
export function hollowLog(which: number, open: boolean): Shape {
  const { long, wide, turn, bend, gone, foot, stubs, ferns, shelves, caps, cushions, seed } = LOGS[which]!, parts: Shape[] = [];
  const own = (i: number, s: number) => noise(i * 7.31 + s * 3.7 + seed, s * 11.13 + i * 1.7, 985);
  const LOW = wide * 0.74; // how high its middle lies, so that it has sunk into the ground a little
  const middle = (z: number) => { const t = z / long + 0.5; return V(bend * Math.sin(t * Math.PI), LOW + 0.035 * Math.sin(t * 5 + seed), 0); };
  // Wider at its foot, with a waist, lumps, and folds that wind around it a little.
  const thick = (z: number, a: number) => {
    const t = clamp(z / long + 0.5), low = (1 - t) ** 3, folds = 0.04 * Math.cos(a * 9 + z * 0.9 + seed) + 0.022 * Math.cos(a * 14 - z * 1.4);
    return wide * (1 + foot * low * (0.55 + 0.45 * Math.cos(a * 5 + seed)) - 0.07 * Math.sin(t * Math.PI) + 0.24 * (noise(Math.cos(a) * 1.5 + seed, Math.sin(a) * 1.5 + z * 1.5, 981) - 0.5) + folds);
  };
  const on = (z: number, a: number, k = 1, out = 0) => { const c = middle(z), r = thick(z, a) * k + out; return V(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, z); };
  // Where the wood ends: in splinters, further back above, and the bark a little before that.
  const SIDES = 72;
  const teeth = Array.from({ length: SIDES }, (_, i) => { const n = Math.floor(i / 4), k = (i % 4) / 4; return (0.03 + 0.13 * own(n, 1) ** 2) * (k < 0.5 ? k * 2 : 2 - k * 2); });
  const rim = (a: number) => { const top = smoothstep(Math.sin(a + 0.25 * Math.sin(a * 3 + seed)), gone > 0.4 ? -0.1 : -0.2, gone > 0.4 ? 0.55 : 1); return long / 2 - 0.06 - gone * top + 0.14 * (noise(Math.cos(a) * 1.8 + seed, Math.sin(a) * 1.8, 986) - 0.5) + teeth[((Math.round(a / TAU * SIDES) % SIDES) + SIDES) % SIDES]!; };
  const edge = (a: number) => rim(a) - 0.05 - 0.13 * noise(Math.cos(a) * 3.2 + seed, Math.sin(a) * 3.2, 987);
  /** The ground never shows in it. */
  const dry = (p: THREE.Vector3) => { p.y = Math.max(p.y, 0.05); return p; };
  const round = (l: THREE.Vector3): At => [Math.cos(l.y), Math.sin(l.y), l.x];

  const back = -long / 2;
  parts.push(made(rings(15, SIDES, (t, a) => { if (t < 0.06) { const k = t / 0.06; return on(back + 0.07 * (1 - k) + 0.06 * (own(Math.round(a / TAU * SIDES), 2) - 0.5) * k, a, k * 0.94); } const z = back + (edge(a) - back) * (t - 0.06) / 0.94; return on(z, a, t > 0.99 ? 0.985 : 1); }, (t, a) => V(back + (edge(a) - back) * t, a, 0)), WOOD, OUTSIDE, round));
  parts.push(made(rings(3, SIDES, (t, a) => on(edge(a) - 0.03 + (rim(a) - edge(a) + 0.03) * t, a, 0.95 - 0.02 * t), (t, a) => V(edge(a) + (rim(a) - edge(a)) * t, a, 0)), [0x8f5c40, 0xc98d5a, 0xe3b27c], SPLIT, round));
  const HOLE = 0.74, hole = (a: number) => HOLE + 0.09 * (noise(Math.cos(a) * 2 + seed, Math.sin(a) * 2, 988) - 0.5);
  parts.push(bare(made(rings(3, SIDES, (t, a) => { const p = on(rim(a) - 0.05 * t * t, a, 0.93 + (hole(a) - 0.93) * t); return t > 0.9 ? dry(p) : p; }, (t, a) => V(t, a, 0)), [0x8f5c40, 0xdba468, 0xf0cd98], BROKEN, l => [l.x, l.y, 0])));
  const deep = long * 0.62;
  parts.push(bare(made(inward(rings(7, SIDES, (t, a) => { const z = rim(a) - 0.05 - (rim(a) - (long / 2 - deep)) * Math.min(1, t / 0.85); return dry(on(z, a, hole(a) * (t > 0.85 ? (1 - t) / 0.15 : 1))); }, (t, a) => V(t * deep, a, 0))), [0x2e2029, 0x5a3a38, 0x85573f], INSIDE, round)));

  // A broken branch: bark along it, and splintered wood at its end.
  for (const [k, [t, a, reach, w]] of stubs.entries()) {
    const from = on(back + t * long, a, 0.8), way = V(Math.cos(a), Math.sin(a), 0.35).normalize(), end = from.clone().addScaledVector(way, reach + 0.1), side = V(-way.z, 0, way.x).normalize(), over = way.clone().cross(side);
    const ring = (u: number, b: number, share: number) => { const tooth = u >= 1 ? 0.05 * own(Math.round(b * 3), 5 + k) : 0; return from.clone().lerp(end, u).addScaledVector(way, tooth).addScaledVector(side, Math.cos(b) * share).addScaledVector(over, Math.sin(b) * share); };
    const width = (u: number) => w * (1 + 0.9 * (1 - u) ** 3 - 0.18 * u);
    parts.push(made(rings(8, 18, (u, b) => ring(u, b, width(u) * (1 + 0.07 * Math.cos(b * 5)))), WOOD, OUTSIDE, () => [0, 0, 0]));
    const wood = parts.at(-1)!.getAttribute('aWood'); for (let i = 0; i < wood.count; i++) { const b = (i % 18) / 18 * TAU, u = 2 + Math.floor(i / 18) / 8 * reach; wood.setXYZ(i, Math.cos(b) * u, Math.sin(b) * u, 0); }
    parts.push(bare(made(rings(3, 18, (u, b) => ring(1, b, width(1) * (1 - u)).addScaledVector(way, -0.04 * u), (u, b) => V(1 - u, b, 0)), [0x8f5c40, 0xdba468, 0xf0cd98], BROKEN, l => [l.x * 0.6, l.y, 0])));
  }
  for (const [t, a, size] of cushions) {
    const at = on(back + t * long, a, 0.97);
    parts.push(made(put(rings(8, 18, (u, b) => { const s = Math.sin(u * Math.PI), k = 1 + 0.16 * Math.sin(b * 3 + seed) + 0.09 * Math.sin(b * 7); return V(-Math.cos(b) * s * 0.17 * k, -Math.cos(u * Math.PI) * 0.065, Math.sin(b) * s * 0.23 * k); }), [at.x, at.y, at.z], [0, own(t * 9, 7), a - UP], size), [0x3f6b3c, 0x6d9440, 0x9dbb52], MOSS, same));
  }

  const plain: Shape[] = [];
  for (const [t, a, w] of shelves) {
    const at = on(back + t * long, a, 0.95), shelf = turned([[0, 0.05], [0.5, 0.05], [0.9, 0.02], [1, -0.015], [0.8, -0.05], [0, -0.07]], 8, 18).scale(w, w * 1.25, w * 1.15);
    plain.push(put(soft(shelf, [0x9a5a3a, 0xdc9a5e, 0xf4cf98], c => { const q = Math.hypot(c.p.x, c.p.z / 1.15) / w; if (c.n.y < -0.1) toward(c, new THREE.Color(0xf6e3c0), 0.55); else if (q > 0.82) toward(c, new THREE.Color(0xfdeed0), 0.8); else if (q > 0.5 && q < 0.64) toward(c, new THREE.Color(0xa8603a), 0.5); }), [at.x + Math.cos(a) * w * 0.25, at.y, at.z], [0.05, 0, Math.cos(a) * -0.12]));
  }
  for (const [i, [t, a, size]] of caps.entries()) {
    const at = on(back + t * long, a, 0.96), tall = 0.25 * size, lean = 0.3 * Math.cos(a);
    plain.push(fine(soft(tube([[at.x, at.y - 0.03, at.z], [at.x + lean * 0.12, at.y + tall * 0.5, at.z + 0.01], [at.x + lean * 0.16, at.y + tall, at.z + 0.01]], () => 0.03 * size, 5, 7), [0xb09a80, 0xe6d6b8, 0xfaf0da])));
    plain.push(put(soft(turned([[0, 0.075], [0.055, 0.066], [0.1, 0.032], [0.122, -0.01], [0.1, -0.012], [0, 0.012]], 8, 14), [0xa8482f, 0xe07a45, 0xf8b273], c => { if (c.n.y < 0) toward(c, new THREE.Color(0xf6e3c0), 0.8); else if (c.p.y < 0.005) toward(c, new THREE.Color(0xfdeed0), 0.6); }), [at.x + lean * 0.16, at.y + tall - 0.01, at.z + 0.01], [0.1, i, -lean * 0.5], size * 1.15));
  }
  for (const [n, [x, z, size]] of ferns.entries()) for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + own(i, 20 + n), reach = (0.42 + 0.14 * own(i, 22 + n)) * size, tilt = 0.55 + 0.35 * own(i, 24 + n), stem = (u: number) => V(Math.sin(a) * reach * u, reach * (tilt * 1.5 * u - 1.25 * u * u) + 0.02, Math.cos(a) * reach * u);
    for (let j = 1; j <= 7; j++) for (const s of j < 7 ? [-1, 1] : [0]) {
      const u = j / 7.4, at = stem(u), leaf = petal({ long: (0.18 * Math.sin(Math.PI * (0.2 + 0.72 * u)) + 0.03) * size, wide: 0.085 * size, thick: 0.004, tip: 1.6, belly: 0.35, rows: 3, sides: 3 });
      plain.push(fine(put(soft(leaf, FERN, c => toward(c, new THREE.Color(FERN[s > 0 ? 2 : 0]), 0.28)), [x + at.x, at.y, z + at.z], [UP - 0.12 + u * 0.5, a + s * 1.05, 0]), 0.3));
    }
  }
  // Grass closes around its foot, lower where it is open.
  for (let i = 0; i < 300; i++) {
    // In tufts of six, and between them short ones side by side, so that no bark shows below as if it stood on legs.
    const short = i >= 204, tuft = Math.floor(i / 6), k = i % 6, s = tuft % 2 ? 1 : -1, z = back + 0.03 + (long - 0.13) * (short ? (Math.floor((i - 204) / 12) * 6 + k + 0.5) / 48 : (tuft * 0.309 + 0.04 * own(tuft, 30)) % 1) + (short ? 0.02 : 0.09) * (own(i, 35) - 0.5), front = z > long * 0.34, at = on(z, s > 0 ? -0.42 : Math.PI + 0.42), reach = (short ? 0.15 + 0.12 * own(i, 31) : 0.2 + 0.3 * own(tuft, 36) + 0.12 * own(i, 31)) * (front ? 0.75 : 1);
    const blade = bare(soft(petal({ long: reach, wide: short ? 0.085 : 0.06, thick: 0.004, bend: 0.2 + 0.7 * own(i, 32), tip: 2, belly: 0.2, rows: 2, sides: 3 }), GRASS[(tuft + (k > 3 ? 1 : 0)) % 3]!));
    // It is lit as the ground is.
    const n = blade.getAttribute('normal'); for (let q = 0; q < n.count; q++) n.setXYZ(q, 0, 1, 0);
    plain.push(put(blade, [at.x + s * (0.02 + 0.08 * own(i, 33)), 0, z], [0, s * (UP * 0.9 + (short ? 0 : (k - 2.5) * 0.42)), 0]));
  }
  if (!open) {
    // Something stuffed it with leaves, and an acorn and berries look out.
    const z = long / 2 - gone * 0.35 - 0.16, at = (x: number, y: number, out = 0): At => [middle(z).x + x, LOW + y, z + out];
    for (const [i, [x, y, roll]] of ([[-0.2, -0.13, 1.9], [0.2, -0.14, -1.7], [0, 0.02, 0.4], [-0.15, 0.08, 0.9], [0.17, 0.05, -0.8], [0.02, -0.2, 3]] as const).entries()) plain.push(put(soft(petal({ long: 0.31, wide: 0.2, bend: 0.4, cup: 0.1 }), i % 2 ? LEAF : DRY), at(x, y, 0.02), [0.5, 0, roll]));
    plain.push(put(soft(turned([[0, -0.13], [0.09, -0.07], [0.1, 0.03], [0, 0.07]]), GOLD), at(0.06, -0.08, 0.17), [-0.75, 0.3, 0.45], 1.35), put(soft(turned([[0, 0.12], [0.1, 0.08], [0.125, 0.02], [0.02, 0.01]]), CUP), at(0.06, -0.08, 0.17), [-0.75, 0.3, 0.45], 1.35));
    for (const [x, y] of [[-0.14, -0.12], [-0.21, -0.04], [-0.1, -0.02]] as const) plain.push(put(soft(new THREE.SphereGeometry(0.07, 12, 9), BERRY), at(x, y, 0.16)));
  }
  for (const s of plain) s.setAttribute('aWood', new THREE.BufferAttribute(new Float32Array(s.getAttribute('position').count * 4), 4));
  return put(trimmed(join([...parts, ...plain])), [0, 0, 0], [0, turn, 0]);
}

const color = (c: number) => new THREE.Color(c);
/** The oaks' bark, broken wood with its rings, the dark inside, and moss, each with the shadows of the trees on it. */
export const logPaint = custom(/* glsl */`in vec3 color, aDeep, aPale; in vec4 aWood; out vec3 vColor, vDeep, vPale, vNormal, vAt, vOwn; out float vSun; out vec4 vWood; flat out float vTree;
void main() { mat4 place = PLACE; vColor = color; vDeep = aDeep; vPale = aPale; vNormal = mat3(place)*normal; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vOwn = position; vSun = sunAt(place[3].xz); vWood = aWood; vTree = fract(sin(dot(floor(mod(place[3].xz, 289.)*8.), vec2(12.9898, 78.233)))*43758.5453); gl_Position = projectionMatrix*viewMatrix*w; }`,
/* glsl */`${STEPS} in vec3 vOwn; in vec4 vWood; flat in float vTree;
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
${BARK.replace('uniform vec3 uToSun, ', 'uniform vec3 ')}
uniform vec3 uMoss[4], uSoil;
/** Moss in clumps, each lit from one side. t: how much of the light reaches it. */
vec3 mossy(vec2 p, float t) { vec2 q = p*10., i = floor(q); float near = 9., one = 0.; vec2 to = vec2(0.);
  for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 c = i + vec2(x, y); vec2 d = q - c - .5 - .5*(vec2(hash(c), hash(c + 31.)) - .5); float r = dot(d, d); if (r < near) { near = r; one = hash(c + 7.); to = d; } }
  float l = t*1.15 - .1 + (one - .5)*.45 - dot(to, vec2(.35, .35)); vec3 c = mix(mix(uMoss[0], uMoss[1], edge(l + .1)), uMoss[2], edge(l - .42)); return mix(c, uMoss[3], edge(l - .95)*.7); }
void main() { vec3 n = normalize(vNormal); int kind = int(vWood.w + .5); vec3 c;
  if (kind == ${PLAIN}) { o = vec4(screen(inMist(stepped(n), mistOn(vAt))), 1.); return; }
  float sun = sunAt(vAt.xz - uToSun.xz/uToSun.y*vAt.y), l = dot(n, uToSun) - .8*(1. - sun), low = vAt.y;
  if (kind == ${OUTSIDE} || kind == ${MOSS}) {
    vec2 flat2 = vOwn.xz + vOwn.y*vec2(.45, -.3); float m = kind == ${MOSS} ? 1. : (n.y - .8)*1.7 + (ns(flat2*2.1 + vTree*40.) - .5)*2.5 + (ns(flat2*12.) - .5)*.45;
    c = bark(n - uToSun*.8*(1. - sun), vWood.xy, vWood.z*1.15, vTree, 0.);
    // The deepest cracks of the old bark, which run along it and stop and start, each with a lit edge beside it.
    float u = atan(vWood.y, vWood.x)/6.28318, far = length(vWood.xy) > 1.5 ? length(vWood.xy) : vWood.z, bent = (pn(vec2(u*6., far*1.6 + vTree*30.), 6.) - .5)*1.6, line = fract(u*15. + bent) - .5, gap = pn(vec2(floor(u*15. + bent), far*2.6 + 9.), 15.), wide = .15*smoothstep(.34, .62, gap);
    c = mix(c, uTrunk[4]*(.75 + .3*sun), .5*edge(wide*.6 - abs(line - wide*1.5))*step(.02, wide)*edge(l)); c = mix(c, uTrunk[5]*.72, .85*edge(wide - abs(line))*step(.02, wide));
    c = mix(c, uTrunk[5], .5*edge(m + .13)); c = mix(c, mossy(flat2, l + .25*min(m, 1.)), edge(m));
    // Soil clings to its lowest part.
  } else if (kind == ${INSIDE}) {
    float d = vWood.z + (ns(vec2(atan(vWood.y, vWood.x)*5., vWood.z*2.)) - .5)*.22, g = ns(vec2(atan(vWood.y, vWood.x)*12., vWood.z*2.5));
    c = mix(mix(mix(vPale, vColor, edge(d - .2)), mix(vColor, vDeep, .6), edge(d - .46)), vDeep*.8, edge(d - .8)); c *= 1. - .25*edge(g - .6);
  } else {
    float t = kind == ${BROKEN} ? vWood.x : 0., a = kind == ${BROKEN} ? vWood.y : atan(vWood.y, vWood.x), wave = kind == ${BROKEN} ? t*4.5 + ns(vec2(a*3., t*2.))*1.1 : ns(vec2(a*16., vWood.z*3.))*3.;
    c = mix(vDeep, mix(vColor, vPale, edge(l - .45)), edge(l + .12)*.75 + .25); c *= 1. - .24*edge(abs(fract(wave) - .5) - .32); c *= 1. - .35*edge(ns(vec2(a*9., t*1.5 + 4.)) - .74);
  }
  if (kind != ${INSIDE}) { float dusty = low + (ns(vOwn.xz*7.) - .5)*.13; c = mix(c, uSoil, .55*edge(.12 - dusty) + .25*edge(.2 - dusty)); }
  o = vec4(screen(inMist(inLight(c, lightOn(vAt)), mistOn(vAt))), 1.); }`,
{ uTrunk: { value: STYLE.trunk.map(color) }, uDusk: { value: STYLE.hollow.trunk.map(color) }, uBark: { value: STYLE.barkTints.map(a => V(...(a as [number, number, number]))) }, uMoss: { value: [0x3a5f3c, 0x587f3d, 0x7d9c42, 0xa3b853].map(color) }, uSoil: { value: color(0x4a3a30) } }, marks(SOLID));

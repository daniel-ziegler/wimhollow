// The Seamantis: an orchid mantis who sews. Petals for a skirt, a pincushion for a hat, and one big pair of scissors for both arms. In tiles, looking along +z.
import * as THREE from 'three';
import { slump, type Crown } from './boss-stunned';
import type { BladeEnd } from './blade-trail';
import type { Core } from './cores';
import { CHASE, SWINGS } from '../../../rules/features/bosses/alike';
import { BOSS } from '../../../rules/features/bosses';
import { LARGE, MANTIS, mantisLies, THROW } from '../../../rules/features/bosses/seamantis';
import { CLOCK, DOLLS, FEAST, GREAT, numsOf, TIDES, TURNS } from '../../../rules/features/bosses/last';
import { even, eye, MARK, spot } from '../face';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import { petal as leafOf } from '../soft';
import { bar, blob, BossFigure, over, Springy, stroke, tube, v, type P } from './boss-figure';

const { golds, corals, woods } = COLORS;
const CREAM = 0xf8e6d6, SHADED = 0xeecfc4, PALE = 0xf4c6d2, PINK = 0xe898b6, DEEP = 0xd3759d, STEEL = 0xdfe3ee, STEEL_DARK = 0xb4bccf, TAPE = 0xf2cc55, THREAD = 0xd9383d;

// ---- Head: wide on top and down to a small chin ----
const TALL = 0.42, DEEP_ = 0.36, wideAt = (y: number) => 0.2 + 0.3 * THREE.MathUtils.smoothstep(y / TALL, -1, 0.75);
/** On the front of the head: x and y from its middle. */
function onHead(x: number, y: number, out: number, parts: THREE.BufferGeometry[], roll = 0) {
  const z = (a: number, b: number) => Math.sqrt(Math.max(0.01, 1 - (a / wideAt(b)) ** 2 - (b / TALL) ** 2)) * DEEP_, e = 0.02, n = new THREE.Vector3((z(x - e, y) - z(x + e, y)) / e / 2, (z(x, y - e) - z(x, y + e)) / e / 2, 1).normalize();
  return parts.map(p => put(put(p, [0, 0, 0], [0, 0, roll]), [x + n.x * out, y + n.y * out, z(x, y) + n.z * out], [-Math.asin(n.y), Math.atan2(n.x, n.z), 0]));
}
function skull() {
  const s = new THREE.SphereGeometry(1, 32, 24), p = s.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) * TALL; p.setXYZ(i, p.getX(i) * wideAt(y), y, p.getZ(i) * DEEP_); }
  s.computeVertexNormals();
  return s;
}
const head = () => join([
  even(part(skull(), CREAM)),
  ...[-1, 1].flatMap(s => [
    // The tips of the head beside the eyes, and the feelers.
    put(part(new THREE.ConeGeometry(0.17, 0.52, 14).scale(1, 1, 0.6), PALE), [s * 0.47, 0.3, -0.05], [-0.15, 0, s * -0.75]),
    tube([[s * 0.17, 0.36, 0.05], [s * 0.3, 0.72, 0.1], [s * 0.62, 0.98, 0.02], [s * 0.98, 0.9, -0.12], [s * 1.12, 0.66, -0.2]], t => 0.03 + 0.035 * Math.sin(Math.PI * t) * (t > 0.3 ? 1 : 0.6), PINK, 26, 8),
    ...onHead(s * 0.245, 0.06, -0.01, eye(0.2, 0.265), s * -0.42), ...onHead(s * 0.17, -0.19, 0.002, [spot(PINK, [0, 0, 0], [0.055, 0.035, 0.012])]),
  ]),
  stroke([[-0.05, -0.25, 0.285], [-0.025, -0.268, 0.288], [0, -0.273, 0.288], [0.025, -0.268, 0.288], [0.05, -0.25, 0.285]], 0.0095, MARK),
  // The pincushion
  ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return blob([Math.sin(a) * 0.15, 0.5, -0.03 + Math.cos(a) * 0.15], [0.135, 0.15, 0.135], corals[2]); }), blob([0, 0.58, -0.03], [0.14, 0.1, 0.14], corals[2]),
  ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * Math.PI * 2; return blob([Math.sin(a) * 0.255, 0.385, -0.03 + Math.cos(a) * 0.24], [0.06, 0.05, 0.06], 0xfff3e2); }),
  ...([[-0.1, 0.05, -0.22, golds[1]], [0.05, -0.02, 0.05, 0xfff3e2], [0.14, 0.02, 0.4, 0x92a4dc]] as const).flatMap(([x, z, lean, color]) => { const top: P = [x + Math.sin(lean) * 0.36, 0.6 + Math.cos(lean) * 0.36, z]; return [bar([x, 0.58, z], top, 0.014, 0.014, STEEL_DARK, 6), blob(top, [0.065, 0.065, 0.065], color)]; }),
]);

const plain = (shape: THREE.BufferGeometry) => shape.deleteAttribute('aLocal');
/** A petal that hangs from `at`: along +y in its own shape, then laid back and to its side. */
const sheet = (at: P, long: number, wide: number, back: number, side: number, color: number, bend = 0.25, cup = 0.22) =>
  part(plain(leafOf({ long, wide: wide * 2, thick: 0.05, bend, cup, tip: 1.2, belly: 0.62, rows: 12, sides: 10 })).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-back, 0, 0))).applyQuaternion(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), side)), color, ...at);
/** The skirt behind her: three layers of petals, the lowest the longest. It opens like a fan, so that it shows from the front too. */
const skirt = () => join([
  blob([0, 0, -0.6], [0.55, 0.5, 0.85], PINK, [-0.15, 0, 0]),
  ...[-1, -0.5, 0, 0.5, 1].map(k => sheet([k * 0.3, -0.12, -0.35], 1.9 - Math.abs(k) * 0.2, 0.52, 1.9, k * 1.12, k === 0 || Math.abs(k) === 1 ? CREAM : SHADED)),
  ...[-0.85, -0.28, 0.28, 0.85].map((k, i) => sheet([k * 0.34, 0.1, -0.3], 1.7 - Math.abs(k) * 0.12, 0.52, 1.55, k * 1.2, i % 3 ? PINK : PALE)),
  ...[-0.8, 0, 0.8].map(k => sheet([k * 0.26, 0.28, -0.24], 1.4 - Math.abs(k) * 0.1, 0.5, 1.18, k * 1.15, k ? PALE : DEEP)),
]);
/** One of the wings that she keeps under her petals, spread out along +y. */
const wing = (long: number, wide: number, color: number, inner: number) => join([sheet([0, 0, 0], long, wide, 0, 0, color, 0.18, 0.12), sheet([0, 0.05, 0.05], long * 0.72, wide * 0.55, 0, 0, inner, 0.18, 0.12)]);
const torso = () => join([
  bar([0, -0.05, 0], [0, 0.5, 0.12], 0.25, 0.16, PALE, 18), bar([0, 0.48, 0.115], [0, 1.02, 0.2], 0.15, 0.245, CREAM, 18), blob([0, 1.02, 0.2], [0.27, 0.16, 0.22], CREAM), bar([0, 1.1, 0.2], [0, 1.4, 0.25], 0.095, 0.085, SHADED, 12),
  // The front of her coat
  ...[-1, 1].map(s => sheet([s * 0.11, 0.98, 0.33], 0.62, 0.13, Math.PI - 0.25, s * 0.35, PINK, 0.1, 0.1)),
  ...[-1.9, -1.1, -0.35, 0.35, 1.1, 1.9].map((a, i) => sheet([Math.sin(a) * 0.15, 0.16, Math.cos(a) * 0.15], 0.66, 0.2, Math.PI - 0.42, a + Math.PI, i % 2 ? PALE : CREAM, 0.15, 0.2)),
  // The spool at her side, on its strap
  part(put(new THREE.TorusGeometry(0.27, 0.05, 8, 24), [0, 0.1, -0.02], [Math.PI / 2, 0.25, 0]), woods[1]),
  ...[[-0.2, 0.17, woods[3]], [0.2, 0.17, woods[3]]].map(([y, r, c]) => part(put(new THREE.CylinderGeometry(r, r, 0.07, 18), [0.5, 0.02 + y!, -0.12], [0, 0, 0.15]), c!)), part(put(new THREE.CylinderGeometry(0.125, 0.125, 0.36, 18), [0.5, 0.02, -0.12], [0, 0, 0.15]), THREAD),
  ...[-0.12, -0.04, 0.04, 0.12].map(y => bare(part(put(new THREE.TorusGeometry(0.126, 0.012, 5, 18), [0.5 - y * 0.15, 0.02 + y, -0.12], [Math.PI / 2, 0.15, 0]), 0xb32a35))),
]);
/** The measuring tape around her neck, and its two loose ends. */
const collar = () => part(put(new THREE.TorusGeometry(0.17, 0.075, 10, 24), [0, 0, 0], [Math.PI / 2, 0, 0], [1, 1, 1.25]), TAPE);
const tape = (long: number) => join([
  part(new THREE.BoxGeometry(0.17, long, 0.03, 1, 10, 1).translate(0, -long / 2, 0), TAPE),
  ...Array.from({ length: Math.floor(long / 0.11) }, (_, i) => bare(part(new THREE.BoxGeometry(i % 3 ? 0.05 : 0.09, 0.016, 0.036), 0x9a6b2e, i % 3 ? 0.055 : 0.035, -0.08 - i * 0.11))),
]);

// ---- Limbs. Each piece is one long along +y and gets stretched between two points ----
const thigh = () => join([bar([0, 0, 0], [0, 1, 0], 0.115, 0.095, CREAM, 10), blob([0, 1, 0], [0.11, 0.11, 0.11], CREAM)]);
const shin = () => join([bar([0, 0.4, 0], [0, 1, 0], 0.115, 0.02, CREAM, 10), part(put(new THREE.SphereGeometry(1, 14, 10), [0, 0.3, 0], [0, 0, 0], [0.18, 0.37, 0.16]), PINK), blob([0, 0.97, 0], [0.03, 0.05, 0.03], DEEP)]);
const upper = () => join([bar([0, 0, 0], [0, 1, 0], 0.105, 0.09, CREAM, 10), blob([0, 0, 0], [0.125, 0.125, 0.125], CREAM), blob([0, 1, 0], [0.1, 0.1, 0.1], CREAM)]);
const fore = () => join([bar([0, 0, 0], [0, 0.95, 0], 0.07, 0.09, CREAM, 10), ...[-0.8, 0.8].map(a => put(part(put(new THREE.SphereGeometry(1, 14, 10), [0, 0.6, 0], [0, 0, 0], [0.22, 0.42, 0.075]), a < 0 ? PINK : PALE), [Math.sin(a) * 0.07, 0, -0.05], [0, a, 0])), blob([0, 1, 0], [0.13, 0.12, 0.13], CREAM)]);
/** Half of the scissors, lying flat with the pivot at 0 and the blade along +z. `s`: the side its ring is on. */
const RING = { x: 0.27, z: -0.92 };
function half(s: number) {
  const y = s * 0.028 + 0.025, o = new THREE.Shape(); o.moveTo(s * 0.05, -0.12); o.quadraticCurveTo(s * -0.26, 0.45, s * 0.03, 1.8); o.quadraticCurveTo(s * 0.02, 0.6, s * 0.1, 0); o.lineTo(s * 0.05, -0.12);
  const cut = new THREE.ExtrudeGeometry(o, { depth: 0.05, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2);
  // rotateX turned +y of the drawing into +z.
  return join([part(cut, STEEL, 0, y), bar([s * 0.04, y - 0.025, 0.05], [s * 0.2, y - 0.025, -0.68], 0.075, 0.06, STEEL_DARK, 10), part(put(new THREE.TorusGeometry(0.21, 0.052, 9, 26), [s * RING.x, y - 0.025, RING.z], [Math.PI / 2, 0, 0], [1, 1.2, 1]), golds[1]), ...(s > 0 ? [part(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16), golds[2], 0, 0)] : [])]);
}

/** How much bigger she is than the shapes above. */
const SCALE = 1.2;
const UP = new THREE.Vector3(0, 1, 0), WAIST: P = [0, 1.3, 0];
interface Limb { a: THREE.Group; b: THREE.Group; long: [number, number] }
/** Where the legs begin, and where their feet stand. */
const LEGS = ([[-1, 0.24], [1, 0.24], [-1, -0.3], [1, -0.3]] as const).map(([s, z]) => ({ s, hip: [s * 0.2, 0.02, z] as P, foot: [s * (z > 0 ? 0.98 : 1.05), 0, z > 0 ? 1 : -1.05] as P }));

let shapes: { [K in 'skirt' | 'torso' | 'head' | 'collar' | 'tapeA' | 'tapeB' | 'thigh' | 'shin' | 'upper' | 'fore' | 'left' | 'right' | 'wing' | 'hindwing']: THREE.BufferGeometry } | null = null;
const make = () => shapes ??= { skirt: skirt(), torso: torso(), head: head(), collar: collar(), tapeA: tape(0.95), tapeB: tape(0.62), thigh: thigh(), shin: shin(), upper: upper(), fore: fore(), left: half(-1), right: half(1), wing: wing(3.1, 0.85, PINK, CREAM), hindwing: wing(2.3, 0.75, DEEP, PALE) };

/** How she can look. `last`: as the final boss, in the colors of Shadow, black over violet to light pink, larger and with much larger scissors. `shadow`: her own shadow, cut loose, in the colors of the shadows that she cuts from people. */
export type MantisLook = 'usual' | 'last' | 'shadow';
/** What each color of hers turns into. The pins, the thread and her eyes stay as they are. */
const DYES: Record<Exclude<MantisLook, 'usual'>, ReadonlyMap<number, number>> = {
  last: new Map([[CREAM, 0xe9dcf7], [SHADED, 0x7a2bb4], [PALE, 0x5b2a8c], [PINK, 0x321650], [DEEP, 0x1f0f38], [STEEL, 0x4b3a78], [STEEL_DARK, 0x281b48], [TAPE, 0xc46bff], [0x9a6b2e, 0x3c1762], [corals[2], 0x1f0f38], [0xfff3e2, 0xc46bff], [golds[1], 0xd78fee], [golds[2], 0xd78fee], [0xb32a35, 0x7a2bb4]]),
  shadow: new Map([[CREAM, 0x6c4fb0], [SHADED, 0x6c4fb0], [PALE, 0x7d5fc2], [PINK, 0x5b419b], [DEEP, 0x4a3585], [STEEL, 0xd9c4ff], [STEEL_DARK, 0xb79bf0], [TAPE, 0xd9c4ff], [0x9a6b2e, 0xb79bf0], [corals[2], 0x4a3585], [0xfff3e2, 0xd9c4ff], [golds[1], 0xb79bf0], [golds[2], 0xb79bf0], [THREAD, 0xb79bf0], [0xb32a35, 0x6c4fb0], [woods[1], 0x4a3585], [woods[3], 0x5b419b], [MARK, 0xffffff]]),
};
/** How much larger than usual, and how much larger still her scissors are. */
const GROWN: Record<MantisLook, readonly [number, number]> = { usual: [1, 1], last: [1.3, 1.3], shadow: [1.3, 1.3] };
const dyed = new Map<string, THREE.BufferGeometry>();
/** One of her parts in the colors of a look. Each is made once. */
function dye(name: string, shape: THREE.BufferGeometry, look: MantisLook) {
  if (look === 'usual') return shape;
  const key = `${look} ${name}`, had = dyed.get(key); if (had) return had;
  const own = shape.clone(), color = own.getAttribute('color'), c = new THREE.Color(), to = new Map([...DYES[look]].map(([from, into]) => [new THREE.Color(from).getHex(), into]));
  for (let i = 0; i < color.count; i++) { const into = to.get(c.fromBufferAttribute(color as THREE.BufferAttribute, i).getHex()); if (into !== undefined) { c.setHex(into); color.setXYZ(i, c.r, c.g, c.b); } }
  dyed.set(key, own);
  return own;
}

export class SeamantisFigure extends BossFigure {
  private readonly body = this.joint(this.whole, WAIST); private readonly skirt = this.joint(this.body); private readonly chest = this.joint(this.body); private readonly head = this.joint(this.chest, [0, 1.68, 0.32]);
  private readonly tapes: THREE.Group[]; private readonly legs: Limb[]; private readonly arms: Limb[];
  private readonly scissors = this.joint(this.whole); private readonly halves: THREE.Group[];
  private readonly wings: { group: THREE.Group; s: number; hind: boolean }[] = [];
  private readonly drift = new Springy(0, 80, 6); private readonly flare = new Springy(1, 90, 6.5);
  /** How far her wings are out, and how strongly they beat. */
  private fold = 0; private beats = 0;
  /** How far her arms may stretch, from 0 to 1. Otherwise her hands come off the scissors at the end of a wide swing. */
  private arming = 0;
  private open = 0.35; private readonly place = new THREE.Vector3(0, 1.9, 1.5); private readonly turn = new THREE.Vector3(0.3, 0, 0);
  get core(): Core { return { on: this.chest, at: [0, 0.5, 0], wide: 0.45 }; }
  get crown(): Crown { return { on: this.head, at: [0, 0.55, 0.05], up: 0.8, wide: 0.5 }; }
  private readonly size: number;
  constructor(look: MantisLook = 'usual') {
    super();
    const plain = make(), s = Object.fromEntries(Object.entries(plain).map(([name, shape]) => [name, dye(name, shape, look)])) as typeof plain, [grown, blades] = GROWN[look];
    this.size = SCALE * grown; this.scissors.scale.setScalar(blades);
    this.whole.scale.setScalar(this.size); this.head.scale.setScalar(1.18);
    this.add(this.skirt, s.skirt); this.add(this.chest, s.torso); this.add(this.head, s.head); this.add(this.joint(this.chest, [0, 1.22, 0.22]), s.collar);
    this.tapes = ([[0.1, s.tapeA], [-0.04, s.tapeB]] as const).map(([x, shape]) => { const t = this.joint(this.chest, [x, 1.2, 0.04]); this.add(t, shape); return t; });
    const limb = (a: THREE.BufferGeometry, b: THREE.BufferGeometry, long: [number, number]): Limb => { const l = { a: this.joint(this.whole), b: this.joint(this.whole), long }; this.add(l.a, a); this.add(l.b, b); return l; };
    this.legs = LEGS.map(() => limb(s.thigh, s.shin, [0.85, 1.6])); this.arms = [0, 1].map(() => limb(s.upper, s.fore, [0.72, 0.78]));
    for (const s_ of [-1, 1]) for (const hind of [true, false]) { const g = this.joint(this.chest, [s_ * 0.1, hind ? 0.6 : 0.85, -0.12]); this.add(g, hind ? s.hindwing : s.wing); g.visible = false; this.wings.push({ group: g, s: s_, hind }); }
    this.halves = [s.left, s.right].map(shape => { const h = this.joint(this.scissors); this.add(h, shape); return h; });
  }
  /** Bends a limb from `from` to `to`, with its middle out toward `pole`. */
  private bend({ a, b, long: [p, q] }: Limb, from: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3) {
    const way = to.clone().sub(from), d = Math.min(p + q - 0.01, way.length()), along = (p * p - q * q + d * d) / (2 * d), out = Math.sqrt(Math.max(0.0001, p * p - along * along));
    way.normalize();
    const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize(), knee = from.clone().addScaledVector(way, along).addScaledVector(side, out);
    for (const [g, s, e] of [[a, from, knee], [b, knee, to]] as const) { const w = e.clone().sub(s), l = w.length(); g.position.copy(s); g.quaternion.setFromUnitVectors(UP, w.divideScalar(l)); g.scale.set(1, l, 1); }
  }
  /** The tips of the blades and the pivot, in the world, for what flies off them. */
  tip(out: THREE.Vector3) { return this.scissors.localToWorld(out.set(0, 0, 1.6)); }
  /** The pivot of her scissors and both points, for what burns on them. */
  edges(): [pivot: THREE.Vector3, left: THREE.Vector3, right: THREE.Vector3] {
    this.scissors.updateWorldMatrix(true, true);
    const [left, right] = this.halves.map((h, i) => new THREE.Vector3(i ? 0.03 : -0.03, 0, 1.75).applyMatrix4(h.matrixWorld)) as [THREE.Vector3, THREE.Vector3];
    return [new THREE.Vector3(0, 0, 0.1).applyMatrix4(this.scissors.matrixWorld), left, right];
  }
  /** Where the points of her scissors are, and how far down the blades their wind reaches. */
  blades(): BladeEnd[] {
    this.scissors.updateWorldMatrix(true, true);
    const all = this.halves.map((h, i): BladeEnd => ({ tip: new THREE.Vector3(i ? 0.03 : -0.03, 0, 1.8).applyMatrix4(h.matrixWorld), inner: new THREE.Vector3(0, 0, 0.75).applyMatrix4(h.matrixWorld) }));
    return this.open > 0.22 ? all : [{ tip: all[0]!.tip.lerp(all[1]!.tip, 0.5), inner: all[0]!.inner.lerp(all[1]!.inner, 0.5) }];
  }
  /** The stroke that cuts right now, for the air behind her blades (blade-trail.ts). */
  stroke: string | null = null;
  /** Cuts from `from` to `to`, with everything before it drawn back or held, and everything after it brought home. */
  private strikes(name: string, age: number, from: number, to: number) { if (age >= from && age <= to) this.stroke = name; }
  spool(out: THREE.Vector3) { return this.chest.localToWorld(out.set(0.5, 0, -0.12)); }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { burst: BURST, hem: HEM, weave: WEAVE, dart: DART, pounce: POUNCE } = numsOf(more);
    const { time, going, stride, jolt } = this, breath = Math.sin(time * 1.6), side = more.side === -1 ? -1 : 1;
    let y = breath * 0.04 + Math.sin(stride * 1.5) ** 2 * 0.2 * going, lean = 0.24 * going, twist = Math.sin(stride * 1.5) * 0.24 * going, spin = 0, bodyX = Math.sin(stride * 1.5) * 0.1 * going, bodyZ = 0, tall = 0, part = '', quick = 14, bank = -this.turning * 0.09, tuck = 0, headX = 0.12 + breath * 0.03, headY = Math.sin(time * 0.6) * 0.15 * (1 - going), headZ = Math.sin(time * 0.9) * 0.08, spread = 1 + breath * 0.02, low = 0, fast = 9;
    let open = 0.34 + Math.sin(time * 1.6) * 0.06, px = 0, py = 1.95 + breath * 0.04, pz = 1.35, rx = 0.32, ry = 0, rz = 0, shake = 0, down = 0;
    const raised = [0, 0, 0, 0];
    if (act === 'wait') {
      // She rocks from side to side, as a mantis does, and clicks her scissors now and then.
      const calm = 1 - going; bodyX += Math.sin(time * 2.4) * 0.34 * calm; bank += Math.sin(time * 2.4 + 0.5) * 0.11 * calm; headZ -= Math.sin(time * 2.4) * 0.2 * calm; twist += Math.sin(time * 2.4 - 0.6) * 0.14 * calm; y += Math.cos(time * 2.4) ** 2 * 0.12 * calm; spread += Math.cos(time * 4.8) * 0.04 * calm; const t = time % 2.9; if (t < 0.45) { open = 0.15 + Math.abs(Math.sin(t * 14)) * 0.5; fast = 26; }
    }
    const sweep = (t: number, lands: number, from: number, rest = 0) => { const back = over(t, lands - 0.42, lands - 0.17), hit = over(t, lands - 0.15, lands + 0.06); return from * (-1.1 * back * (1 - hit) + 1.15 * hit) * (1 - rest); };
    /** One slash of her chain, the way the player's weapons swing: drawn back far and slowly, held for a moment under strain, and then through in a tenth of a second. The hips go first and the blades come last, and run on past the end. The blow jolts through her once the blades are through, or it would put a kink into their arc.
     * from: when it begins. at: when it lands. again: the one before ended on the side where this one begins. */
    const whips = (dir: number, from: number, at: number, rest: number, again: boolean, big = 1) => {
      const back = over(age, from, at - 0.2), coil = again ? 0.85 + 0.15 * back : back, strain = over(age, at - 0.36, at - 0.1), hips = over(age, at - 0.14, at), cut = over(age, at - 0.09, at + 0.03), past = over(age, at + 0.02, at + 0.16), jolts = at + 0.035, after = age > jolts ? Math.exp(-(age - jolts) * 7) : 0, wind = -(coil + strain * 0.35), stays = 1 - rest;
      this.strikes(`${act}${at}`, age, at - 0.06, jolts); open = 0.05; fast = 60; quick = 46; twist = dir * (wind * (1 - hips) + (1.1 + past * 0.2) * hips) * stays; ry = dir * (wind * 1.25 * (1 - cut) + (1.3 + past * 0.4) * cut) * stays;
      px = Math.sin(ry * 0.9) * 1.35; pz = 1.45 - Math.abs(ry) * 0.17 - strain * (1 - cut) * 0.3 + cut * 0.35 * stays; py = 1.75 + strain * 0.35 * (1 - cut) - cut * 0.4 * stays; lean = 0.12 - strain * 0.18 * (1 - hips) + hips * 0.46 * stays;
      bodyX = twist * 0.4; bodyZ = (hips * 0.8 - (coil * 0.3 + strain * 0.25) * (1 - hips)) * stays; bank = -twist * 0.26; low = strain * 0.35 * (1 - hips); tall = strain * 0.05 * (1 - hips) - after * 0.14; headY = -twist * 0.25; spread += strain * 0.2 * (1 - hips) + after * 0.35;
      y += 0.42 * big * Math.sin(over(age, at - 0.2, at + 0.03) * Math.PI) - after * 0.16;
      return cut;
    };
    /** Her swing while she runs after somebody: her arms carry it, out to one side and in a wide arc around her to the other. Her hips go first and her body turns along about half as far as the blades, which makes the arc wider still. */
    const reaches = (dir: number, at: number, rest: number) => {
      const back = over(age, 0.02, at - 0.2), strain = over(age, at - 0.32, at - 0.1), hips = over(age, at - 0.15, at), cut = over(age, at - 0.1, at + 0.03), past = over(age, at + 0.02, at + 0.2), stays = 1 - rest, wind = -(back * 1.4 + strain * 0.35), round = dir * (wind * (1 - cut) + (1.5 + past * 0.45) * cut) * stays, body = dir * (wind * 0.45 * (1 - hips) + (0.72 + past * 0.14) * hips) * stays;
      this.strikes(`${act}${dir}`, age, at - 0.075, at + 0.045); this.arming = Math.min(1, back + cut) * stays; open = 0.05; fast = 60; quick = 30;
      ry = round * 1.1; px = Math.sin(round) * 1.7; pz = 0.35 + Math.cos(round) * 1.1 + cut * 0.35 * stays; py = 1.72 + strain * 0.1 * (1 - cut) - cut * 0.22 * stays; rz = -round * 0.18;
      twist = body; lean = 0.12 - strain * 0.08 * (1 - hips) + hips * 0.26 * stays; bodyX = body * 0.32; bodyZ = (hips * 0.48 - (back * 0.16 + strain * 0.1) * (1 - hips)) * stays; bank = -body * 0.2; headY = -body * 0.35; low = strain * 0.18 * (1 - hips);
    };
    this.arming = 0; this.stroke = null;
    if (act === 'slash' && LARGE.on) {
      const { lands, lasts } = MANTIS.slash, [a, b, c] = lands, n = age < a + 0.16 ? 0 : age < b + 0.16 ? 1 : 2, from = n ? lands[n - 1]! + 0.16 : 0.04;
      part = String(n); const cut = whips(n === 1 ? -1 : 1, from, lands[n]!, n === 2 ? over(age, c + 0.24, lasts) : 0, n > 0, n === 2 ? 2.1 : 1);
      // The last goes all the way around.
      if (n === 2) { this.strikes(`${act}${c}`, age, c - 0.22, c + 0.035); py += over(age, from, c - 0.25) * 0.5 * (1 - cut); spin = over(age, c - 0.3, c + 0.08) * Math.PI * 2; spread += Math.sin(over(age, c - 0.3, c + 0.45) * Math.PI) * 0.5; }
    } else if (act === 'slash') {
      // Left, right, and then all the way around.
      const { lands, lasts } = MANTIS.slash, [a, b, c] = lands, n = age < a + 0.12 ? 0 : age < b + 0.12 ? 1 : 2, at = lands[n]!, rest = over(age, c + 0.22, lasts), hit = over(age, at - 0.15, at + 0.04), after = Math.exp(-Math.max(0, age - at) * 7) * (age > at ? 1 : 0);
      this.strikes(`${act}${n}`, age, at - (n === 2 ? 0.28 : 0.13), at + 0.06); open = 0.05; fast = 30; part = String(n); quick = 20; twist = sweep(age, at, n === 1 ? -1 : 1, rest); ry = twist * 1.15; px = Math.sin(twist * 1.1) * 1.3; pz = 1.45 - Math.abs(twist) * 0.2; py = 1.75 + (n === 2 ? over(age, b + 0.12, c - 0.2) * 0.5 * (1 - hit) : 0) - hit * 0.3 * (1 - rest); lean = 0.12 + hit * 0.34 * (1 - rest); bodyX = twist * 0.36; bodyZ = (hit * 0.6 - over(age, at - 0.45, at - 0.2) * 0.3 * (1 - hit)) * (1 - rest); bank = -twist * 0.24; tall = -after * 0.1;
      y += (n === 2 ? 0.85 : 0.32) * Math.sin(over(age, at - 0.34, at + 0.02) * Math.PI) - after * 0.13; if (n === 2) { spin = over(age, c - 0.43, c + 0.1) * Math.PI * 2; spread += Math.sin(over(age, c - 0.35, c + 0.5) * Math.PI) * 0.45; }
    } else if (act === 'pounce' && LARGE.on) {
      // Far down into her legs, up with the scissors high over her head, a long moment at the top, and then she drops like a stone and stays flat for a moment.
      const { up, lands, ends } = POUNCE, t = this.flown, flies = this.high > 0 ? 1 : 0, squat = flies ? 0 : over(age, 0.02, up - 0.12) * (1 - over(age, up - 0.05, up + 0.02)), down = age - lands, lies = down >= 0 ? (down < 0.12 ? 1 : Math.exp(-(down - 0.12) * 6) * Math.cos((down - 0.12) * 13)) : 0, falls = over(t, 0.76, 0.84) * flies, top = over(t, 0.25, 0.6) * flies * (1 - falls), up_ = down >= 0 ? 1 - over(age, lands + 0.22, lands + ends) : 0;
      part = String(flies + (down >= 0 ? 2 : 0)); quick = down >= 0 ? 60 : flies ? 30 : 16; fast = down >= 0 ? 60 : 38; low = squat * 1.0 + Math.max(0, lies) * 0.95; y += Math.max(0, -lies) * 0.55; tall = -squat * 0.16 - lies * 0.3 + falls * 0.3 + flies * (1 - over(t, 0, 0.35)) * 0.24;
      lean = squat * 0.55 + falls * 0.7 - top * 0.3 + lies * 0.5; tuck = top; spread += flies * 0.5 + falls * -0.35 - squat * 0.2 + Math.max(0, lies) * 0.9; spin = flies ? over(t, 0, 0.5) * Math.PI * 2 : 0; headX += falls * 0.4 + top * 0.25;
      open = flies ? 0.08 + top * 0.35 : down >= 0 ? 0.06 + (1 - up_) * 0.28 : 0.7 * squat + 0.2; py = 1.95 - squat * 0.65 + top * 1.45 - falls * 0.85 - up_ * 1.1; pz = 1.3 - top * 0.75; rx = 0.32 - top * 1.75 + falls * 1.1 + up_ * 1;
    } else if (act === 'pounce') {
      // Down into her legs, up with the scissors over her head, and point first onto you.
      const { up, lands, ends } = POUNCE, t = this.flown, flies = this.high > 0 ? 1 : 0, squat = flies ? 0 : over(age, 0.05, up - 0.1) * (1 - over(age, up - 0.06, up + 0.02)), thud = age >= lands ? Math.exp(-(age - lands) * 7) * Math.cos((age - lands) * 14) : 0, falls = over(t, 0.5, 0.85) * flies;
      part = String(flies + (age >= lands ? 2 : 0)); quick = age >= lands ? 34 : flies ? 22 : 14; low = squat * 0.75 + Math.max(0, thud) * 0.7; y += Math.max(0, -thud) * 0.45; tall = -squat * 0.1 - thud * 0.18 + flies * Math.abs(Math.cos(t * Math.PI)) * 0.2; lean = squat * 0.4 + flies * (falls * 0.6 - 0.1) + thud * 0.4; tuck = flies * Math.sin(Math.min(1, t * 1.15) * Math.PI); spread += flies * 0.55 - squat * 0.15 + Math.max(0, thud) * 0.5; spin = flies ? over(t, 0, 0.65) * Math.PI * 2 : 0;
      open = flies ? 0.08 : age >= lands ? 0.08 + over(age, lands + 0.2, lands + ends) * 0.25 : 0.7 * squat + 0.2; py = 1.95 - squat * 0.5 + flies * (1.15 * (1 - falls) - falls * 0.75) - (age >= lands ? (1 - over(age, lands + 0.15, lands + ends)) * 0.95 : 0); pz = 1.3 - flies * (1 - falls) * 0.5; rx = 0.32 - flies * (1 - falls) * 1.3 + falls * 1.05 + (age >= lands ? (1 - over(age, lands + 0.15, lands + ends)) * 0.9 : 0); headX += falls * 0.35; fast = 26;
    } else if (act === 'hop') {
      const { up, lands, lasts } = MANTIS.hop, flies = this.high > 0 ? 1 : 0; part = String(flies); quick = 24; low = over(age, 0, up) * (1 - over(age, up, up + 0.06)) * 0.5 + over(age, lands - 0.02, lands + 0.05) * (1 - over(age, lands + 0.05, lasts)) * 0.5; tall = flies * Math.abs(Math.cos(this.flown * Math.PI)) * 0.12; tuck = flies * this.high * 0.8; spread += flies * 0.5; bank += flies * Math.sin(this.flown * Math.PI) * 0.38; spin = over(this.flown, 0, 1) * Math.PI * 2 * flies; py += flies * 0.25; fast = 22;
    }
    if (act === 'rise') {
      // She lifts her scissors, snips the air twice, and tips her head.
      const up = over(age, 0.1, 0.5) * (1 - over(age, 1.7, 2.1)); py += up * 0.9; px += up * 0.95; rz -= up * 0.5; pz -= up * 0.45; rx -= up * 1.35; const snips = Math.max(0, Math.sin((age - 0.6) * 9)) * (age > 0.6 && age < 1.65 ? 1 : 0); open = 0.25 + snips * 0.75; fast = 26; headZ += up * 0.35; spread += up * 0.25; spin = over(age, 0.05, 0.75) * Math.PI * 2; y += Math.sin(over(age, 0.05, 0.75) * Math.PI) * 0.6;
    } else if (act === 'chase') {
      // Low and leaning forward, with her scissors ahead of her.
      lean += 0.22; low = 0.12; pz += 0.25; open = 0.2 + Math.abs(Math.sin(time * 7)) * 0.4; fast = 26;
    } else if (act === 'swing') {
      const { slower } = SWINGS.seamantis, lands = CHASE.lands * slower; part = String(this.swings); reaches(this.swings, lands, over(age, lands + 0.24, CHASE.lasts * slower));
    } else if (act === 'swat' && LARGE.on) {
      const { lands, lasts } = MANTIS.swat; whips(1, 0.02, lands, over(age, lands + 0.24, lasts), false);
    } else if (act === 'swat') {
      const { lands, lasts } = MANTIS.swat, back = over(age, 0, lands - 0.2), hit = over(age, lands - 0.17, lands + 0.07), rest = over(age, lands + 0.25, lasts);
      this.strikes(act, age, lands - 0.13, lands + 0.07); open = 0.06; bodyZ = (hit * 0.6 - back * 0.35 * (1 - hit)) * (1 - rest); y += Math.sin(over(age, lands - 0.25, lands + 0.1) * Math.PI) * 0.3; quick = 20; twist = (-1 * back * (1 - hit) + 1.1 * hit) * (1 - rest); bodyX = twist * 0.3; bank = -twist * 0.2; ry = twist * 1.15; px = Math.sin(twist * 1.2) * 1.1; pz = 1.3 - Math.abs(twist) * 0.25 + hit * 0.25 * (1 - rest); py = 1.8 + back * 0.15 * (1 - hit) - hit * 0.35 * (1 - rest); rx = 0.3; lean = hit * 0.3 * (1 - rest); fast = 28;
    } else if (act === 'snip') {
      // The blades open along the two lines of stitches, she leans in, and they close.
      const cut = typeof more.cut === 'number' ? more.cut : 0, t = age - cut, { apart } = MANTIS.snip, lands = cut ? MANTIS.snip.second - 0.1 : MANTIS.snip.lands, wide = over(t, 0, 0.4), shut = over(t, lands - 0.07, lands + 0.04), rest = over(t, lands + 0.3, lands + 0.7), back = over(t, lands - 0.4, lands - 0.12) * (1 - shut);
      this.strikes(`${act}${cut}`, t, lands - 0.06, lands + 0.06); open = shut ? 0.04 + 1.0 * (1 - shut) : 0.34 + wide * (apart + 0.1 - 0.34); ry = side * apart / 2 * wide * (1 - rest); twist = ry * 0.35; px = Math.sin(ry) * 1; rx = 0.32 - wide * 0.1 + shut * 0.2 * (1 - rest); py = 1.8 - shut * 0.25 * (1 - rest); pz = 1.35 - back * 0.4 + shut * 0.5 * (1 - rest); part = String(cut > 0); bodyZ = -back * 0.5 + shut * 0.65 * (1 - rest); y += -back * 0.2 + Math.sin(over(t, lands - 0.12, lands + 0.2) * Math.PI) * 0.35; spread += back * 0.15 + shut * 0.3 * (1 - rest); tall = -back * 0.07; bank = -ry * 0.12; lean = -back * 0.25 + shut * 0.4 * (1 - rest); fast = 26; headX += shut * 0.15;
    } else if (act === 'sew') {
      // Up with the closed blades, and into the ground.
      const { lands: first, second, lasts } = MANTIS.sew, next = age > first + 0.16, lands = next ? first + second : first, up = over(age, next ? first + 0.16 : 0.1, lands - 0.2), hit = over(age, lands - 0.14, lands), rest = over(age, lands + 0.3, lasts);
      part = String(next); quick = 20; y += Math.sin(over(age, lands - 0.45, lands) * Math.PI) * 0.95 - hit * (1 - rest) * 0.3; tuck = Math.sin(over(age, lands - 0.45, lands) * Math.PI) * 0.5; tall = up * (1 - hit) * 0.08 - hit * (1 - rest) * 0.1; bodyZ = hit * 0.35 * (1 - rest); spread += up * 0.3 * (1 - rest);
      open = 0.05; py += up * 0.75 * (1 - hit) - hit * 0.55 * (1 - rest); rx = 0.32 - up * 0.75 * (1 - hit) + hit * 1 * (1 - rest); pz += hit * 0.15 * (1 - rest); lean = -up * 0.25 * (1 - hit) + hit * 0.48 * (1 - rest); fast = 26;
    } else if (act === 'burst') {
      // She curls up small, and whirls around once as the needles fly out from under her petals.
      const { lands: first, next, ends } = BURST, n = Math.min(Number(more.landed ?? 0), Math.max(0, Math.ceil((age - first - 0.3) / next))), lands = first + n * next, curl = over(age, n ? lands - next + 0.3 : 0.1, lands - 0.12) * (1 - over(age, lands - 0.12, lands + 0.03)), hit = over(age, lands - 0.12, lands + 0.03) * (1 - over(age, lands + 0.12, lands + Math.min(0.5, ends)));
      part = String(n); quick = 22; low = curl * 0.55; lean = curl * 0.4 - hit * 0.15; headX += curl * 0.35 - hit * 0.3; spin = over(age, lands - 0.22, lands + 0.2) * Math.PI * 2; y += hit * 0.5; tall = -curl * 0.1 + hit * 0.08; tuck = hit * 0.4; spread += hit * 0.75 - curl * 0.25; py += hit * 0.7 - curl * 0.55; pz -= curl * 0.25; rx = 0.32 - hit * 1; open = 0.08 + hit * 0.7; shake = curl * 0.4; fast = 26;
    } else if (act === 'dart') {
      // Back on her hind legs with the blades wide open, then low and stretched out along the ground, and they snap shut. Each snip jolts through her.
      const { first, every, runs } = DART, n = Math.min(Number(more.landed ?? 0), Math.max(0, Math.ceil((age - first - 0.12) / every))), at = first + n * every, begin = n ? at - every + 0.14 : 0.05, back = over(age, begin, at - runs - 0.08), run = over(age, at - runs - 0.02, at - runs + 0.07), shut = over(age, at - 0.05, at + 0.02), after = age > at + 0.02 ? Math.exp(-(age - at - 0.02) * 9) : 0, rest = over(age, at + 0.16, at + (n ? 0.45 : 0.4)), out = run * (1 - rest), coil = back * (1 - run);
      this.strikes(`${act}${n}`, age, at - 0.02, at + 0.02); part = String(n); quick = age > at - runs - 0.02 ? 52 : 18; fast = age > at - runs - 0.02 ? 60 : 20; open = shut ? 0.02 + (1 - shut) * 1.15 : 0.34 + back * 0.81;
      lean = -coil * 0.3 + out * 0.62 + after * 0.12; low = coil * 0.42 + out * 0.38; bodyZ = -coil * 0.6 + out * 0.45 + after * 0.25; tall = -coil * 0.06 + out * 0.08 - after * 0.1; headX += out * -0.3 - coil * 0.1 + after * 0.25; spread += coil * 0.18 - out * (1 - shut) * 0.38 + after * 0.5; y += after * 0.12;
      py = 1.85 + coil * 0.2 - out * 0.7; pz = 1.35 - coil * 0.4 + out * 0.75; rx = 0.32 - coil * 0.3 + out * 0.02; shake = coil * over(age, at - runs - 0.25, at - runs) * 0.4; this.arming = out;
    } else if (act === 'hem' || act === 'weave') {
      // The closed blades go up high, and down into the ground, where the silk pulls tight.
      const { lands: first, ends } = act === 'hem' ? HEM : WEAVE, { next } = WEAVE, n = act === 'hem' ? 0 : Math.min(Number(more.landed ?? 0), Math.max(0, Math.ceil((age - first - 0.25) / next))), lands = first + n * next, up = over(age, n ? lands - next + 0.25 : 0.1, lands - 0.3), hit = over(age, lands - 0.14, lands), rest = over(age, lands + 0.3, lands + ends), big = act === 'hem' ? 1 : 0.7;
      part = String(n); quick = 20; y += (up * 0.25 + Math.sin(over(age, lands - 0.4, lands) * Math.PI) * 1.1) * big - hit * (1 - rest) * 0.35; tuck = Math.sin(over(age, lands - 0.4, lands) * Math.PI) * 0.5; tall = up * (1 - hit) * 0.1 - hit * (1 - rest) * 0.12; spread += up * 0.55 * big * (1 - rest);
      open = 0.05; py += up * 1.15 * (1 - hit) - hit * 0.6 * (1 - rest); rx = 0.32 - up * 1.5 * (1 - hit) + hit * 1.1 * (1 - rest); pz += -up * 0.35 * (1 - hit) + hit * 0.1 * (1 - rest); lean = -up * 0.2 * (1 - hit) + hit * 0.5 * (1 - rest); headX -= up * 0.3 * (1 - hit); shake = up * (1 - hit) * 0.5; fast = 26;
    } else if (act === 'great') {
      // One wide cut after another, from one side and then from the other.
      const { first, every } = GREAT, n = Math.min(Math.max(0, Number(more.landed ?? 1) - 1), Math.max(0, Math.ceil((age - first - 0.12) / every))), at = first + n * every;
      part = String(n); whips(n % 2 ? -1 : 1, n ? at - every + 0.12 : 0.05, at, over(age, at + 0.3, at + 0.7), n > 0, 1.7);
    } else if (act === 'dolls') {
      // She cuts a folded paper with quick small snips, holds it out, and at the end the blades close.
      const cuts = 1 - over(age, DOLLS.begins + 0.3, DOLLS.begins + 0.6), shut = over(age, DOLLS.lands - 0.1, DOLLS.lands), raise = over(age, DOLLS.begins, DOLLS.lands - 0.3) * (1 - shut);
      open = shut ? 0.03 : cuts > 0.1 ? 0.12 + Math.abs(Math.sin(age * 16)) * 0.5 : 0.4 + raise * 0.7; fast = 34; py = 1.85 + raise * 0.7 - shut * 0.5; pz = 1.35 + shut * 0.4; rx = 0.32 - raise * 0.6 + shut * 0.5; headX += cuts * 0.3 - raise * 0.2; lean = cuts * 0.15 + shut * 0.4; spread += raise * 0.4; shake = raise * 0.4;
    } else if (act === 'turns') {
      // She curls up trembling around her scissors, and then it breaks out of her: tall, petals wide and blades open.
      const { bursts, lasts } = TURNS, curl = over(age, 0, bursts * 0.6) * (1 - over(age, bursts - 0.1, bursts + 0.04)), out = over(age, bursts - 0.1, bursts + 0.05) * (1 - over(age, lasts - 0.35, lasts));
      quick = 24; low = curl * 0.75; lean = curl * 0.55 - out * 0.4; headX += curl * 0.6 - out * 0.55; tall = -curl * 0.12 + out * 0.14; spread += out * 0.8 - curl * 0.3; y += out * 0.55; tuck = out * 0.35; shake = curl * 1.4; py += out * 0.9 - curl * 0.75; pz -= curl * 0.45; rx = 0.32 - out * 1.2 + curl * 0.2; open = 0.05 + out * 1.1; fast = 28; this.calm(true);
    } else if (act === 'feast') {
      // Her head back and her petals wide, she hangs a little over the ground with her scissors hanging down, and drinks.
      const calls = over(age, 0.1, FEAST.begins * 0.5) * (1 - over(age, FEAST.begins - 0.2, FEAST.begins)), up = over(age, FEAST.begins - 0.2, FEAST.begins + 0.4);
      lean = calls * 0.5 - up * 0.32; low = calls * 0.6; headX += calls * 0.5 - up * 0.6; y += up * (0.55 + Math.sin(time * 2.2) * 0.12); tuck = up * 0.45; spread += up * 0.6; tall = up * 0.06 + Math.sin(time * 4.4) * 0.02 * up; py -= calls * 0.9 + up * 0.55; pz -= up * 0.2; rx = 0.32 + calls * 0.9 + up * 0.95; open = 0.1 + up * (0.35 + Math.sin(time * 4.4) * 0.1); fast = 16; this.calm(true);
    } else if (act === 'tides') {
      // For the circle around her: the closed blades point straight up, and come down into the ground. For the outside: crouched, with open blades flat on the ground, and then she whirls up and they fly wide.
      const { first, next, times, ends } = TIDES, all = times[Math.min(3, Math.max(1, Number(more.stage ?? 1))) - 1]!, n = Math.min(all - 1, Math.max(0, Math.ceil((age - first - 0.3) / next))), lands = first + n * next, near = (more.high === true) === (n % 2 === 0);
      const wind = over(age, n ? lands - next + 0.3 : 0.05, n ? lands - next + 0.75 : 0.6), hit = over(age, lands - 0.14, lands), rest = over(age, lands + 0.3, lands + (n < all - 1 ? 0.55 : ends)), back = wind * (1 - hit), out = hit * (1 - rest);
      part = String(n); quick = 20; fast = 26; shake = back * over(age, lands - 0.6, lands - 0.1) * 0.7;
      if (near) { y += back * 0.35 + Math.sin(over(age, lands - 0.35, lands) * Math.PI) * 1.1 - out * 0.35; tuck = Math.sin(over(age, lands - 0.35, lands) * Math.PI) * 0.5; tall = back * 0.16 - out * 0.12; spread += out * 0.5 - back * 0.2; open = 0.04; py += back * 1.45 - out * 0.6; rx = 0.32 - back * 1.75 + out * 1.1; pz += -back * 0.6 + out * 0.1; lean = -back * 0.25 + out * 0.5; headX -= back * 0.45; }
      else { low = back * 0.8; lean = back * 0.5 - out * 0.25; tall = -back * 0.1 + out * 0.1; spread += back * 0.35 + out * 0.6; py += -back * 1.15 + out * 0.6; pz += back * 0.35; rx = 0.32 - back * 0.22 - out * 0.7; open = 0.2 + back * 0.95 + out * 0.8; headX -= back * 0.2; y += out * 0.5; spin = over(age, lands - 0.2, lands + 0.22) * Math.PI * 2; }
    } else if (act === 'clock') {
      // The blades held out flat like the hands of a clock. She leans the way that they are about to go, and ticks along with them.
      const { first, every, steps: ticks, ends } = CLOCK, all = ticks[Math.min(3, Math.max(1, Number(more.stage ?? 1))) - 1]!, half = Number(more.stage ?? 1) > 1 ? Math.ceil(all / 2) : all, turned = age > first + (half - 0.6) * every && half < all ? -1 : 1, to = (more.turning === -1 ? -1 : 1) * turned, over_ = over(age, first + (all - 1) * every + 0.2, first + (all - 1) * every + ends), held = over(age, 0.05, 0.6) * (1 - over_), beat = age > first - 0.05 ? Math.exp(-((age - first + 0.05) % every) * 9) * held : 0;
      part = String(turned); quick = 16; fast = 30; twist = -to * 0.5 * (1 - over(age, first - 0.3, first)) * held; bank = -to * 0.42 * held; low = held * 0.25 + beat * 0.2; lean = held * 0.12 + beat * 0.12; headZ -= to * 0.3 * held; spread += held * 0.35 + beat * 0.2; open = 0.3 + held * 0.75; py -= held * 0.35; pz += held * 0.5 + beat * 0.2; rx = 0.32 - held * 0.3; ry = twist;
    } else if (act === 'tie') {
      const { throws } = THROW, lasts = throws + 0.6, back = over(age, 0, throws - 0.15), cast = over(age, throws - 0.13, throws + 0.08), rest = over(age, throws + 0.2, lasts);
      twist = (0.85 * back * (1 - cast) - 0.9 * cast) * (1 - rest); spin = -over(age, 0.12, throws + 0.05) * Math.PI * 2; y += Math.sin(over(age, 0.12, throws + 0.1) * Math.PI) * 0.45; spread += Math.sin(over(age, 0.12, lasts) * Math.PI) * 0.4; bodyZ = cast * 0.4 * (1 - rest); bank = -twist * 0.2; ry = -twist; rz = twist * 0.6; px = -Math.sin(twist) * 0.9; py += back * 0.3 * (1 - cast); headZ += 0.2 * back * (1 - rest); fast = 18;
    } else if (act === 'shade') {
      // Low along the ground, as if it were cloth.
      const { cuts, lasts } = MANTIS.shade, bow = over(age, 0, 0.5) * (1 - over(age, cuts + 0.15, lasts)); down = bow; lean = bow * 0.5; py -= bow * 1.25; pz += bow * 0.55; rx = 0.32 - bow * 0.26; open = 0.1 + (0.5 + 0.5 * Math.cos(age * 14)) * 0.65; if (age > cuts) open = 0.05; fast = 26;
    } else if (act === 'jammed') {
      // Thread between the blades: she pulls at them and can't get them shut or open.
      const free = over(age, mantisLies() - 0.25, mantisLies()), pull = Math.sin(age * 15); shake = (1 - free) * 0.5; open = 0.3 + Math.max(0, pull) * 0.08 + free * 0.5; rz = pull * 0.16 * (1 - free); px = pull * 0.06; py = 1.75; pz = 1.25; headX += 0.28 * (1 - free); headZ = Math.sin(age * 5) * 0.14 * (1 - free); lean = 0.1 * (1 - free); spread += Math.sin(age * 15) * 0.05; bodyZ = -Math.max(0, pull) * 0.18 * (1 - free); bodyX = Math.sin(age * 5) * 0.16 * (1 - free); bank = Math.sin(age * 5) * 0.1 * (1 - free); fast = 30;
    } else if (act === 'stunned') {
      // Her legs give way, she hangs over her scissors, and their points rest on the ground.
      const { down: d, reel, breath: slow, stirs } = slump(age, mantisLies()); low = d * 0.62 + slow * 0.03; down = d * 0.6; lean = d * (0.78 + slow * 0.05) - reel * 0.5; headX += d * 0.55 - reel * 0.5; headZ = d * 0.2 + stirs * 0.12; headY = 0; bodyX = stirs * 0.05; bank = d * 0.05 + stirs * 0.03; bodyZ = -reel * 0.4; spread += reel * 0.4 - d * 0.12 + slow * 0.03; quick = 16;
      open = 0.34 - d * 0.18; py -= d * 0.95; pz += d * 0.1; const tip = 1.8 * this.scissors.scale.x, high = py - (low + down * 0.22) * 0.5; rx += (Math.asin(Math.max(0.1, Math.min(0.95, (high - 0.12) / tip))) - rx) * d;
    } else if (act === 'beaten') {
      // Down on her knees, leaning on her scissors and out of breath. Then she looks up, says her line with a wave of the blades, throws what she has for everyone, and opens her wings.
      const { kneels, says, gives, flies } = MANTIS.farewell, toss = gives - BOSS.toss, fall = over(age, 0.05, kneels), talks = over(age, says - 0.1, says + 0.3), up = over(age, toss - 0.35, toss - 0.05), off = over(age, flies - 0.02, flies + 0.3), knee = fall * (1 - up), pant = Math.sin(age * 9) * knee * (1 - talks), chat = Math.sin(age * 11) * talks * (1 - up);
      const cast = over(age, toss - 0.12, toss + 0.1), back = over(age, toss - 0.45, toss - 0.15) * (1 - cast), after = 1 - over(age, toss + 0.3, toss + 0.65), squat = over(age, flies - 0.35, flies - 0.1) * (1 - over(age, flies - 0.04, flies + 0.1));
      this.fold = over(age, flies - 0.6, flies - 0.15); this.beats = off;
      low = knee * (0.72 + pant * 0.05) + squat * 0.55; lean = knee * (0.42 - talks * 0.3) - back * 0.3 + cast * after * 0.4 + off * 0.75; headX += knee * (0.6 - talks * 0.75) + chat * 0.07 - off * 0.5; headZ = talks * (1 - up) * 0.26; y += pant * 0.05 + off * 0.2; spread += knee * 0.2 + this.fold * 0.35 * (1 - off) - off * 0.28; tuck = off * 0.9; tall = squat * -0.1 + off * 0.05;
      open = 0.06 + talks * (1 - up) * (0.25 + Math.sin(age * 9) * 0.2); py = 1.95 - knee * (0.95 - talks * 0.25) + back * 0.8 - cast * after * 0.3 - off * 0.5; pz = 1.35 + knee * 0.2 + cast * after * 0.45 - off * 0.35; px = talks * (1 - up) * 0.5; rx = 0.32 + knee * (1 - talks) * 0.95 - back * 1.1 + cast * after * 0.4 + off * 0.5; twist = back * -0.3; fast = 18; quick = 20; this.calm(true);
    }
    // Her wings come out from under her petals, and beat.
    for (const { group: g, s, hind } of this.wings) {
      g.visible = this.fold > 0.02; g.scale.setScalar(Math.max(0.01, this.fold));
      const beat = Math.sin(time * 27 - (hind ? 0.7 : 0)) * 0.62 * this.beats;
      g.rotation.set((hind ? -0.25 : 0.1) - 0.6 * this.beats, s * (hind ? -0.45 : -0.1), -s * (Math.PI / 2 - (hind ? -0.12 : 0.42) - beat + (1 - this.fold) * 1.3), 'YXZ');
    }
    [spin, y, lean, twist, bodyX, bodyZ, bank, tuck, headX, headY, headZ, low, down, tall] = this.joined.to(act + part, [spin, y, lean, twist, bodyX, bodyZ, bank, tuck, headX, headY, headZ, low, down, tall], seconds, quick, 0) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number];
    y -= low + down * 0.22; pz += bodyZ * 0.8;
    this.whole.scale.set(this.size * (1 - tall * 0.45), this.size * (1 + tall), this.size * (1 - tall * 0.45));
    const soft = 1 - Math.exp(-seconds * fast);
    // The petals come after her, and open when she falls.
    const late = Math.max(-0.45, Math.min(0.45, this.drift.to(y + this.high * 1.4, seconds) - y - this.high * 1.4)); spread = this.flare.to(spread, seconds);
    this.whole.rotation.set(0, spin, bank);
    this.body.position.set(WAIST[0] + bodyX, WAIST[1] + y - jolt * 0.05, WAIST[2] + bodyZ); this.chest.rotation.set(lean - jolt * 0.12, twist, 0, 'YXZ');
    this.skirt.rotation.set(Math.sin(time * 1.6) * 0.03 - low * 0.12 + jolt * 0.06 + late * 0.8 + going * 0.1, -twist * 0.35 + Math.sin(stride) * 0.05 * going, 0); this.skirt.scale.set(spread, 1 + jolt * 0.04, 1 + (spread - 1) * 0.4);
    this.head.rotation.set(headX, headY - twist * 0.6, headZ, 'YXZ');
    this.tapes.forEach((t, i) => { t.rotation.set(0.75 + i * -0.35 + Math.sin(time * 2.1 + i) * 0.09 + going * 0.35 + this.high * 0.8 - late * 1.4, i ? -0.5 : 0.7, Math.sin(time * 1.7 + i * 2) * 0.1); });
    this.place.lerp(new THREE.Vector3(px, py + (y < 0 ? y * 0.5 : y * 0.7), pz), soft); this.turn.lerp(new THREE.Vector3(rx, ry, rz), soft); this.open += (open - this.open) * Math.min(1, soft * 1.5);
    this.scissors.position.copy(this.place); this.scissors.rotation.set(this.turn.x, this.turn.y, this.turn.z + shake * Math.sin(time * 40) * 0.05, 'YXZ');
    this.halves[0]!.rotation.y = this.open / 2; this.halves[1]!.rotation.y = -this.open / 2;
    this.whole.updateMatrixWorld(true);
    const inside = new THREE.Matrix4().copy(this.whole.matrixWorld).invert();
    this.arms.forEach((arm, i) => {
      const s = i ? 1 : -1, from = new THREE.Vector3(s * 0.25, 1.03, 0.22).applyMatrix4(this.chest.matrixWorld).applyMatrix4(inside), hand = new THREE.Vector3(s * RING.x, 0, RING.z - 0.12).applyMatrix4(this.halves[i]!.matrixWorld).applyMatrix4(inside);
      const [p, q] = arm.long, far = 1 + this.arming * Math.max(0, Math.min(0.4, from.distanceTo(hand) / (p + q - 0.02) - 1));
      this.bend(far > 1 ? { ...arm, long: [p * far, q * far] } : arm, from, hand, new THREE.Vector3(s * 1, 0.15, -0.2));
    });
    this.legs.forEach((leg, i) => {
      const { s, hip, foot } = LEGS[i]!, phase = stride + (i === 0 || i === 3 ? 0 : Math.PI), step = Math.sin(phase) * 0.42 * going, lift = Math.max(0, Math.cos(phase)) * 0.4 * going + raised[i]! + tuck * 0.75;
      this.bend(leg, v(hip).add(this.body.position), new THREE.Vector3(foot[0] * (1 + low * 0.35 - tuck * 0.45), lift, (foot[2] + step) * (1 - tuck * 0.3)), new THREE.Vector3(s * 0.75, 1, Math.sign(foot[2]) * 0.35));
    });
  }
}

/** A needle that comes up out of the ground, with its eye on top. */
export const needle = () => join([part(new THREE.CylinderGeometry(0.05, 0.035, 1.15, 10), STEEL, 0, 0.55), part(put(new THREE.TorusGeometry(0.075, 0.03, 7, 16), [0, 1.22, 0], [0, 0, 0], [0.8, 1.6, 1]), STEEL)]);
const BOW = 0xe23a42, TAILS = 0xb3263a;
/** The bow in the middle of her thread, which people hit to break it. */
export const knot = () => join([
  part(put(new THREE.SphereGeometry(0.17, 16, 12), [0, 0, 0], [0, 0, 0], [1.05, 0.95, 0.9]), BOW),
  ...[-1, 1].flatMap(s => [
    part(put(new THREE.TorusGeometry(0.17, 0.062, 9, 24), [s * 0.29, 0.08, 0], [0, 0, s * 0.35], [1.25, 0.85, 1]), BOW),
    part(put(new THREE.CapsuleGeometry(0.052, 0.26, 5, 10), [s * 0.15, -0.23, 0.03], [0, 0, s * 0.5]), TAILS),
  ]),
]);
/** A piece of thread that has come loose from it, from its middle outward. */
export const wisp = () => join([part(put(new THREE.CapsuleGeometry(0.028, 0.34, 4, 8), [0, 0.3, 0], [0, 0, 0.12]), TAILS), part(put(new THREE.CapsuleGeometry(0.026, 0.14, 4, 8), [-0.09, 0.53, 0], [0, 0, 0.75]), TAILS)]);
/** One for each hit that it takes, over the knot: bright while it is still to come. */
export const bead = (left: boolean) => () => part(new THREE.SphereGeometry(left ? 0.1 : 0.075, 14, 10), left ? 0xff6a5e : 0x4a3340);
/** The big wooden button that thread hangs on. */
export const button = () => join([part(new THREE.CylinderGeometry(0.62, 0.66, 0.2, 32), woods[3], 0, 0.1), part(put(new THREE.TorusGeometry(0.56, 0.07, 8, 32), [0, 0.21, 0], [Math.PI / 2, 0, 0]), woods[2]), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => bare(part(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12), woods[0], x! * 0.16, 0.205, z! * 0.16)))]);

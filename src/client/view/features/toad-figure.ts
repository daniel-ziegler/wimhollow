// The Wartlock: a toad living like a hermit crab in a shell that is also its wizard hat. It leans on its staff to stand.
import { finished } from '../ahead';
import * as THREE from 'three';
import { slump as hangs, type Crown } from './boss-stunned';
import type { Wears } from '../../pack/worn';
import type { Core } from './cores';
import { CHASE, SWINGS as CLAWS } from '../../../rules/features/bosses/alike';
import { GREAT, HUNT, LOB, TOAD, toadLies, type ToadAct } from '../../../rules/features/toad';
import { even, MARK } from '../face';
import { fuse } from '../fused';
import { ball, bar as barOf, blob, lerp, over, tube as tubeOf, v, type P } from './boss-figure';
import { BossLight } from './lit';
import { COLORS } from '../palette';
import { cracks, fallen, lids } from './toad-fall';
import { bare, boulder, join, leaf, part, put } from '../shapes';

const { plums, corals, teals, golds, woods, leaves, stones } = COLORS;
/** Its bars and tubes have a side less than the newer bosses'. */
const bar = (a: P, b: P, from: number, to: number, color: number, sides = 9) => barOf(a, b, from, to, color, sides);
const tube = (points: readonly P[], thick: (t: number) => number, color: number, rows = 24, sides = 9) => tubeOf(points, thick, color, rows, sides);

/** Moves and turns something already painted, with its ink line. */
function shift(shape: THREE.BufferGeometry, to: THREE.Vector3, turn: THREE.Quaternion) {
  const out = shape.getAttribute('aOut'), d = new THREE.Vector3();
  for (let i = 0; i < out.count; i++) { d.fromBufferAttribute(out, i).applyQuaternion(turn); out.setXYZ(i, d.x, d.y, d.z); }
  return shape.applyQuaternion(turn).translate(to.x, to.y, to.z);
}

// ---- the shell ----
const SPINE = new THREE.CatmullRomCurve3([[0, 0.92, 0.1], [0, 1.4, -0.32], [0.03, 1.98, -0.62], [0.09, 2.5, -0.86], [0.2, 2.86, -1.2], [0.34, 2.84, -1.56], [0.4, 2.58, -1.66]].map(p => v(p as unknown as P)));
const TURNS = 4.1;
/** A point on the shell: t goes from the brim to the tip, a around it, starting on top. */
export function onShell(t: number, a: number, out = 0): { at: THREE.Vector3; facing: THREE.Vector3 } {
  const mid = SPINE.getPoint(t), along = SPINE.getTangent(t), side = new THREE.Vector3(1, 0, 0).addScaledVector(along, -along.x).normalize(), up = new THREE.Vector3().crossVectors(side, along).negate();
  const facing = side.multiplyScalar(Math.sin(a)).addScaledVector(up, -Math.cos(a));
  const coil = (((t * TURNS * (1.25 - t * 0.25) - a / 6.2832) % 1) + 1) % 1; // where it is between two grooves
  const r = (0.06 + 1.06 * (1 - t) ** 1.12) * (0.86 + 0.2 * Math.sqrt(Math.sin(Math.PI * coil)));
  return { at: mid.addScaledVector(facing, r + out), facing };
}
function shell() {
  const rows = 110, sides = 36, at: number[] = [], index: number[] = [], parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k < sides; k++) at.push(...onShell(i / rows, (k / sides) * 6.2832).at.toArray());
  for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) { const a = i * sides + k, b = i * sides + ((k + 1) % sides); index.push(a, b, a + sides, b, b + sides, a + sides); }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); body.setIndex(index);
  parts.push(part(body, teals[1]));
  // A dark line in the groove, which winds all the way up.
  const groove: P[] = [];
  for (let a = 0.35 * 6.2832; a < TURNS * 6.2832; a += 0.22) {
    let low = 0, high = 1; // the t where the coil number reaches this turn
    for (let n = 0; n < 24; n++) { const t = (low + high) / 2; if (t * TURNS * (1.25 - t * 0.25) < a / 6.2832) low = t; else high = t; }
    if (low < 0.93) groove.push(onShell(low, a, 0.012).at.toArray());
  }
  parts.push(bare(tube(groove, t => 0.026 * (1 - t * 0.6), teals[0], 260, 5)));
  // The brim, like a hat's.
  const mouth = SPINE.getPoint(0), way = SPINE.getTangent(0), brim = new THREE.TorusGeometry(1.06, 0.13, 10, 44);
  brim.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way));
  parts.push(part(brim, teals[2], ...mouth.toArray()));
  const inside = new THREE.CircleGeometry(1.0, 30).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), way));
  parts.push(bare(part(inside, 0x1b3550, ...mouth.clone().addScaledVector(way, 0.05).toArray())));

  const mark = (outline: THREE.Shape, t: number, a: number, size: number, turn: number) => {
    const { at: spot, facing } = onShell(t, a, 0.004), flat = new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false, curveSegments: 10 });
    flat.scale(size, size, 1).rotateZ(turn).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing));
    parts.push(part(flat, golds[2], ...spot.toArray()));
  };
  const star = (points: number, deep: number) => new THREE.Shape(Array.from({ length: points * 2 }, (_, i) => { const r = i % 2 ? deep : 1, a = (i / points) * Math.PI; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); }));
  const moon = new THREE.Shape(); moon.absarc(0, 0, 1, 0.7, 5.6, false); moon.absarc(0.42, 0, 0.78, 5.35, 0.95, true);
  const four = star(4, 0.36), five = star(5, 0.45);
  ([[four, 0.12, 0.75, 0.2, 0.2], [five, 0.1, 5.75, 0.16, 0.3], [moon, 0.25, 0.25, 0.18, 0.4], [five, 0.13, 1.75, 0.16, 0], [four, 0.3, 1.2, 0.15, 0.5], [moon, 0.13, 4.6, 0.19, 2.6], [four, 0.31, 5.3, 0.16, 0], [five, 0.42, 0.7, 0.11, 0.4],
    [four, 0.46, 1.9, 0.11, 0], [five, 0.46, 5.9, 0.1, 0.2], [four, 0.27, 2.4, 0.14, 0.3], [moon, 0.4, 4.4, 0.12, 1], [four, 0.6, 0.9, 0.08, 0], [five, 0.62, 5.4, 0.07, 0], [five, 0.25, 3.6, 0.15, 0]] as [THREE.Shape, number, number, number, number][]).forEach(m => mark(...m));

  const grow = (shapes: THREE.BufferGeometry[], t: number, a: number) => {
    const { at: spot, facing } = onShell(t, a, -0.05), up = facing.clone().add(new THREE.Vector3(0, 0.9, 0)).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    parts.push(...shapes.map(s => shift(s, spot, turn)));
  };
  const toadstool = (s: number) => [
    part(new THREE.CylinderGeometry(0.05 * s, 0.075 * s, 0.26 * s, 9), stones[4], 0, 0.13 * s), part(put(new THREE.SphereGeometry(1, 18, 9, 0, 6.2832, 0, 1.7), [0, 0.22 * s, 0], [0, 0, 0], [0.21 * s, 0.17 * s, 0.21 * s]), corals[2]),
    ...[[0, 0], [0.8, 0.62], [2.6, 0.68], [4.4, 0.62], [5.6, 0.72]].map(([a, d]) => bare(blob([Math.sin(a!) * 0.21 * s * d!, (0.22 + 0.17 * Math.sqrt(1 - d! * d!)) * s, Math.cos(a!) * 0.21 * s * d!], [0.036 * s, 0.022 * s, 0.036 * s], golds[3]))),
  ];
  grow(toadstool(1.35), 0.2, 1.15); grow(toadstool(0.8), 0.13, 1.42); grow(toadstool(1.15), 0.24, 5.2); grow(toadstool(0.75), 0.33, 5.0); grow(toadstool(0.8), 0.55, 0.15);
  const moss = (s: number, seed: number) => [part(boulder(0.2 * s, seed).scale(1.3, 0.45, 1), leaves[2]), part(boulder(0.13 * s, seed + 3).scale(1.2, 0.5, 1), leaves[3], 0.13 * s, 0.05 * s, 0.06 * s)];
  grow(moss(1.2, 2), 0.17, 0.98); grow(moss(1, 5), 0.27, 5.4); grow(moss(1.1, 9), 0.08, 2.1); grow(moss(0.9, 4), 0.4, 0.1);
  return join(parts);
}

// ---- the toad ----
const HEAD: P = [0, 1.02, 0.52], WIDE: P = [0.94, 0.62, 0.78];
/** A point on the front of the head, from -1 to 1 across and up. */
const face = (x: number, y: number, out = 0): P => [HEAD[0] + x * WIDE[0] * (1 + out), HEAD[1] + y * WIDE[1] * (1 + out), HEAD[2] + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * WIDE[2] * (1 + out)];
function head() {
  const warts = [[-0.45, 0.62, 0.07], [0.1, 0.8, 0.06], [0.35, 0.72, 0.08], [-0.15, 0.62, 0.05], [0.86, 0.2, 0.08], [-0.86, 0.22, 0.08], [0.78, 0.42, 0.055], [-0.78, 0.45, 0.06], [0.93, 0.02, 0.05], [-0.93, 0, 0.055], [0.16, 0.5, 0.045]] as const;
  return join([
    part(put(ball(96, 64), HEAD, [0, 0, 0], WIDE), plums[2]), blob([0, 0.62, -0.18], [0.8, 0.58, 0.78], plums[1]),
    ...warts.map(([x, y, r]) => blob(face(x, y), [r, r * 0.8, r], plums[3])),
    ...[-1, 1].map(s => blob(face(s * 0.13, 0.3), [0.035, 0.028, 0.03], plums[0])).map(bare),
    ...[-1, 1].flatMap(s => [
      blob([s * 0.47, 1.5, 0.82], [0.33, 0.31, 0.3], plums[2]),
      ...([[0xffffff, 0.23, 0.95, 1.485, 0.49], [MARK, 0.2, 0.977, 1.477, 0.497]] as const).map(([color, r, z, y, x]) => bare(even(part(put(ball(96, 64), [s * x, y, z], [-0.35, 0, 0], [r, r * 1.04, 0.215]), color), 0.9))),
      // Heavy brows, low in the middle.
      part(put(new THREE.CapsuleGeometry(0.06, 0.38, 6, 16).rotateZ(Math.PI / 2), [s * 0.46, 1.665, 1.06], [0.15, s * 0.28, s * 0.36], [1, 1, 1.15]), plums[0]),
    ]),
  ]);
}
/** The pale lip's middle and half widths. */
const LIP: P = [0, 0.79, 0.6], LIP_WIDE: P = [0.93, 0.42, 0.8];
/** The line of the closed mouth: just where the lip comes out from under the head, so that it lies in the fold. */
function lips(): P[] {
  const front = (at: P, wide: P, x: number, y: number) => at[2] + wide[2] * Math.sqrt(Math.max(0, 1 - ((x - at[0]) / wide[0]) ** 2 - ((y - at[1]) / wide[1]) ** 2));
  return Array.from({ length: 41 }, (_, i): P => {
    const x = Math.sin((i / 40 - 0.5) * Math.PI) * 0.8;
    // Above the fold the head is in front, and below it the lip.
    let low = 0.6, high = 1.3;
    for (let n = 0; n < 30; n++) { const y = (low + high) / 2; if (front(LIP, LIP_WIDE, x, y) > front(HEAD, WIDE, x, y)) low = y; else high = y; }
    return [x, low - JAW[1], front(HEAD, WIDE, x, low) - JAW[2] + 0.008];
  });
}
/** The pale lower lip and throat, which drop when the mouth opens. Turns around the corners of the mouth. */
const JAW: P = [0, 0.95, 0.25];
const jaw = () => join([
  part(put(ball(96, 64), [0, LIP[1] - JAW[1], LIP[2] - JAW[2]], [0, 0, 0], LIP_WIDE), 0xcdb0bd), blob([0, 0.55 - JAW[1], 0.42 - JAW[2]], [0.68, 0.3, 0.62], 0xe2cbc9),
  bare(tube(lips(), t => 0.03 * Math.sin(Math.PI * (0.05 + 0.9 * t)) ** 0.6, plums[0], 90, 10)),
]);
/** How the closed shell stands: its opening flat on the ground, so that nobody can look in. */
const LIES = (() => { const way = SPINE.getTangent(0), pitch = Math.atan2(-way.z, way.y); return { pitch, z: -SPINE.getPoint(0).applyAxisAngle(new THREE.Vector3(1, 0, 0), pitch).z }; })();
const mouthInside = () => bare(blob([0, 0.9, 0.62], [0.8, 0.2, 0.66], 0x5f2848));

/** One leg out to the side, from the hip at 0,0,0. */
const LEGS: readonly { hip: P; knee: P; foot: P }[] = [[0.46, 0.72, 0.25], [0.02, 0.98, 0.0], [-0.42, 0.9, -0.42]].map(([z, wide, back]) => ({ hip: [0.62, 0.62, z!], knee: [wide!, 0.3, back! * 0.5], foot: [wide! + 0.24, -0.62, back!] }));
const leg = (s: number, { knee, foot }: (typeof LEGS)[number]) => {
  const k: P = [knee[0] * s * 0.8, knee[1], knee[2]], f: P = [foot[0] * s * 0.8, foot[1], foot[2]], mid = v(k).lerp(v(f), 0.52).toArray() as unknown as P;
  return join([bar([0, 0, 0], k, 0.12, 0.15, corals[1]), blob(k, [0.155, 0.15, 0.155], corals[2]), bar(k, mid, 0.13, 0.11, corals[2]), blob(mid, [0.115, 0.1, 0.115], corals[1]), bar(mid, f, 0.105, 0.012, corals[3])]);
};

// ---- its arms. Each turns around its shoulder. ----
const STAFF_ARM: P = [-0.72, 0.98, 0.72], CLAW_ARM: P = [0.72, 0.92, 0.7], WRIST: P = [0.42, -0.42, 0.62];
const GRIP: P = [-0.58, 0.34, 0.5];
const FLAME: P = [GRIP[0] - 0.02, 1.62, GRIP[2]];
function staff() {
  const [x, , z] = GRIP, bottom = -STAFF_ARM[1], fingers = [0, 1, 2].map(i => blob([x + 0.05, GRIP[1] + 0.12 - i * 0.12, z + 0.1], [0.13, 0.068, 0.075], plums[2], [0, 0.5, 0.1]));
  return join([
    tube([[x, bottom, z], [x + 0.05, bottom + 0.6, z], [x - 0.04, GRIP[1], z], [x + 0.05, 0.95, z], [x + 0.02, 1.2, z]], t => 0.085 + 0.02 * Math.sin(t * 17) + t * 0.025, woods[1], 30),
    tube([[x + 0.02, 1.14, z], [x - 0.3, 1.36, z], [x - 0.36, 1.72, z], [x - 0.1, 2.04, z], [x + 0.24, 1.98, z], [x + 0.27, 1.74, z]], t => 0.12 - 0.085 * t, woods[2], 34),
    tube([[x + 0.03, 1.12, z], [x + 0.26, 1.28, z], [x + 0.35, 1.46, z]], t => 0.1 - 0.08 * t, woods[2], 14),
    tube([[x - 0.02, 0.62, z], [x - 0.16, 0.74, z + 0.03], [x - 0.2, 0.9, z + 0.03]], t => 0.055 - 0.04 * t, woods[1], 10),
    part(put(leaf(0.24, 0.14, 0.5), [x - 0.19, 0.85, z + 0.03], [0.4, -0.9, 0.5]), leaves[2]),
    bar([0, 0, 0], [-0.4, -0.12, 0.2], 0.24, 0.19, plums[2], 14), blob([-0.4, -0.12, 0.2], [0.195, 0.19, 0.195], plums[2]), bar([-0.4, -0.12, 0.2], [x + 0.03, GRIP[1] - 0.02, z - 0.03], 0.185, 0.14, plums[2], 14),
    blob([x + 0.02, GRIP[1], z - 0.02], [0.17, 0.2, 0.16], plums[2]), ...fingers, blob([-0.3, 0.05, 0.28], [0.06, 0.05, 0.05], plums[3]), blob([-0.5, 0.06, 0.38], [0.05, 0.045, 0.04], plums[3]),
  ]);
}
/** A crab's pincer: a fat curve that comes to a point, with teeth on the inside. `s` is 1 for the upper finger. */
function pincer(s: number, long: number, thick: number) {
  const curve: P[] = [[0, 0, 0], [s * 0.2, 0.02, long * 0.3], [s * 0.2, 0.02, long * 0.66], [s * -0.06, 0, long]];
  const teeth = [0.35, 0.52, 0.69].map((t, i) => { const p = new THREE.CatmullRomCurve3(curve.map(v)).getPoint(t); return part(put(new THREE.ConeGeometry(0.055 - i * 0.008, 0.12, 6), [p.x - s * (thick * (1 - t ** 1.7 * 0.96) + 0.03), p.y, p.z], [0, 0, s * 1.571]), golds[3]); });
  return join([tube(curve, t => thick * (1 - t ** 1.7 * 0.96), corals[2], 22, 14), ...teeth]);
}
const PINCH: P = [WRIST[0] + 0.24, WRIST[1] + 0.05, WRIST[2] + 0.46];
const claw = () => join([
  blob([0.04, -0.02, 0.02], [0.26, 0.24, 0.26], plums[2]), bar([0, 0, 0], [0.3, -0.2, 0.3], 0.23, 0.17, plums[2], 14), blob([0.3, -0.2, 0.3], [0.19, 0.19, 0.19], corals[1]), bar([0.3, -0.2, 0.3], WRIST, 0.16, 0.2, corals[1], 12),
  blob([WRIST[0] + 0.03, WRIST[1], WRIST[2] + 0.24], [0.42, 0.33, 0.42], corals[2]),
  ...[[0.3, 0.25, 0.2], [0.02, 0.32, 0.28], [-0.22, 0.24, 0.16], [0.16, 0.29, 0.02], [0.12, 0.26, 0.46]].map(([x, y, z]) => blob([WRIST[0] + x!, WRIST[1] + y!, WRIST[2] + z!], [0.07, 0.05, 0.07], corals[3])),
  shift(pincer(-1, 0.86, 0.23), new THREE.Vector3(WRIST[0] - 0.14, WRIST[1] - 0.02, WRIST[2] + 0.46), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.1)),
]);
const finger = () => pincer(1, 0.9, 0.2);

let shapes: Record<'shell' | 'head' | 'inside' | 'jaw' | 'staff' | 'claw' | 'finger', THREE.BufferGeometry> & { legs: THREE.BufferGeometry[]; /** How high the lying shell has to be to rest on the ground. */ lies: number } | null = null;
function lowest(shape: THREE.BufferGeometry) {
  const turned = shape.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(LIES.pitch, 0, 0)));
  turned.computeBoundingBox();
  return -turned.boundingBox!.min.y - 0.06;
}
/** In small parts, for whoever makes it ahead. */
export function* toadSlowly(): Generator<void> {
  if (shapes) return;
  const outer = shell(); yield; const top = head(); yield;
  const rest = { inside: mouthInside(), jaw: jaw(), staff: staff() }; yield;
  const hands = { claw: claw(), finger: finger() }; yield;
  shapes = { shell: outer, head: top, ...rest, ...hands, legs: [-1, 1].flatMap(s => LEGS.map(l => leg(s, l))), lies: lowest(outer) };
}
const make = () => { if (!shapes) finished(toadSlowly()); return shapes!; };
/** Whether all its shapes are there, so that making one stops no picture. */
export const hasToad = () => shapes !== null;

/** The poses below are drawn for a blow at 1 second and an end at `end`. This fits them to how fast it really is. */
const fit = (age: number, { lands, lasts }: { lands: number; lasts: number }, blow: number, end: number) => age < lands ? (age / lands) * blow : blow + ((age - lands) / (lasts - lands)) * (end - blow);

/** How long its staff takes to come forward, in seconds, and how staff and body are turned before that: forward, outward, and around. */
const SWINGS = 0.17, OWN_SIDE = [-1, 0.7, -0.55] as const, ACROSS = [-0.1, -1.15, 0.6] as const;

export class ToadFigure {
  readonly group = new THREE.Group();
  /** All of it, which sinks into the ground after it is beaten. */
  private readonly whole = new THREE.Group();
  /** Which side its swing begins on while it runs after somebody. Each goes the other way from the last. */
  private swings = 1; private swung = { act: '', age: 0 };
  get swungBack() { return this.swings < 0; }
  private readonly cracks = cracks(); private readonly lids = lids();
  private readonly tilt = new THREE.Group(); // everything that leans with the body
  private readonly shell = new THREE.Group(); private readonly jaw = new THREE.Group(); private readonly staff = new THREE.Group();
  private readonly claw = new THREE.Group(); private readonly finger = new THREE.Group(); private readonly flame = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  /** Everything of it but the shell. */
  private readonly body: THREE.Object3D[] = []; private readonly lies: number;
  /** 0 while it is tucked into its shell, and 1 when it is all out. */
  private out = 1;
  private stride = 0; private going = 0; private jolt = 0; private time = 0;
  private readonly light = new BossLight();

  constructor() {
    const s = make();
    const add = (to: THREE.Group, shape: THREE.BufferGeometry) => this.light.add(to, shape);
    add(this.shell, s.shell); add(this.tilt, s.head); add(this.tilt, s.inside); add(this.jaw, s.jaw); add(this.staff, s.staff); add(this.claw, s.claw); add(this.finger, s.finger);
    this.jaw.position.set(...JAW); this.staff.position.set(...STAFF_ARM); this.claw.position.set(...CLAW_ARM); this.finger.position.set(...PINCH); this.flame.position.set(...FLAME);
    this.staff.add(this.flame); this.claw.add(this.finger);
    this.tilt.add(this.shell, this.jaw, this.staff, this.claw);
    s.legs.forEach((shape, i) => { const l = new THREE.Group(), { hip } = LEGS[i % 3]!; l.position.set(hip[0] * (i < 3 ? -1 : 1), hip[1], hip[2]); add(l, shape); this.legs.push(l); this.whole.add(l); });
    this.shell.add(this.cracks.group); this.tilt.add(this.lids);
    this.whole.add(this.tilt); this.group.add(this.whole);
    this.lies = s.lies;
    this.body.push(this.jaw, this.staff, this.claw, ...this.legs, ...this.tilt.children.filter(c => ![this.shell, this.jaw, this.staff, this.claw].includes(c as THREE.Group)));
    fuse(this.group);
  }

  /** How big the staff's flame burns. 1 is at rest, and it grows while a fireball is coming. */
  fire = 1;
  /** The swing of its staff that throws a fireball: from which side it comes, 1 for its own and -1 across the body, when that swing began, and from which pose. */
  private swing = { side: 1, begins: 0, from: [0, 0, 0] };
  /** How its staff and its body were turned in the last picture, and what it did then. */
  private was: { act: ToadAct; age: number; staff: number[] } = { act: 'wait', age: 0, staff: [0, 0, 0] };
  /** When it began to charge the fireball that it holds, in seconds of its attack. */
  get charges() { return this.swing.begins; }

  /** A blow landed. strong: 1 for most, and more for a heavy one. bright: how white it gets. */
  hurt(strong: number, bright: number, /** Not for the blows of others, see others.ts. */ jolts = true) { if (jolts) this.jolt = strong; this.light.hurt(strong, bright); }
  /** Goes on while the picture holds still: it is white for a moment, and so is its outline, which shows behind trees. */
  shine(ms: number) { this.light.shine(ms); }
  /** What elements leave on it. */
  wears(what: Wears | undefined, now: number) { this.light.worn.frame(what, this.group.rotation.y, now); }
  /** Where the staff's flame is in the world. */
  flameAt(to: THREE.Vector3) { return this.flame.getWorldPosition(to); }

  get core(): Core { return { on: this.tilt, at: [0, 1.1, 0], wide: 1.3 }; }
  get crown(): Crown { return { on: this.tilt, at: [0, 1.3, 1.0], up: 1.0, wide: 0.75 }; }

  /** act: what it does, and for how many seconds. moved: tiles since the last picture. */
  pose(act: ToadAct, age: number, moved: number, seconds: number) {
    this.time += seconds; this.stride += moved * 3.4;
    this.going += ((moved > 0.0008 ? 1 : 0) - this.going) * Math.min(1, seconds * 8);
    this.jolt *= Math.exp(-seconds * 8);
    // What it does to groups: it lifts its staff as for its rain, and crouches as before a rush, only longer.
    if (act === 'lob') { act = 'rain'; age = age < LOB.throws ? Math.min(age * TOAD.rain.starts / 0.6, TOAD.rain.starts) : TOAD.rain.starts + TOAD.rain.pours + Math.min(TOAD.rain.ends, age - LOB.throws); }
    else if (act === 'great') { const { starts, pours } = TOAD.rain; act = 'rain'; age = age < GREAT.lands ? Math.min(age, starts + ((age - starts) % (pours - 0.2))) : starts + pours + (age - GREAT.lands); }
    else if (act === 'hunt') { act = 'dash'; age = age < HUNT.aims ? Math.min(age, TOAD.dash.aims - 0.05) : age - HUNT.aims + TOAD.dash.aims; }
    if (act === 'swing' && (this.swung.act !== 'swing' || age < this.swung.age - 0.2)) this.swings = -this.swings;
    this.swung.act = act; this.swung.age = age;
    const { time, going, jolt } = this, breath = Math.sin(time * 1.9), haul = Math.sin(this.stride), step = Math.max(0, Math.cos(this.stride)) * going;
    // Standing, it hangs on its staff. Walking, it plants the staff ahead and hauls itself after it.
    let y = 0.12 + breath * 0.025 + Math.max(0, haul) * 0.16 * going, pitch = -0.2 + haul * 0.07 * going, roll = 0.09 + haul * 0.05 * going, turn = 0;
    let staffX = -step * 0.35, slump = 0, squash = 0, staffZ = 0, staffY = 0, clawX = 0.12 + breath * 0.04 + haul * 0.12 * going, clawY = 0, clawZ = 0, open = 0.12 + Math.max(0, Math.sin(time * 1.1)) * 0.16, jawX = Math.max(0, breath) * 0.02, fire = 1, scatter = 0;

    const beaten = act === 'beaten', fall = fallen(beaten ? age : 0);
    if (act === 'smash') {
      age = fit(age, TOAD.smash, 1, 1.95);
      const up = over(age, 0, 0.55), down = over(age, 0.87, 0.985), back = over(age, 1.45, 1.95), high = up * (1 - down);
      y += high * 0.3 - down * (1 - back) * 0.12; pitch += -high * 0.24 + down * (1 - back) * 0.2; roll += high * 0.12;
      clawX += -high * 2.05 + down * (1 - back) * 0.16; clawY = -0.32 * (up - back); open = lerp(open, 0.6, high); if (down > 0) open *= back; jawX += high * 0.12 + down * (1 - back) * 0.18;
      y += high * Math.sin(age * 60) * 0.012;
    } else if (act === 'slash') {
      age = fit(age, TOAD.slash, 0.7, 1.45);
      const back = over(age, 0, 0.45), cut = over(age, 0.58, 0.77), rest = over(age, 1.05, 1.45);
      turn = back * 0.75 * (1 - cut) - cut * 0.85 * (1 - rest); clawY = back * 1.0 * (1 - cut) - cut * 0.75 * (1 - rest); clawX += -0.5 * back * (1 - rest); open = lerp(open, 0.62, back * (1 - cut)); roll -= back * (1 - rest) * 0.05; y += back * (1 - rest) * 0.08;
    } else if (act === 'swing') {
      // The claw goes far out to one side with the whole body behind it, trembles there for a moment, and whips across.
      const dir = this.swings, lands = CHASE.lands * CLAWS.wartlock.slower, lasts = CHASE.lasts * CLAWS.wartlock.slower, back = over(age, 0, lands - 0.2), strain = over(age, lands - 0.3, lands - 0.1), hips = over(age, lands - 0.14, lands), cut = over(age, lands - 0.09, lands + 0.03), rest = over(age, lands + 0.18, lasts), stays = 1 - rest, wind = back + strain * 0.3;
      turn = dir * (-wind * 0.95 * (1 - hips) + 0.95 * hips * stays); clawY = dir * (-wind * 1.05 * (1 - cut) + 1.1 * cut * stays); clawX += -0.65 * back * stays - strain * 0.35 * (1 - cut); open = lerp(open, 0.7, back * (1 - cut));
      pitch += -strain * 0.2 * (1 - hips) + hips * 0.26 * stays; roll += dir * (wind * 0.1 * (1 - hips) - hips * 0.14 * stays); y += strain * 0.2 * (1 - hips) + Math.sin(over(age, lands - 0.16, lands + 0.08) * Math.PI) * 0.22 + strain * (1 - cut) * Math.sin(age * 60) * 0.015; jawX += (strain * 0.1 + cut * 0.35) * stays;
    } else if (act === 'dash') {
      // It crouches and shakes, then throws itself forward.
      const down = over(age, 0, 0.3), rush = over(age, TOAD.dash.aims - 0.04, TOAD.dash.aims + 0.08), low = down * (1 - rush);
      y += -low * 0.26 + rush * 0.12 + low * Math.sin(time * 55) * 0.015; pitch += -low * 0.16 + rush * 0.3; staffX = low * 0.25 - rush * 0.7; clawX += -down * 0.5; clawY = down * 0.95; open = lerp(open, 0.62, down); jawX += rush * 0.3; fire = 1 + down * 0.5; scatter = low * 0.4;
    } else if (act === 'double') {
      // A sweep one way, and back again before it has come to rest.
      const [one, two] = TOAD.double.lands, back = over(age, 0, one - 0.14), cut = over(age, one - 0.115, one + 0.055), again = over(age, two - 0.13, two + 0.055), rest = over(age, two + 0.25, TOAD.double.lasts), wind = over(age, one + 0.09, two - 0.13);
      const from = lerp(back, -1, cut), side = lerp(lerp(from, -1.2, wind), 1, again) * (1 - rest);
      turn = side * 0.85; clawY = side * 0.95; clawX += -0.5 * back * (1 - rest); open = lerp(open, 0.62, back * (1 - rest)); pitch += (Math.max(0, cut - wind) + again * (1 - rest)) * 0.12; jawX += back * (1 - rest) * 0.2; y += back * (1 - rest) * 0.08;
    } else if (act === 'rain') {
      // The staff goes straight up and shakes while the fire pours out of it.
      const { starts, pours, ends } = TOAD.rain, up = over(age, 0, starts) * (1 - over(age, starts + pours, starts + pours + ends)), kick = Math.max(0, 1 - (((age - starts) % TOAD.rain.every) / TOAD.rain.every) * 2) * (age > starts && age < starts + pours ? 1 : 0);
      y -= up * 0.2; roll -= up * 0.14; pitch -= up * 0.14; staffY = up * (0.5 + kick * 0.12); staffX = -up * 0.12 + up * Math.sin(time * 9) * 0.12; staffZ = up * Math.cos(time * 9) * 0.12; jawX += up * (0.14 + kick * 0.14); clawX -= up * (0.7 + Math.sin(time * 9) * 0.12); open = lerp(open, 0.6, up); fire = 1 + up * (0.2 + kick * 0.15);
    } else if (act === 'fire') {
      // It swings the staff far back while the ball grows on it, and whips it forward until it points at you. The next one comes from the other side.
      // With the staff in the air nothing holds it up, so it sinks onto its belly.
      const { lands, lasts } = TOAD.fire, { was } = this;
      if (was.act !== 'fire') this.swing = { side: 1, begins: 0, from: was.staff }; else if (age < was.age - 0.3) this.swing = { side: -this.swing.side, begins: age, from: was.staff };
      const { side, begins, from } = this.swing, rest = over(age, lands + 0.25, lasts), high = (begins ? 1 : over(age, 0, 0.4)) * (1 - rest);
      const back = over(age, begins, begins + 0.42), on = Math.min(1, Math.max(0, (age - lands + SWINGS) / SWINGS)) ** 1.7, after = 1 - Math.exp(-Math.max(0, age - lands) * 14), [bx, bz, bt] = side > 0 ? OWN_SIDE : ACROSS;
      const shakes = back * (1 - on) * 0.03 * Math.sin(age * 55), go = (i: number, drawn: number, end: number) => lerp(lerp(from[i]!, drawn, back), end, on) * (1 - rest);
      staffX = go(0, bx + shakes, 1.3) + 0.3 * after * (1 - rest); staffZ = go(1, bz, 0.05) - side * 0.35 * after * (1 - rest); turn = go(2, bt, side * 0.12) + side * 0.22 * after * (1 - rest);
      y += high * (back * 0.1 - 0.12) - on * high * 0.12; pitch += high * (-back * 0.16 + on * 0.42); roll += high * side * (0.1 * back - 0.2 * on); staffY = high * 0.5;
      jawX += high * (back * (1 - on) * 0.14 + on * 0.36); clawX -= high * 0.4; clawY = high * side * 0.3 * (on - back);
      // All of its flame goes into the ball, and it lights up again after that.
      fire = Math.max(0.01, 1 - over(age, begins, begins + 0.25)) + rest;
    } else if (act === 'beaten') {
      // It rears up as the shell cracks, staggers, and drops straight down onto its belly, where it lets go of everything.
      const { sways, limp, spread } = fall, rears = over(age, 0, 0.22) * (1 - over(age, 0.5, 1.2));
      y = fall.y; pitch = lerp(-0.2 - rears * 0.14, 0.02, spread); roll = lerp(roll, sways * 0.09, over(age, 0, 0.3)); staffZ = limp * 1.3 + rears * 0.2; staffY = limp * 0.12; clawX = lerp(clawX - rears * 0.7, 0.1, limp); clawY = limp * 0.6; jawX += rears * 0.3 + limp * 0.1; fire = Math.max(0.01, 1 - over(age, 0.1, 0.9)); open = lerp(0.5, 0.25, limp);
      slump = fall.slump; squash = fall.squash;
    } else if (act === 'dizzy') {
      // The staff slips, and it drops flat on its face.
      const { down: flat, reel, breath: slow, stirs } = hangs(age, toadLies());
      y -= flat * 0.42 - slow * 0.03; pitch += flat * 0.2 + slow * 0.02 - reel * 0.3; roll = lerp(roll, -0.12 + stirs * 0.04, flat); staffZ = flat * 1.15; staffY = flat * 0.2; clawX = lerp(clawX, 0.05, flat); clawY = flat * 0.75; jawX += flat * 0.22 + slow * 0.05; fire = 1 - flat * 0.75; scatter = flat; open = lerp(open, 0.45, flat);
    } else if (act === 'rise') {
      // It throws itself up out of the shell, rears with its claw and its staff in the air, and roars.
      const { bursts, lasts } = TOAD.rise, up = over(age, bursts - 0.1, bursts + 0.2), roar = over(age, bursts + 0.3, bursts + 0.5) * (1 - over(age, lasts - 0.25, lasts)), shakes = Math.sin(age * 44) * roar;
      y += Math.sin(Math.min(1, Math.max(0, (age - bursts + 0.1) / 0.5)) * Math.PI) * 0.7 + roar * 0.2; pitch += -roar * 0.26 + shakes * 0.012; roll += shakes * 0.015;
      clawX += -up * 0.6 - roar * 1.3; open = lerp(open, 0.75, roar); staffY = roar * 0.55; staffX = -roar * 0.25; staffZ = roar * 0.1; jawX += roar * 0.5; fire = up + roar * 1.8;
    }
    // Tucked in, only the shell is left. It breathes, and it rocks and rattles when something bothers it.
    const tucked = act === 'shell' || act === 'grumble', bursts = act === 'rise' ? over(age, TOAD.rise.bursts - 0.12, TOAD.rise.bursts + 0.12) : tucked ? 0 : 1;
    this.out = act === 'rise' ? bursts : this.out + (bursts - this.out) * Math.min(1, seconds * 7);
    const { out } = this, inside = 1 - out;
    if (inside > 0.001) {
      const cross = act === 'grumble' ? Math.sin(Math.min(1, age / TOAD.grumble.lasts) * Math.PI) : act === 'rise' ? Math.min(1, 0.3 + age / TOAD.rise.bursts) : 0;
      // Every few seconds something stirs in there, even when nobody is near.
      const stir = Math.max(0, Math.sin(time * 0.9)) ** 14;
      const shake = cross * (act === 'rise' ? 1.5 : 1);
      // It only rocks as far as its brim stays in the ground, so that it never opens.
      y = lerp(y, this.lies + Math.abs(Math.sin(time * 17)) * 0.03 * shake, inside); pitch = lerp(pitch, LIES.pitch + breath * 0.012 + Math.sin(time * 19) * 0.04 * shake, inside);
      roll = lerp(roll, Math.sin(time * 23) * 0.05 * shake + Math.sin(time * 6) * 0.035 * stir, inside); turn = lerp(turn, Math.sin(time * 15) * 0.13 * shake + Math.sin(time * 5) * 0.06 * stir, inside);
    }
    // Nothing of it shows until the shell has lifted off the ground.
    for (const part of this.body) { part.visible = out > 0.12; part.scale.setScalar(Math.max(0.04, out)); }
    // It isn't an enemy yet, so it isn't lit up as one.
    this.light.shows(out > 0.5 && !beaten);
    y -= jolt * 0.07; pitch -= jolt * 0.17;
    const swell = inside * breath * 0.03; this.tilt.scale.set(1 + jolt * 0.05 - swell * 0.5 + squash * 0.5, 1 - jolt * 0.09 + swell - squash, 1 + jolt * 0.05 - swell * 0.5 + squash * 0.5);
    this.tilt.position.y = y; this.tilt.position.z = inside * LIES.z; this.tilt.rotation.set(pitch, turn, roll, 'YXZ');
    this.staff.position.set(STAFF_ARM[0], STAFF_ARM[1] + staffY, STAFF_ARM[2]);
    // The staff stays upright while the body leans, because it is what holds the body up.
    this.staff.rotation.set(staffX - pitch, 0, staffZ - roll);
    if (act === 'walk' || act === 'wait') this.staff.position.y -= y + STAFF_ARM[0] * Math.sin(roll) - step * 0.14;
    this.claw.rotation.set(clawX, clawY, clawZ, 'YXZ'); this.finger.rotation.y = open; this.jaw.rotation.x = jawX;
    this.shell.rotation.set(slump * 0.1 + jolt * 0.14 + Math.sin(this.stride + 1) * 0.03 * going, 0, Math.sin(time * 1.3) * 0.012);
    this.was = { act, age, staff: [staffX, staffZ, turn] };
    this.fire = fire * out;
    this.cracks.open(beaten ? fall.open : 0); this.lids.visible = beaten && fall.shut;
    this.whole.position.y = beaten ? -fall.sunk : 0;
    this.legs.forEach((l, i) => {
      const s = i < 3 ? -1 : 1, phase = this.stride * 1.6 + i * 2.1, out = act === 'smash' || act === 'dizzy' || act === 'dash' ? 0.04 : 0;
      l.rotation.set(Math.sin(phase) * 0.28 * going, 0, s * (Math.max(0, Math.cos(phase)) * 0.26 * going + out + scatter * (0.34 + Math.sin(time * (act === 'dizzy' ? 2.7 : 14) + i * 2) * (act === 'dizzy' ? 0.04 : 0.1))));
      l.position.y = LEGS[i % 3]!.hip[1] - scatter * 0.25 + Math.max(0, y - 0.15) * 0.75;
      if (!beaten) return;
      // The feet stay where they are while the body comes down between them. The thump throws the legs up, and they plop down one by one.
      const { hip } = LEGS[i % 3]!, high = Math.max(0.27, hip[1] + y - 0.12), wide = 1 + fall.spread * 0.42;
      l.position.y = high; l.scale.set(wide, high / hip[1], wide); l.rotation.set(0, s * fall.spread * [-0.3, 0, 0.22][i % 3]!, s * fall.kicks[i]!);
    });
  }
}

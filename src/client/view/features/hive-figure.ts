// How the Grumblehive looks and moves: a fallen beehive with legs, a honey dipper and three bees. From the concept art.
import * as THREE from 'three';
import { CROWDED, HIVE } from '../../../rules/features/kinds/hive';
import { eye, onEgg, petal, piece, spot } from '../face';
import type { SeenImp } from '../../fight';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { COLORS, INK } from '../palette';
import { bare, join, part, put } from '../shapes';

type P = readonly [number, number, number];
const O: P = [0, 0, 0];
const v = (p: P) => new THREE.Vector3(...p);
const ball = (wide = 12, high = 9) => new THREE.SphereGeometry(1, wide, high);
const lathe = (points: readonly P2[]) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 28);
type P2 = readonly [number, number];
/** A limb or a run of honey along a curve, as thick as `thick` says from 0 at its start to 1 at its end. */
export function tube(points: readonly P[], thick: (t: number) => number, rows = 10, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map(v)), shape = new THREE.TubeGeometry(curve, rows, 1, sides), at = shape.getAttribute('position');
  for (let row = 0; row <= rows; row++) {
    const mid = curve.getPointAt(row / rows), r = thick(row / rows);
    for (let i = row * (sides + 1); i < (row + 1) * (sides + 1); i++) at.setXYZ(i, mid.x + (at.getX(i) - mid.x) * r, mid.y + (at.getY(i) - mid.y) * r, mid.z + (at.getZ(i) - mid.z) * r);
  }
  return shape;
}
/** Collects the parts of one shape. `in` places everything added inside it. */
export class Model {
  readonly parts: THREE.BufferGeometry[] = [];
  private place = new THREE.Matrix4();
  add(shape: THREE.BufferGeometry, color: number, at: P = O, turn: P = O, size: P | number = 1) { this.parts.push(part(put(shape, at, turn, size).applyMatrix4(this.place), color)); return this; }
  mark(shape: THREE.BufferGeometry, color: number, at: P = O, turn: P = O, size: P | number = 1) { this.add(shape, color, at, turn, size); bare(this.parts.at(-1)!); return this; }
  blob(color: number, at: P, size: P | number) { return this.add(ball(), color, at, O, size); }
  spot(color: number, at: P, size: P | number, turn: P = O) { return this.mark(ball(8, 6), color, at, turn, size); }
  in(at: P, turn: P, fn: () => void) { const old = this.place; this.place = old.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')).setPosition(...at)); fn(); this.place = old; return this; }
}

const { golds, woods, pinks } = COLORS, TAU = Math.PI * 2, AMBER = 0xf5a51f;
const STRAW = [0xe9ad3e, 0xd9952f, 0xf2be55] as const;
const RINGS: readonly (readonly [radius: number, y: number])[] = [[0.36, 0.3], [0.44, 0.41], [0.475, 0.53], [0.47, 0.65], [0.43, 0.77], [0.36, 0.88], [0.265, 0.975], [0.15, 1.04]];
const FEET: readonly P[] = [[-0.2, 0, 0.14], [0.2, 0, 0.14], [-0.17, 0, -0.18], [0.17, 0, -0.18]];
/** Where the throwing arm turns, where the legs begin, and the middle of the doorway. */
const SHOULDER: P = [-0.4, 0.62, 0.08], HIP = 0.32, DOOR: P = [0, 0.61, 0.375], TILT = -0.16;

function shapes() {
  const body = new Model();
  body.add(lathe([[0, 0.22], [0.34, 0.26], [0.44, 0.45], [0.46, 0.62], [0.41, 0.8], [0.3, 0.93], [0, 1.06]]), STRAW[1]);
  RINGS.forEach(([r, y], i) => body.add(new THREE.TorusGeometry(r, 0.068, 6, 24).rotateX(Math.PI / 2), STRAW[i % 2 ? 2 : 0], [0, y, 0]));
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU, [r, y] = RINGS[1 + i % 5]!;
    if (Math.cos(a) <= 0.55) body.add(new THREE.CapsuleGeometry(0.022, 0.1, 2, 5), woods[1], [Math.sin(a) * (r + 0.065), y, Math.cos(a) * (r + 0.065)], [0, a, 0.25]);
  }
  body.add(new THREE.TorusGeometry(0.25, 0.048, 7, 26), woods[2], [0, 0.61, 0.43], [TILT, 0, 0], [1.24, 1.08, 1]);
  // Honey runs over the top and out of the door.
  body.add(lathe([[0.27, 0.985], [0.3, 1.02], [0.24, 1.08], [0.12, 1.125], [0, 1.14]]), AMBER);
  for (const [a, long, w] of [[-0.95, 0.36, 0.055], [0.98, 0.42, 0.06], [2.2, 0.3, 0.05], [3.3, 0.4, 0.06], [4.4, 0.25, 0.05]] as const) {
    const at = (t: number): P => { const y = 1.03 - t * long, r = y > 0.97 ? 0.26 : 0.26 + Math.min(0.29, Math.sqrt(0.97 - y) * 0.52); return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const end = at(1), lit = at(0.97);
    body.add(tube([at(0), at(0.33), at(0.66), end], t => w * (0.8 + 0.5 * t ** 3)), AMBER).blob(AMBER, end, w * 1.35).spot(golds[3], [lit[0] * 1.13 - 0.015, lit[1] + 0.02, lit[2] * 1.13], w * 0.32);
  }
  body.spot(golds[3], [-0.12, 1.1, 0.12], [0.05, 0.016, 0.03], [0.5, 0, 0]);
  body.add(tube([[0, 0.395, 0.5], [0.02, 0.3, 0.52], [0.02, 0.24, 0.51]], t => 0.035 + 0.02 * t, 6), AMBER);
  // The arm that only balances.
  const hand: P = [0.55, 0.34, 0.4];
  body.add(tube([[0.4, 0.62, 0.08], [0.62, 0.52, 0.2], hand], t => 0.05 - 0.01 * t), woods[1]).blob(woods[2], hand, 0.065);

  const look = (kind: 'calm' | 'angry' | 'sore') => {
    const size: P = [0.32, 0.29, 0.21], egg = { at: O, size }, sore = kind === 'sore', angry = kind === 'angry', [w, h] = [0.083, 0.098];
    const on = (x: number, y: number, out: number, parts: THREE.BufferGeometry[]) => onEgg(egg, x, y, out, parts);
    const both = (fn: (s: number) => THREE.BufferGeometry[]) => [-1, 1].flatMap(fn);
    const shut = (s: number) => [-1, 1].map(q => bare(piece(new THREE.CapsuleGeometry(0.018, 0.1, 4, 8), INK, [0, q * 0.032, 0], [0, 0, Math.PI / 2 + s * q * 0.62])));
    // Petal brows as on the other creatures, but like drops of wax. Tilted down when it is about to throw.
    const brow = (s: number) => piece(petal(), woods[1], [s * w * 0.86, h * (angry ? 0.98 : 1.18), w * 0.42], [-0.12, 0, s * (angry ? 2.12 : 1.86)], [w * 0.36, w * 1.75, w * 0.34]);
    const mouth = angry || sore ? [...on(0, -0.145, 0, [spot(0x5a1f48, O, [0.053, sore ? 0.03 : 0.04, 0.014]), spot(pinks[2], [0, -0.018, 0.006], [0.031, 0.017, 0.012])])]
      : both(s => on(s * 0.016, -0.14, 0.003, [bare(piece(new THREE.CapsuleGeometry(0.009, 0.032, 4, 8), INK, O, [0, 0, s * 0.95]))]));
    const parts = [
      bare(piece(ball(22, 14), 0xf3cf94, O, O, size)), ...mouth,
      ...both(s => [...on(s * 0.141, 0.023, sore ? 0.012 : -0.004, sore ? shut(s) : eye(w, h, 0xc8661a, 0xffc75a)), ...on(s * 0.141, 0.023, 0, [brow(s)]), ...on(s * 0.243, -0.093, 0, [spot(0xec8f6a, O, [0.046, 0.027, 0.008])])]),
    ];
    return join(parts.map(p => put(p, DOOR, [TILT, 0, 0])));
  };

  // The arm with the dipper, around its shoulder.
  const arm = new Model(), dip = new Model(), palm: P = [-0.3, -0.12, 0.24], tip: P = [0.25, 0, 0.25];
  arm.add(tube([O, [-0.24, -0.02, 0.08], palm], t => 0.05 - 0.01 * t), woods[1]).blob(woods[2], palm, 0.065);
  arm.in(palm, tip, () => { arm.add(new THREE.CylinderGeometry(0.032, 0.03, 0.76, 10), woods[3], [0, 0.12, 0]); for (let i = 0; i < 5; i++) { const r = 0.115 - Math.abs(i - 2) * 0.018; arm.add(new THREE.CylinderGeometry(r, r, 0.035, 14), woods[3], [0, 0.46 + i * 0.056, 0]); } });
  // Its honey, around its own middle, so that it can grow back.
  dip.add(ball(18, 13), AMBER, O, O, [0.15, 0.17, 0.15]).spot(golds[3], [-0.05, 0.07, 0.115], [0.035, 0.045, 0.02]).add(tube([[0.04, -0.12, 0.08], [0.05, -0.24, 0.11], [0.05, -0.32, 0.11]], t => 0.03 + 0.012 * t, 6), AMBER);

  const legs = FEET.map(([x, , z]) => new Model().add(tube([[0, 0, 0], [x * 0.65, -0.12, z * 0.6], [x * 0.45, -0.3, z * 0.7]], t => 0.058 - 0.012 * t), woods[1]).blob(woods[0], [x * 0.45, -0.29, z * 0.7 + 0.05], [0.075, 0.04, 0.1]));

  const bee = new Model().blob(golds[1], O, [0.062, 0.058, 0.085]);
  bee.add(new THREE.TorusGeometry(0.056, 0.014, 5, 10), INK, [0, 0, -0.012]).mark(new THREE.TorusGeometry(0.044, 0.014, 5, 10), INK, [0, 0, -0.05]);
  for (const q of [-1, 1]) bee.add(petal(6, 6), 0xeaf7ff, [q * 0.02, 0.045, 0], [0.1, 0, -q * 0.9], [0.045, 0.14, 0.012]).spot(INK, [q * 0.028, 0.015, 0.075], 0.014);

  const whole = (m: Model) => join(m.parts);
  return { body: whole(body), calm: look('calm'), angry: look('angry'), sore: look('sore'), arm: whole(arm), dip: whole(dip), legs: legs.map(whole), bee: whole(bee), palm, tip };
}
let made: ReturnType<typeof shapes> | null = null;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => t * t * (3 - 2 * t), out3 = (t: number) => 1 - (1 - t) ** 3, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far the arm is turned: at rest, drawn back over the top, and after the throw. */
const REST = 0, BACK = -2.05, OVER = 0.55;

// Marked like people, so that nobody's see-through version shows on top of it.
const FILL = inkFill(marks(PERSON | SOLID)), LINE = inkLine(marks(PERSON | SOLID));

export class HiveFigure {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  /** Drawn over it when it is hit. */
  private readonly flash = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private readonly faces; private readonly arm; private readonly dip; private readonly legs; private readonly bees;
  private stride = 0;

  constructor() {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => {
      const whole = new THREE.Group();
      for (const [paint, order] of [[shadow, 0], [FILL, 1], [LINE, 1], [this.flash, 2]] as const) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); }
      to.add(whole);
      return whole;
    };
    this.group.add(this.body);
    this.body.rotation.order = 'YXZ';
    add(s.body, this.body);
    this.faces = { calm: add(s.calm, this.body), angry: add(s.angry, this.body), sore: add(s.sore, this.body) };
    this.arm = add(s.arm, this.body); this.arm.position.set(...SHOULDER);
    this.dip = add(s.dip, this.arm);
    this.dip.position.set(0, 0.62, 0).applyEuler(new THREE.Euler(...s.tip, 'YXZ')).add(new THREE.Vector3(...s.palm));
    this.dip.rotation.set(...s.tip, 'YXZ');
    this.legs = s.legs.map((leg, i) => { const l = add(leg, this.group), [x, , z] = FEET[i]!; l.position.set(x * 0.8, HIP, z * 0.8); return l; });
    this.bees = [0, 1, 2].map(() => add(s.bee, this.group));
  }
  dispose() { this.flash.dispose(); }

  pose(hive: SeenImp, now: number, seconds: number) {
    const { state } = hive, time = now / 1000 + hive.id * 1.7, t = hive.t, sinceHit = (now - hive.hitAt) / 1000, sp = clamp(hive.speed / HIVE.speed);
    this.stride += hive.speed * seconds * 6;
    const step = Math.sin(this.stride);
    let tall = 1 + Math.sin(time * 2.2) * 0.02 * (1 - sp), y = Math.abs(step) * 0.05 * sp, pitch = 0.05 * sp, roll = step * 0.11 * sp, turn = 0, arm = REST + step * 0.12 * sp, honey = 1, spin = 0, fall = 0, puff = 0;
    switch (state) {
      // It draws back with its whole body, and trembles just before it lets go.
      case 'wind': { const q = clamp(t / HIVE.wind), e = out3(Math.min(1, q * 1.5)); arm = mix(REST, BACK, e); pitch = -0.26 * e; turn = 0.3 * e; tall = 1 - 0.07 * e; roll = 0.08 * e + Math.sin(now * 0.09) * 0.02 * q; break; }
      case 'pounce': { const q = clamp(t / 110), rest = smooth(clamp((t - 170) / (HIVE.pounce - 170))); arm = mix(mix(BACK, OVER, out3(q)), 0.35, rest); pitch = mix(-0.26, 0.3, out3(q)) * (1 - rest * 0.8); turn = mix(0.3, -0.25, out3(q)) * (1 - rest); tall = 1 + 0.08 * Math.sin(q * Math.PI); honey = q < 0.35 ? 1 : 0; break; }
      // New honey swells on the dipper.
      case 'tired': { const q = clamp(t / HIVE.tired); arm = mix(0.35, REST, smooth(clamp(q * 2))) + step * 0.12 * sp; honey = smooth(clamp((q - 0.25) / 0.7)); break; }
      // It squats, puffs itself up and jiggles, more and more, until it pops off its own honey.
      case 'swell': { const q = clamp(t / CROWDED.swells), e = out3(Math.min(1, q * 2)); puff = 0.12 * e + 0.2 * q * q; tall = 1 - 0.2 * e + 0.1 * q; y = -0.07 * e; pitch = 0.1 * e; roll = Math.sin(now * (0.03 + 0.012 * q)) * (0.04 + 0.07 * q); arm = -0.5 * e; break; }
      // A hop out of it, and then as fast as its legs go, leaning far forward.
      case 'scoot': { const hop = clamp(t / 260); y = hop < 1 ? Math.sin(hop * Math.PI) * 0.42 : Math.abs(step) * 0.09; tall = hop < 1 ? 1 + 0.16 * Math.sin(hop * Math.PI) : 1; pitch = 0.3 * hop; roll = step * 0.17 * hop; arm = -0.9 + step * 0.25; honey = 1; break; }
      case 'hurt': { const e = 1 - smooth(clamp(t / HIVE.hurt)); pitch = -0.32 * e; arm = -0.7 * e; roll = Math.sin(t / 45) * 0.12 * e; break; }
      case 'dead': { const q = clamp(t / 260); fall = q; y = Math.sin(q * Math.PI) * 0.3; pitch = -1.1 * q; spin = q * 3; arm = -1.4 * q; break; }
      case 'sprout': { const e = out3(clamp(t / HIVE.sprout)); y = -1.25 * (1 - e); roll = Math.sin(time * 40) * 0.05 * (1 - e); break; }
    }
    const squash = sinceHit < 0.4 ? -0.24 * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26) : 0, nudge = 0.16 * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    tall *= 1 + squash;
    const wide = (1 + puff) / Math.sqrt(tall);
    this.group.visible = !(state === 'dead' && t > 300);
    this.group.position.set(hive.x + Math.sin(hive.hitDir) * nudge, 0, hive.z + Math.cos(hive.hitDir) * nudge);
    this.group.rotation.y = hive.facing + spin; this.group.scale.setScalar(1 - fall * 0.25);
    this.body.position.y = y; this.body.scale.set(wide, tall * (1 + puff * 0.4), wide); this.body.rotation.set(pitch - 0.08, turn, roll - 0.05);
    this.arm.rotation.x = arm;
    this.dip.visible = honey > 0.02; this.dip.scale.setScalar(Math.max(0.02, honey));
    this.legs.forEach((leg, i) => {
      // Legs across from each other go together.
      const w = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * sp;
      leg.position.y = HIP + Math.max(0, w) * 0.09 + (state === 'sprout' || state === 'dead' || (state === 'scoot' && t < 260) ? y : 0); leg.rotation.x = -w * 0.4;
    });
    const sore = state === 'hurt' || state === 'dead' || sinceHit < 0.25, angry = !sore && (state === 'wind' || state === 'pounce' || state === 'swell');
    this.faces.sore.visible = sore; this.faces.angry.visible = angry; this.faces.calm.visible = !sore && !angry;
    // The bees go round, wider and faster while it is upset.
    const upset = sore || angry ? 1 : 0;
    this.bees.forEach((bee, i) => {
      const a = time * (1.5 + upset) + i * TAU / 3, r = 0.5 + 0.09 * Math.sin(time * 2 + i * 2) + upset * 0.12;
      bee.position.set(Math.sin(a) * r, 1.28 + i * 0.09 + Math.sin(time * 5 + i * 2.1) * 0.06 + (state === 'sprout' ? y : 0), Math.cos(a) * r * 0.8);
      bee.rotation.set(0, a + Math.PI / 2, Math.sin(time * 9 + i) * 0.15);
    });
    const white = 1.6 - sinceHit * 11;
    this.flash.color.set(COLORS.golds[3]); this.flash.opacity = clamp(white); this.flash.visible = white > 0.01;
  }
}

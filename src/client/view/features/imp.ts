// The thistle imp: a plum bud with a big pink thistle for hair and small cross brows. It moves as in the combat prototype.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { IMP, windOf } from '../../../rules/features/imps';
import { tube } from '../model';
import { REMADE } from '../../../rules/features/kinds/remade';
import { againOf, stillOf, cutOf, IMPS, SECOND, THIRD } from '../../../rules/features/kinds/lighter';
import { tells, tempoOf } from '../../../rules/features/kinds/tells';
import { kindOf } from '../../../rules/features/kinds';
import { wayDone } from './closer-strip';
import type { Strip } from './figures';
import { CLOSERS } from '../../../rules/features/kinds/closers';
import { heaves } from '../../../rules/features/kinds/netter';
import { hump } from './beast';
import { reactsFor, springOf, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { ball, even, eye, onEgg, petal, piece, softBrow, spot } from '../face';
import { dark } from '../ink';
import { flashOf, litPart } from './lit';
import { bundleShape, netShape, rockShape } from './net-shapes';
import { COLORS, INK } from '../palette';
import { bare, join } from '../shapes';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const { violets, pinks, woods } = COLORS;
const TUFT = [violets[2], pinks[0], pinks[2], 0xf58fbd, 0xffc4dc];
/** The models are made in small units, and the imp is about 1 tile tall. */
const UNIT = 0.0275;
const TAU = Math.PI * 2;
type Three = readonly [number, number, number];
const FLAT: Three = [0, 0, 0];
/** A flat, pointed leaf that is closed on all sides, so that it gets a line all round. It points along +y from 0. */
const spike = () => petal(6, 6);

/** The body is an egg, and the face lies on it. */
const EGG = { at: [0, 12.5, 0], size: [10.4, 10.2, 9.4] } as const;
const LIP = 0x5a1f48, CHEEK = 0xd69ac0;
const fang = (x: number, y: number) => onEgg(EGG, x, y, 0.15, [piece(new THREE.ConeGeometry(0.62, 1.2, 8), 0xfffaf0, [0, -0.6, 0], [Math.PI, 0, 0])]);
/** Puffed cheeks, which stay when the eyes squeeze shut. */
const cheeks = () => [-1, 1].flatMap(s => [
  ...onEgg(EGG, s * 5.6, -2.3, -0.7, [piece(ball(), CHEEK, FLAT, FLAT, [2.3, 1.8, 1.4])]),
]);
/** Wide-set eyes and a tiny mouth, which opens when it is about to pounce. */
function face(angry: boolean) {
  const eyes = [-1, 1].flatMap(s => onEgg(EGG, s * 5, 1.2, -0.1, [...eye(3, 3.6), softBrow(3, 3.6, s, violets[2], true)]));
  const mouth = angry ? onEgg(EGG, 0, -2.5, 0, [spot(LIP, FLAT, [1.5, 1.6, 0.5]), spot(pinks[2], [0, -0.72, 0.2], [0.9, 0.64, 0.42])])
    : [-1, 1].flatMap(s => onEgg(EGG, s * 0.5, -2.05, 0.05, [bare(piece(new THREE.CapsuleGeometry(0.28, 0.95, 4, 8), INK, FLAT, [0, 0, s * 0.95]))]));
  return [...eyes, ...cheeks(), ...mouth, ...fang(0, angry ? -1.2 : -1.9)];
}
/** Eyes squeezed shut, > <, and a small open mouth. */
const sore = () => [
  ...[-1, 1].flatMap(s => onEgg(EGG, s * 4.9, 1.3, 0.1, [-1, 1].map(q => bare(piece(new THREE.CapsuleGeometry(0.75, 3.6, 4, 8), INK, [0, q * 1.15, 0], [0, 0, Math.PI / 2 + s * q * 0.62]))))),
  ...cheeks(), ...onEgg(EGG, 0, -2.5, 0, [spot(LIP, FLAT, [1.2, 1.2, 0.5])]),
];

/** The new version's hair stands up like a flame, so that nobody takes it for a thistlehog, whose petals lie in a low, wide dome. When it is about to pounce, it opens. */
const FLAME = { up: [0.95, 1.08, 1.2, 1.34, 1.5], long: [15, 18.5, 21, 23, 25], colors: [0xb93078, 0xe04a7c, 0xf5686c, 0xff9766, 0xffd38c] } as const;
/** A bent thorn at each side of its head. */
const thorn = (s: number) => piece(tube([[0, 0, 0], [s * 3.6, 1.2, 0.4], [s * 5.6, 4.6, 0.8], [s * 5.2, 8.6, 1]], t => 1.75 * (1 - t) + 0.12, 14, 8), 0xf3dcb0, [s * 7.2, 18, 0.6]);

/** The long thorn in its right hand that it slashes with, on a wooden grip. It points away from the hand and bends up. */
const BLADE = { bone: 0xf3dcb0, tip: 0xfff3d6 } as const;
const blade = () => [
  piece(new THREE.CapsuleGeometry(1.15, 4.6, 4, 8), woods[1], [-9.4, 0, 0], [0, 0, Math.PI / 2]),
  piece(ball(), woods[0], [-12.2, 0.1, 0], FLAT, [1.3, 2.3, 2.3]),
  piece(tube([[-12, 0, 0], [-18, 0.4, 0], [-24, 2.6, 0], [-29, 7, 0]], t => 2.3 * (1 - t ** 1.6) + 0.15, 18, 8), BLADE.bone, FLAT, FLAT, [1, 1, 0.62]),
];
/** What a slash leaves in the air: a thin crescent in front of it, lying flat. */
const crescent = () => {
  const wide = 0.9, parts = 18, at = (i: number, r: number) => { const a = wide * (2 * i / parts - 1); return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); };
  const s = new THREE.Shape([...Array.from({ length: parts + 1 }, (_, i) => at(i, 1)), ...Array.from({ length: parts - 1 }, (_, i) => at(parts - 1 - i, 1 - 0.15 * Math.sin((i + 1) / parts * Math.PI)))]);
  return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
};
/** Where its blade is, by how far a slash is along: turned back and up on its right, and across to its left. The second goes the other way. */
const HELD = { swing: 0.75, raise: -0.35, turn: 0 }, RIGHT = { swing: -0.75, raise: -0.85, turn: -0.65 }, LEFT = { swing: 2.35, raise: -0.3, turn: 0.75 }, OUT = { swing: 0.1, raise: -0.1, turn: -0.7 }, OVER = { swing: -0.3, raise: -0.5, turn: -0.25 }, CHOPPED = { swing: 1.25, raise: 0.35, turn: 0.35 };
type Hold = typeof HELD;
/** Drawn back much further, far out to its right, clear of its hair, and across itself on its left, for slashes that nothing on the ground shows (tells.ts). */
const WOUND: Hold = { swing: -0.35, raise: -0.62, turn: -0.35 }, CROSSED: Hold = { swing: 2.9, raise: -0.62, turn: 0.45 };
/** How far out the crescent is, in the model's units. */
const STREAK = 1.55 / UNIT;
const between = (a: Hold, b: Hold, q: number): Hold => ({ swing: mix(a.swing, b.swing, q), raise: mix(a.raise, b.raise, q), turn: mix(a.turn, b.turn, q) });

/** The Snare imp: the color of a pond, with hair like a wet mop that hangs to one side, and a coil of vines around its middle. */
const MOP = { up: [0.55, 0.8, 1.02, 1.22, 1.45], long: [15, 16.5, 17, 16, 14], colors: [0x1f6f6d, 0x2f9488, 0x56bda0, 0x9be0bd, 0xe6f6c4] } as const, POND = [0x1d5358, 0x2b7473, 0x3d9189] as const, VINE = [0xf3dcb0, 0xd9b678] as const;
/** The coil, one ring over the other from hip to shoulder. */
const coil = () => [0, 1, 2].map(i => piece(new THREE.TorusGeometry(10.9 - i * 0.25, 1, 7, 30), VINE[i % 2]!, [0, 8.2 + i * 1.9, 0], [Math.PI / 2 + 0.1 * (i - 1), 0.12, 0]));

/** The Healer imp: a camomile, golden brown with white petals, and a long staff with leaves at its top. */
const CAMOMILE = { up: [0.12, 0.3, 0.5, 1.15, 1.45], long: [17, 16.5, 15, 7, 5], colors: [0xf0e4d0, 0xfffaf0, 0xfff6e0, 0xf2b63d, 0xffcf4a] } as const, TEA = [0x8a5a3a, 0xb07a48, 0xd9a86a] as const;
/** Upright in its right hand. */
const staff = () => [
  piece(tube([[-10, -12, 0], [-10.6, 0, 0], [-9.6, 12, 0], [-10.4, 25, 0]], () => 1.05, 16, 7), woods[1]),
  ...[-1.1, -0.4, 0.4, 1.1].map((a, i) => piece(spike(), i % 2 ? 0x67a457 : 0x8cc864, [-10.4, 24, 0], [0, 0, a], [2.6, 10.5, 1.2])), piece(ball(), 0xffcf4a, [-10.4, 25.5, 0.8], FLAT, [2.3, 2.3, 2.3]),
];

function shapes(newer: boolean, snare: boolean, mender = false) {
  const plums: readonly number[] = snare ? POND : mender ? TEA : COLORS.plums;
  const torso = [
    even(piece(ball(32, 24), plums[2]!, EGG.at, FLAT, EGG.size), 0.5),
    piece(ball(), plums[0]!, [0, 20, -1.6], FLAT, [6.8, 3, 6]),
  ];
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const a = (i + row * 0.5) / 9 * TAU;
    if (Math.cos(a) > 0.45) continue; // not over the face
    torso.push(piece(spike(), plums[row]!, [Math.sin(a) * (8.6 - row * 1.6), 17 + row * 2.4, Math.cos(a) * (7.8 - row * 1.4)], [2.35, a, 0], [2.9, 9, 0.9]));
  }

  if (snare) torso.push(...coil()); else if (newer && !mender) torso.push(thorn(1), thorn(-1));

  const calm = face(false), angry = face(true), ouch = sore();
  const own = snare ? MOP : mender ? CAMOMILE : FLAME, tuft = (newer ? own.colors : TUFT).flatMap((color, k) => {
    const count = [12, 11, 9, 7, 3][k]!, up = (newer ? own.up : [0.2, 0.48, 0.78, 1.08, 1.4])[k]!, long = (newer ? own.long : [11, 13.5, 15, 16, 16])[k]!;
    return Array.from({ length: count }, (_, i) => {
      const a = (i + k * 0.5) / count * TAU, short = !newer && Math.cos(a) > 0.4 && k < 2 ? 0.62 : 1;
      return piece(spike(), color, [Math.sin(a) * (4 - k * 0.8), k * 0.5, Math.cos(a) * (4 - k * 0.8)], [Math.PI / 2 - up, a, 0], [1.75, long * short * (0.92 + (i * 7 % 5) * 0.04), 1]);
    });
  });
  const arm = (s: number) => dark(join([
    piece(new THREE.CapsuleGeometry(1.4, 6, 3, 7), plums[0]!, [s * 3.6, 0, 0], [0, 0, Math.PI / 2]),
    ...[-0.65, 0, 0.65].map(q => piece(spike(), plums[1]!, [s * 6.4, 0, 0], [Math.PI / 2, s * Math.PI / 2 + q, 0], [1.3, 5.6, 0.8])),
  ]));
  return { torso: join(torso), calm: join(calm), angry: join(angry), ouch: join(ouch), tuft: join(tuft), blade: newer && !snare && !mender ? join(blade()) : null, staff: mender ? join(staff()) : null, foot: dark(piece(ball(10, 7), woods[0], [0, 1.7, 1.4], FLAT, [3.1, 2, 4.4])), left: arm(1), right: arm(-1) };
}
const made: { [version: string]: ReturnType<typeof shapes> } = {};
let held: { bundle: THREE.BufferGeometry; open: THREE.BufferGeometry; rock: THREE.BufferGeometry } | null = null;


// Marked like people, so that nobody's see-through version shows on top of an imp.

/** How a Snare imp throws a rock: how long the arm takes to come over, where it lets go, as an angle that is 0 straight up and grows to the front, and how big the rock is. */
/** How it holds the rock up before a throw that has no mark. */
const HEAVES = { hurl: -0.3, aside: 0.12, reach: 0.55, rock: 1.2 };
const HURLS = 150, LETS_GO = 0.75, ROCK_SIZE = 1;
const OUT_RIGHT = new THREE.Vector3(-1, 0, 0), AIMS = new THREE.Vector3();

export class ImpFigure {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hair = new THREE.Group();
  /** Drawn over the imp when it is hit, and while it is about to jump. */
  private readonly flash = flashOf(); private readonly still = flashOf();
  private readonly calm; private readonly angry; private readonly ouch; private readonly feet; private readonly arms;
  private stride = 0;
  /** What the Healer imp raises. */
  private readonly staff: THREE.Object3D | null = null;
  /** What a Snare imp holds: its net rolled up, the one that it whirls over its head, and a rock. */
  private rolled = 1; private readonly bundle: THREE.Object3D | null = null; private readonly net: THREE.Object3D | null = null; private readonly rock: THREE.Object3D | null = null;
  /** The thorn that the new thistle imp slashes with. */
  private readonly streak: THREE.Mesh<THREE.ShapeGeometry, THREE.MeshBasicMaterial> | null = null;
  private readonly newer: boolean;

  /** snare: the one that throws nets, which has only one version. */
  constructor(private readonly snare = false, /** The one that heals, which has only one version too. */ mender = false) {
    const newer = snare || mender || REMADE.on, s = made[snare ? 'snare' : mender ? 'mender' : String(newer)] ??= shapes(newer, snare, mender);
    this.newer = newer;
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => {
      const whole = litPart(shape, this.flash);
      to.add(whole);
      return whole;
    };
    this.group.add(this.body);
    add(s.torso, this.body);
    this.calm = add(s.calm, this.body); this.angry = add(s.angry, this.body); this.ouch = add(s.ouch, this.body);
    this.hair.position.set(0, 21.8, -2.4); this.body.add(this.hair); add(s.tuft, this.hair);
    this.feet = [add(s.foot, this.group), add(s.foot, this.group)];
    this.arms = [add(s.left, this.body), add(s.right, this.body)];
    this.arms.forEach((a, i) => a.position.set(i ? -8.6 : 8.6, 12.5, 1));
    if (s.blade) {
      add(s.blade, this.arms[1]!);
      this.streak = new THREE.Mesh(crescent() as THREE.ShapeGeometry, new THREE.MeshBasicMaterial({ color: 0xfffdf0, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
      this.streak.visible = false; this.streak.renderOrder = 3; this.streak.position.y = 13; this.group.add(this.streak);
    }
    if (s.staff) { this.staff = add(s.staff, this.arms[1]!); }
    if (snare) {
      this.still.visible = false;
      const { bundle, open, rock } = held ??= { bundle: bundleShape(), open: netShape(), rock: rockShape() };
      this.bundle = add(bundle, this.arms[1]!); this.bundle.position.set(-9, -1, 1); this.bundle.scale.setScalar(1 / UNIT);
      // They don't light up with the imp, so that they look the same in its hand and in the air.
      this.net = litPart(open, this.still); this.group.add(this.net); this.rock = litPart(rock, this.still); this.arms[1]!.add(this.rock); this.rock.position.set(-9.6, 0, 0); this.net.visible = this.rock.visible = false;
    }
    this.body.rotation.order = 'YXZ';
    this.group.scale.setScalar(UNIT);
  }
  get bare() { return [this.calm, this.angry, this.ouch]; }
  dispose() { this.flash.dispose(); this.still.dispose(); this.streak?.geometry.dispose(); this.streak?.material.dispose(); }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, body } = this;
    return [{ flash, unit: 1 / UNIT, head: { on: this.hair, at: [0, 6.5, 1.5], wide: 0.27, tip: 0.12 }, brow: { on: body, at: [5, 15.4, 9.4], turn: 0.5 }, neck: { on: body, at: [0, 8.5, 0], wide: 0.3 }, back: { on: body, at: [0, 17, -7], wide: 0.3 },
      hands: this.arms.map((on, i) => ({ on, at: [i ? -8.5 : 8.5, 0, 0], way: [i ? -1 : 1, 0, 0.5] })) }];
  }
  get core(): Core { return { on: this.body, at: [0, 12.5, 0], wide: 0.29 }; }
  /** The rock or the net, until it flies. */
  get hand() { return !this.snare ? null : { on: this.throws ? this.net! : this.rock!, held: this.net!.visible || this.rock!.visible }; }
  /** Whether the net is what it throws, or threw last. */
  private throws = false;
  private leapt = false; private landed = -1e9;
  /** The poses follow the prototype, state by state. Heights are in the model's units. */
  pose(imp: SeenImp, now: number, seconds: number) {
    const time = now / 1000 + imp.id * 1.7, t = imp.t / 1000, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), sp = Math.min(1, imp.speed / IMP.speed);
    // Your own punch shows at once, and the server's answer follows.
    const state = sinceHit < 0.25 && imp.state !== 'dead' && imp.state !== 'slash' && !(imp.mad && imp.state !== 'hurt') ? 'hurt' : imp.state;
    let tall = 1, y = 0, pitch = 0, roll = 0, turn = 0, flare = 0, hurl: number | null = null, aside = 0.42, reach = 1, arms = 0, armX = 0, hot = 0, spin = 0, walk = 0, lifts = 0, held: Hold = HELD, /** How far its blade has grown for a slash that no mark on the ground shows. */ grown = 0;
    const tempo = tempoOf(imp.kind); this.stride += imp.speed * seconds * 3.6 * tempo.strides;
    switch (state) {
      case 'idle': case 'chase': {
        const run = state === 'chase' ? 1 : 0.6, up = Math.abs(Math.sin(this.stride));
        walk = sp;
        y = up * 4.5 * sp * run * (state === 'chase' ? tempo.bounds : 1); tall = 1 + (up - 0.5) * 0.12 * sp + (1 - sp) * Math.sin(time * 2.4) * 0.025;
        pitch = 0.16 * sp * run; roll = Math.sin(this.stride) * 0.1 * sp; turn = (1 - sp) * Math.sin(time * 0.9) * 0.3; arms = 0.35 * run; armX = Math.sin(this.stride) * 0.5 * sp;
        break;
      }
      case 'wind': {
        const wind = windOf(imp), q = clamp(imp.t / wind), e = out3(Math.min(1, q * 1.6)), last = imp.t > wind - IMP.lock;
        // It stands tall under its net and sways with it.
        if (this.snare) { tall = 1 + 0.08 * e; pitch = -0.12 * e; roll = Math.sin(t * 15) * 0.1 * e; flare = 0.35 * e; arms = 1.9 * e; hot = last ? 0.45 : 0.12 * e * (0.5 + 0.5 * Math.sin(t * 24)); { const back = smooth(clamp((q - 0.62) / 0.2)), on = clamp((q - 0.86) / 0.14) ** 1.5; pitch += -0.16 * back + 0.55 * on; armX = -0.9 * on; this.whirls(q, t); this.net!.position.z = -9 * back + 25 * on; this.net!.position.y -= 7 * on; } break; }
        // It runs up with its blade drawn back, and stands still just before the slash.
        if (this.streak && !imp.mad) walk = sp;
        if (this.streak) { held = between(HELD, RIGHT, e); y = Math.abs(Math.sin(this.stride)) * 3 * sp; tall = 1 - 0.1 * e; pitch = 0.12 * sp - 0.1 * e; flare = e * 0.7 + (last ? 0.4 : 0); arms = 0.5 * e; hot = last ? 0.5 : 0.2 * e * (0.5 + 0.5 * Math.sin(t * 24)); if (tells(imp.kind)) { grown = e; held = between(HELD, WOUND, e); pitch -= 0.22 * e; tall = 1 + 0.14 * e; y += 3 * e; } break; }
        tall = 1 - 0.3 * e; pitch = -0.3 * e; roll = Math.sin(time * 48) * 0.035 * q; flare = e * 1.1 + (last ? 0.4 : 0); arms = e;
        hot = last ? 0.5 : (imp.mad ? 0.36 : 0.2) * e * (0.5 + 0.5 * Math.sin(t * 24));
        break;
      }
      // The Healer imp stands on its toes and holds its staff up high, which trembles more and more.
      case 'swell': { const e = out3(clamp(imp.t / 260)); lifts = e; tall = 1 + 0.13 * e + 0.03 * Math.sin(t * 14); y = 2.5 * e; pitch = -0.1 * e; roll = Math.sin(t * 22) * 0.04 * clamp(t); flare = 0.5 * e; arms = 1.4 * e; break; }
      // One arm: it reaches far behind itself with the rock, turns its whole body after it, and hurls it forward over its shoulder. It leaves the hand at the very end.
      case 'snarl': {
        const long = heaves(), left = long - imp.t, back = out3(clamp(imp.t / (long * 0.55))), dips = hump(clamp(imp.t / (long * 0.35))), on = clamp(1 - left / HURLS) ** 1.6;
        hurl = mix(mix(-2.6, -0.95, back), LETS_GO, on); aside = mix(0.5 + 0.55 * back, 0.42, on); reach = 1 + 0.25 * back + 0.25 * on;
        tall = 1 - 0.16 * dips - 0.08 * back + 0.2 * on; pitch = 0.22 * dips - 0.34 * back + 0.62 * on; turn = -1.05 * back + 1.35 * on; roll = 0.16 * back - 0.2 * on + Math.sin(t * 40) * 0.02 * back * (1 - on);
        arms = 0.7 * back; flare = 0.4 * back - 0.6 * on; hot = left < 200 ? 0.45 : 0.14 * back;
        this.rock!.scale.setScalar(Math.max(0.001, clamp(imp.t / 110) * ROCK_SIZE * (tells(imp.kind) ? HEAVES.rock : 1) / UNIT));
        // Without a mark where it lands, it heaves a bigger rock up high above its hair, where it shows from every side.
        if (tells(imp.kind)) { hurl = mix(mix(-2.6, HEAVES.hurl, back), LETS_GO, on); aside = mix(HEAVES.aside * back, 0.3, on); reach = 1 + HEAVES.reach * back; tall = 1 - 0.2 * dips + 0.14 * back; pitch = 0.25 * dips - 0.3 * back + 0.62 * on; turn = -0.25 * back + 0.5 * on; roll = Math.sin(t * 40) * 0.03 * back * (1 - on); arms = 1.2 * back; hot = left < 200 ? 0.2 : 0; }
        break;
      }
      case 'snap': case 'pounce': if (this.snare && state === 'snap') {
        // The arm goes on past its knees and pulls the body after it.
        const q = out3(clamp(imp.t / 170)), rest = smooth(clamp((imp.t - 170) / 130));
        hurl = mix(mix(LETS_GO, 2.5, q), 2.2, rest); reach = 1.5 - 0.5 * q; pitch = mix(0.28, 0.62, q) * (1 - 0.6 * rest); turn = mix(0.3, 0.75, q) * (1 - rest); y = Math.sin(clamp(imp.t / 200) * Math.PI) * 3; arms = 0.7; flare = -0.25 * (1 - rest); break;
      }
      if (this.snare) { const q = out3(clamp(imp.t / 180)); pitch = 0.55 * q; arms = 1.1; armX = -1.3 * q; flare = -0.2; break; } { const q = clamp(imp.t / IMP.pounce); y = Math.sin(q * Math.PI) * 13; tall = 1.1; pitch = 0.75 - 0.4 * q; arms = 1.3; armX = -1.1; flare = -0.35; hot = 0.2; break; }
      // For whoever shoots at it: it sinks down like a cat, wriggles more and more with its blade high behind it, and freezes. Then it flies at them stretched out, and chops down as it lands.
      case 'crouch': {
        const C = CLOSERS.imp, q = clamp(imp.t / C.wind), e = out3(Math.min(1, q * 1.8)), last = imp.t > C.wind - C.lock;
        held = between(HELD, OVER, e); tall = 1 - 0.34 * e - (last ? 0.08 : 0); pitch = -0.12 * e; roll = last ? 0 : Math.sin(t * 30) * 0.13 * e * q; turn = last ? 0 : Math.sin(t * 30 + 1) * 0.12 * e * q; flare = e * 0.55 + (last ? 0.45 : 0); arms = 1.25 * e; armX = 0.2 * e; hot = last ? 0.6 : 0.32 * e * (0.55 + 0.45 * Math.sin(t * 26)); break;
      }
      case 'spring': {
        const q = wayDone(imp), chop = smooth(clamp((q - 0.62) / 0.3)), off = 1 - smooth(clamp(q / 0.25));
        held = between(OVER, CHOPPED, chop); y = Math.sin(Math.min(1, q * 1.02) * Math.PI) * 34 + 3; tall = 1.34 - 0.12 * off - 0.2 * chop; pitch = mix(0.4, -0.05, q) + 0.75 * chop; arms = 1.5 - 0.6 * chop; armX = 0.7 - 1.7 * chop; flare = -0.45; hot = 0.35; break;
      }
      // The second slash comes out of the first: it draws back a little further on the other side.
      case 'peek': { const e = out3(clamp(imp.t / 220)), last = imp.t > againOf() - stillOf(); held = imp.form === THIRD ? between(OUT, RIGHT, e) : between(LEFT, { ...LEFT, swing: LEFT.swing + 0.35, raise: -0.8, turn: LEFT.turn + 0.2 }, e); walk = sp; y = Math.abs(Math.sin(this.stride)) * 3 * sp; tall = 1 - 0.1 * e; flare = e * 0.7 + (last ? 0.4 : 0); arms = 0.5; hot = last ? 0.5 : 0.2 * e; if (tells(imp.kind)) { grown = 1; held = imp.form === THIRD ? between(OUT, WOUND, e) : between(LEFT, CROSSED, e); pitch = -0.22 * e; tall = 1 + 0.14 * e; y += 3 * e; } break; }
      case 'slash': { const second = imp.form === SECOND, q = out3(clamp(imp.t / 140)), hop = clamp(imp.t / IMPS.cut); if (tells(imp.kind)) grown = 1; held = second ? between(LEFT, OUT, q) : between(RIGHT, LEFT, q); y = Math.sin(hop * Math.PI) * 4; tall = 1 + 0.08 * (1 - hop); pitch = 0.3 * q; flare = -0.25; arms = 0.9; hot = 0.15 * (1 - hop); break; }
      case 'tired': { const q = clamp(imp.t / kindOf(imp).tired); held = between(OUT, HELD, smooth(clamp((q - 0.6) / 0.4))); tall = 1 - 0.26 * Math.exp(-t * 7) + Math.sin(time * 11) * 0.03; roll = Math.sin(t * 9) * 0.12 * (1 - q); turn = Math.sin(t * 7) * 0.25 * (1 - q); flare = -0.3 * (1 - q); arms = -0.3; break; }
      case 'hurt': { const q = clamp(Math.min(imp.state === 'hurt' ? imp.t / IMP.hurt : 0, sinceHit / 0.5) || sinceHit / 0.5), e = reacts.bend * (1 - smooth(q)); y = Math.sin(Math.min(1, q * 1.5) * Math.PI) * 5 * reacts.bend; pitch = -0.5 * e; arms = 1.2 * e; flare = 0.5 * e; break; }
      case 'dead': { const q = clamp(imp.t / 220); y = Math.sin(q * 1.6) * 14 * reacts.fling; pitch = -0.9 * q; spin = q * 5 * reacts.fling; tall = 1 + q * 0.15; arms = 1.4; flare = 0.8; break; }
      case 'sprout': { const q = clamp(imp.t / IMP.sprout), u = (q - 0.45) / 0.55 - 1, e = q < 0.45 ? 0.32 * out3(q / 0.45) : 0.32 + 0.68 * (1 + 2.4 * u ** 3 + 1.4 * u ** 2); y = -30 * (1 - e); roll = q < 0.55 ? Math.sin(time * 40) * 0.05 : 0; flare = q < 0.5 ? -0.35 : 0.3 * (1 - q); arms = 1 - q; break; }
    }
    // It comes down hard after its leap.
    if (imp.state === 'spring') this.leapt = true; else if (this.leapt) { this.leapt = false; this.landed = now; }
    const since = now - this.landed;
    if (since < 300) tall *= 1 - 0.45 * Math.exp(-since / 90) * Math.cos(since / 45);
    if (this.rock) { this.rock.visible = state === 'snarl'; if (state === 'snarl') this.throws = false; else if (state === 'wind') this.throws = true; }
    if (this.net) { this.net.visible = state === 'wind'; const has = state === 'idle' || state === 'chase' || state === 'hurt' || state === 'sprout', b = this.bundle!; /* It rolls up its next net, which doesn't pop up in its hand. */ this.rolled = !has ? 0 : Math.min(1, this.rolled + seconds * 4); b.visible = this.rolled > 0; b.scale.setScalar(Math.max(0.01, (1 - (1 - this.rolled) ** 3)) / UNIT); }
    // A hit squashes it for a moment, and nudges it before the server's push arrives.
    const squash = springOf(imp, sinceHit, 0.42), nudge = 0.24 * reacts.jerk * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    // It trembles while the hit holds the picture.
    const shiver = sinceHit < 0.1 ? Math.sin(now * 0.11) * 0.05 * reacts.jerk : 0;
    tall *= 1 + squash;
    const wide = 1 / Math.sqrt(Math.max(0.4, tall));
    this.group.visible = !(imp.state === 'dead' && imp.t > 220);
    this.group.position.set(imp.x + Math.sin(imp.hitDir) * nudge + Math.cos(imp.hitDir) * shiver, 0, imp.z + Math.cos(imp.hitDir) * nudge - Math.sin(imp.hitDir) * shiver);
    this.group.rotation.y = imp.facing + spin;
    this.body.position.y = y; this.body.scale.set(wide, tall, wide); this.body.rotation.set(pitch - 0.2, turn, roll);
    const opens = this.newer ? 0.6 : 0.34, lower = this.newer ? -0.2 : 0.14;
    this.hair.scale.set(1 + Math.max(-0.5, flare * opens), 1 + Math.abs(flare) * lower, 1 + Math.max(-0.5, flare * opens)); this.hair.rotation.x = -pitch * 0.6 - 0.1;
    this.arms[0]!.rotation.set(0, armX, arms * 0.9 - 0.35); this.arms[1]!.rotation.set(0, armX, -arms * 0.9 + 0.35);
    if (this.snare) {
      const arm = this.arms[1]!; arm.scale.setScalar(reach);
      if (hurl !== null) arm.quaternion.setFromUnitVectors(OUT_RIGHT, AIMS.set(-aside, Math.cos(hurl), Math.sin(hurl)).normalize());
    }
    // The staff stays upright, whatever its arm does.
    if (this.staff) { const arm = this.arms[1]!; arm.rotation.set(0, 0.2 + armX * 0.3, 0.05 + Math.sin(this.stride) * 0.08 * sp); arm.position.y = 12.5 + 9 * lifts; }
    if (this.streak) {
      turn += held.turn; this.body.rotation.y = turn;
      this.arms[1]!.rotation.set(0, held.swing, held.raise);
      const q = state === 'slash' ? clamp((imp.t - 30) / 190) : state === 'spring' ? clamp((wayDone(imp) - 0.62) / 0.38) : 1, way = imp.form === SECOND ? -1 : 1;
      this.streak.visible = q > 0 && q < 1; this.streak.material.opacity = 0.9 * (1 - q ** 3);
      this.streak.position.y = 13 + (state === 'spring' ? y * 0.75 : 0);
      // It leaps with its blade far out.
      const long = state === 'spring' || state === 'crouch' ? 1.35 : 1 + 0.85 * grown; this.arms[1]!.scale.set(long, long + 0.35 * grown, long + 0.35 * grown);
      this.streak.rotation.set(0, way * mix(-0.7, 0.2, out3(q)), way * 0.12); this.streak.scale.set(way * STREAK, STREAK, STREAK);
    }
    const w = Math.sin(this.stride) * walk, air = y > 1 ? y * 0.8 : 0, under = state === 'sprout' ? y : 0;
    this.feet[0]!.position.set(4.4, Math.max(0, w) * 3 + air + under, w * 5); this.feet[1]!.position.set(-4.4, Math.max(0, -w) * 3 + air + under, -w * 5);
    // Feet first, like a bird of prey.
    if (state === 'spring') { const q = wayDone(imp), out = Math.sin(clamp(q * 1.3) * Math.PI / 2) * (1 - clamp((q - 0.8) / 0.2)); this.feet.forEach((f, i) => { f.position.y += 3 * out; f.position.z = 9 * out; f.position.x = (i ? -1 : 1) * (4.4 + 2.2 * out); f.rotation.x = -0.9 * out; }); } else for (const f of this.feet) f.rotation.x = 0;
    // Also when it is too mad to stop, or those hits would seem to do nothing.
    const sore = state === 'hurt' || state === 'dead' || sinceHit < 0.25 || !!imp.wince;
    const angry = !sore && (state === 'wind' || state === 'pounce' || state === 'peek' || state === 'slash' || state === 'snarl' || state === 'snap' || state === 'crouch' || state === 'spring');
    this.ouch.visible = sore; this.angry.visible = angry; this.calm.visible = !sore && !angry;
    const blink = whiteAt(imp, now);
    this.flash.color.set(blink > hot ? COLORS.golds[3] : COLORS.corals[2]); this.flash.opacity = Math.min(1, Math.max(blink, hot));
    this.flash.visible = this.flash.opacity > 0.01;
  }
  /** The net opens over its head and turns faster and faster. q: how far along it is, t: seconds. */
  private whirls(q: number, t: number) {
    const open = out3(Math.min(1, q * 2.2)) * (0.62 + 0.38 * q), size = open / UNIT;
    this.net!.position.set(0, 41 + 3 * q, 0); this.net!.scale.set(size, size * 0.8, size);
    this.net!.rotation.set(0.16 * Math.sin(t * 15), -(t * 7 + t * t * 9), 0.16 * Math.cos(t * 15));
  }
}
/** Where its next slash hits. In a raid it jumps, which lands about there too. */
export function slashStrip(imp: SeenImp): Strip | null {
  if (tells('imp')) return null;
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { far, arc } = cutOf(size * reach), strip = { long: far, wide: 0, arc, look: 'cut' as const }, { state, t } = imp;
  if (state === 'wind' || state === 'peek') return { ...strip, fill: t / (state === 'wind' ? windOf(imp) : againOf()), show: clamp(t / 110), aims: true, side: state === 'wind' || imp.form === THIRD ? 1 : -1 };
  return state === 'slash' ? { ...strip, fill: 1, show: 1 - clamp(t / IMPS.cut), aims: false } : null;
}

// The Bellstilt: a bellflower that hangs under three long stilts. The bell turns, and the stilts don't: each foot stays where
// it was put until it takes its next step. Every part keeps to its own ring around the middle, so that none can touch another:
// the bell stays inside BELL, and shins and feet outside it.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { BELLSTILT } from '../../../rules/features/bellstilt-cloud';
import { wrap } from '../../../rules/features/imps';
import { reactsFor, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { ball, softBrow, eye, MARK, onEgg, petal, piece, spot, type Egg } from '../face';
import { tube as bent } from '../model';
import { flashOf, litPart } from './lit';
import { COLORS } from '../palette';
import { bare, join } from '../shapes';
import { soft, times, toward, type Corner, type Tones } from '../soft';
import type { TierId } from '../../../rules/features/kinds/ranks';
import type { Figure } from './figures';
import { smooth } from '../../../rules/numbers';

const { golds, corals, pinks } = COLORS, TAU = Math.PI * 2;
export const PETAL = 0x8fd0ec, DEEP = 0x4f9ccb, PALE = 0xe4f6fb;
const STEM = 0x9c4a5a, JOINT = 0xd9776a, LEAVES = 0x3f7f7c, BLUSH = 0xe9a0c4, ACID = 0xc9ec6b, POISON = 0xa45fdc;
/** The bell's size, how high it hangs, and where knees and feet may be, all in tiles. */
const SIZE = 0.72, HIGH = 1.55, KNEE = 0.88, ARCH = 0.1, FOOT = { near: 0.72, rest: 0.8, far: 0.92, aside: 0.3 };
/** Which way each stilt stands. The camera looks from (1, 1), and none of them ever stands in front of the face that looks at it. */
const WAYS = [Math.PI / 4 + 1.2, Math.PI / 4 - 1.2, Math.PI / 4 + Math.PI];
/** How much of its own color the poison covers at the most. */
const TINT = 0.5;
/** Seconds that a step takes, how far a foot is behind when it takes one, and how high it is lifted. */
const STEP = 0.13, LAG = 0.1, LIFT = 0.16;

type Three = readonly [number, number, number];
const FLAT: Three = [0, 0, 0];
/** A tube that is `thick(t)` wide along its way from 0 to 1. */
const tube = (points: readonly Three[], thick: (t: number) => number, rows = 20, sides = 9) => bent(points, thick, rows, sides);
/** Six soft petals: the bell is a little wider at each, and its rim flares there. */
function petals(profile: readonly (readonly [number, number])[]) {
  const shape = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 48), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), low = Math.max(0, (-y - 0.35) / 0.55), wave = Math.cos(Math.atan2(x, z) * 6), wide = 1 + 0.05 * wave + low * 0.12 * wave;
    p.setXYZ(i, x * wide, y - low * low * 0.17 * wave, z * wide);
  }
  return shape;
}

type Mood = 'calm' | 'angry' | 'sore';
/** The front of the bell, before it gets its size. */
const HEAD: Egg = { at: [0, -0.42, 0], size: [0.5, 1.15, 0.565] };
function face(mood: Mood) {
  const w = 0.125, h = 0.148, k = 0.095, up = mood === 'angry', fang = (x: number, y: number) => piece(new THREE.ConeGeometry(0.018, 0.042, 8), 0xfffaf0, [x, y, 0.012], [Math.PI, 0, 0]);
  const smile = ([[-0.55, -0.22], [-0.25, 0.08], [0, 0.18], [0.25, 0.08], [0.55, -0.22]] as const).map(([x, y]) => [x * k, y * k, 0] as const);
  return join([
    ...[-1, 1].flatMap(s => [
      ...onEgg(HEAD, s * 0.2, -0.01, -w * 0.05, mood === 'sore' ? [-1, 1].map(q => bare(piece(new THREE.CapsuleGeometry(0.02, 0.13, 3, 8), MARK, [0, q * 0.034, 0.035], [0, 0, Math.PI / 2 + s * q * 0.5]))) : eye(w, h)),
      // Leaves of its crown for brows.
      ...onEgg(HEAD, s * 0.2, -0.01, 0, [softBrow(w, h, s, LEAVES, up)]),
      ...onEgg(HEAD, s * 0.34, -0.18, 0, [spot(BLUSH, FLAT, [w * 0.55, w * 0.32, 0.008])]),
    ]),
    ...onEgg(HEAD, 0, -0.23, 0.003, mood === 'calm' ? [bare(piece(tube(smile, t => 0.011 * (0.6 + 0.4 * Math.sin(Math.PI * t)), 20, 6), MARK)), fang(0, -0.01)]
      : [spot(0x5a1f48, FLAT, [k * 0.85, k * 0.62, 0.014]), spot(pinks[2], [0, -k * 0.28, 0.006], [k * 0.5, k * 0.27, 0.012]), fang(-0.45 * k, 0.03), fang(0.45 * k, 0.03)]),
  ]);
}

const around = (count: number) => Array.from({ length: count }, (_, i) => i / count * TAU);
/** The tones of the bell and of the small ones on its legs, for each step of the ladder: in the shade, itself, and at the tips of its petals. */
export const BELL_TONES: { readonly [T in Exclude<TierId, 'grunt'>]: Tones } = { scrapper: [0x2f6fae, 0x5aa8e0, 0xb4e0f6], veteran: [0x2450a0, 0x3a78d8, 0x92bdf6], elite: [0x3b3a9e, 0x6d63d2, 0xc3b0f4], master: [0x8a90d0, 0xdfe6ff, 0xffffff], champion: [0x20204c, 0x3a3a80, 0xf0d860] };
/** The shade right under its leaves, and light tips. from and to: how far below its top the light begins, and is full. */
export const bellPaint = (pale: number, tall: number, from: number, to: number, much: number) => { const edge = new THREE.Color(pale); return (c: Corner) => { const y = -c.p.y / tall; toward(c, edge, much * smooth(clamp((y - from) / (to - from)))); times(c, 1 - 0.24 * (1 - clamp(y / 0.42))); }; };
/** The bell itself. A Grunt's is in one color, and those above it have tones, which show how round it is. */
function bellOf(tones: Tones | null) {
  const deep = tones?.[0] ?? DEEP, outside = (shape: THREE.BufferGeometry) => { const all = piece(shape, tones?.[1] ?? PETAL); return tones ? soft(all, tones, bellPaint(tones[2], 1, 0.62, 1.12, 0.8)) : all; };
  return join([
    // Closed at the rim, or the petals would have no ink line there. The deeper blue lies just inside.
    outside(petals([[0, -0.2], [0.3, -0.26], [0.44, -0.62], [0.53, -0.83], [0.67, -0.985], [0.7, -0.98], [0.58, -0.84], [0.5, -0.64], [0.47, -0.4], [0.4, -0.16], [0.24, 0.02], [0, 0.07]])), bare(piece(petals([[0, -0.25], [0.28, -0.3], [0.42, -0.62], [0.51, -0.84], [0.65, -0.985]]), deep)),
    ...around(6).slice(1).map(a => bare(piece(tube(([[0.42, -0.16], [0.5, -0.42], [0.54, -0.65], [0.68, -0.88]] as const).map(([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r] as const), t => 0.017 * (1.2 - t), 12, 5), deep))),
    // The crown of leaves leaves the face free.
    ...around(7).map(a => { const front = Math.cos(a) > 0.4; return piece(petal(6), LEAVES, [Math.sin(a) * 0.08, 0.06, Math.cos(a) * 0.08], [front ? 1.75 : 1.95, a, 0], [0.1, front ? 0.34 : 0.46, 0.035]); }),
    bare(piece(ball(), PALE, [-0.3, -0.12, 0.2], [-0.6, -0.9, 0], [0.05, 0.09, 0.03])),
  ]);
}
const dressed = new Map<TierId, THREE.BufferGeometry>();

function shapes() {
  const bell = bellOf(null);
  const clapper = join([piece(tube([[0, -0.4, 0], [0.01, -0.7, 0.03], [0.03, -0.98, 0.06]], () => 0.03, 6, 8), golds[0]), piece(ball(), golds[1], [0.03, -1.1, 0.07], FLAT, [0.17, 0.19, 0.17]), bare(piece(ball(), golds[3], [-0.03, -1.02, 0.21], FLAT, [0.04, 0.05, 0.02]))]);
  // Where the stilts meet, with a curl that stands straight up, clear of all three.
  const knot = join([piece(ball(), STEM, [0, 0.08, 0], FLAT, [0.09, 0.08, 0.09]), piece(tube([[0, 0.08, 0], [0, 0.34, 0], [0.03, 0.46, 0], [0.12, 0.5, 0], [0.15, 0.43, 0], [0.09, 0.41, 0]], t => 0.045 * (1 - t * 0.6), 24), LEAVES)]);
  // From the crown up, over the bell and out to the knee, along +z. Its end is at (0, ARCH, KNEE).
  const thigh = join([piece(tube([[0, 0.05, 0.03], [0, 0.25, KNEE * 0.38], [0, 0.24, KNEE * 0.75], [0, ARCH, KNEE]], t => 0.05 - 0.012 * t, 22), STEM), piece(ball(), JOINT, [0, ARCH, KNEE], FLAT, [0.065, 0.065, 0.065])]);
  /** From the knee at 0 down to the foot at (0, -1, 0). It is stretched to fit. */
  const shin = piece(tube([[0, 0, 0], [0, -0.5, 0.02], [0, -1, 0]], t => 0.038 - 0.014 * t, 14), STEM);
  return { bell, clapper, knot, thigh, shin, foot: piece(ball(), JOINT, [0, 0.045, 0], FLAT, [0.075, 0.05, 0.075]), calm: face('calm'), angry: face('angry'), sore: face('sore') };
}
let made: ReturnType<typeof shapes> | null = null;

const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v)), out3 = (t: number) => 1 - (1 - clamp(t)) ** 3;
// Marked like people, so that nobody's see-through version shows on top of it.

/** When each Bellstilt last shot a petal, or is about to. The drawing of the petals fills this in. */
export const shotAt = new Map<number, number>();
/** Each Bellstilt that casts a cloud: when it began and when the cloud opens. The drawing of the clouds fills this in. */
export const castAt = new Map<number, { from: number; opens: number }>();
/** A throw of petals: it swings its bell back, and flings them off the rim as it whips forward. lets: when they should leave, let: when they did, dir: which way, if not where it looks, small: a quick one in passing. The drawing of the petals fills this in. */
interface Throw { from: number; lets: number; let?: number; dir?: number; small?: true }
export const throws = new Map<number, Throw>();
/** How far the bell tips back and then forward, in radians, how high it rises for that, and the share of the time before it whips forward. After WAITS without word that they flew, it gives up. */
const THROW = { back: 0.6, out: -1.02, up: 0.1, whips: 0.7, waits: 260 }, SMALL = 0.62;
function throwAt(now: number, { from, lets, let: left, small }: Throw): { pitch: number; up: number; part: number } | null {
  const much = small ? SMALL : 1, u = clamp((now - from) / (lets - from)), v = left === undefined ? 0 : (now - left) / 1000;
  if (v > 1.2 || (left === undefined && now > lets + THROW.waits)) return null;
  // Its own weight carries the bell on, and it swings until it hangs still.
  if (v > 0) { const e = Math.exp(-v * 4.2); return { pitch: THROW.out * much * e * (Math.cos(v * 8.5) + 0.9 * Math.sin(v * 8.5)), up: 0, part: e }; }
  if (u < THROW.whips) { const e = smooth(u / THROW.whips); return { pitch: THROW.back * much * e, up: THROW.up * e, part: e }; }
  const t = (u - THROW.whips) / (1 - THROW.whips);
  return { pitch: (THROW.back + (THROW.out - THROW.back) * t * t) * much, up: THROW.up * (1 - t), part: 1 };
}
const bells = new Map<number, THREE.Object3D>(), RIM = { wide: 0.66, low: -0.95, apart: 0.62 }, on = new THREE.Vector3(), tip = new THREE.Vector3();
/** How far apart two petals hang on the rim, in radians. */
export const RIM_STEP = RIM.apart;
/** Where a petal hangs on the front of its rim, and which way that points. side: which one, 0 in the middle. off: how far it has come away. */
export function rimOf(id: number, side: number, off = 0): { x: number; y: number; z: number; dir: number; rises: number } | null {
  const bell = bells.get(id), a = side * RIM.apart;
  if (!bell) return null;
  bell.updateWorldMatrix(true, false);
  on.set(Math.sin(a) * RIM.wide, RIM.low, Math.cos(a) * RIM.wide); tip.set(Math.sin(a) * 0.75, -0.65, Math.cos(a) * 0.75);
  on.addScaledVector(tip, off); tip.transformDirection(bell.matrixWorld); on.applyMatrix4(bell.matrixWorld);
  return { x: on.x, y: on.y, z: on.z, dir: Math.atan2(tip.x, tip.z), rises: tip.y / Math.max(0.15, Math.hypot(tip.x, tip.z)) };
}
/** How much higher than usual the bell is, how much longer, how high its feet are, how brightly it glows, how purple that glow is, and how far it leans to the side. */
interface Hop { up: number; tall: number; feet: number; hot: number; purple: number; lean: number }
/** The top of its reach, and the bottom of its slam. */
const TOP = { up: 1.02, tall: 0.52, feet: 0.3 }, LOW = { up: -0.5, tall: -0.42 };
/** It crouches deep, then reaches up in two pulls, each higher than the last, and turns purple from pull to pull. At the top it is tinted purple all over and shakes. Then it slams down just as the cloud opens, and bounces until it is calm. */
function hopAt(now: number, { from, opens }: { from: number; opens: number }): Hop | null {
  const v = (now - opens) / 1000, mix = (a: number, b: number, t: number) => a + (b - a) * t;
  if (v > 1.1) return null;
  if (v >= 0) { const b = Math.exp(-v * 4.8) * Math.cos(v * 14); return { up: LOW.up * b, tall: LOW.tall * b, feet: 0, hot: Math.exp(-v * 4.5), purple: 1, lean: 0 }; }
  const u = clamp((now - from) / (opens - from));
  if (u < 0.15) { const e = smooth(u / 0.15); return { up: -0.24 * e, tall: -0.2 * e, feet: 0, hot: 0.12 * e, purple: 1, lean: 0 }; }
  if (u < 0.62) {
    // The first pull goes most of the way, then it strains and pulls again.
    const t = (u - 0.15) / 0.47, e = 0.62 * smooth(clamp(t / 0.5)) + 0.38 * smooth(clamp((t - 0.42) / 0.58));
    return { up: mix(-0.24, TOP.up, e), tall: mix(-0.2, TOP.tall, e), feet: TOP.feet * smooth(clamp(t * 1.8 - 0.8)), hot: mix(0.12, 1, e), purple: 1, lean: Math.sin(t * Math.PI * 2) * 0.09 };
  }
  if (u < 0.88) {
    const t = (u - 0.62) / 0.26, strong = smooth(clamp(t * 3)) * (1 - smooth(clamp((t - 0.85) / 0.15)));
    return { up: TOP.up + (0.05 * Math.sin(t * Math.PI) + Math.sin(now * 0.09) * 0.022 * strong), tall: TOP.tall + 0.04 * Math.sin(t * Math.PI), feet: TOP.feet, hot: 1, purple: 1, lean: Math.sin(now * 0.075) * 0.055 * strong };
  }
  // Slow at the top, and fastest just before it lands.
  const t = (u - 0.88) / 0.12, e = t * t;
  return { up: mix(TOP.up, LOW.up, e), tall: mix(TOP.tall, LOW.tall, t * e), feet: TOP.feet * (1 - e), hot: 1, purple: 1, lean: 0 };
}
interface Foot { x: number; z: number; y: number; /** 0 to 1 while it takes a step. */ step: number | null; fromX: number; fromZ: number }

export class BellstiltFigure implements Figure {
  readonly group = new THREE.Group();
  private readonly frame = new THREE.Group();
  private readonly bell = new THREE.Group();
  private readonly flash = flashOf();
  /** The same glow on its face, but never so strong that the face is gone. */
  private readonly blush = flashOf();
  private readonly moods: Record<Mood, THREE.Group>; private readonly clapper; private readonly whole: THREE.Group;
  private readonly legs: { thigh: THREE.Group; shin: THREE.Group; foot: THREE.Group }[];
  private feet: Foot[] | null = null; private id: number | null = null;
  private last = { x: 0, z: 0 }; private speed = { x: 0, z: 0 }; 
  /** How it stands, which follows every change of mind smoothly. The hop of a cast comes on top. */
  private now_ = { high: HIGH, pitch: -0.1, roll: 0, tall: 1, wide: 1, hot: 0 }; private hop: Hop = { up: 0, tall: 0, feet: 0, hot: 0, purple: 0, lean: 0 }; private high = HIGH; private thrown = { pitch: 0, up: 0, turn: 0 };

  constructor() {
    const s = made ??= shapes();
    const add = (shape: THREE.BufferGeometry, to: THREE.Object3D, glow = this.flash) => {
      const whole = litPart(shape, glow);
      for (const m of whole.children) m.frustumCulled = false;
      to.add(whole);
      return whole;
    };
    this.group.add(this.frame); this.frame.add(this.bell);
    this.bell.rotation.order = 'YXZ';
    this.whole = add(s.bell, this.bell); this.clapper = add(s.clapper, this.bell);
    this.moods = { calm: add(s.calm, this.bell, this.blush), angry: add(s.angry, this.bell, this.blush), sore: add(s.sore, this.bell, this.blush) };
    add(s.knot, this.frame);
    this.legs = WAYS.map(() => ({ thigh: add(s.thigh, this.frame), shin: add(s.shin, this.group), foot: add(s.foot, this.group) }));
    this.legs.forEach(l => { l.shin.rotation.order = 'YXZ'; });
  }
  /** The bell in the tones of its step. */
  coated(tier: TierId) {
    if (tier === 'grunt') return;
    let shape = dressed.get(tier);
    if (!shape) dressed.set(tier, shape = bellOf(BELL_TONES[tier]));
    for (const m of this.whole.children) if (m instanceof THREE.Mesh) m.geometry = shape;
  }
  /** Each foot on the ground, and the bell, which hangs low enough to brush through flowers. */
  get steps() { return [{ ...this.last, r: 0.38 }, ...(this.feet ?? []).filter(f => f.y < 0.08).map(({ x, z }) => ({ x, z, r: 0.12 }))]; }
  get bare() { return Object.values(this.moods); }
  dispose() { this.flash.dispose(); this.blush.dispose(); if (this.id !== null) { shotAt.delete(this.id); castAt.delete(this.id); throws.delete(this.id); if (bells.get(this.id) === this.bell) bells.delete(this.id); } }
  /** For the test that measures the gaps between them. */
  get parts() { return { bell: [...this.bell.children], legs: this.legs }; }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, bell } = this;
    return [{ own: { bell: this.bell, frame: this.frame, thighs: this.legs.map(l => l.thigh) }, flash, size: 1.35, head: { on: bell, at: [0, 0.03, 0], wide: 0.27 }, brow: { on: bell, at: [0.2, -0.33, 0.47], turn: 0.35 }, neck: { on: bell, at: [0, -0.12, 0], wide: 0.38 }, back: { on: bell, at: [0, -0.12, -0.36], wide: 0.3 },
      hands: this.legs.map(l => ({ on: l.foot, at: [0, 0.08, 0.03], way: [0, 0.6, 1] })) }];
  }
  get core(): Core { return { on: this.bell, at: [0, -0.4, 0], wide: 0.36 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    this.id = imp.id; bells.set(imp.id, this.bell);
    const time = now / 1000 + imp.id * 1.7, t = imp.t, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp);
    // Your own blow shows at once, and the server's answer follows.
    const state = sinceHit < 0.25 && imp.state !== 'dead' && imp.state !== 'topple' && !(imp.mad && imp.state !== 'hurt') ? 'hurt' : imp.state;
    let size = 1, high = HIGH, pitch = -0.1, roll = 0, tall = 1, wide = 1, hot = 0, mood: Mood = 'calm';
    switch (state) {
      case 'idle': case 'chase': {
        const move = Math.min(1, Math.hypot(this.speed.x, this.speed.z) / BELLSTILT.speed);
        high += Math.sin(time * 2.2) * 0.02 + Math.sin(time * 15) * 0.02 * move; roll = Math.sin(time * 7.5) * 0.05 * move + Math.sin(time * 1.6) * 0.02;
        if (state === 'chase') mood = 'angry';
        break;
      }
      // The hop does the rest.
      case 'wind': case 'pounce': pitch = 0; mood = 'angry'; break;
      case 'tired': { const q = clamp(t / BELLSTILT.tired); high += Math.sin(time * 5) * 0.015; roll = Math.sin(t / 150) * 0.04 * Math.sin(Math.PI * q); break; }
      // Its stilts slid away, and the bell sits on the ground.
      case 'topple': high = 0.86 + Math.exp(-t / 160) * Math.abs(Math.sin(t / 90)) * 0.2; pitch = -0.45; roll = 0.3 + Math.sin(time * 7) * 0.06; mood = 'sore'; break;
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(sinceHit / 0.4))); high -= 0.1 * e; roll = Math.sin(sinceHit * 40) * 0.06 * e; tall = 1 - 0.1 * e * reacts.squash; mood = 'sore'; break; }
      case 'dead': size = 1 - smooth(clamp(t / 320)); high -= 0.3 * clamp(t / 320); mood = 'sore'; break;
      case 'sprout': size = out3(t / 900); high -= 0.35 * (1 - smooth(clamp(t / 900))); break;
    }
    if (imp.wince && state !== 'dead') mood = 'sore';
    // Before it throws a petal the bell swells up and glows. How it swings comes on top, below.
    const shot = (now - (shotAt.get(imp.id) ?? -Infinity)) / 260, swell = 1 + (shot * 260) / BELLSTILT.petal.aims;
    if (shot < 0 && swell > 0 && state === 'chase') { const e = smooth(clamp(swell)); tall -= 0.1 * e; wide += 0.05 * e; hot = Math.max(hot, 0.6 * e); mood = 'angry'; }
    if (shot >= 0 && shot < 2 && state === 'chase') { const kick = Math.cos(shot * 5) * Math.exp(-shot * 2.2); tall -= 0.1 * kick; wide += 0.05 * kick; hot = Math.max(hot, 0.6 * (1 - shot / 2)); mood = 'angry'; }
    const quick = 1 - Math.exp(-seconds * (state === 'hurt' ? 30 : 16)), at = this.now_, to = { high, pitch, roll, tall, wide, hot };
    for (const key of Object.keys(to) as (keyof typeof to)[]) at[key] += (to[key] - at[key]) * quick;
    // A cast that is stopped sinks back from wherever it was.
    const cast = castAt.get(imp.id), hop = cast && state !== 'dead' ? hopAt(now, cast) : null;
    if (hop) this.hop = hop; else { const k = Math.exp(-seconds * 14), h = this.hop; this.hop = { up: h.up * k, tall: h.tall * k, feet: h.feet * k, hot: h.hot * k, purple: h.purple, lean: h.lean * k }; if (cast) castAt.delete(imp.id); }
    ({ pitch, roll, tall, wide } = at); this.high = at.high + this.hop.up;
    const toss = throws.get(imp.id), swing = toss && state === 'chase' ? throwAt(now, toss) : null;
    if (swing) this.thrown = { pitch: swing.pitch, up: swing.up, turn: toss!.dir === undefined ? 0 : wrap(toss!.dir - imp.facing) * swing.part };
    else { const k = Math.exp(-seconds * 12), h = this.thrown; this.thrown = { pitch: h.pitch * k, up: h.up * k, turn: h.turn * k }; if (toss) throws.delete(imp.id); }
    pitch += this.thrown.pitch; this.high += this.thrown.up;
    // What it loses in height it gains in width.
    roll += this.hop.lean; tall += this.hop.tall; wide -= this.hop.tall * 0.55; hot = Math.max(at.hot, this.hop.hot);
    const shiver = sinceHit < 0.1 ? Math.sin(now * 0.11) * 0.03 * reacts.jerk : 0, x = imp.x + Math.cos(imp.hitDir) * shiver, z = imp.z - Math.sin(imp.hitDir) * shiver;
    this.group.visible = size > 0.02;
    this.group.position.set(x, 0, z); this.group.scale.setScalar(Math.max(0.02, size));
    this.frame.position.y = this.high;
    this.bell.rotation.set(pitch, imp.facing + this.thrown.turn, roll); this.bell.scale.set(SIZE * wide, SIZE * tall, SIZE * wide);
    for (const [name, mesh] of Object.entries(this.moods)) mesh.visible = name === mood;
    this.clapper.visible = mood !== 'angry'; this.clapper.rotation.set(Math.sin(time * 3.1) * 0.05, 0, Math.sin(time * 2.7) * 0.05);
    this.walk(imp, seconds);
    const blink = whiteAt(imp, now);
    this.flash.color.set(blink > hot ? golds[3] : this.hop.purple && this.hop.hot >= at.hot ? POISON : state === 'wind' || state === 'pounce' || state === 'chase' || state === 'tired' ? ACID : corals[2]); this.flash.opacity = Math.min(1, Math.max(blink, hot));
    const purple = this.hop.purple > 0 && blink <= hot && this.hop.hot >= at.hot;
    // The poison only tints it, so that its petals, veins and face still show.
    if (purple) this.flash.opacity *= TINT;
    this.blush.color.copy(this.flash.color); this.blush.opacity = this.flash.opacity * (purple ? 0.45 : 1);
    this.flash.visible = this.blush.visible = this.flash.opacity > 0.01;
  }

  /** Feet stay on their spot, and step on when the body has moved. */
  private walk({ x, z }: { x: number; z: number }, seconds: number) {
    const home = (way: number) => ({ x: x + Math.sin(way) * FOOT.rest, z: z + Math.cos(way) * FOOT.rest });
    if (!this.feet || Math.hypot(x - this.last.x, z - this.last.z) > 1.2) { this.feet = WAYS.map(way => ({ ...home(way), y: 0, step: null, fromX: 0, fromZ: 0 })); this.speed = { x: 0, z: 0 }; }
    else if (seconds > 0) { const k = 1 - Math.exp(-seconds * 12); this.speed.x += ((x - this.last.x) / seconds - this.speed.x) * k; this.speed.z += ((z - this.last.z) / seconds - this.speed.z) * k; }
    this.last = { x, z };
    const { feet } = this, behind = feet.map((f, i) => { const h = home(WAYS[i]!); return Math.hypot(f.x - h.x, f.z - h.z); });
    const next = behind.indexOf(Math.max(...behind.map((b, i) => (feet[i]!.step === null ? b : -1))));
    if (next >= 0 && feet[next]!.step === null && behind[next]! > LAG && feet.filter(f => f.step !== null).length < (behind[next]! > LAG * 1.8 ? 2 : 1)) Object.assign(feet[next]!, { step: 0, fromX: feet[next]!.x, fromZ: feet[next]!.z });
    feet.forEach((foot, i) => {
      const way = WAYS[i]!;
      if (foot.step !== null) {
        foot.step = Math.min(1, foot.step + seconds / STEP);
        const h = home(way), e = smooth(foot.step), ahead = 0.07;
        foot.x = foot.fromX + (h.x + this.speed.x * ahead - foot.fromX) * e; foot.z = foot.fromZ + (h.z + this.speed.z * ahead - foot.fromZ) * e; foot.y = Math.sin(Math.PI * foot.step) * LIFT;
        if (foot.step === 1) { foot.step = null; foot.y = 0; }
      }
      // Whatever moves the body, a foot never leaves its own place around it.
      const dx = foot.x - x, dz = foot.z - z, r = clamp(Math.hypot(dx, dz), FOOT.near, FOOT.far), a = way + clamp(wrap(Math.atan2(dx, dz) - way), -FOOT.aside, FOOT.aside);
      foot.x = x + Math.sin(a) * r; foot.z = z + Math.cos(a) * r;
      const leg = this.legs[i]!, y = foot.y + this.hop.feet, up = this.high + ARCH - y - 0.05, out = r - KNEE;
      leg.thigh.rotation.y = a;
      leg.foot.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      leg.shin.position.set(Math.sin(a) * KNEE, this.high + ARCH, Math.cos(a) * KNEE);
      leg.shin.rotation.set(-Math.atan2(out, up), a, 0); leg.shin.scale.set(1, Math.hypot(out, up), 1);
    });
  }
}

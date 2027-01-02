// Brightbeard: a tough old man who is half spirit, and fights for the fun of it. Ridiculously big weapons of light, which he draws out of nothing. In tiles, looking along +z, about 2.4 tall.
// At first only his beard and his hair turn into light. In his second stage his left arm and leg are light too. In the third all of his body is, and he floats. Once he is beaten he is an old man again, who sits down to get his breath back.
// All of his movements are his own. He is slow, and then moves all at once. His shapes are in brightbeard-shapes.ts.
import * as THREE from 'three';
import type { BladeEnd } from './blade-trail';
import { slump, type Crown } from './boss-stunned';
import { WATCH } from '../../../rules/features/bosses/knightshift';
import { BOSS } from '../../../rules/features/bosses';
import { GUARD } from '../../../rules/features/bosses/alike';
import { isLight, ROAMS, type RoamNews } from '../../../rules/features/bosses/roams';
import { flowing, HairSwing, lookedAt, type Flowing } from '../flowing';
import { BIG_BOSS, legible } from '../../legible';
import { chargesBy, gleamsBy, ofLight, ofMan, Rising } from '../spirit-light';
import type { Core } from './cores';
import { ARM, BENT, BOW, HAMMER, HUGE, LEG, LIES, shapesOfHim, TAIL } from './brightbeard-shapes';
import { heaves, slices, stabs, sweeps, type Swing } from './brightbeard-swings';
import { bend, type Limb } from '../limb';
import { Steady } from '../settle';
import { BossFigure, over, Springy, v, type P } from './boss-figure';

/** What he turns around in the air, as he stands. */
const MIDDLE = new THREE.Vector3(0, 1.25, 0);
const TAU = Math.PI * 2, mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** How high his hips are as he stands, and his shoulders over them. */
const HIPS = 1.14, SHOULDER: P = [0.43, 0.5, 0], UP = new THREE.Vector3(0, 1, 0);
/** What his poses say of his hands is for narrower shoulders and a small head. This makes room for his chest, his hair and his beard. */
const roomy = (x: number, y: number, z: number) => new THREE.Vector3(x * 1.25, y > 0.5 ? 0.5 + (y - 0.5) * 1.55 : y, z * 1.12);
/** For each stage: how strong the light around him is and how far it reaches, in tiles, how much his skin gleams, and how high he floats. */
const GLOWS = [{ strong: 0.62, reach: 0.42, gleam: 0.42, floats: 0 }, { strong: 0.82, reach: 0.62, gleam: 0.7, floats: 0 }, { strong: 0.92, reach: 0.78, gleam: 1, floats: 0.42 }] as const;

/** How to write a direction so that it is close to how the last one was written: a whole turn more or less, or over the top from behind. All of his weapons look the same when they are rolled by half a turn. */
function nearestWay([yaw, pitch, roll]: P, [y, p, r]: P) {
  const round = (d: number, by: number) => Math.round(d / by) * by;
  const all = [false, true].map(over => { const y1 = over ? y + Math.PI : y, p1 = over ? Math.PI - p : p, dy = round(yaw - y1, TAU), dp = round(pitch - p1, TAU), dr = round(roll - r, Math.PI); return { over, yaw: dy, pitch: dp, roll: dr, far: Math.abs(yaw - y1 - dy) + Math.abs(pitch - p1 - dp) * 1.2 }; });
  const { far: _, ...best } = all[0]!.far <= all[1]!.far ? all[0]! : all[1]!; return best;
}

/** Once he is beaten: when he is only an old man again, and when he salutes, in seconds. */
const ENDS = { turns: 0.75, salutes: 2.95 } as const;

/** Everything that a pose says. hip: how far his hips are turned ahead of his chest, which stays where `twist` says. hand and lamp: where his right and his left hand are, from the hips. yaw, pitch: the way that the hammer, the sword or the spear points from his right hand, and pitch may go on over the top and behind him. roll: how far its head is turned. yaw2, pitch2, roll2: the same for the bow or the shield in his left hand, which is upright at a pitch of half a turn. both: how far his left hand holds the hammer too. drawn: how far the string is drawn. ground: how much the head of the hammer lies on the ground, whatever his body does. feet: right and left, x, y and z. */
/** His bow at his side: its wings out to the left of him and a little up, and its string toward him but away from his legs. */
const CARRIED = Math.PI / 2 + 0.35;
interface Pose { high: number; ahead: number; side: number; lean: number; twist: number; hip: number; bank: number; nod: number; look: number; hand: P; yaw: number; pitch: number; roll: number; lamp: P; yaw2: number; pitch2: number; roll2: number; right: P; left: P; blown: number; both: number; drawn: number; ground: number; /** How far his bow is tipped over, away from his face. */ cant: number }
/** A part of him that is a man in one stage and light in another. */
interface Turning { man: THREE.Group; light: THREE.Group }
export class KnightshiftFigure extends BossFigure {
  private readonly hips = this.joint(this.whole, [0, HIPS, 0]); private readonly kilt = this.joint(this.hips); private readonly tail = this.joint(this.hips); private readonly chest = this.joint(this.hips);
  private readonly head = this.joint(this.chest, [0, 0.72, 0.06]); private readonly hair: Flowing[];
  private readonly body: Turning; private readonly cracks = this.joint(this.chest); private readonly plates: THREE.Group[];
  private readonly legs: Limb[]; private readonly feet: THREE.Group[]; private readonly arms: Limb[]; private readonly fists: THREE.Group[];
  /** His right and his left side, each with all that turns into light together. */
  private readonly armTurns: Turning[][] = [[], []]; private readonly legTurns: Turning[][] = [[], []];
  private readonly hammer = this.joint(this.chest); private readonly sword = this.joint(this.chest); private readonly spear = this.joint(this.chest); private readonly shield = this.joint(this.chest); private readonly bow = this.joint(this.chest); private readonly strings = [0, 1].map(() => this.joint(this.bow)); private readonly arrow = this.joint(this.bow);
  /** The finger that he points with, and how long he has done what he does before a fight (bosses/roams.ts). */
  private readonly finger: Turning; private told: { does: string; age: number } = { does: '', age: 0 }; /** How much of the light of a dash is still around him. */ private lit = 0;
  private rising: Rising | null = null; private readonly flows = new HairSwing(); private readonly lift = new THREE.Vector3(); private readonly palms = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)];
  /** What hangs on him swings after him: to the side, and back. */
  private readonly grips = [new Steady(), new Steady()];
  /** The last leap up to somebody, and how many there were. */
  private readonly leapt = { act: '', age: 0, n: 0 };
  /** How much light he is gathering in his weapon right now, from 0 to 1, and where it is, in the world. */
  gathers: { much: number; tip: THREE.Vector3 | null; inner: THREE.Vector3 } = { much: 0, tip: null, inner: new THREE.Vector3() };
  private readonly sway = new Springy(0, 60, 5); private readonly trail = new Springy(0, 60, 11); /** 1 while he fights, for how much of his light shows. */ private readonly fainter = new Springy(0, 30, 11); /** The light that he gathers for a blow. */ private readonly charge = new Springy(0, 420, 40);
  private wind = 0;
  private aimed: P = [0, 2.35, 0]; private wielded = { key: '', over: false, yaw: 0, pitch: 0, roll: 0 };
  /** Where the head of his hammer is, and how much it lies on the ground, from 0 to 1. */
  readonly headAt = new THREE.Vector3(); drags = 0;
  /** Where the arrow on his bow began when he last held one, and how big it is. */
  readonly arrowAt = new THREE.Vector3(NaN); arrowSize = 1;
  get core(): Core { return { on: this.chest, at: [0, 0.35, 0], wide: 0.34 }; }
  get crown(): Crown { return { on: this.head, at: [0, 0.15, 0.1], up: 1.25, wide: 0.68 }; }

  constructor() {
    super();
    const s = shapesOfHim(), limb = (to: THREE.Object3D, long: readonly [number, number]): Limb => ({ a: this.joint(to), b: this.joint(to), long }), turns = (to: THREE.Object3D, [man, light]: readonly THREE.BufferGeometry[]): Turning => { const t = { man: this.joint(to), light: this.joint(to) }; this.flesh(t.man, man!); this.shining(t.light, light!); return t; };
    this.flesh(this.hips, s.girdle); this.flesh(this.kilt, s.kilt); this.shining(this.tail, s.tail); this.body = turns(this.chest, [s.chest, s.chestLight]); this.shining(this.cracks, s.cracks);
    const skull = this.joint(this.head, [0, 0.14, 0.04]); skull.scale.setScalar(1.06); this.flesh(skull, s.face, false); this.hair = s.hair.map(h => { const f = flowing(h); skull.add(f); return f; });
    this.legs = [0, 1].map(() => limb(this.whole, LEG)); this.feet = [0, 1].map(() => this.joint(this.whole)); this.arms = [0, 1].map(() => limb(this.chest, ARM)); this.fists = [0, 1].map(() => this.joint(this.chest));
    this.finger = turns(this.fists[0]!, s.finger);
    for (const i of [0, 1]) {
      this.armTurns[i]!.push(turns(this.arms[i]!.a, s.upper), turns(this.arms[i]!.b, s.fore), turns(this.fists[i]!, s.fists[i]!));
      this.legTurns[i]!.push(turns(this.legs[i]!.a, s.thigh), turns(this.legs[i]!.b, s.shin), turns(this.feet[i]!, s.foot));
    }
    this.plates = s.plates.map((shape, i) => { const g = this.joint(this.chest, [(i ? 1 : -1) * SHOULDER[0], SHOULDER[1], 0]); this.flesh(g, shape); return g; });
    for (const [g, shape] of [[this.hammer, s.hammer], [this.sword, s.sword], [this.spear, s.spear], [this.shield, s.shield], [this.bow, s.bow], [this.arrow, s.arrow], ...this.strings.map(g => [g, s.string] as const)] as const) g.add(...ofLight(shape));
  }
  /** A part that is still a man. */
  private flesh(to: THREE.Object3D, shape: THREE.BufferGeometry, gleams = true) { this.add(to, shape); to.add(...ofMan(shape, gleams)); }
  /** A part of light. */
  private shining(to: THREE.Object3D, shape: THREE.BufferGeometry) { this.addClear(to, shape); to.add(...ofLight(shape)); }
  override fuse() { super.fuse(); this.rising = new Rising(this.group, this.hair); return this; }
  /** Where the end of his weapon is, and how far in toward his hands its light trail reaches (light-trail.ts). */
  blades(): BladeEnd[] { return [{ tip: this.tip.clone(), inner: this.inner.clone() }]; }
  /** The swing that his weapon is in right now, only while it is fast. */
  stroke: string | null = null;
  private readonly tip = new THREE.Vector3(); private readonly inner = new THREE.Vector3(); private readonly tipAt = new THREE.Vector3(); private strokes = 0;
  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const roams = act === 'home' ? more.roams as RoamNews | undefined : undefined;
    if (!roams) this.told.does = ''; else if (this.told.does !== roams.does || Math.abs(this.told.age - roams.age) > 0.5) this.told = { does: roams.does, age: roams.age }; else this.told.age += seconds;
    /** Whether he is all light, in the shape of his body, as he dashes up to somebody and away. */
    const since = this.told.age, light = roams !== undefined && isLight({ ...roams, age: since }); this.lit += ((light ? 1 : 0) - this.lit) * (1 - Math.exp(-seconds * (light ? 24 : 6)));
    const { back: BACK, pounces: POUNCES, pounds: POUNDS, bounds: BOUNDS, quakes: QUAKES, shots: SHOTS, vaults: VAULTS, rains: RAINS, draws: DRAWS, dashes: DASHES, clock: CLOCK, thrusts: THRUSTS, leaps: LEAPS, rows: ROWS, bashes: BASHES, charges: CHARGES, closes: CLOSES } = WATCH, told = Number(more.stage ?? 1), changing = act === 'rises' ? age - BACK.turns : 9, ended = act === 'beaten' && age > ENDS.turns, looks = ended ? 1 : light ? 3 : Math.max(1, Math.min(3, changing < 0 ? told - 1 : told)), begun = Number(more.begun ?? 0);
    const { time, going, jolt } = this, breath = Math.sin(time * 1.5), step = this.stride * 0.95, walk = going, archer = more.weapon === 'bow', guards = more.weapon === 'shield', leftHand = archer || guards;
    /** How far his whole body has turned around, feet and all. */
    let spun = 0;
    /** How far all of him has gone over, head first, around his own middle. */
    let flips = 0;
    /** How much of his weapon is there, and of the arrow on the string. */
    const shown = roams ? { spots: over(since, 0.08, 0.36), dashes: 1, looms: 1, peers: roams.fought ? 0 : 1, nears: 1 - over(since, 0, 0.25), points: roams.fought ? 0 : 1 - over(since, 0, 0.25), dares: roams.fought ? 0 : 1 - over(since, 0, 0.25) }[roams.does as string] ?? 0 : act === 'home' ? 0 : act === 'rise' ? over(age, 1, 1.45) : act === 'draws' ? over(age, 0.32, 0.72) : act === 'kneels' ? 1 - over(age, 0.5, 1) : act === 'rises' ? over(age, BACK.turns, BACK.turns + 0.4) : act === 'beaten' ? 1 - over(age, 0.4, 1) : 1;
    let nocked = 0, loaded = 0;
    // At rest the hammer lies on his shoulder, or the bow hangs from his left hand.
    let p: Pose = { high: 0.02 + breath * 0.012, ahead: 0, side: 0, lean: 0.05 + breath * 0.012, twist: archer ? -0.25 : -0.12, hip: 0, bank: 0, nod: 0.02, look: 0.12, hand: archer ? [-0.4, -0.12 + breath * 0.01, 0.12] : [-0.3, 0.3 + breath * 0.012, 0.36], yaw: -0.12, pitch: 2.35, roll: Math.PI / 2, lamp: [0.4, -0.12, 0.2], yaw2: 0.35, pitch2: 1.25, roll2: 0.2, right: [-0.24, 0, -0.16], left: [0.22, 0, 0.18], blown: 0.25, both: 0, drawn: 0, ground: 0, cant: 0 }, key = 'rest', quick = 9;
    // The hammer lies over his right shoulder, out beside his hair, and he holds it with both hands. The sword leans on his shoulder, away from his head.
    const hammers = more.weapon === 'hammer', carries: Partial<Pose> = { hand: [-0.46, 0.14 + breath * 0.012, 0.34], yaw: -1.75, pitch: 0.5, roll: 0, both: 1 };
    if (hammers) p = { ...p, ...carries, twist: -0.2, lean: 0.12 + breath * 0.012, bank: 0.05, right: [-0.24, 0, -0.26], left: [0.24, 0, 0.28] };
    else if (more.weapon === 'sword') p = { ...p, yaw: 0.35 };
    // The shield stands before him, and the spear beside him.
    // Ready to shoot: side on, with the bow before him and his other hand near its string.
    if (archer) p = { ...p, twist: -0.85, look: 0.4, high: -0.06 + breath * 0.012, lamp: [0.27 + Math.sin(0.85) * 0.66, 0.5 - breath * 0.01, Math.cos(0.85) * 0.66 + 0.06], yaw2: 0.85, pitch2: Math.PI / 2 - 0.1, roll2: 0, cant: 0.5, hand: [-0.34, 0.1 + breath * 0.01, 0.3], right: [-0.26, 0, -0.4], left: [0.2, 0, 0.36] };
    if (guards) p = { ...p, twist: -0.3, hand: [-0.42, -0.1, 0.1], lamp: [0.5, 0.1 - breath * 0.01, 0.42], yaw2: 0.4, pitch2: Math.PI / 2 + 0.06, roll2: 0 };
    else if (more.weapon === 'spear') p = { ...p, hand: [-0.52, 0.12 + breath * 0.012, 0.28], yaw: 0.2, pitch: 1.42, roll: 0 };
    if (walk > 0.02) {
      // A long, slow stride, a little bent.
      const swing = (at: number): P => [0, Math.max(0, Math.cos(at)) * 0.13 * walk, Math.sin(at) * 0.52 * walk], r = swing(step), l = swing(step + Math.PI), still = 1 - walk;
      p = { ...p, high: p.high - 0.05 * walk + Math.abs(Math.cos(step)) * 0.05 * walk, lean: p.lean + 0.14 * walk, twist: p.twist * (archer ? 1 : still) + Math.sin(step) * -0.15 * walk, bank: Math.sin(step) * 0.05 * walk, look: p.look * (archer ? 1 : still) + Math.sin(step) * 0.15 * walk, pitch: p.pitch + Math.sin(step * 2) * 0.05 * walk, lamp: leftHand ? p.lamp : [0.4, -0.12, 0.05 - Math.sin(step) * 0.28 * walk], right: [mix(-0.24, -0.13, walk), r[1], mix(-0.16, 0, walk) + r[2]], left: [mix(0.22, 0.13, walk), l[1], mix(0.18, 0, walk) + l[2]], blown: 0.25 + 0.5 * walk };
      // One heave for every step, bent far forward.
      if (hammers) { const tug = Math.max(0, Math.sin(step * 2)); p = { ...p, ...carries, lean: 0.12 + (0.16 + 0.1 * tug) * walk, ahead: 0.07 * tug * walk, twist: -0.2 + Math.sin(step) * -0.12 * walk, bank: 0.05 + 0.07 * tug * walk, high: p.high - (0.05 + 0.06 * tug) * walk, hand: [-0.46, 0.14 - 0.07 * tug * walk, 0.34], pitch: 0.5 - 0.14 * tug * walk, nod: -0.08 * walk }; }
    }
    // He runs: bent far forward, his knees high, and his weapon trails behind him. Out in the world he dashes as light instead.
    const runs = roams ? 0 : Math.min(1, Math.max(0, (this.pace - 3.3) / 1.4));
    if (runs > 0.01) {
      const leg = (at: number): P => [0, Math.max(0, Math.cos(at)) * 0.5, Math.sin(at) * 0.92 - 0.12], r = leg(step), l = leg(step + Math.PI), to = (a: P, b: P): P => [mix(a[0], b[0], runs), mix(a[1], b[1], runs), mix(a[2], b[2], runs)], pumps = Math.sin(step);
      p = { ...p, high: mix(p.high, -0.2 + Math.abs(Math.sin(step)) * 0.16, runs), ahead: mix(p.ahead, 0.16, runs), lean: mix(p.lean, 0.5, runs), nod: mix(p.nod, -0.1, runs), look: p.look * (1 - runs), twist: mix(p.twist, -0.25 - pumps * 0.3, runs), hip: mix(p.hip, pumps * 0.3, runs), bank: mix(p.bank, pumps * 0.07, runs), right: to(p.right, [-0.14, r[1], r[2]]), left: to(p.left, [0.14, l[1], l[2]]), blown: mix(p.blown, 1.25, runs) };
      if (!leftHand) p.lamp = hammers ? p.lamp : to(p.lamp, [0.42, 0.06 + 0.12 * Math.abs(pumps), 0.08 + 0.42 * pumps]);
      if (more.weapon === 'sword' || more.weapon === 'spear') p = { ...p, hand: to(p.hand, [-0.58, -0.02, -0.14]), yaw: mix(p.yaw, -2.1, runs), pitch: mix(Math.min(p.pitch, Math.PI - p.pitch), 0.3, runs), roll: 0 };
      else if (archer) p = { ...p, lamp: to(p.lamp, [0.64, 0.02 + 0.05 * Math.abs(pumps), 0.24 + 0.08 * pumps]), pitch2: mix(p.pitch2, 0.3 + 0.06 * pumps, runs), yaw2: mix(p.yaw2, 0.05, runs), roll2: CARRIED * runs, cant: p.cant * (1 - runs), hand: to(p.hand, [-0.42, 0.06 + 0.12 * Math.abs(pumps), 0.08 - 0.42 * pumps]) };
    }
    /** What the keys in brightbeard-swings.ts say of his body and his feet. */
    const body = (of: Swing) => { const at = (part: Parameters<Swing>[0]) => of(part, age); p = { ...p, high: at('high'), ahead: at('ahead'), side: at('side'), lean: at('lean'), twist: at('twist'), hip: at('hip'), bank: at('bank'), look: 0, nod: at('nod'), right: [-0.28, at('ry'), at('rz')], left: [0.28, at('ly'), at('lz')], blown: at('blown') }; p.side += Math.sin(time * 46) * 0.012 * at('strains'); loaded = at('loads'); return at; };
    /** The sword or the spear around him, with both hands and his whole body. */
    const swings = (of: Swing) => { const at = body(of), h = at('around'), r = at('out'); p = { ...p, hand: [Math.sin(h) * 0.48 * r - 0.06, at('y'), Math.max(0.16, Math.cos(h) * 0.56) * r], yaw: at('yaw'), pitch: at('pitch'), roll: 0, both: 1 }; quick = 30; };
    /** The hammer from the ground, over his head at `held`, where he shakes with its weight, and straight down at `at`, where it stays. deep: how hard. low: it begins in front of him and goes only half as high. */
    const smash = (began: number, held: number, at: number, ends: number, deep = 1, low = false) => {
      const long = Math.min(0.23, held - began), set = began + long, sets = over(age, began, began + long * 0.4), up = over(age, began + long * 0.3, set), strain = over(age, set, at - 0.16), rest = over(age, at + ends * 0.6, at + ends);
      // His hips go first, and then his chest, his arms and the hammer, each later and faster than the one before.
      const falls = (from: number, to: number, how: number) => Math.min(1, Math.max(0, (age - at - from) / (to - from))) ** how, hips = over(age, at - 0.25, at - 0.05), chest = falls(-0.14, 0.01, 1.8), arms = falls(-0.098, 0.005, 1.9), cut = falls(-0.075, 0.005, 1.8);
      loaded = up * (1 - over(age, at - 0.06, at)) * (0.3 + 0.75 * strain);
      const thud = age > at ? Math.exp(-(age - at) * 9) * Math.sin((age - at) * 26) : 0, high = up * (1 - chest), down = chest * (1 - rest * 0.6), pulls = sets * (1 - up), shiver = Math.sin(time * 44) * 0.014 * Math.max(pulls, strain) * (1 - arms), top = low ? 1.9 : 2.5;
      p = { ...p, high: -0.24 * pulls + (0.05 + 0.06 * strain) * high * Math.min(1.6, deep) - 0.4 * down - 0.05 * thud, ahead: (low ? -0.12 : 0.22) * pulls - 0.18 * up * (1 - hips) + 0.34 * hips * (1 - rest * 0.6), side: shiver, lean: (low ? 0.3 : 0.46) * pulls - 0.3 * high - 0.12 * strain * (1 - chest) + 0.6 * down + 0.05 * thud, twist: low ? 0 : -0.3 * pulls - 0.18 * high, look: 0, nod: 0.2 * high - 0.33 * down,
        hand: [mix(mix(low ? -0.06 : -0.42, -0.16, up), -0.06, arms), mix(mix(low ? 0.02 : 0.2, 0.95, up), 0.04, arms), mix(mix(low ? 0.6 : 0.3, 0.02 - 0.06 * strain, up), 0.68, arms)], yaw: 0, pitch: mix(mix(low ? -0.25 : 2.2, top + 0.32 * strain, up), -0.25, cut) + 0.05 * thud, roll: Math.PI / 2, both: 1, ground: Math.max(low ? 1 - over(age, began + long * 0.3, began + long * 0.55) : 0, cut ** 3),
        right: [-0.26, 0, -0.34 * Math.max(up * (1 - hips), pulls) + 0.5 * hips], left: [0.28, 0, 0.3 * Math.max(up * (1 - hips), pulls) - 0.5 * hips], blown: 0.3 + 1.1 * down };
      quick = 26;
    };
    /** Behind the bow, with his left side to the front. at: when he lets go. up: how far he aims into the sky. */
    const aim = (began: number, at: number, up = 0, big = 1) => {
      // As people hold theirs (bow-pose.ts): side on, the bow arm straight out of his shoulder, and the bow tipped over, so that its string passes beside his face and his beard.
      // His hips go first, then his back draws the bow with the elbow behind it. When he lets go the bow tips over forward, his hand flies far behind him, and comes back over his shoulder with the next arrow.
      const pull = over(age, began + 0.02, began + 0.02 + Math.min(0.17, (at - began) * 0.42)), let_ = age >= at ? over(age, at, at + 0.035) : 0, held = pull * (1 - let_), back = over(age, at + 0.12 * big, at + 0.4 * big), kick = let_ * (1 - back), side = -1.34 - 0.1 * big * held - 0.16 * big * kick, way: P = [Math.sin(-side), 0, Math.cos(-side)], hum = Math.sin(time * 50) * 0.007 * held;
      p = { ...p, high: -0.08 - 0.07 * big * held + 0.05 * kick, ahead: -0.24 * big * held + 0.2 * big * kick, side: 0, lean: -0.06 - 0.1 * held - 0.26 * up, twist: side, hip: 0.3 * held - 0.24 * big * kick, bank: 0.06 + 0.1 * big * held - 0.04 * kick, look: -side * 0.4, nod: -0.55 * up,
        lamp: [0.27 + way[0] * 0.72 + hum, 0.52 + 0.34 * up - 0.03 * kick, way[2] * 0.72 * (1 - 0.35 * up) + 0.06], yaw2: -side + 0.1 * kick, pitch2: Math.PI / 2 + 1.05 * up - 0.34 * big * kick, roll2: 0, drawn: held,
        hand: [-0.44 - 0.42 * kick, 0.46 + 0.24 * kick + 0.3 * Math.sin(Math.PI * back) * let_, 0.05 - 0.62 * kick], right: [-0.3, 0, -0.62 - 0.14 * big * held], left: [0.2, 0.14 * kick * (big > 1 ? 1 : 0), 0.56 + 0.16 * big * kick], blown: 0.3 + 1.1 * kick, cant: 0.42 * (1 - up) };
      nocked = over(age, began, began + 0.1) * (age < at ? 1 : 0); quick = 30;
    };
    /** Coiled low in a snap, off the ground stretched out like a spring, his knees pulled up at the top, his legs reaching for the ground, and deep down as he lands. over_: how often he goes over in the air, head first or, below 0, heels first. around: how often he turns around himself. */
    const jumps = (from: number, crouch: number, flies: number, over_ = 0, around = 0) => {
      const up = from + crouch, down = up + flies, t = Math.min(1, Math.max(0, (age - up) / flies)), low = over(age, from, from + Math.min(0.12, crouch * 0.6)) * (1 - over(age, up - 0.05, up + 0.03)), air = over(age, up - 0.03, up + 0.06) * (1 - over(age, down - 0.07, down)), turned = over(t, 0.1, over_ ? 0.8 : 0.66), tuck = Math.sin(Math.PI * over(t, 0.06, 0.86)) * air, reach = over(t, 0.7, 0.95) * air, dips = over(age, down - 0.03, down + 0.03) * (1 - over(age, down + 0.05, down + 0.26)), kicks = (1 - over(t, 0.05, 0.3)) * air, curl = over_ ? tuck : 0;
      flips = over_ * TAU * turned; if (around) spun = around * TAU * turned;
      p = { ...p, high: p.high - 0.5 * low + 0.1 * air - 0.42 * dips, ahead: p.ahead - 0.14 * low + 0.12 * dips, lean: p.lean + 0.42 * low - 0.3 * kicks + 0.55 * curl + 0.3 * dips, nod: p.nod + 0.35 * curl, hip: p.hip - 0.25 * low * (around ? 1 : 0), blown: 0.3 + 1.5 * air,
        right: [-0.2, 0.08 * air + (over_ ? 0.72 : 0.62) * tuck, mix(mix(mix(p.right[2], -0.42, low), -0.62, kicks), over_ ? 0.3 : -0.55, tuck) + 0.1 * reach], left: [0.22, 0.1 * air + (over_ ? 0.76 : 0.85) * tuck, mix(mix(mix(p.left[2], 0.36, low), -0.3, kicks), over_ ? 0.34 : 0.5, tuck) + 0.3 * reach] };
    };
    /** Off the ground with both feet and his weapon over his head, so that all of him comes down with it. at: when it lands. */
    const vault = (at: number, tall: number) => { const t = Math.min(1, Math.max(0, (age - at + 0.44) / 0.43)), dips = over(age, at - 0.62, at - 0.48) * (1 - over(age, at - 0.46, at - 0.38)), air = Math.sin(Math.PI * t ** 1.25) * tall; p = { ...p, high: p.high + air - 0.3 * dips, right: [p.right[0], p.right[1] + air * 0.95, p.right[2] - 0.3 * air], left: [p.left[0], p.left[1] + air * 1.3, p.left[2] + 0.1 * air], blown: p.blown + 1.2 * air }; };
    /** The spear far back, and then through whoever is in front of him. */
    const thrust = () => { const at = body(stabs); p = { ...p, hand: [at('x'), at('y'), at('z')], yaw: -0.5 * at('twist'), pitch: 0.02, roll: 0, both: mix(1, 0.6, over(at('z'), 0.1, 0.7)) }; quick = 30; };
    /** The whole shield against somebody: from the one side, `from`, to straight ahead. */
    const shove = (from: number, began: number, at: number) => {
      // Deep down behind it, and then his legs, his hips and his shoulder go into it, one after the other. He stays leaning into it for a moment.
      const back = 0.9 * over(age, began, began + 0.11) + 0.17 * over(age, began + 0.11, at - 0.08), hips = over(age, at - 0.18, at - 0.03), out = Math.min(1, Math.max(0, (age - at + 0.062) / 0.07)) ** 1.5, rest = over(age, at + 0.3, at + 0.62), pull = back * (1 - out), glint = over(age, began, began + 0.1) * (1 - out) * (0.3 + 0.75 * over(age, began + 0.12, at - 0.07)), gone = out * (1 - rest * 0.7), s = Math.sign(from), further = out * over(age, at, at + 0.16) * (1 - rest);
      p = { ...p, high: -0.42 * back * (1 - hips) - 0.28 * hips, ahead: -0.44 * back * (1 - hips) + 0.5 * hips * (1 - rest * 0.7) + 0.12 * further, side: s * 0.14 * pull, lean: 0.06 * pull + 0.32 * gone + 0.06 * further, twist: s * (1.45 * back * (1 - hips * 0.4) * (1 - out) - 0.55 * gone - 0.4 * further), hip: -s * 0.42 * hips * (1 - out), bank: s * 0.12 * pull - s * 0.06 * gone, look: 0, nod: 0, lamp: [0.18 + s * 0.3 * pull - s * 0.2 * further, 0.1 + 0.14 * out, mix(0.2, 0.9, out)], yaw2: from * 1.45 * pull - s * 0.1 * gone - s * 0.5 * further, pitch2: Math.PI / 2 + 0.24 * pull - 0.14 * gone, roll2: 0, hand: [-0.36, 0.05, 0.05 + 0.3 * pull], right: [-0.28, 0, (s < 0 ? -0.7 + 1.3 * hips : 0.3 - 0.9 * hips)], left: [0.28, 0, (s > 0 ? -0.7 + 1.3 * hips : 0.3 - 0.9 * hips)], blown: 0.3 + 1.1 * gone }; p.side += Math.sin(time * 46) * 0.012 * pull; loaded = glint; quick = 30;
    };
    // Out in the world, and with whoever is too weak for him: he runs up with his fist in the air, points at them, or throws his arms wide for somebody who isn't.
    let points = 0;
    const free: Partial<Pose> = { twist: p.twist * 0.4, hand: [-0.4, -0.14, 0.05 + Math.sin(step) * 0.28 * walk], lamp: [0.4, -0.14, 0.05 - Math.sin(step) * 0.28 * walk], bank: Math.sin(step) * 0.05 * walk, right: p.right, left: p.left, both: 0 };
    if (roams) {
      const { points: POINTS, spots: SPOTS, crouches: LOW } = ROAMS, { does } = roams, both = { both: 1, roll: 0 };
      // His sword far back over his shoulder, out beside him, and then up over whoever he is about to strike.
      const coiled: Partial<Pose> = { ...both, twist: -0.85, hip: 0.2, hand: [-0.5, 0.3, -0.05], yaw: -1.7, pitch: 0.35, right: [-0.28, 0, -0.5], left: [0.26, 0, 0.46] };
      /** His fists on his hips, his elbows out. */
      const akimbo: Partial<Pose> = { both: 0, hand: [-0.3, 0.04, 0.06], lamp: [0.3, 0.04, 0.06] };
      if (does === 'spots') { const low = over(since, 0.1, SPOTS * 0.7); p = { ...p, ...coiled, high: -0.3 * low, lean: 0.3 * low, ahead: -0.16 * low, look: 0, nod: -0.16, blown: 0.3 + 0.5 * low }; loaded = low * 0.7; }
      // Stretched out along his way, his legs behind him.
      else if (does === 'dashes') p = { ...p, ...coiled, high: -0.16, lean: 0.78, ahead: 0.3, look: 0, nod: -0.5, right: [-0.2, 0.3, -0.85], left: [0.2, 0.16, 0.3], blown: 1.9 };
      else if (does === 'looms') { const up = over(since, 0, 0.12), shakes = Math.sin(time * 46) * 0.014 * up; p = { ...p, ...coiled, high: 0.06 * up, lean: -0.12, ahead: -0.06, side: shakes, look: 0, nod: 0.1, twist: -0.7, hand: [-0.34, 0.86, 0.02], yaw: -1.5, pitch: 1, blown: 0.7 * (1 - up) + 0.3 }; loaded = up * (0.7 + 0.5 * Math.exp(-since * 9)); }
      else if (does === 'peers' && roams.fought) {
        // He stands over them with his fists on his hips. Then he bends down from there, his head to one side and to the other, and comes closer still.
        const near = over(since, ROAMS.stands, ROAMS.stands + 0.35), nose = over(since, ROAMS.stands + 0.95, ROAMS.stands + 1.15), tilts = Math.sin((since - ROAMS.stands) * 5.2) * near * (1 - nose);
        p = { ...p, ...akimbo, high: -0.26 * near - 0.06 * nose, lean: -0.08 * (1 - near) + 0.66 * near + 0.2 * nose, ahead: 0.14 * near + 0.12 * nose, side: 0.07 * tilts, bank: 0.12 * tilts, twist: 0, look: 0.24 * tilts, nod: 0.16 * (1 - near) - 0.4 * near - 0.16 * nose, right: [-0.34, 0, -0.16], left: [0.34, 0, 0.12], blown: 0.25 };
      }
      else if (does === 'nears') { const done = over(since, 0, 0.3); p = { ...p, ...free, ...(done > 0.5 && akimbo), nod: 0.04, look: 0 }; }
      else if (does === 'peers') {
        // The sword sinks while he bends down over them, one foot in front, to one side and to the other. Then he comes closer still, until they are nose to nose.
        const near = over(since, 0.08, 0.5), nose = over(since, 1.05, 1.25), tilts = Math.sin((since - 0.3) * 5.2) * near * (1 - nose);
        p = { ...p, ...both, high: -0.5 * near - 0.06 * nose, lean: 0.95 * near + 0.14 * nose, ahead: 0.3 * near + 0.1 * nose, side: 0.09 * tilts, bank: 0.13 * tilts, twist: -0.25 * near * (1 - nose), look: 0.24 * tilts, nod: -0.62 * near - 0.1 * nose, hand: [mix(-0.34, -0.55, near), mix(0.86, 0.1, near), mix(0.02, -0.2, near)], yaw: -1.5, pitch: mix(1, 0.1, near), right: [-0.3, 0, -0.5], left: [0.28, 0, 0.42], blown: 0.25, both: 1 - near, lamp: [0.46, -0.06, -0.06] }; loaded = 0.5 * (1 - near);
      }
      // Off he goes, with a hand that waves them away behind him.
      else if (does === 'strides') { const waves = over(since, 0.15, 0.4) * (1 - over(since, 1.1, 1.4)); p = { ...p, ...free, nod: 0.16, look: 0.14 * Math.sin(since * 7) * waves, hand: [mix(-0.4, -0.72, waves) + 0.1 * Math.sin(since * 15) * waves, mix(-0.14, 0.5, waves), 0.05] }; }
      else if (does === 'flies') { const low = 1 - over(since, LOW - 0.03, LOW + 0.05), go = 1 - low; p = { ...p, ...free, high: mix(-0.42, -0.12, go), lean: mix(0.42, 0.85, go), ahead: mix(-0.18, 0.3, go), look: 0, nod: -0.5 * go, twist: 0, hand: [-0.5, -0.1, mix(-0.3, -0.55, go)], lamp: [0.5, -0.1, mix(-0.3, -0.55, go)], right: [-0.2, 0.34 * go, mix(-0.42, -0.9, go)], left: [0.2, 0.22 * go, mix(0.36, -0.5, go)], blown: 0.3 + 1.7 * go }; }
      else if (does === 'points') {
        // His finger comes up from far behind him, and he jabs with it at every other word. Then he waves them off.
        const back = over(since, 0, 0.16), out = over(since, 0.18, 0.34), ends = over(since, POINTS - 0.75, POINTS - 0.45), jabs = Math.max(0, Math.sin((since - 0.34) * 8.5)) ** 2 * over(since, 0.5, 0.7) * (1 - over(since, 2.1, 2.4)), waves = over(since, 2.5, 2.7) * (1 - ends) * Math.sin(since * 13), shows = out * (1 - over(since, 2.45, 2.65));
        points = shows;
        p = { ...p, ...free, high: -0.05 * out * (1 - ends), ahead: -0.1 * back * (1 - out) + (0.12 + 0.07 * jabs) * shows, lean: -0.14 * back * (1 - out) + (0.24 + 0.08 * jabs) * shows - 0.08 * (out - shows), twist: mix(-0.5 * back * (1 - out), 0.3, shows), nod: -0.16 * shows - 0.12 * jabs, look: -0.1 * shows + 0.16 * waves,
          hand: [mix(mix(-0.5, -0.3, out), -0.44 + 0.2 * waves, out - shows), mix(mix(0.3 * back, 0.72, out), 0.78, out - shows), mix(-0.25 * back, 0.72 + 0.16 * jabs, out) - 0.3 * (out - shows)], lamp: roams.fought ? akimbo.lamp! : [0.46, -0.2, 0.02], right: [-0.26, 0, -0.2 - 0.06 * out], left: [0.24, 0, 0.2 + 0.16 * shows], blown: 0.25 + 0.5 * out };
      } else if (does === 'dares') {
        // At last: arms wide and his head back with laughter, and then his finger toward his yard.
        const wide = over(since, 0.05, 0.3) * (1 - over(since, 2, 2.35)), laughs = Math.sin(time * 19) * wide; points = over(since, 2.55, 2.8);
        p = { ...p, ...free, high: 0.1 * wide + 0.035 * laughs, lean: -0.24 * wide + 0.03 * laughs + 0.14 * points, twist: 0.3 * points, nod: -0.34 * wide + 0.04 * laughs - 0.1 * points, look: 0, hand: [mix(mix(-0.4, -0.78, wide), -0.3, points), mix(mix(-0.1, 0.72, wide), 0.7, points), mix(mix(0.05, 0.12, wide), 0.8, points)], lamp: [mix(0.42, 0.78, wide), mix(-0.14, 0.72, wide), 0.1], right: [-0.28, 0, -0.16], left: [0.28, 0, 0.2], blown: 0.3 + 0.9 * wide };
      } else if (does === 'looks') p = { ...p, ...free, look: Math.sin(since * 1.9) * 0.75, nod: -0.06, twist: Math.sin(since * 1.9) * 0.16, lamp: [0.34, -0.16, 0.12] };
      else p = { ...p, ...free };
      key = `roams ${does}`; quick = does === 'walks' || does === 'looks' || does === 'strides' ? 12 : 26;
    } else if (act === 'rise' || act === 'home') {
      // He stands with his head down, looks up, throws his arms wide, and draws his weapon.
      const up = act === 'home' ? 0 : over(age, 0.45, 0.85), wide = act === 'home' ? 0 : over(age, 0.55, 0.9) * (1 - over(age, 1.1, 1.5));
      p = { ...p, nod: 0.6 * (1 - up) - 0.25 * wide, lean: 0.16 * (1 - up) - 0.16 * wide, look: 0, hand: [mix(p.hand[0], -0.78, wide), mix(p.hand[1], 0.6, wide), p.hand[2]], lamp: [mix(p.lamp[0], 0.78, wide), mix(p.lamp[1], 0.6, wide), p.lamp[2]] };
      key = 'rise'; quick = 14;
    } else if (act === 'draws') {
      // Whatever he had is gone, and he pulls the next one down out of the light.
      const up = over(age, 0.05, 0.3), down = over(age, 0.6, DRAWS.lasts), t = up * (1 - down);
      p = { ...p, high: p.high + 0.06 * t, lean: p.lean - 0.2 * t, twist: p.twist * (1 - t), look: 0, nod: -0.3 * t, hand: leftHand ? p.hand : [mix(p.hand[0], -0.3, t), mix(p.hand[1], 1.2, t), mix(p.hand[2], 0.2, t)], pitch: archer ? p.pitch : mix(p.pitch, 1.5, t), lamp: leftHand ? [mix(p.lamp[0], 0.34, t), mix(p.lamp[1], 1.2, t), 0.25] : p.lamp, pitch2: mix(p.pitch2, 1.57, t), blown: 0.3 + 0.9 * t };
      key = 'draws'; quick = 20;
    } else if (act === 'slices') {
      // Right, left, right, each out of the one before, and then once around with everything he has.
      swings(slices); spun = slices('spun', age); key = 'slices';
    } else if (act === 'dashes') {
      const { aims, runs, every } = DASHES, from = Math.max(0, begun - 1) * every, back = over(age, from, from + 0.11), go = over(age, from + aims - 0.04, from + aims + 0.08), rest = over(age, from + aims + runs + 0.08, from + aims + runs + 0.3), low = back * (1 - rest);
      // Coiled up behind his own shoulder. His hips go before the sword does, and he slides on over his front foot at the end.
      const hips = over(age, from + aims - 0.18, from + aims) * (1 - go), stops = over(age, from + aims + runs - 0.04, from + aims + runs + 0.1) * (1 - over(age, from + aims + runs + 0.14, from + aims + runs + 0.4)), shiver = Math.sin(time * 42) * 0.012 * back * (1 - go);
      p = { ...p, high: -0.52 * low, ahead: -0.42 * back * (1 - go) + 0.2 * go * (1 - rest) + 0.16 * stops, side: shiver, lean: 0.16 * low + 0.42 * go * (1 - rest) + 0.1 * stops, twist: mix(-1.4 * back, 0.62, go) + 0.14 * stops, hip: 0.5 * hips, look: 0, nod: 0, hand: [mix(-0.46, -0.1, go), mix(0.24, 0.14, go), mix(-0.3, 0.8, go)], yaw: mix(0.35 * back, 0, go), pitch: mix(0.12 * back, 0.02, go), roll: Math.PI / 2, both: 1, right: [-0.24, 0, -0.84 - 0.1 * go], left: [0.24, 0, 0.46 + 0.22 * go], blown: 0.3 + 1.6 * go * (1 - rest) }; loaded = back * (1 - go) * (0.3 + 0.75 * over(age, from + 0.14, from + aims - 0.05)); key = 'dashes'; quick = 30;
    } else if (act === 'clock') {
      // First his sword points up. Then he and it are the hand of the clock, and go on from one hour to the next.
      const { blades, first, turns } = CLOCK, every = CLOCK.every[told - 1]!, strikes = blades * CLOCK.rounds[told - 1]!, [way = 0, side = 1] = (more.hand ?? []) as number[], lands = (n: number) => first + n * every + (n < blades ? 0 : turns), hourOf = (n: number) => (n < blades ? n : 2 * blades - 1 - n);
      let n = -1; while (n + 1 < strikes && age >= lands(n + 1) - 0.1) n++;
      const gap = n < 0 || n + 1 >= strikes ? 0 : lands(n + 1) - lands(n) - 0.15, lifts = gap > 0 ? Math.sin(Math.PI * Math.min(1, Math.max(0, (age - lands(n) - 0.05) / gap)) ** 1.4) : 0, down = over(age, first - 0.16, first - 0.01), at = n < 0 ? 0 : mix(hourOf(Math.max(0, n - 1)), hourOf(n), over(age, lands(n) - 0.1, lands(n) + 0.03)), ends = over(age, lands(strikes - 1) + 0.25, lands(strikes - 1) + CLOCK.ends), turned = way + side * at * TAU / blades;
      // The short way back at the end.
      spun = mix(over(age, 0, 0.4) * way, turned, down) * (1 - ends) + ends * Math.round(turned / TAU) * TAU;
      p = { ...p, high: 0.08 * (1 - down) - 0.16 * down, lean: -0.24 * (1 - down) + (0.32 - 0.2 * lifts) * down, twist: 0, look: 0, nod: -0.2 * (1 - down), hand: [-0.08, mix(0.95, 0.24 + 0.22 * lifts, down), mix(0.08, 0.72 - 0.1 * lifts, down)], yaw: 0, pitch: mix(1.75, 0.02 + 0.5 * lifts, down), roll: 0, both: 1, right: [-0.28, 0, -0.3], left: [0.26, 0, 0.34], blown: 0.3 + 0.7 * down }; loaded = over(age, 0.1, first * 0.8) * (1 - down); if (ends > 0.5) { p = { ...p, pitch: 1.6, high: 0 }; } key = ends > 0.5 ? 'clock ends' : 'clock'; quick = ends > 0.5 ? 12 : 24;
    } else if (act === 'thrusts') {
      if (age < THRUSTS.lands[2] + 0.3) { thrust(); key = 'thrusts'; } else { swings(sweeps); key = 'sweeps'; quick = 22; }
    } else if (act === 'leaps') {
      // Up, and down behind the point of his spear, which stays in the ground until it breaks.
      const { crouch, flies, every, shows } = LEAPS, from = Math.max(0, begun - 1) * every, down = from + crouch + flies, up = over(age, from + crouch * 0.5, from + crouch + 0.2), falls = over(age, down - 0.16, down + 0.02), rest = over(age, down + shows, down + shows + 0.35);
      p = { ...p, high: -0.42 * falls * (1 - rest), ahead: 0, lean: -0.36 * up * (1 - falls) + 0.6 * falls * (1 - rest), twist: 0, look: 0, nod: 0.3 * up - 0.3 * falls, hand: [-0.08, mix(mix(0.12, 1.08, up), 0.4, falls), mix(0.3 - 0.2 * up, 0.52, falls)], yaw: 0, pitch: mix(1.42, -1.2, up) + rest * 2.6, roll: 0, both: up * (1 - rest), blown: 0.3 + falls * (1 - rest) }; loaded = up * (1 - falls) * 0.9; jumps(from, crouch, flies, 0, 1); key = 'leaps'; quick = 30;
    } else if (act === 'rows') {
      // He holds it up to the sky, and with every row of spears he brings it down like a conductor.
      const { first, every } = ROWS, n = Math.max(0, begun - 1), at = first + n * every, up = over(age, n ? at - every + 0.3 : 0.06, n ? at - every + 0.5 : 0.28), cuts = over(age, at - 0.1, at + 0.03), s = n % 2 ? 1 : -1, /** He stays down after the last row for a moment. */ stays = n ? 1 - over(age, at - every + 0.28, at - every + 0.44) : 0, cut = Math.max(cuts, stays), high = up * (1 - cut);
      const falls = over(age, at - 0.17, at + 0.02), chest = Math.max(falls, stays), arch = up * (1 - chest); loaded = up * (1 - cuts) * 0.7;
      p = { ...p, high: 0.1 * arch - 0.22 * chest, ahead: -0.14 * arch + 0.2 * chest, lean: -0.34 * arch + 0.34 * chest, twist: s * (0.7 * arch - 0.55 * (falls - stays)), hip: -s * 0.3 * over(age, at - 0.2, at - 0.08) * (1 - chest), look: 0, nod: -0.35 * high, hand: [-0.34 + 0.16 * cut, mix(1.06, 0.18, cut), mix(0, 0.72, cut)], yaw: s * (0.75 * (cuts - stays) - 0.2 * high), pitch: mix(1.8, -0.06, cut), roll: 0, both: 0, lamp: [0.62, 0.35 * high, mix(0.4, -0.1, cut)], right: [-0.24, 0, -0.3 + 0.2 * chest], left: [0.26, 0, 0.34], blown: 0.3 + 1.1 * chest }; key = `row ${n}`; quick = 26;
    } else if (act === 'bashes') {
      const [a, b, c] = BASHES.lands;
      if (age < a + 0.24) { shove(1.0, 0.02, a); key = 'bash 0'; } else if (age < b + 0.26) { shove(-0.9, a + 0.24, b); key = 'bash 1'; } else {
        // High over his head, and then its lower edge comes down like an axe.
        // His hips go first, then his chest, his arms and the shield, each faster than the one before.
        const falls = (from: number, to: number, how: number) => Math.min(1, Math.max(0, (age - c - from) / (to - from))) ** how, up = over(age, b + 0.28, b + 0.48), hips = over(age, c - 0.24, c - 0.05), chest = falls(-0.19, 0.02, 1.7), arms = falls(-0.15, 0.01, 1.9), cut = falls(-0.12, 0.01, 1.8), rest = over(age, c + 0.45, c + BASHES.ends), high = up * (1 - chest), deep = chest * (1 - rest), shiver = Math.sin(time * 44) * 0.012 * high;
        p = { ...p, high: 0.12 * high - 0.4 * deep, ahead: -0.26 * up * (1 - hips) + 0.4 * hips * (1 - rest), side: shiver, lean: -0.42 * high + 0.62 * deep, twist: 0, look: 0, nod: 0.2 * high - 0.2 * deep, lamp: [0.1, mix(mix(0.12, 1.02, up), 0.04, arms * (1 - rest)), mix(mix(0.5, 0, up), 0.7, arms)], yaw2: 0, pitch2: mix(Math.PI / 2 + 1.3 * up * (1 - cut), 0.5, cut * (1 - rest)), roll2: 0, hand: [-0.12, mix(0.74, 0, arms) * up, 0.36], right: [-0.24, 0, -0.36 * up * (1 - hips) + 0.52 * hips], left: [0.26, 0, 0.28 * up * (1 - hips) - 0.48 * hips], blown: 0.3 + 1.1 * deep }; loaded = high * (0.3 + 0.75 * over(age, b + 0.5, c - 0.2)); vault(c, 0.8); key = 'edge'; quick = 30;
      }
    } else if (act === 'charges') {
      const { aims, runs, every } = CHARGES, from = Math.max(0, begun - 1) * every, back = over(age, from, from + 0.18), go = over(age, from + aims - 0.05, from + aims + 0.1), rest = over(age, from + aims + runs + 0.05, from + aims + runs + 0.4), low = back * (1 - rest), paw = Math.max(0, Math.sin(age * 11)) * back * (1 - go), run = age * 22;
      p = { ...p, high: -0.48 * low, ahead: -0.4 * back * (1 - go) + 0.28 * go * (1 - rest), lean: 0.26 * low + 0.42 * go * (1 - rest), twist: 0.25 * low, look: 0, nod: -0.1, lamp: [0.16, 0.06, 0.66], yaw2: 0, pitch2: Math.PI / 2 + 0.12, roll2: 0, hand: [-0.4, 0, -0.2], right: go > 0.5 && rest < 0.1 ? [-0.15, Math.max(0, Math.cos(run)) * 0.4, Math.sin(run) * 0.85] : [-0.24, 0.1 * paw, -0.4 + 0.2 * paw], left: go > 0.5 && rest < 0.1 ? [0.15, Math.max(0, -Math.cos(run)) * 0.4, -Math.sin(run) * 0.85] : [0.24, 0, 0.36], blown: 0.3 + 1.4 * go * (1 - rest) }; loaded = back * (1 - go) * (0.3 + 0.75 * over(age, from + 0.15, from + aims - 0.06)); key = 'charges'; quick = 30;
    } else if (act === 'closes') {
      // The shield over his head is a roof for whoever comes under it. When he pulls it in and bends down, get away from him.
      const { first, every } = CLOSES, all = CLOSES.turns[told - 1]!, n = Math.max(0, begun - 1), at = first + n * every, from = n ? at - every + 0.15 : 0.05, t = over(age, from, from + 0.2), hit = over(age, at - 0.07, at + 0.05) * (1 - over(age, at + 0.15, at + 0.5)), roof = all[n] ? t : 1 - t, crouch = all[n] ? 0 : t, shiver = Math.sin(time * 40) * 0.012 * t;
      p = { ...p, high: 0.02 * roof - 0.42 * crouch + 0.3 * hit * crouch, ahead: 0, lean: 0.4 * crouch * (1 - hit), twist: 0, look: 0, nod: -0.3 * roof, lamp: [0.1 + shiver, mix(0.02, 0.98 + 0.06 * hit, roof), mix(0.44 + 0.3 * hit * crouch, 0.12, roof)], yaw2: 0, pitch2: mix(Math.PI / 2, Math.PI, roof), roll2: 0, hand: [mix(-0.2, -0.14, roof), mix(0, 0.86, roof), mix(0.4, 0.2, roof)], right: [-0.3, 0, -0.18], left: [0.3, 0, 0.18], blown: 0.3 + 0.8 * hit }; loaded = Math.max(crouch, roof * 0.5) * t * (1 - over(age, at - 0.08, at)); key = `closes ${n}`; quick = 24;
    } else if (act === 'pounds') {
      const [, b, c] = POUNDS.lands;
      if (age < b + 0.4) { swings(heaves); key = 'heaves'; } else { smash(b + 0.4, b + 0.9, c, POUNDS.ends); vault(c, 0.95); key = 'smash'; }
    } else if (act === 'bounds') {
      const { crouch, flies, every } = BOUNDS, from = Math.max(0, begun - 1) * every, down = from + crouch + flies;
      smash(from, from + crouch + 0.2, down, 0.55, 0); jumps(from, crouch, flies, 1); key = 'bounds'; quick = 32;
    } else if (act === 'quakes') {
      const { lands, first, every } = QUAKES;
      if (age < lands + 0.3) { smash(0.02, 0.7, lands, 0.6, 3); key = 'quake'; }
      else { // Once more for each wave, from half as high.
        const n = Math.max(0, begun - 1), at = lands + first + n * every, from = n ? at - every + 0.18 : lands + 0.3; smash(from, at - 0.24, at, 0.5, 1, true); key = `wave ${n}`; quick = 34; }
    } else if (act === 'shots') {
      const n = SHOTS.lands.findIndex(t => age < t + 0.12), i = n < 0 ? SHOTS.lands.length - 1 : n;
      aim(i ? SHOTS.lands[i - 1]! + 0.12 : 0.06, SHOTS.lands[i]!, 0, i === SHOTS.lands.length - 1 ? 1.7 : 1); key = `shot ${i}`;
    } else if (act === 'pounces') {
      // Every other time it is a dive, long and flat. Otherwise he turns over or around in the air: head first with the spear and the shield, and around with the sword or his hammer out beside him.
      if (this.leapt.act !== act || age < this.leapt.age) this.leapt.n++;
      const tricks = this.leapt.n % 2 === 0;
      // Deep into his knees, then up with one knee high and his weapon drawn back over his shoulder, and down into a crouch.
      const { crouch, flies, ends } = POUNCES, low = over(age, 0, crouch * 0.7) * (1 - over(age, crouch - 0.04, crouch + 0.06)), air = over(age, crouch - 0.03, crouch + 0.1) * (1 - over(age, crouch + flies - 0.1, crouch + flies)), down = over(age, crouch + flies - 0.04, crouch + flies + 0.03) * (1 - 0.5 * over(age, crouch + flies + 0.05, crouch + flies + ends)), back = Math.max(low * 0.7, air, down);
      p = { ...p, high: -0.56 * low + 0.24 * air - 0.52 * down, ahead: -0.26 * low + 0.3 * air + 0.2 * down, lean: 0.46 * low + (tricks ? 0.3 : 0.78) * air + 0.42 * down, twist: -0.9 * back, hip: -0.15 * back, bank: 0.12 * air, look: 0, nod: -0.5 * air, right: [-0.28, (tricks ? 0.75 : 0.72) * air, -0.6 * low + (tricks ? 0.15 : -1.1) * air - 0.72 * down], left: [0.28, (tricks ? 0.8 : 0.9) * air, 0.3 * low + (tricks ? 0.3 : 0.62) * air + 0.58 * down], blown: 0.3 + 1.6 * air };
      if (guards) p.lamp = [0.3, 0.2 + 0.25 * air, 0.5]; else if (hammers) p = { ...p, pitch: 0.5 + 0.2 * air }; else if (!archer) p = { ...p, hand: [-0.5, 0.2 + 0.3 * air, -0.1], yaw: -1.3, pitch: 0.35 + 0.2 * air, roll: 0, lamp: [0.5, 0.25 * air, 0.35] };
      if (tricks) { const t = over(age, crouch + flies * 0.04, crouch + flies * 0.84); if (more.weapon === 'sword' || hammers) { spun = -TAU * t; p = { ...p, bank: 0.34 * air, yaw: mix(p.yaw, -1.5, air), pitch: mix(p.pitch, 0.1, air) }; } else { flips = TAU * t; p = { ...p, lean: p.lean + 0.4 * air }; } }
      key = 'pounces'; quick = 32;
    } else if (act === 'hops') {
      const { crouch, flies } = WATCH.hops; jumps(0, crouch, flies); const back = over(age, crouch - 0.03, crouch + 0.07) * (1 - over(age, crouch + flies - 0.08, crouch + flies + 0.02)); p = { ...p, lean: p.lean - 0.42 * back, ahead: p.ahead - 0.2 * back, right: [-0.22, p.right[1] * 0.4, mix(p.right[2], -0.3, back)], left: [0.24, p.left[1] * 1.1, mix(p.left[2], 0.85, back)], twist: -0.9, lamp: [0.66, 0.5, 0.4], yaw2: 0.9, pitch2: Math.PI / 2 - 0.2, roll2: 0, cant: 0.6, hand: [-0.3, 0.3, 0.4] }; key = 'hops'; quick = 34;
    } else if (act === 'vaults') {
      const { crouch, flies, aims, again } = VAULTS, down = crouch + flies, first = down + 0.1 + aims;
      if (age < down) { jumps(0, crouch, flies, -1); key = 'vaults'; quick = 34; } else if (told < 2 || age < first + 0.14) { aim(down, first, 0, 1.4); key = 'volley'; } else { aim(first + 0.14, first + 0.05 + again); key = 'volley 2'; }
    } else if (act === 'rains') {
      // One after another, straight up.
      const { first, every, shows, times } = RAINS, start = first - shows, lets = age < start ? 0 : Math.floor((age - start + 0.1) / every) + 1, last = lets >= times[told - 1]!;
      if (last && age > start + (lets - 1) * every + 0.4) key = 'rest'; else { aim(lets ? start + (lets - 1) * every - 0.1 + 0.14 : 0.1, start + lets * every, 1); key = lets ? 'rains' : 'skyward'; quick = 30; }
    } else if (act === 'kneels' || act === 'rises') {
      // He goes down, and nothing moves. Then his shoulders shake, because he is laughing, and he gets up all at once.
      const down = act === 'rises' ? 1 - over(age, BACK.turns - 0.12, BACK.turns + 0.12) : over(age, 0.3, 0.95), reel = act === 'kneels' ? over(age, 0, 0.22) * (1 - down) : 0, laughs = act === 'rises' ? 1 : over(age, BACK.lies, BACK.lies + 0.5), heave = Math.sin(time * (act === 'rises' ? 30 : 17)) * 0.035 * laughs, wide = act === 'rises' ? over(age, BACK.turns - 0.1, BACK.turns + 0.12) * (1 - over(age, BACK.rises - 0.35, BACK.rises)) : 0;
      p = { ...p, high: -0.52 * down + 0.12 * wide + heave * 0.5 * down, ahead: -0.2 * reel, side: 0, lean: (0.42 - 0.3 * laughs + heave) * down - 0.32 * reel - 0.22 * wide, twist: 0.1 * down, look: 0, nod: (0.75 - 1.05 * laughs) * down - 0.3 * reel - 0.35 * wide, bank: 0, hand: [mix(mix(-0.46, -0.3, down), -0.74, wide), mix(-0.06, -0.12, down) + 0.8 * wide, mix(0.2, 0.42, down) - 0.2 * wide], pitch: mix(2.35, 1.4, wide), lamp: [mix(0.42, 0.72, wide), mix(0.0, -0.22, down) + 0.9 * wide, 0.34 - 0.2 * wide], pitch2: 1.5, right: [-0.18 - 0.08 * wide, 0.05 * down, mix(-0.16, -0.52, down)], left: [0.24, 0, mix(0.18, 0.36, down)], blown: 0.1 + 1.1 * wide };
      key = 'kneels'; quick = act === 'rises' ? 30 : 14;
    } else if (act === 'stunned') {
      // Down on one knee, his head on his chest and his free arm hanging.
      const { down: kneel, reel, breath, stirs } = slump(age, GUARD.stunned);
      p = { ...p, high: -0.52 * kneel + breath * 0.015, side: 0, lean: 0.55 * kneel + breath * 0.05 - 0.35 * reel, twist: 0.14 * kneel, look: 0, nod: 0.75 * kneel + breath * 0.05 - 0.4 * reel, bank: 0.05 * kneel + stirs * 0.04, hand: [-0.24, mix(p.hand[1], 0.3, kneel), mix(p.hand[2], 0.55, kneel)], yaw: 0, pitch: mix(p.pitch, leftHand ? p.pitch : 1.5, kneel), roll: Math.PI / 2, lamp: [0.42, mix(0.1, -0.2, kneel), 0.3], right: [-0.18, 0.05 * kneel, mix(-0.16, -0.52, kneel)], left: [0.24, 0, mix(0.18, 0.36, kneel)], blown: 0.1 };
      key = act; quick = 14;
    } else if (act === 'beaten') {
      // He reels, and drops onto the ground, with his legs out in front of him. He is out of breath, shakes with laughter, and salutes whoever beat him.
      const reel = over(age, 0, 0.22) * (1 - over(age, 0.4, 0.8)), sits = over(age, 0.45, 0.95), lands = age > 0.95 ? Math.exp(-(age - 0.95) * 7) * Math.sin((age - 0.95) * 22) : 0, pants = Math.sin(time * 9) * sits * Math.exp(-Math.max(0, age - 1) * 0.55), laughs = Math.sin(time * 19) * over(age, 1.7, 2) * (1 - over(age, 2.6, 2.9)), salutes = over(age, ENDS.salutes, ENDS.salutes + 0.3) * (1 - over(age, ENDS.salutes + 0.95, ENDS.salutes + 1.25));
      p = { ...p, high: -0.84 * sits + 0.05 * lands + 0.012 * laughs, ahead: -0.2 * reel - 0.2 * sits, side: 0, lean: -0.3 * reel - 0.16 * sits + 0.05 * pants + 0.03 * laughs + 0.12 * salutes, twist: 0.12 * sits, bank: 0, look: 0.1 * sits, nod: -0.25 * reel + (0.3 - 0.45 * over(age, 1.5, 1.9)) * sits - 0.06 * laughs + 0.12 * salutes,
        hand: [mix(mix(-0.46, -0.3, sits), -0.24, salutes), mix(mix(0.1, 0.06, sits), 0.86, salutes), mix(mix(0.2, 0.5, sits), 0.42, salutes)], yaw: 0, pitch: 1.45, roll: Math.PI / 2, lamp: [mix(0.45, 0.6, sits), mix(0.1, -0.16, sits), mix(0.3, -0.3, sits)], yaw2: 0.3, pitch2: 1.5, roll2: 0, right: [mix(-0.22, -0.3, sits), 0, mix(-0.16, 0.42, sits)], left: [mix(0.22, 0.26, sits), 0, mix(0.18, 0.6, sits)], blown: 0.1 };
      key = act; quick = 16;
    }
    this.leapt.act = act; this.leapt.age = age;
    this.calm(act === 'home' || act === 'beaten' || act === 'kneels');
    // The same direction can be written in several ways. When something else begins, this takes the one that is the shortest way from where his weapon is now.
    if (key !== this.wielded.key) this.wielded = { key, ...nearestWay(this.aimed, [p.yaw, p.pitch, p.roll]) };
    if (this.wielded.over) { p.yaw += Math.PI; p.pitch = Math.PI - p.pitch; }
    p.yaw += this.wielded.yaw; p.pitch += this.wielded.pitch; p.roll += this.wielded.roll;
    const q = p, all = this.joined.to(key, [q.high, q.ahead, q.side, q.lean, q.twist, q.bank, q.nod, q.look, ...q.hand, q.yaw, q.pitch, q.roll, ...q.lamp, ...q.right, ...q.left, q.blown, q.yaw2, q.pitch2, q.roll2, q.both, q.drawn, q.ground, q.hip, q.cant], seconds, quick), n = (i: number) => all[i]!;
    this.aimed = [n(11), n(12), n(13)];
    const reels = jolt;
    const glows = GLOWS[looks - 1]!, before = GLOWS[Math.max(0, looks - 2)]!, turned = act === 'rises' && changing > 0 ? over(changing, 0, 0.5) : 1, floats = ended ? 0 : roams ? 0.34 * this.lit : act === 'stunned' ? glows.floats * (1 - slump(age, GUARD.stunned).down) : act === 'beaten' ? glows.floats * (1 - over(age, 0.3, ENDS.turns)) : mix(before.floats, glows.floats, turned);
    this.hips.position.set(n(2), HIPS + n(0) + floats * (1 + Math.sin(time * 2.1) * 0.08), n(1)); this.hips.rotation.set(n(3) * 0.35, n(4) * 0.45 + n(30), n(5));
    this.chest.rotation.set(n(3) * 0.65 - reels * 0.12, n(4) * 0.55 - n(30), n(5) * 0.5);
    this.head.rotation.set(n(6) - n(3) * 0.55 + reels * 0.1, n(7) - n(4) * 0.55, 0);

    // ---- What hangs on him ----
    const aside = this.sway.to(-this.turning * 0.16 - n(4) * 0.12, seconds), back = this.trail.to(n(23), seconds); this.wind += seconds * (2.2 + back * 5);
    const flutter = Math.sin(this.wind) * (0.03 + back * 0.05);
    this.kilt.rotation.set(back * 0.16 + flutter * 0.5 - n(3) * 0.2, 0, aside + flutter * 0.4); this.kilt.scale.set(1, 1 - Math.max(0, -n(0)) * 0.55, 1 + back * 0.25);
    this.tail.rotation.set(0.05 + back * 0.3 + flutter - n(3) * 0.35, 0, aside * 1.3 + flutter * 0.6); this.tail.scale.set(1, Math.max(0.2, Math.min(1, (this.hips.position.y - 0.12) / TAIL)), 1);

    // ---- What of him is light by now ----
    const says = (all: readonly Turning[], light: boolean, there = true) => { for (const t of all) { t.man.visible = there && !light; t.light.visible = there && light; } };
    says([this.body], looks > 2); this.cracks.visible = looks === 2; this.kilt.visible = looks < 3; this.tail.visible = looks > 2; this.plates[1]!.visible = looks > 2;
    says([this.finger], false, points > 0.3);
    for (const i of [0, 1]) { says(this.armTurns[i]!, looks > (i ? 1 : 2)); says(this.legTurns[i]!, looks > 1 && i === 1, looks < 3); }
    this.hair.forEach((h, i) => { h.visible = i === looks - 1; });

    // ---- Legs, on the ground wherever his body goes ----
    const hipAt = this.hips.position;
    this.legs.forEach((leg, i) => {
      const s = i ? 1 : -1, o = 17 + i * 3, spot = new THREE.Vector3(n(o), n(o + 1), n(o + 2)), from = new THREE.Vector3(s * 0.1, 0, 0).applyEuler(this.hips.rotation).add(hipAt), ankle = spot.clone(); ankle.y += 0.09;
      bend(leg, from, ankle, new THREE.Vector3(s * 0.25, 0, 1), seconds);
      const f = this.feet[i]!; f.position.copy(spot); f.rotation.set(Math.min(0.9, spot.y * 2.2), s * (0.42 - 0.25 * walk), 0);
    });

    // ---- His weapons ----
    const hand = roomy(n(8), n(9), n(10)), left = roomy(n(14), n(15), n(16)), reach = ARM[0] + ARM[1] - 0.005, from = (s: number) => new THREE.Vector3(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    const hold = (at: THREE.Vector3, s: number) => { const way = at.clone().sub(from(s)); if (way.length() > reach) at.copy(from(s)).addScaledVector(way.normalize(), reach); };
    const turn = (g: THREE.Group, o: number) => { const yaw = n(o), pitch = n(o + 1), roll = n(o + 2), way = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), flat = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), edge = flat.clone().multiplyScalar(Math.cos(roll)).addScaledVector(way.clone().cross(flat), Math.sin(roll)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(edge, way, edge.clone().cross(way))); return way; };
    hold(hand, -1);
    let along = turn(this.hammer, 11); turn(this.bow, 24); this.bow.rotateZ(n(31));
    // While its head lies on the ground, it stays there: only his hands go up and down.
    this.drags = more.weapon === 'hammer' && shown > 0.5 ? Math.max(0, Math.min(1, n(29))) : 0;
    this.whole.rotation.set(flips, spun, 0, 'YXZ'); this.whole.position.copy(MIDDLE).applyEuler(this.whole.rotation).negate().add(MIDDLE); this.group.updateMatrixWorld(true);
    if (this.drags > 0.001) {
      const body = this.whole.worldToLocal(this.chest.localToWorld(hand.clone())), chest = this.whole.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.chest.getWorldQuaternion(new THREE.Quaternion())), way = along.clone().applyQuaternion(chest), down = Math.asin(Math.max(-0.95, Math.min(0.95, (LIES - body.y) / HAMMER))), flat = new THREE.Vector3(way.x, 0, way.z).normalize();
      const lies = flat.multiplyScalar(Math.cos(down)).add(new THREE.Vector3(0, Math.sin(down), 0)).applyQuaternion(chest.invert());
      const turned = new THREE.Quaternion().setFromUnitVectors(along, lies), part = new THREE.Quaternion().slerp(turned, this.drags); this.hammer.quaternion.premultiply(part); along = along.clone().applyQuaternion(part);
    } for (const g of [this.sword, this.spear]) g.quaternion.copy(this.hammer.quaternion); this.shield.quaternion.copy(this.bow.quaternion);
    left.lerp(hand.clone().addScaledVector(along, -0.42), n(27)); hold(left, 1);
    for (const g of [this.hammer, this.sword, this.spear]) g.position.copy(hand); for (const g of [this.bow, this.shield]) g.position.copy(left);
    this.headAt.copy(hand).addScaledVector(along, HAMMER); this.chest.localToWorld(this.headAt);
    // His right hand goes with the string.
    const has = (which: string) => more.weapon === which && shown > 0.01, drawn = n(28), nock = new THREE.Vector3(0, 0, -BENT - 0.84 * drawn);
    if (has('bow') && drawn > 0.04) { const at = nock.clone().multiplyScalar(HUGE).applyQuaternion(this.bow.quaternion).add(left); hand.lerp(at, Math.min(1, drawn * 4)); hold(hand, -1); }
    // With his fists on his hips, his elbows point straight out.
    const fist = !!roams?.fought && ['nears', 'peers', 'points'].includes(roams.does as string), hips = fist && roams!.does !== 'points';
    const held = Math.max(0, Math.min(1, loaded)), tense = 1 + held * (0.13 + 0.025 * Math.sin(time * 38)), elbows = [bend(this.arms[0]!, from(-1), hand, v(hips ? [-1, 0, 0.1] : [-0.8, -0.5, -0.4]), seconds), bend(this.arms[1]!, from(1), left, v(fist ? [1, 0, 0.1] : [0.8, -0.6, -0.4]), seconds)], upright = UP.clone().applyQuaternion(this.bow.quaternion);
    // His muscles swell while he strains against his own weapon.
    for (const { a, b } of this.arms) { a.scale.x = a.scale.z = tense; b.scale.x = b.scale.z = 1 + (tense - 1) * 0.8; }
    // Each fist closes around what it holds.
    this.fists.forEach((g, i) => {
      const at = i ? left : hand, holds = !i && points > 0.05 ? UP : i ? (n(27) > 0.5 ? along : leftHand && shown > 0.3 ? upright : null) : has('bow') ? (drawn > 0.04 ? upright : null) : more.weapon !== 'shield' && shown > 0.3 ? along : null, arm = at.clone().sub(elbows[i]!).normalize(), y = (holds ?? new THREE.Vector3(0, 0.75, 0.65)).clone().normalize(), palm = this.palms[i]!;
      // When his arm points along it, his hand stays as it was.
      const z = arm.addScaledVector(palm, 0.25); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 0.001) z.set(0, 0, 1).addScaledVector(y, -y.z); z.normalize(); palm.copy(z);
      g.position.copy(at); this.grips[i]!.to(g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)), seconds);
    });
    const all5 = { hammer: [this.hammer, 1], sword: [this.sword, 1], spear: [this.spear, 1], bow: [this.bow, HUGE], shield: [this.shield, 1] } as const; for (const [which, [g]] of Object.entries(all5)) g.visible = has(which);
    // A weapon grows out of his hand, longer first and then whole. In a windup it swells with light.
    const pulse = 1 + Math.sin(time * 7) * 0.012, swells = 1 + 0.38 * Math.max(0, Math.min(1, loaded)) + 0.03 * Math.sin(time * 40) * loaded; for (const [g, size] of Object.values(all5)) g.scale.set(Math.max(0.01, shown ** 2) * pulse * swells, Math.max(0.01, shown + Math.sin(Math.min(1, shown) * Math.PI) * 0.25) * (1 + (swells - 1) * 0.2), Math.max(0.01, shown ** 2) * pulse * swells).multiplyScalar(size);
    const [ends, begins] = has('sword') ? [2.75, 1.05] : has('spear') ? [2.8, 1.35] : has('hammer') ? [HAMMER + 0.42, 0.95] : has('shield') ? [1.15, 0.35] : [0, 0],
      // His shield cuts with its edge: the one in front of a blow from the side, and the lower one from above.
      cuts = has('shield') ? (key === 'edge' ? upright.clone().negate() : new THREE.Vector3(key === 'bash 1' ? 1 : -1, 0, 0).applyQuaternion(this.shield.quaternion)) : along, grip = has('shield') ? left : hand, moves = () => { this.chest.localToWorld(this.tip.copy(grip).addScaledVector(cuts, ends)); this.chest.localToWorld(this.inner.copy(grip).addScaledVector(cuts, begins)); const local = this.group.worldToLocal(this.tip.clone()), v = local.distanceTo(this.tipAt) / Math.max(0.001, seconds); this.tipAt.copy(local); return v; }, speed = moves();
    this.gathers = { much: seconds > 0 && shown > 0.9 && !roams ? held : 0, tip: ends ? this.tip.clone() : null, inner: this.inner.clone() };
    // It leaves light once it is really fast, and until it has nearly stopped.
    if (!ends || shown < 0.95 || seconds <= 0) this.stroke = null; else if (this.stroke === null) { if (speed > (has('shield') ? 22 : 34) && speed < 400 && loaded < 0.3 && key !== 'thrusts') this.stroke = `${key} ${++this.strokes}`; } else if (speed < 13) this.stroke = null;
    this.strings.forEach((g, i) => { const s = i ? 1 : -1, end = new THREE.Vector3(0, s * BOW, -BENT), way = nock.clone().sub(end), long = way.length(); g.position.copy(end); g.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); g.scale.set(1, long, 1); });
    this.arrow.position.copy(nock); this.arrow.visible = nocked > 0.02; this.arrow.scale.setScalar(Math.max(0.02, nocked)); if (nocked > 0.9) { this.arrow.updateWorldMatrix(true, false); this.arrowAt.setFromMatrixPosition(this.arrow.matrixWorld); this.arrowSize = new THREE.Vector3().setFromMatrixScale(this.arrow.matrixWorld).x; }

    // ---- The light around him ----
    const flare = roams ? this.lit : act === 'rises' && changing > 0 ? Math.exp(-changing * 2.6) : ended ? Math.exp(-(age - ENDS.turns) * 3.5) : 0, at = this.group.position;
const chest = this.chest.localToWorld(new THREE.Vector3(0, 0.15, 0)), low = this.hips.getWorldPosition(new THREE.Vector3()).y - 0.1; this.group.updateMatrixWorld(true);
    // While he fights, less of his light stands in front of the people around him. When he rises or is beaten he has all of it.
    const fights = legible.big && !['home', 'rise', 'rises', 'beaten', 'kneels'].includes(act), faint = 1 - this.fainter.to(fights ? 1 : 0, seconds), part = (left: number) => left + (1 - left) * faint;
    // In a big blow the wind takes his hair up and back.
    this.lift.set(0, 0.42, -0.2).multiplyScalar(Math.max(0, n(23) - 0.35)).applyQuaternion(this.group.quaternion);
    this.flows.frame(this.hair[0]!, { x: chest.x, z: chest.z, low, high: chest.y + 0.45, wide: 0.42 }, this.lift, this.white, seconds); const charge = this.charge.to(Math.max(0, Math.min(1, loaded)), seconds); chargesBy(charge); gleamsBy(mix(before.gleam, glows.gleam, turned) * part(BIG_BOSS.gleam) + flare * 0.9 + charge * 0.75);
    this.hair[looks - 1]!.turnTo(lookedAt);
    const middle = this.chest.localToWorld(new THREE.Vector3(0, 0.2, 0)), tip = this.chest.localToWorld((leftHand ? left : hand.clone().addScaledVector(along, HAMMER)).clone()); middle.lerp(tip, 0.3 * shown);
    this.rising?.frame(Math.min(1, mix(before.strong, glows.strong, turned) * (act === 'beaten' ? 1 - 0.45 * over(age, 1, 2) : 1) * part(BIG_BOSS.aura) + flare * 0.5 + charge * 0.7), mix(before.reach, glows.reach, turned) * part(0.5 + BIG_BOSS.aura / 2) + flare * 0.4 + charge * 0.42, middle, at.y);
    // In the end he goes, in his own light.
    const gone = act === 'beaten' ? 1 - over(age, BOSS.beaten - 0.45, BOSS.beaten - 0.05) : 1; this.whole.scale.set(Math.max(0.01, gone), 1 + (1 - gone) * 0.9, Math.max(0.01, gone)); this.whole.visible = gone > 0.01;
  }
}

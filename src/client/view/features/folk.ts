// Draws the moth, her sister and the heron with his lanterns, who stroll around their own places by the water. Where they mean to go is in
// rules/features/folk.ts. Here they walk or fly there, stop for whoever talks to them, and the sister follows a light at night.
import * as THREE from 'three';
import { burns, FOLK, folkPlaces, heronGoal, isDark, mothGoal, Rounds, strolls, type FolkPlaces, type Place } from '../../../rules/features/folk';
import { wrap } from '../../../rules/features/imps';
import type { FolkNews } from '../../../rules/folk/talks';
import { talkIn } from '../../folk';
import type { Game } from '../../game';
import { ball, even, eye, MARK, onEgg, petal, piece, spot } from '../face';
import { handLantern } from '../furniture';
import { Batch, inkFill, inkLine, marks, PERSON, shadow, SOLID } from '../ink';
import { COLORS } from '../palette';
import { bare, join, put } from '../shapes';
import { LAMPLIGHT, moment, type Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

type Three = readonly [number, number, number];
const FLAT: Three = [0, 0, 0], SIDES = [-1, 1] as const;
const PAINTS = [[shadow, 0], [inkFill(marks(PERSON | SOLID)), 1], [inkLine(marks(PERSON | SOLID), true), 1]] as const;
const add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const whole = new THREE.Group(); for (const [paint, order] of PAINTS) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; whole.add(m); } to.add(whole); return whole; };
const tube = (points: Three[], thick: number, color: number) => piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 18, thick, 9), color);
/** An arc for a shut eye, or turned over for a mouth. */
const arc = (wide: number, thick: number, down: boolean) => bare(piece(new THREE.TorusGeometry(wide, thick, 6, 14, Math.PI), MARK, FLAT, [0, 0, down ? 0 : Math.PI]));
/** What makes a face sad: heavy lids that hang to the outside, brows that rise in the middle, and a tear under each eye. In the color of the face, `dark` a shade darker. */
const sorrow = (egg: { at: Three; size: Three }, x: number, y: number, w: number, color: number, dark: number, hang = 0.42) => join(SIDES.flatMap(s => [
  ...onEgg(egg, s * x, y + w * 0.62, 0.006, [bare(piece(ball(16, 10), color, FLAT, [0, 0, -s * hang], [w * 0.95, w * 0.42, w * 0.3]))]),
  ...onEgg(egg, s * x * 0.98, y + w * 1.35, 0.004, [bare(piece(ball(12, 8), dark, FLAT, [0, 0, -s * 0.5], [w * 0.62, w * 0.13, w * 0.13]))]),
  ...onEgg(egg, s * x * 1.12, y - w * 0.95, 0.006, [bare(piece(ball(12, 10), TEAR, FLAT, FLAT, [w * 0.24, w * 0.36, w * 0.2]))]),
]));
const TEAR = 0x7cc4ee;
const ease = (rate: number, seconds: number) => 1 - Math.exp(-rate * seconds);

// ---- the moths ----
interface Wings { over: number; under: number; edge: number; ring: number; dot: number }
const ROSY: Wings = { over: 0xeda0bd, under: 0xd9789f, edge: 0xb75f8d, ring: 0xffdf86, dot: 0x8b78d8 }, LILAC: Wings = { over: 0xc3b4ef, under: 0x9d8bdb, edge: 0x7565b8, ring: 0xfff3c0, dot: 0xe27fa6 };
const FUZZ = 0xf6ead0, HEAD = { at: [0, 0.1, 0.06] as Three, size: [0.165, 0.15, 0.14] as Three };
/** One pair of wings on a side, spread along x from the body. */
function wing(side: number, w: Wings): THREE.BufferGeometry {
  const flat = (color: number, x: number, y: number, z: number, turn: number, wide: number, tall: number) => piece(ball(26, 14), color, [side * x, y, z], [0, 0, side * turn], [wide, tall, 0.014]);
  return join([
    flat(w.edge, 0.255, 0.13, -0.008, 0.5, 0.27, 0.172), bare(flat(w.over, 0.25, 0.128, 0.002, 0.5, 0.246, 0.15)),
    flat(w.edge, 0.185, -0.13, -0.022, -0.75, 0.185, 0.125), bare(flat(w.under, 0.182, -0.128, -0.012, -0.75, 0.165, 0.106)),
    bare(flat(w.ring, 0.34, 0.18, 0.012, 0, 0.062, 0.062)), bare(flat(w.dot, 0.34, 0.18, 0.02, 0, 0.032, 0.032)),
  ]);
}
function mothShapes(w: Wings) {
  const feeler = (s: number) => tube([[s * 0.05, 0.22, 0.08], [s * 0.1, 0.33, 0.1], [s * 0.2, 0.37, 0.13]], 0.011, 0xb59f83);
  return {
    body: join([piece(ball(20, 14), FUZZ, [0, -0.13, 0], FLAT, [0.085, 0.17, 0.085]), ...[-0.13, -0.2].map(y => bare(piece(new THREE.TorusGeometry(0.076, 0.014, 8, 22), 0xdcc79c, [0, y, 0], [Math.PI / 2, 0, 0], [1, 1, 1]))),
      // A thick fluffy collar.
      ...Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; return piece(ball(12, 8), 0xfff6e2, [Math.sin(a) * 0.085, -0.02, Math.cos(a) * 0.075], FLAT, [0.052, 0.05, 0.05]); })]),
    head: join([even(piece(ball(26, 18), FUZZ, HEAD.at, FLAT, HEAD.size)), ...SIDES.map(feeler), ...SIDES.flatMap(s => onEgg(HEAD, s * 0.108, -0.045, 0, [spot(0xf0a3b8, FLAT, [0.026, 0.015, 0.006])]))]),
    open: join(SIDES.flatMap(s => onEgg(HEAD, s * 0.066, 0.01, 0, eye(0.052, 0.062)))),
    shut: join(SIDES.flatMap(s => onEgg(HEAD, s * 0.066, 0.012, 0.004, [arc(0.027, 0.006, true)]))),
    sad: join(onEgg(HEAD, 0, -0.066, 0.002, [arc(0.027, 0.0075, true)])), sorrow: sorrow(HEAD, 0.066, 0.01, 0.052, FUZZ, 0xb59f83), glad: join(onEgg(HEAD, 0, -0.048, 0.002, [arc(0.021, 0.0048, false)])),
    left: wing(-1, w), right: wing(1, w),
  };
}
class Moth {
  readonly group = new THREE.Group();
  private readonly tilt = new THREE.Group(); private readonly head = new THREE.Group();
  private readonly parts; private facing = 0; private speed = 0;
  constructor(colors: Wings, private readonly own: number, size: number) {
    const s = mothShapes(colors);
    this.group.add(this.tilt); this.tilt.add(this.head); this.tilt.scale.setScalar(size);
    add(s.body, this.tilt); add(s.head, this.head);
    this.parts = { open: add(s.open, this.head), shut: add(s.shut, this.head), sad: add(s.sad, this.head), sorrow: add(s.sorrow, this.head), glad: add(s.glad, this.head), left: add(s.left, this.tilt), right: add(s.right, this.tilt) };
    this.group.rotation.order = 'YXZ';
  }
  /** look: whom she faces, or null for the way she flies. */
  frame(to: Place, now: number, seconds: number, look: Place | null, glad: boolean, high: number) {
    const t = now / 1000 + this.own * 3.1, at = this.group.position, dx = to.x - at.x, dz = to.z - at.z, moved = Math.hypot(dx, dz);
    if (moved > 6) at.set(to.x, 0, to.z);
    this.speed += (Math.min(3, moved / Math.max(0.001, seconds)) - this.speed) * ease(5, seconds);
    const way = look ? Math.atan2(look.x - at.x, look.z - at.z) : moved > 0.0008 ? Math.atan2(dx, dz) : this.facing;
    this.facing = wrap(this.facing + wrap(way - this.facing) * ease(look ? 5 : 2.2, seconds));
    at.set(to.x, high + Math.sin(t * 1.9) * 0.07 + Math.sin(t * 3.3) * 0.025, to.z);
    this.group.rotation.y = this.facing;
    const { parts, tilt, head } = this, beat = glad ? 0.35 + 0.75 * (0.5 + 0.5 * Math.sin(t * (13 + this.speed * 3))) : 0.75 + 0.45 * (0.5 + 0.5 * Math.sin(t * (8 + this.speed * 2)));
    tilt.rotation.set(0.12 + Math.min(0.3, this.speed * 0.12), 0, Math.sin(t * 1.3) * 0.07);
    parts.left.rotation.y = -beat; parts.right.rotation.y = beat;
    head.rotation.set(glad ? -0.12 : look ? 0.02 + Math.max(0, Math.sin(t * 0.7)) * 0.22 : 0.42, look ? 0 : Math.sin(t * 0.6) * 0.25, glad ? Math.sin(t * 2.4) * 0.1 : 0);
    const blink = (t * 0.27) % 1 > 0.965;
    parts.shut.visible = blink; parts.open.visible = !blink; parts.glad.visible = glad; parts.sad.visible = parts.sorrow.visible = !glad;
  }
}

// ---- the heron ----
const GREY = { back: 0x6f8fb0, wing: 0x54749a, deep: 0x3c4f78, pale: 0xdde8ea, belly: 0xeef3ee, leg: 0xb98556, beak: 0xf2b63d } as const;
const FACE = { at: [0, 0.5, 0.17] as Three, size: [0.088, 0.085, 0.115] as Three };
function heronShapes() {
  const feather = (s: number, y: number, z: number, long: number, color: number, lift: number) => piece(petal(10, 6), color, [s * 0.155, y, z], [-1.95 + lift, s * 0.1, 0], [0.085, long, 0.035]);
  const beak = piece(new THREE.ConeGeometry(0.034, 0.3, 14).rotateX(Math.PI / 2), GREY.beak, [0, 0.482, 0.41]);
  return {
    body: join([
      piece(ball(26, 18), GREY.back, [0, 0.69, 0], [0.32, 0, 0], [0.165, 0.165, 0.3]), piece(ball(20, 14), GREY.belly, [0, 0.665, 0.09], [0.32, 0, 0], [0.142, 0.15, 0.215]),
      ...SIDES.flatMap(s => [feather(s, 0.79, 0.14, 0.42, GREY.wing, 0), feather(s, 0.72, 0.1, 0.44, GREY.deep, 0.06), feather(s, 0.83, 0.08, 0.34, GREY.back, -0.05)]),
      piece(petal(10, 6), GREY.deep, [0, 0.67, -0.22], [-1.9, 0, 0], [0.1, 0.24, 0.035]),
      // Long loose feathers over the chest.
      ...[-0.05, 0, 0.05].map((x, i) => piece(petal(8, 5), GREY.pale, [x, 0.8, 0.24], [2.75, 0, x * 2], [0.03, 0.2 + (i % 2) * 0.05, 0.024])),
    ]),
    neck: join([
      tube([[0, 0, 0], [0, 0.13, 0.1], [0, 0.27, 0.045], [0, 0.4, 0.07], [0, 0.49, 0.13]], 0.047, GREY.pale),
      even(piece(ball(24, 16), GREY.belly, FACE.at, FLAT, FACE.size)), beak,
      ...SIDES.map(s => piece(petal(10, 6), GREY.deep, [s * 0.04, 0.555, 0.2], [-1.75, s * 0.12, 0], [0.034, 0.36, 0.024])),
    ]),
    open: join(SIDES.flatMap(s => onEgg(FACE, s * 0.062, 0.014, 0, eye(0.036, 0.042)))),
    shut: join(SIDES.flatMap(s => onEgg(FACE, s * 0.062, 0.016, 0.003, [arc(0.019, 0.005, true)]))),
    sorrow: sorrow(FACE, 0.062, 0.014, 0.04, GREY.belly, 0x93a9b8, 0.62),
    leg: join([tube([[0, 0, 0], [0, -0.27, -0.035], [0, -0.56, 0]], 0.0165, GREY.leg), ...[-0.5, 0, 0.5].map(a => tube([[0, -0.56, 0], [Math.sin(a) * 0.07, -0.567, Math.cos(a) * 0.07], [Math.sin(a) * 0.13, -0.572, Math.cos(a) * 0.13]], 0.0125, GREY.leg))]),
  };
}
const HERON_SPEED = 0.62;
class Heron {
  readonly group = new THREE.Group();
  private readonly trunk = new THREE.Group(); private readonly neck = new THREE.Group(); private readonly parts; private readonly legs;
  private facing = -1.2; private stride = 0; private speed = 0; private low = 1;
  constructor() {
    const s = heronShapes();
    this.group.add(this.trunk); this.trunk.add(this.neck);
    add(s.body, this.trunk); add(s.neck, this.neck); this.neck.position.set(0, 0.78, 0.2);
    this.parts = { open: add(s.open, this.neck), shut: add(s.shut, this.neck), sorrow: add(s.sorrow, this.neck) };
    this.legs = SIDES.map(() => add(s.leg, this.group));
    this.group.scale.setScalar(1.12); this.group.rotation.order = 'YXZ';
  }
  /** tends: the post he looks after once he is there. glad: he holds his head up. */
  frame(to: Place, now: number, seconds: number, look: Place | null, tends: Place | null, glad: boolean) {
    const at = this.group.position, dx = to.x - at.x, dz = to.z - at.z, far = Math.hypot(dx, dz), t = now / 1000;
    if (far > 14) at.set(to.x, 0, to.z);
    const walks = !look && far > 0.12, step = walks ? Math.min(far, HERON_SPEED * seconds) : 0;
    if (step) { at.x += dx / far * step; at.z += dz / far * step; }
    this.speed += (Number(walks) - this.speed) * ease(6, seconds); this.stride += step * 6.4;
    const face = look ?? (walks ? to : tends), way = face ? Math.atan2(face.x - at.x, face.z - at.z) : this.facing;
    this.facing = wrap(this.facing + wrap(way - this.facing) * ease(look ? 4 : 2.6, seconds));
    this.group.rotation.y = this.facing;
    const works = !walks && !look && tends !== null, { speed } = this;
    this.low += (Number(!glad) - this.low) * ease(2, seconds);
    // His head nods forward with each step, as with all wading birds.
    this.trunk.position.y = Math.abs(Math.sin(this.stride)) * 0.018 * speed;
    this.trunk.rotation.x = works ? 0.06 : 0;
    this.neck.rotation.set(this.low * (look ? Math.max(0, Math.sin(t * 0.6)) * 0.12 - 0.12 : 0.62) + Math.sin(this.stride * 2) * 0.07 * speed + (works ? 0.12 + Math.sin(t * 3.4) * 0.07 : Math.sin(t * 0.9) * 0.025), look || walks || works ? 0 : Math.sin(t * 0.37) * 0.5, 0);
    this.legs.forEach((leg, i) => { const w = this.stride + i * Math.PI; leg.position.set(SIDES[i]! * 0.065, 0.575 + Math.max(0, Math.sin(w)) * 0.06 * speed, 0.02); leg.rotation.x = Math.cos(w) * 0.36 * speed; });
    // Tired: he blinks slowly.
    const blink = (t * 0.21) % 1 > (glad ? 0.97 : 0.92);
    this.parts.shut.visible = blink; this.parts.open.visible = !blink; this.parts.sorrow.visible = !glad;
  }
}

// ---- his lanterns ----
const LAMP = 0.5, HANGS = { x: 0.33, y: 0.62 } as const;
/** A post grown from a bent branch, with stones at its foot and a few leaves that still sprout. */
function post(empty: boolean) {
  const { woods } = COLORS, sprig = (x: number, y: number, turn: number, color: number) => piece(petal(8, 5), color, [x, y, 0.01], [0, 0, turn], [0.05, 0.15, 0.022]);
  const parts = [
    tube([[0, 0, 0], [0.045, 0.35, 0.01], [-0.02, 0.78, -0.01], [0.015, 1.12, 0], [0.11, 1.36, 0], [0.25, 1.41, 0], [HANGS.x, 1.31, 0]], 0.043, woods[1]),
    piece(ball(12, 8), woods[2], [HANGS.x, 1.3, 0], FLAT, [0.052, 0.045, 0.052]), tube([[-0.015, 0.8, 0], [-0.1, 0.92, 0.01], [-0.13, 1.03, 0.02]], 0.02, woods[2]),
    sprig(-0.13, 1.02, 0.5, 0xa3c763), sprig(-0.13, 1.02, -0.35, 0x7ba346), sprig(0.13, 1.38, 0.25, 0xa3c763),
    ...([[0.1, 0.07, 0.085], [-0.1, 0.05, 0.07], [-0.01, -0.11, 0.075]] as const).map(([x, z, r], i) => piece(ball(12, 8), i % 2 ? 0x9aa0a8 : 0xb3b2ac, [x, 0.03, z], [0, i, 0], [r, r * 0.7, r * 0.85])),
  ];
  // What is left where the lantern hung: a frayed end of rope.
  parts.push(empty ? tube([[HANGS.x, 1.3, 0], [HANGS.x + 0.035, 1.2, 0.01], [HANGS.x - 0.02, 1.06, 0.02], [HANGS.x + 0.03, 0.94, 0]], 0.014, 0xdcb98a) : tube([[HANGS.x, 1.3, 0], [HANGS.x, 1.25, 0], [HANGS.x, HANGS.y + 0.59, 0]], 0.012, 0xdcb98a));
  return join(parts);
}
/** No two stand alike: how each turns away from the water's middle, leans, and how tall it is. */
const GROWN: readonly (readonly [turn: number, lean: number, tall: number])[] = [[0.35, -0.05, 0.94], [-0.3, 0.06, 1.1], [0.15, -0.1, 0.98], [0.4, 0.04, 1.06], [-0.35, -0.06, 0.9], [0.2, 0.07, 1.04]];
/** The arms reach out over the water. */
const standsOf = ({ posts, pond }: FolkPlaces) => posts.map(({ x, z }, i) => {
  const [turn, lean, tall] = GROWN[i]!;
  return new THREE.Matrix4().makeRotationY(Math.atan2(z - pond.z, pond.x - x) + turn).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeRotationZ(lean)).scale(new THREE.Vector3(1, tall, 1));
});
/** The lanterns hang straight down, however their post leans. */
const hangsOn = (stands: readonly THREE.Matrix4[]) => stands.map((stand, i) => { const { x, y, z } = new THREE.Vector3(HANGS.x, HANGS.y + 0.59, 0).applyMatrix4(stand); return { x, z, matrix: new THREE.Matrix4().makeRotationY(i * 1.3).setPosition(x, y - 0.59, z) }; });

/** How close the sister has to be to a light to follow it, how close she stays, and how fast she flies. People walk faster. */
const SEES = 5, BESIDE = 0.95, FLIES = 4.5;
/** Close enough to home for the two to find each other. */
const FOUND = 4.8;

/** The moth stops flying around when you are this close. */
const WAITS = 3.2;
/** A tear falls from a sad face every so often. */
const CRIES = 2600, FALLS = 0.36;
/** How long the light around the two shines brighter once they are together, in milliseconds. */
const SHINES = 5000;

class FolkScene implements Scene {
  readonly group = new THREE.Group(); readonly early = true;
  lamps: Lamp[] = [];
  private readonly talk; private readonly moth = new Moth(ROSY, 1, 0.8); private readonly sister = new Moth(LILAC, 2, 0.7); private readonly heron = new Heron(); private rounds = new Rounds();
  private readonly out = new Batch(put(handLantern(false).solid, FLAT, FLAT, LAMP)); private readonly lit; private readonly flames; private readonly glints = new Batch(bare(piece(ball(8, 6), 0xfff3c0, FLAT, FLAT, [0.028, 0.028, 0.028])), true);
  private readonly tears = new Batch(bare(piece(ball(10, 8), TEAR, FLAT, FLAT, [0.028, 0.042, 0.028])));
  private spots: Place[] = []; private land: unknown = null;
  private readonly mothAt = { x: 0, z: 0 }; private readonly sisterAt = { x: 0, z: 0 };
  private at!: FolkPlaces; private hangs: ReturnType<typeof hangsOn> = [];
  private readonly posts = new Batch(post(false)); private readonly bareOnes = new Batch(post(true));
  private lights = '';
  /** When the two found each other, on this screen. */
  private met = -Infinity;

  constructor(private readonly game: Game) {
    this.talk = talkIn(game);
    const { solid, glow } = handLantern(true);
    this.lit = new Batch(put(solid, FLAT, FLAT, LAMP)); this.flames = new Batch(put(glow!, FLAT, FLAT, LAMP), true);
    this.group.add(this.posts.group, this.bareOnes.group, this.out.group, this.lit.group, this.flames.group, this.glints.group, this.tears.group, this.moth.group, this.sister.group, this.heron.group);
  }
  /** Puts everyone and the posts where they are on this land. */
  private settle({ land }: Game) {
    const at = this.at = folkPlaces(land.map), stands = standsOf(at);
    this.land = land; this.spots = strolls(land, at.homes.heron, 3.4); this.hangs = hangsOn(stands); this.lights = '';
    this.posts.place(stands.filter((_, i) => !at.posts[i]!.empty)); this.bareOnes.place(stands.filter((_, i) => at.posts[i]!.empty));
    Object.assign(this.mothAt, at.homes.moth); Object.assign(this.sisterAt, at.homes.sister); this.heron.group.position.set(at.homes.heron.x, 0, at.homes.heron.z);
    this.rounds = new Rounds();
  }
  /** Only in worlds with gear, on land that has their ponds. */
  private get isHere() { const { gear, land: { map } } = this.game; return FOLK.on && gear && map.wild?.falls !== undefined; }
  get walkers() { const { x, z } = this.heron.group.position; return this.group.visible ? [{ x, z, r: 0.3 }] : []; }
  welcome() { this.land = null; }
  news(news: unknown) { const state = news as FolkNews; this.talk.news(state); if (state.reunited) this.met = performance.now(); }

  frame(now: number, elapsedMs: number) {
    this.group.visible = this.isHere;
    if (!this.isHere) { this.lamps = []; return; }
    const { game, talk, heron } = this, seconds = Math.min(100, elapsedMs) / 1000, time = moment(), dark = isDark(time), me = game.me?.shown ?? game.position;
    if (this.land !== game.land) this.settle(game);
    const { homes, posts, stands } = this.at;
    // Whoever talks to you turns a little towards the picture too, so that you see their face.
    const { with: who, stage } = talk, facing = { x: me.x + 2, z: me.z + 2.2 }, home = stage === 'home', lent = stage === 'lent';

    const { to, post } = heronGoal(this.at, this.spots, time, Date.now()), way = this.rounds.next(stands, heron.group.position, to, post), tends = post === null || way !== to ? null : posts[post]!;
    heron.frame(way, now, seconds, who === 'heron' ? facing : null, tends, talk.isGlad('heron'));

    // When you come close she waits, so that you can catch up with her.
    if (who !== 'moth' && Math.hypot(me.x - this.mothAt.x, me.z - this.mothAt.z) > WAITS) {
      const goal = mothGoal(Date.now(), homes.moth), gap = Math.hypot(goal.x - this.mothAt.x, goal.z - this.mothAt.z), step = Math.min(gap, 1.7 * seconds);
      if (gap > 1e-4) { this.mothAt.x += (goal.x - this.mothAt.x) / gap * step; this.mothAt.z += (goal.z - this.mothAt.z) / gap * step; }
    }
    this.moth.frame(this.mothAt, now, seconds, who === 'moth' ? facing : null, talk.isGlad('moth'), 0.95);

    // The sister follows a light that is close. When it runs ahead she waits where she is.
    const s = this.sisterAt, reach = Math.hypot(me.x - s.x, me.z - s.z);
    let follows = false;
    // While you talk she stays right beside her on the picture, where the bubble doesn't cover her.
    if (home) { const t = now / 1000, goal = who === 'moth' ? { x: this.mothAt.x + 0.85, z: this.mothAt.z - 0.55 } : { x: this.mothAt.x + Math.sin(t * 1.1) * 1.35, z: this.mothAt.z + Math.cos(t * 1.1) * 1.1 }, gap = Math.hypot(goal.x - s.x, goal.z - s.z), k = gap > 8 ? 1 : ease(2.5, seconds); s.x += (goal.x - s.x) * k; s.z += (goal.z - s.z) * k; }
    else if (lent && dark && reach < SEES) {
      follows = true;
      if (reach > BESIDE) { const step = Math.min(reach - BESIDE, FLIES * seconds); s.x += (me.x - s.x) / reach * step; s.z += (me.z - s.z) / reach * step; }
    } else if (!lent) { s.x = homes.sister.x; s.z = homes.sister.z; }
    talk.together = follows && Math.hypot(s.x - homes.moth.x, s.z - homes.moth.z) < FOUND;
    const drift = follows || home ? s : { x: s.x + Math.sin(now / 1900) * 0.35, z: s.z + Math.cos(now / 2300) * 0.3 };
    // By day she sleeps somewhere in the leaves.
    this.sister.group.visible = home || dark;
    this.sister.frame(drift, now, seconds, follows ? me : null, follows || home, 0.85);
    const at = this.sister.group.position;
    talk.follows = follows; talk.sister = home || dark ? { x: at.x, z: at.z, figure: this.sister.group } : null;
    const since = (now - this.met) / SHINES;
    this.glints.place(since < 1 ? Array.from({ length: 40 }, (_, i) => {
      // A ring of sparks that rises around both of them.
      const life = (since * 2.5 + i / 40) % 1, a = i * 2.4 + since * 5, wide = 0.5 + life * 1.5, size = Math.sin(life * Math.PI) * 2 * Math.min(1, (1 - since) * 4);
      return new THREE.Matrix4().makeScale(size, size, size).setPosition(this.mothAt.x + Math.sin(a) * wide, 0.3 + life * 2.2, this.mothAt.z + Math.cos(a) * wide);
    }) : !home && dark && !follows ? Array.from({ length: 6 }, (_, i) => {
      const life = (now / 2600 + i / 6) % 1, a = i * 2.4 + Math.floor(now / 2600 + i / 6) * 1.7, size = Math.sin(life * Math.PI);
      return new THREE.Matrix4().makeScale(size, size, size).setPosition(at.x + Math.sin(a) * 0.45, at.y - 0.3 + life * 0.7, at.z + Math.cos(a) * 0.45);
    }) : []);

    this.tears.place(([['moth', this.moth.group, 0.1, 0.12], ['heron', heron.group, 1.28, 0.42]] as const).filter(([n]) => !talk.isGlad(n)).flatMap(([, { position: p, rotation }, up, out], k) => {
      const life = ((now + k * 1100) / CRIES) % 1 / FALLS;
      if (life > 1) return [];
      const top = p.y + up, y = top * (1 - life * life), side = Math.floor((now + k * 1100) / CRIES) % 2 ? 0.06 : -0.06;
      return [new THREE.Matrix4().makeTranslation(p.x + Math.sin(rotation.y) * out + Math.cos(rotation.y) * side, y, p.z + Math.cos(rotation.y) * out - Math.sin(rotation.y) * side)];
    }));
    this.placeLights(time, me, lent, home);
    Object.assign(talk.at.moth, this.mothAt); Object.assign(talk.at.heron, { x: heron.group.position.x, z: heron.group.position.z });
    talk.figures = { moth: this.moth.group, heron: heron.group };
    if (since < 1) this.lamps.push({ x: this.mothAt.x, y: 1, z: this.mothAt.z, wide: 3 + 6 * Math.sin(Math.min(1, since * 6) * Math.PI / 2) * (1 - since), color: LAMPLIGHT.gold });
    if (!home && dark) this.lamps.push({ x: at.x, y: 0.8, z: at.z, wide: 1.1, color: LAMPLIGHT.violet });
  }

  private placeLights(time: number, me: { x: number; z: number; facing: number }, lent: boolean, home: boolean) {
    const { hangs, at: { homes, posts } } = this, on = posts.map((_, i) => burns(i, time)), places = hangs.map(h => h.matrix), lit = places.filter((_, i) => on[i]), out = places.filter((_, i) => !on[i] && !posts[i]!.empty);
    const lamps: Lamp[] = hangs.flatMap((_, i) => (on[i] ? [{ x: hangs[i]!.x, y: 0.9, z: hangs[i]!.z, wide: 3, color: LAMPLIGHT.gold }] : []));
    // Yours hangs beside you. Later it stands by the moths' water, and they keep it.
    if (lent) {
      const a = me.facing - 0.9, x = me.x + Math.sin(a) * 0.42, z = me.z + Math.cos(a) * 0.42;
      lit.push(new THREE.Matrix4().makeRotationY(me.facing).setPosition(x, 0.3 + Math.sin(performance.now() / 260) * 0.015, z)); lamps.push({ x, y: 0.6, z, wide: 3.6, color: LAMPLIGHT.gold });
    } else if (home) { const x = homes.moth.x - 0.7, z = homes.moth.z - 0.2; lit.push(new THREE.Matrix4().makeRotationY(0.7).setPosition(x, 0, z)); lamps.push({ x, y: 0.6, z, wide: 3.2, color: LAMPLIGHT.gold }); }
    this.lamps = lamps;
    const key = lent ? '' : `${on.join()}${home}`;
    if (key && key === this.lights) return;
    this.lights = key;
    this.lit.place(lit); this.flames.place(lit); this.out.place(out);
  }
}

export const folk = { live: game => new FolkScene(game) } satisfies FeatureView;

// The Bellwether: a huge ram whose fleece is a storm cloud, with a bell around its neck. In tiles, looking along +z.
import * as THREE from 'three';
import { slump, type Crown } from './boss-stunned';
import type { Core } from './cores';
import { BOSS } from '../../../rules/features/bosses';
import { CHASE, SWINGS } from '../../../rules/features/bosses/alike';
import { GATHER, RAM, ramLies, SQUALL } from '../../../rules/features/bosses/bellwether';
import { even, eye, MARK, onEgg, piece, softBrow, spot, type Egg } from '../face';
import { COLORS } from '../palette';
import { bare, boulder, join, part, put } from '../shapes';
import { ball, bar, blob, BossFigure, over, Springy, stroke, tube, type P } from './boss-figure';

export type { Shapes as RamShapes };
const { golds, teals } = COLORS;
const CREAM = 0xf1dfc4, SHADED = 0xdcc3a8, HOOF = 0x5f3f48, HORN = 0xd9963f, RIDGE = 0xb8743c, BLUSH = 0xe9a08f;
/** From the top of the fleece to its shaded underside and the slate blue behind. */
export const CALM = [0xb593c6, 0x9b78b4, 0x7f5f9e, 0x6c78b0] as const, STORM = [0x77689c, 0x5f5288, 0x4b3f70, 0x47527f] as const;

/** The puffs of the fleece: where, how big, and which color. */
const PUFFS: readonly (readonly [x: number, y: number, z: number, r: number, color: number])[] = [
  [0, 0.1, 0, 1.08, 1], [0, 0.55, 0.45, 0.85, 0], [0.55, 0.62, -0.1, 0.72, 0], [-0.55, 0.62, -0.05, 0.74, 0], [0, 0.8, -0.45, 0.78, 0],
  [0.9, 0.12, 0.4, 0.66, 1], [-0.9, 0.12, 0.4, 0.66, 1], [1, 0.1, -0.4, 0.7, 1], [-1, 0.1, -0.4, 0.7, 1],
  [0.62, 0.42, -1, 0.7, 3], [-0.62, 0.42, -1, 0.7, 3], [0, 0.28, -1.35, 0.72, 3], [0.72, -0.32, 0.5, 0.56, 2], [-0.72, -0.32, 0.5, 0.56, 2],
  [0.82, -0.36, -0.4, 0.6, 2], [-0.82, -0.36, -0.4, 0.6, 2], [0.5, -0.3, -1.1, 0.6, 3], [-0.5, -0.3, -1.1, 0.6, 3], [0, -0.45, 0.1, 0.8, 2], [0, -0.1, 0.95, 0.68, 1], [0.42, 0.25, 1, 0.5, 1], [-0.42, 0.25, 1, 0.5, 1],
];
const fleece = (colors: readonly number[]) => join(PUFFS.map(([x, y, z, r, c]) => part(put(ball(24, 18), [x, y, z], [0, x * 3 + z, 0], [r, r * 0.93, r]), colors[c]!)));
const CORE = new THREE.Vector3(0, 0.2, -0.2);
/** How far out the fleece goes from its middle in one direction, which has a length of 1. */
const edgeOf = (d: THREE.Vector3) => Math.max(0, ...PUFFS.map(([x, y, z, r]) => { const c = new THREE.Vector3(x, y, z).sub(CORE), along = c.dot(d), off = r * r - c.lengthSq() + along * along; return off > 0 ? along + Math.sqrt(off) : 0; }));

const HEAD: Egg = { at: [0, 0, 0.2], size: [0.47, 0.5, 0.52] };
/** One horn: out of the head, up and back, then down and around to the front. */
function horn(s: number) {
  const points: P[] = Array.from({ length: 27 }, (_, i) => {
    const t = i / 26, a = -0.45 + t * 8.1, r = 0.62 * (1 - t) ** 0.72 + 0.045, y = 0.3 + Math.cos(a) * r, w = Math.sin(a) * r;
    // Turned a little to the front, so that its curl shows from the front and from the side.
    return [s * (0.66 + t * 0.36 + w * 0.45), y, -0.1 - w * 0.86 + t * 0.12];
  });
  const thick = (t: number) => 0.255 * (1 - t) ** 0.62 + 0.03, curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const ridges = Array.from({ length: 13 }, (_, i) => {
    const t = 0.05 + i * 0.062, ring = new THREE.TorusGeometry(thick(t) * 0.985, 0.022, 5, 18).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(t)));
    return bare(part(ring, RIDGE, ...curve.getPointAt(t).toArray()));
  });
  return [bar([s * 0.2, 0.36, 0.08], points[1]!, 0.2, 0.25, HORN, 14), blob(points[0]!, [0.25, 0.25, 0.25], HORN), blob(points[1]!, [0.25, 0.25, 0.25], HORN), tube(points, thick, HORN, 70, 14), ...ridges];
}
const head = () => join([
  even(part(put(ball(32, 24), HEAD.at, [0, 0, 0], HEAD.size), CREAM)), even(blob([0, -0.2, 0.42], [0.31, 0.25, 0.36], CREAM)),
  ...[-1, 1].flatMap(s => [
    ...horn(s), put(blob([0, 0, 0], [0.32, 0.12, 0.17], CREAM), [s * 0.56, -0.06, 0.14], [0, 0, s * -0.55]), bare(put(blob([0, 0, 0], [0.2, 0.05, 0.1], BLUSH), [s * 0.58, -0.06, 0.24], [0, 0, s * -0.55])),
    ...onEgg(HEAD, s * 0.215, 0.05, -0.005, [...eye(0.15, 0.185), softBrow(0.155, 0.17, s, 0xc89a72, true)]), ...onEgg(HEAD, s * 0.33, -0.13, 0.004, [spot(BLUSH, [0, 0, 0], [0.075, 0.05, 0.012])]),
  ]),
  // A plain nose and a cross little mouth on the muzzle.
  spot(0xc98a80, [0, -0.1, 0.765], [0.07, 0.042, 0.03]), stroke([[-0.09, -0.285, 0.735], [-0.045, -0.255, 0.762], [0, -0.248, 0.77], [0.045, -0.255, 0.762], [0.09, -0.285, 0.735]], 0.014, MARK),
]);
const tuft = (colors: readonly number[]) => join(([[0, 0.5, 0.16, 0.33, 0], [0.24, 0.42, 0.24, 0.22, 0], [-0.24, 0.42, 0.24, 0.22, 0], [0.09, 0.36, 0.47, 0.19, 0], [-0.13, 0.37, 0.45, 0.18, 0], [0, 0.35, -0.2, 0.4, 1]] as const).map(([x, y, z, r, c]) => part(put(ball(20, 14), [x, y, z], [0, 0, 0], r), colors[c]!)));

const bell = () => join([
  part(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.2, -0.06], [0.235, -0.2], [0.27, -0.36], [0.35, -0.46], [0.34, -0.5], [0.3, -0.49]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 26), golds[1], 0, -0.1), bare(part(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24), 0x8a5240, 0, -0.565)),
  bare(part(new THREE.TorusGeometry(0.262, 0.016, 6, 28).rotateX(Math.PI / 2), golds[2], 0, -0.4)), part(new THREE.TorusGeometry(0.07, 0.025, 7, 16), golds[1], 0, -0.06), blob([0, -0.61, 0], [0.085, 0.085, 0.085], golds[0]),
]);
/** Its closed eyes, over the open ones and their cross brows. */
const lids = () => join([-1, 1].flatMap(s => onEgg(HEAD, s * 0.215, 0.07, -0.01, [bare(even(piece(ball(24, 16), CREAM, [0, 0.02, 0], [0, 0, 0], [0.17, 0.19, 0.075]))), stroke([[-0.09, -0.03, 0.062], [-0.05, -0.065, 0.074], [0, -0.078, 0.078], [0.05, -0.065, 0.074], [0.09, -0.03, 0.062]], 0.017, MARK)])));
/** Where the legs begin: front left, front right, back left, back right. */
export const HIPS: readonly P[] = [[-0.62, 1, 0.62], [0.62, 1, 0.62], [-0.62, 1, -0.78], [0.62, 1, -0.78]];
const leg = (s: number, back: boolean) => join([bar([0, 0.15, 0], [s * 0.05, -0.42, back ? -0.05 : 0.03], 0.27, 0.185, SHADED, 14), bar([s * 0.05, -0.4, back ? -0.05 : 0.03], [s * 0.07, -0.8, 0.03], 0.185, 0.19, CREAM, 14), part(new THREE.CylinderGeometry(0.2, 0.25, 0.24, 16), HOOF, s * 0.07, -0.88, 0.04)]);

const NECK: P = [0, 1.62, 1.42], BODY: P = [0, 1.72, -0.15];
interface Shapes { fleece: THREE.BufferGeometry; storm: THREE.BufferGeometry; head: THREE.BufferGeometry; lids: THREE.BufferGeometry; tuft: THREE.BufferGeometry; dark: THREE.BufferGeometry; collar: THREE.BufferGeometry; bell: THREE.BufferGeometry; legs: THREE.BufferGeometry[]; tail: THREE.BufferGeometry }
let shapes: Shapes | null = null;
const make = () => shapes ??= {
  fleece: fleece(CALM), storm: fleece(STORM), head: head(), lids: lids(), tuft: tuft(CALM), dark: tuft(STORM), bell: bell(), tail: join([blob([0, 0, -0.1], [0.3, 0.3, 0.34], CALM[0])]),
  collar: part(put(new THREE.TorusGeometry(0.44, 0.1, 10, 30), [0, -0.3, -0.06], [1.15, 0, 0], [1, 1, 1.2]), teals[1]), legs: HIPS.map((_, i) => leg(i % 2 ? 1 : -1, i > 1)),
};

const HEAD_SIZE = 1.16;
/** Beaten, it comes apart: from when until when each part goes, in seconds since the last blow. */
export const APART = { tail: [1.6, 2.2], wool: [1.8, 3.1], legs: [1.9, 2.6], head: [2.6, 3.5] } as const;
export class BellwetherFigure extends BossFigure {
  private readonly tilt = this.joint(this.whole); private readonly wool = this.joint(this.tilt, BODY); private readonly head = this.joint(this.tilt, NECK); private readonly bell: THREE.Group;
  private readonly tail = this.joint(this.wool, [0, 0.35, -1.95]);
  private readonly legs: THREE.Group[]; private readonly lids: THREE.Object3D; private readonly pale: THREE.Object3D[]; private readonly dark: THREE.Object3D[];
  private readonly bob = new Springy(0, 110, 7); private readonly nod = new Springy(0, 90, 6.5); private readonly sway = new Springy(0, 90, 6.5);
  private storm = 0; private ring = 0; private swing = 0; private speed = 0;
  /** High in the fleece, because the head hides what is lower. */
  get core(): Core { return { on: this.wool, at: [0, 0.75, 0], wide: 1.05, long: 1.35 }; }
  get crown(): Crown { return { on: this.head, at: [0, 0.2, 0.3], up: 1.2, wide: 0.75 }; }
  constructor(s: Shapes = make()) {
    super();
    this.head.scale.setScalar(HEAD_SIZE);
    this.pale = [this.add(this.wool, s.fleece), this.add(this.head, s.tuft)]; this.dark = [this.add(this.wool, s.storm), this.add(this.head, s.dark)];
    this.add(this.tail, s.tail);
    this.add(this.head, s.head); this.lids = this.add(this.head, s.lids); this.add(this.head, s.collar);
    this.bell = this.joint(this.head, [0, -0.62, 0.3]); this.add(this.bell, s.bell);
    this.legs = HIPS.map((at, i) => { const l = this.joint(this.whole, at); this.add(l, s.legs[i]!); return l; });
  }
  /** Two places on its fleece for a spark to jump between, on the side that `toward` looks from. They go along with it as it moves. */
  crackle(toward: THREE.Vector3): [() => THREE.Vector3, () => THREE.Vector3] {
    const back = this.wool.getWorldQuaternion(new THREE.Quaternion()).invert(), way = toward.clone().applyQuaternion(back), any = () => Math.random() * 2 - 1;
    const a = way.addScaledVector(new THREE.Vector3(any(), any(), any()), 0.85).normalize(), b = a.clone().addScaledVector(new THREE.Vector3(any(), any(), any()).cross(a).normalize(), 0.55 + Math.random() * 0.35).normalize();
    const on = (d: THREE.Vector3) => { const at = d.clone().multiplyScalar(edgeOf(d) + 0.1).add(CORE); return () => this.wool.localToWorld(at.clone()); };
    return [on(a), on(b)];
  }
  /** One of its horns, about where it curls highest. */
  horn(side: 1 | -1) { return this.headAt([side * 0.8, 0.78, 0.1]); }
  protected headAt(at: P) { return this.head.localToWorld(new THREE.Vector3(...at)); }
  /** A knock on the bell. */
  strike(strong: number) { this.speed += strong * 9; }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { time, going, jolt, stride } = this, breath = Math.sin(time * 1.7), step = Math.sin(stride) ** 2;
    let y = breath * 0.035 + step * 0.22 * going, pitch = Math.sin(stride * 2 + 0.6) * 0.075 * going, roll = Math.sin(stride) * 0.1 * going - this.turning * 0.08 + Math.sin(time * 0.9) * 0.025 * (1 - going);
    let neckX = 0.12 + breath * 0.03 + Math.sin(stride * 2) * 0.08 * going, neckZ = 0, neckY = Math.sin(time * 0.7) * 0.18 * (1 - going) + this.turning * 0.16, low = 0, forward = 0;
    // How far it is up on its hind legs, as an angle. tall: stretched when above 0, squashed below.
    let rears = 0, tall = 0, part = '', quick = 13;
    // The legs stay calm: the body does the big moves, and they mostly carry it.
    const lift = [0, 0, 0, 0], swing = this.legs.map((_, i) => Math.sin(stride + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.4 * going);
    let puff = 1 + breath * 0.015, storm = more.dark === true ? 1 : 0, spread = 0;
    if (act === 'wait') {
      // It can't stand still: now and then it paws the ground and tosses its head.
      const t = time % 3.4, toss = over(t, 0.15, 0.5) * (1 - over(t, 0.55, 1.05)), paw = over(t, 1.6, 1.85) * (1 - over(t, 2.35, 2.6));
      neckX += -toss * 0.75 + paw * 0.25; neckZ = Math.sin(t * 9) * 0.16 * toss; y += toss * 0.12; pitch -= toss * 0.08; swing[0]! += Math.sin(t * 13) * 0.32 * paw; lift[0] = Math.max(0, Math.cos(t * 13)) * 0.16 * paw;
    }
    this.lids.visible = act === 'home' || act === 'rise' && age < 0.2;
    if (act === 'home') {
      // Asleep: it lies with its chin down, and its fleece goes slowly up and down.
      const slow = Math.sin(time * 1.1); low = 0.8; neckX = 0.2 + slow * 0.035; neckY = 0.25; neckZ = 0.1; puff = 1.02 + slow * 0.03; this.calm(true); y = slow * 0.03; roll = 0; pitch = 0; quick = 7;
    } else if (act === 'rise') {
      this.calm(false);
      // It shakes the rain out of its fleece, rears and strikes its bell.
      const shake = over(age, 0.05, 0.35) * (1 - over(age, 0.8, 1.05)), rear = over(age, 0.95, 1.35) * (1 - over(age, 1.6, 1.82));
      roll += Math.sin(age * 30) * 0.12 * shake; neckY += Math.sin(age * 30 + 1.4) * 0.3 * shake; puff += 0.09 * shake; rears = rear * 0.72; neckX -= rear * 0.35; lift[0] = lift[1] = rear;
    } else if (act === 'chase') {
      // Head down, after you.
      neckX += 0.34; pitch += 0.09; forward = 0.15;
    } else if (act === 'swing') {
      // Its whole body winds up to one side, with its head far back, trembles there for a moment, and whips across. The next one comes from the other side.
      const dir = this.swings, lands = CHASE.lands * SWINGS.bellwether.slower, lasts = CHASE.lasts * SWINGS.bellwether.slower, back = over(age, 0, lands - 0.2), strain = over(age, lands - 0.3, lands - 0.1), hips = over(age, lands - 0.15, lands), cut = over(age, lands - 0.1, lands + 0.03), rest = over(age, lands + 0.18, lasts), stays = 1 - rest, wind = back + strain * 0.25;
      part = String(dir); quick = 40;
      neckY = dir * (-wind * 1.15 * (1 - cut) + 1.25 * cut * stays); neckZ = neckY * 0.45; neckX += (wind * 0.15 * (1 - cut) + cut * 0.35 * stays) - strain * (1 - cut) * 0.45;
      roll += dir * (wind * 0.24 * (1 - hips) - 0.28 * hips * stays); forward = -wind * 0.75 * (1 - hips) + 1.15 * hips * stays; pitch += -wind * 0.12 * (1 - hips) + 0.2 * hips * stays;
      y += Math.sin(over(age, lands - 0.2, lands + 0.06) * Math.PI) * 0.42 - wind * 0.2 * (1 - hips); tall = -strain * 0.13 * (1 - hips) + Math.sin(cut * Math.PI) * 0.12; puff += strain * 0.05 * (1 - hips); neckZ += Math.sin(age * 60) * 0.03 * strain * (1 - hips);
      swing[0]! += (hips * stays - wind * (1 - hips)) * 0.3; swing[1]! += (hips * stays - wind * (1 - hips)) * 0.3;
    } else if (act === 'butt') {
      // Down to one side, and up across in one swing, with all of its weight behind it.
      const { lands, lasts } = RAM.butt, back = over(age, 0, lands - 0.18), hit = over(age, lands - 0.17, lands + 0.05), rest = over(age, lands + 0.15, lasts), wind = back * (1 - hit), swung = hit * (1 - rest);
      neckX += wind * 0.7 - swung * 0.12; neckY = wind * -0.8 + swung * 0.62; forward = -wind * 0.4 + swung * 1.25; pitch += -wind * 0.06 + swung * 0.12; roll += wind * 0.16 - swung * 0.2; neckZ = neckY * 0.35;
      y += Math.sin(over(age, lands - 0.2, lands + 0.12) * Math.PI) * 0.3 - wind * 0.16; tall = -wind * 0.07 + Math.sin(hit * Math.PI) * 0.08; swing[0]! += swung * 0.25 - wind * 0.18; swing[1]! += swung * 0.25 - wind * 0.18;
    } else if (act === 'charge') {
      const again = more.again === true, { goes } = again ? RAM.charge.next : RAM.charge, run = more.runs === true ? 1 : 0, down = over(age, 0, again ? 0.18 : 0.4);
      // One hoof scrapes the ground, twice, and then all of it leans back before it goes.
      const scrape = over(age, 0.08, 0.25) * (1 - over(age, goes - 0.38, goes - 0.18)), back = over(age, goes - 0.42, goes - 0.04) * (1 - run);
      part = `${again} ${run}`; quick = run ? 24 : 13;
      neckX += down * 0.66; pitch += down * 0.08; forward = -back * 0.75; y -= back * 0.24; tall = -back * 0.12;
      swing[1]! += Math.sin(age * 12) * 0.4 * scrape; lift[1] = Math.max(0, Math.cos(age * 12)) * 0.18 * scrape;
      // Long bounds: it gathers its legs under it, and throws them out.
      if (run) { const g = stride * 0.23, bound = Math.sin(g) ** 2; y += bound * 0.55; pitch += Math.sin(g * 2 + 0.5) * 0.24; tall = Math.cos(g * 2) * 0.06; neckX -= Math.sin(g * 2) * 0.12; for (let i = 0; i < 4; i++) { swing[i] = Math.sin(g * 2 + (i > 1 ? 2.5 : 0) + (i % 2) * 0.35) * 0.5; lift[i] = bound * 0.2; } }
    } else if (act === 'toll') {
      // It rears up and comes down for each stroke.
      const { lands, second } = RAM.toll, strokes = typeof more.strokes === 'number' ? more.strokes : 1, n = Math.min(strokes - 1, Math.max(0, Math.floor((age - lands - 0.12) / second) + 1)), after = n > 0 ? age - lands - 0.12 - (n - 1) * second : -1, wind = after >= 0 ? second - 0.12 : lands, t = after >= 0 ? after : age;
      const rear = over(t, 0.02, wind - 0.2) * (1 - over(t, wind - 0.16, wind + 0.02)), thud = t > wind ? Math.exp(-(t - wind) * 7) : 0;
      part = String(n); rears = rear * 0.8; neckX -= rear * 0.35; neckZ = Math.sin(t * 5) * 0.1 * rear; lift[0] = lift[1] = rear; y -= thud * 0.2; tall = rear * 0.07 - thud * 0.16; neckX += thud * 0.5; spread = thud * 0.12;
    } else if (act === 'squall') {
      // Its head goes up into the storm and its cloud swells more and more, until it rears and lets the thunder go. That happens at the end, whenever that is.
      const { starts, clap, waits, every } = SQUALL, thunder = starts + (typeof more.volleys === 'number' ? more.volleys : SQUALL.times) * every + waits, up = over(age, 0, 0.7), beat = Math.sin(age * 5), grows = over(age, starts, thunder + clap - 0.3), late = age - thunder, rear = over(late, 0.1, clap - 0.25) * (1 - over(late, clap - 0.16, clap)), thud = late > clap ? Math.exp(-(late - clap) * 6) : 0;
      storm = 1; neckX -= up * 0.55 + rear * 0.3 - thud * 0.9; neckZ = Math.sin(age * 2.5) * 0.18 * up; rears = rear * 0.95; puff += up * 0.05 + grows * 0.16 + up * beat * 0.02 - thud * 0.2; y += up * beat * 0.06 - thud * 0.35; roll += Math.sin(age * 2.5) * 0.07 * up; tall = rear * 0.1 - thud * 0.18; spread = up * 0.1 + thud * 0.3; lift[0] = lift[1] = rear;
    } else if (act === 'gather') {
      // Empty: the cloud is pale and thin, its legs give way and its bell hangs almost on the ground. It fills up again towards the end.
      const down = over(age, 0, 0.4) * (1 - over(age, GATHER.lasts - 0.75, GATHER.lasts - 0.1)), fills = over(age, 0.8, GATHER.lasts), pant = Math.sin(age * 5.5); quick = 9;
      storm = fills > 0.8 && more.dark === true ? 1 : 0; low = down * 0.85; neckX += down * (0.5 + pant * 0.05); neckZ = Math.sin(age * 1.7) * 0.14 * down; puff += -0.13 * down + 0.05 * fills + pant * 0.03 * down; roll += Math.sin(age * 1.7) * 0.04 * down; spread = down * 0.2;
      const rear = over(age, GATHER.lasts - GATHER.ring + 0.15, GATHER.lasts - 0.2) * (1 - over(age, GATHER.lasts - 0.14, GATHER.lasts)); rears = rear * 0.7; lift[0] = lift[1] = rear;
    } else if (act === 'burst') {
      // It bleats at the sky, and swells and stamps as each cloud lets go.
      const up = over(age, 0, 0.55), beat = Math.sin(age * 6.5); neckX -= up * 0.65; neckZ = Math.sin(age * 3.2) * 0.2 * up; puff += up * 0.08 + up * beat * 0.03; roll += Math.sin(age * 3.25) * 0.08 * up; spread = up * 0.1; y += up * (beat * 0.07 - 0.06); tall = up * beat * 0.04; lift[0] = Math.max(0, Math.sin(age * 3.25)) * 0.18 * up; lift[1] = Math.max(0, -Math.sin(age * 3.25)) * 0.18 * up;
    } else if (act === 'fork') {
      // Up on its hind legs with its horns to the sky, and then they come down on the ground, twice.
      const { lands, second } = RAM.fork, next = age > lands + 0.14, t = next ? age - lands : age, wind = next ? second : lands, rear = over(t, next ? 0.14 : 0.03, wind - 0.26) * (1 - over(t, wind - 0.17, wind)), hit = over(t, wind - 0.12, wind) * (1 - over(t, wind + 0.14, wind + 0.5)), most = next ? 0.75 : 1;
      part = String(next); rears = rear * 0.95 * most; pitch += hit * 0.2; y -= hit * 0.2; neckX += -rear * 0.6 * most + hit * 0.85; lift[0] = lift[1] = rear; forward += hit * 0.55; puff += rear * 0.07; tall = rear * 0.1 * most - hit * 0.1; spread = hit * 0.18; 
    } else if (act === 'leap') {
      // It sinks down, shoots up with its legs tucked in, and drops on you with all four.
      const { up, lands, ends } = RAM.leap, air = this.flown, squat = over(age, 0.02, up - 0.1) * (1 - over(age, up - 0.09, up + 0.03)), flies = age > up && age < lands ? 1 : 0, since = age - lands, thud = since >= 0 ? Math.exp(-since * 4.6) * Math.cos(since * 10) : 0, arch = Math.sin(air * Math.PI) * flies, drops = over(air, 0.62, 0.8) * flies;
      part = String(flies + (since >= 0 ? 2 : 0)); quick = since >= 0 ? 55 : flies ? 20 : 13;
      y += -squat * 0.72 - thud * 0.7; puff += squat * 0.1 + thud * 0.2 - drops * 0.05; tall = -squat * 0.2 - thud * 0.3 + drops * 0.16 + flies * Math.abs(Math.cos(air * Math.PI)) * 0.16; neckX += squat * 0.45 + flies * -Math.sin(air * Math.PI * 2) * 0.65 + thud * 0.45; pitch -= Math.sin(air * Math.PI * 2) * 0.55 * flies; roll += Math.sin(air * Math.PI * 2) * 0.22 * flies;
      for (let i = 0; i < 4; i++) { lift[i] = arch * 0.9 * (1 - drops * 0.8); swing[i] = (i < 2 ? 0.35 : -0.4) * arch; }
      spread = squat * 0.16 + Math.max(0, thud) * 0.42 * (1 - over(age, lands + ends - 0.2, lands + ends));
    } else if (act === 'shed') {
      // It shakes itself like a wet dog, hops, and the lambs fly out of its fleece.
      const { shakes, lasts } = RAM.shed, shake = over(age, 0.02, 0.3) * (1 - over(age, shakes - 0.12, shakes + 0.05)), hop = Math.sin(over(age, shakes - 0.12, lasts - 0.08) * Math.PI), thud = age > lasts - 0.12 ? 1 - over(age, lasts - 0.12, lasts) : 0;
      roll += Math.sin(age * 28) * 0.22 * shake; neckY += Math.sin(age * 28 + 1.4) * 0.5 * shake; neckZ = Math.sin(age * 28 + 0.7) * 0.2 * shake; puff += 0.13 * shake + hop * 0.16; y += hop * 0.85 - shake * 0.16; tall = hop * 0.1 - shake * 0.06 - thud * 0.08; neckX -= hop * 0.5; spread = shake * 0.16; for (let i = 0; i < 4; i++) { lift[i] = hop * 0.6; swing[i] = (i < 2 ? 0.28 : -0.28) * hop; }
    } else if (act === 'wheel') {
      // Head up high, it stamps around with the lightning.
      const { starts, spins, ends } = RAM.wheel, up = over(age, 0.05, 0.6) * (1 - over(age, starts + spins, starts + spins + ends)), kick = over(age, 0.35, starts - 0.14) * (1 - over(age, starts - 0.12, starts + 0.05)), on = over(age, starts, starts + 0.3) * (1 - over(age, starts + spins - 0.3, starts + spins)), beat = age * 6.3;
      neckX -= up * 0.6 - on * Math.sin(beat * 2) * 0.1; neckZ = Math.sin(beat) * 0.18 * on; rears = kick * 0.7; y += on * Math.sin(beat) ** 2 * 0.26; puff += up * 0.06 + on * Math.sin(beat * 2) * 0.03; tall = -on * Math.cos(beat * 2) * 0.05; roll += on * Math.sin(beat) * 0.12; lift[0] = lift[1] = kick;
      for (let i = 0; i < 4; i++) lift[i]! += on * Math.max(0, Math.sin(beat + (i === 0 || i === 3 ? 0 : Math.PI))) * 0.22;
    } else if (act === 'stuck') {
      // Its horns are in the boulder. It pulls and pulls, and comes loose at the end.
      const out = over(age, ramLies() - 0.3, ramLies()), pull = Math.max(0, Math.sin(age * 5.2)) ** 2 * (1 - out), shock = Math.exp(-age * 6); quick = 34;
      neckX += 0.6 * (1 - out) - pull * 0.12; forward = 0.28 * (1 - out) - pull * 0.42 - out * 0.45; pitch += 0.09 * (1 - out) + shock * Math.sin(age * 42) * 0.09 - pull * 0.1; roll += Math.sin(age * 10.4) * 0.09 * pull; spread = 0.18 * (1 - out); tall = -shock * 0.16 + pull * 0.05; y -= 0.14 * (1 - out); swing[0] = swing[1] = 0.25 * pull; swing[2] = swing[3] = -0.25 - pull * 0.25;
    } else if (act === 'stunned') {
      // Its legs slide apart, it lies on its belly and its head hangs down to one side.
      const { down, reel, breath, stirs } = slump(age, ramLies()); low = down * (1.02 - breath * 0.04); neckX += down * (0.62 + breath * 0.05) - reel * 0.7; neckZ = down * 0.3 + stirs * 0.1; neckY += down * 0.22; roll += down * 0.07 + stirs * 0.03; puff += breath * 0.035 - down * 0.04; spread = down * 0.22; rears = reel * 0.25;
    } else if (act === 'beaten') {
      // Its knees give way, it lies down, and then it comes apart into the air, its bell last (below).
      const down = over(age, 0.15, BOSS.falls), sways = Math.sin(age * 6) * 0.16 * (1 - down); low = down * 1.15; roll += sways; neckZ = -sways * 1.4; neckX += down * 0.62 - Math.sin(over(age, 0, 0.5) * Math.PI) * 0.6; storm = 0; const thud = age > BOSS.falls ? Math.exp(-(age - BOSS.falls) * 6) : 0; y -= thud * 0.1; tall = -thud * 0.1; puff += thud * 0.08;
      this.calm(true);
    }
    // Up on its hind legs: its hips stay where they are, and the rest goes up around them.
    pitch -= rears; y += 1 - Math.cos(rears) + 0.78 * Math.sin(rears); forward += Math.sin(rears) - 0.78 * (1 - Math.cos(rears));
    [y, pitch, roll, neckX, neckY, neckZ, low, forward, tall, puff, spread, lift[0], lift[1], lift[2], lift[3], swing[0], swing[1], swing[2], swing[3]] = this.joined.to(act + part, [y, pitch, roll, neckX, neckY, neckZ, low, forward, tall, puff, spread, ...lift, ...swing], seconds, quick) as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
    this.whole.scale.set(1 - tall * 0.45, 1 + tall, 1 - tall * 0.45);
    this.storm += (storm - this.storm) * Math.min(1, seconds * 6);
    const dark = this.storm > 0.5; for (const o of this.pale) o.visible = !dark; for (const o of this.dark) o.visible = dark;
    // The change of color comes with one soft swell of the fleece.
    puff += Math.sin(Math.min(1, Math.max(0, this.storm)) * Math.PI) * 0.07 + jolt * 0.05;
    y -= low * 0.72;
    // The fleece and the head come after the body, and swing a little too far.
    const lagY = Math.max(-0.42, Math.min(0.42, this.bob.to(y + this.high * 1.2, seconds) - y - this.high * 1.2)), lagX = Math.max(-0.32, Math.min(0.32, this.nod.to(pitch, seconds) - pitch)), lagZ = Math.max(-0.32, Math.min(0.32, this.sway.to(roll, seconds) - roll));
    this.wool.position.set(BODY[0], BODY[1] + lagY * 0.45, BODY[2]); this.wool.rotation.set(lagX * 0.8, 0, lagZ * 0.9);
    this.tilt.position.set(0, y - jolt * 0.05, forward); this.tilt.rotation.set(pitch - jolt * 0.06, 0, roll, 'YXZ');
    const stays = (from: number, to: number) => (act === 'beaten' ? Math.max(0.001, 1 - over(age, from, to)) : 1);
    this.wool.scale.set(puff + jolt * 0.03, puff - jolt * 0.05 - low * 0.05 + lagY * 0.35, puff); this.tail.rotation.y = Math.sin(time * 6) * 0.25;
    this.wool.scale.multiplyScalar(stays(...APART.wool)); this.tail.scale.setScalar(stays(...APART.tail)); this.head.scale.setScalar(HEAD_SIZE * stays(...APART.head));
    this.head.rotation.set(neckX - low * 0.1 + lagX * 0.6 - lagY * 0.5, neckY, neckZ, 'YXZ');
    this.ring += (Math.sin(this.stride * 1) * going - this.ring) * Math.min(1, seconds * 6);
    this.speed += (-this.swing * 90 - this.speed * 2.6) * seconds; this.swing += this.speed * seconds;
    this.bell.rotation.set(-this.head.rotation.x - pitch + this.swing + this.ring * 0.25, 0, -neckZ - roll + this.swing * 0.3);
    const cos = Math.cos(pitch), sin = Math.sin(pitch);
    this.legs.forEach((l, i) => {
      // On the ground a leg stays below its hip. The more it is lifted, the more it goes along with the body.
      // Where the body leaves the ground, the leg first stretches and then goes along, so that it never comes out of the fleece.
      const hip = HIPS[i]!, s = i % 2 ? 1 : -1, upY = hip[1] * cos - hip[2] * sin + y + Math.max(0, lagY) * 0.45, upZ = hip[1] * sin + hip[2] * cos + forward;
      const high = Math.max(0.35, hip[1] + Math.min(0, y) * 0.95 + Math.min(0.2, Math.max(0, upY - hip[1]))), gap = upY - high, up = Math.min(1, Math.max(0, lift[i]!, gap > 0 ? gap / (gap + 0.08) : 0)), tuck = up * (i < 2 ? 0.45 : 0.2);
      l.position.set(hip[0], high + (upY + up * 0.15 - high) * up, hip[2] + (i < 2 ? forward * 0.4 : 0) + (upZ - hip[2] - (i < 2 ? forward * 0.4 : 0)) * up);
      const left = stays(APART.legs[0] + i * 0.14, APART.legs[1] + i * 0.14); l.scale.set(left, Math.max(0.001, (high / hip[1] * (1 - up) + up) * left), left); l.rotation.set(-swing[i]! - tuck + pitch * up * 0.6, 0, s * (spread + low * 0.42));
    });
  }
}

/** One of its lambs: a small cloud with a face. Its feet are on the ground at 0. */
export const lambShape = () => {
  const face: Egg = { at: [0, 0.5, 0.36], size: [0.17, 0.18, 0.17] };
  return join([
    ...([[0, 0.5, 0, 0.3, 1], [0.17, 0.56, 0.08, 0.19, 0], [-0.17, 0.56, 0.08, 0.19, 0], [0, 0.7, -0.05, 0.22, 0], [0.16, 0.5, -0.2, 0.2, 3], [-0.16, 0.5, -0.2, 0.2, 3], [0, 0.42, 0.1, 0.22, 2], [0, 0.7, 0.24, 0.13, 0]] as const).map(([x, y, z, r, c]) => part(put(ball(18, 13), [x, y, z], [0, 0, 0], r), CALM[c]!)),
    even(part(put(ball(22, 16), face.at, [0, 0, 0], face.size), CREAM)),
    ...[-1, 1].flatMap(s => [...onEgg(face, s * 0.075, 0.005, -0.002, eye(0.058, 0.078)), ...onEgg(face, s * 0.115, -0.06, 0.002, [spot(BLUSH, [0, 0, 0], [0.028, 0.018, 0.006])]), put(blob([0, 0, 0], [0.11, 0.045, 0.06], CREAM), [s * 0.2, 0.52, 0.3], [0, 0, s * -0.4]), blob([s * 0.09, 0.67, 0.36], [0.035, 0.055, 0.035], HORN)]),
    ...[[-0.13, 0.14], [0.13, 0.14], [-0.13, -0.16], [0.13, -0.16]].map(([x, z]) => bar([x!, 0.32, z!], [x!, 0, z!], 0.055, 0.06, HOOF, 10)),
  ]);
};

/** The boulders that stand in its clearing. */
/** As cold a gray as the rock around its clearing, with snow on top, because it stands high on the mountain. */
const COLD = [0x7f7b93, 0x8f8ba3, 0xa09cb2], SNOW = [0xf4f7fd, 0xdde6f5];
export const boulderShape = () => join([
  part(put(boulder(1, 3, 2), [0, 0.62, 0], [0, 0.4, 0], [1.02, 1.02, 0.96]), COLD[1]!), part(put(boulder(0.55, 8, 1), [0.62, 0.3, 0.5], [0, 1, 0]), COLD[2]!), part(put(boulder(0.42, 5, 1), [-0.72, 0.22, 0.42], [0, 2, 0]), COLD[0]!),
  part(put(boulder(0.62, 2, 2), [-0.06, 1.42, -0.06], [0, 0, 0.08], [1.3, 0.38, 1.2]), SNOW[0]!), part(put(boulder(0.3, 7, 1), [0.5, 1.2, 0.3], [0, 0, -0.4], [1.2, 0.4, 1]), SNOW[1]!), part(put(boulder(0.3, 4, 1), [0.68, 0.72, 0.52], [0, 0, 0], [1.2, 0.35, 1.1]), SNOW[0]!),
]);
export const chunk = () => part(boulder(0.2, 4, 0), COLD[1]!);

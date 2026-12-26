// The Bellwether: a huge ram whose fleece is a storm cloud, with a bell around its neck. In tiles, looking along +z.
import * as THREE from 'three';
import { BOSS } from '../../../rules/features/bosses';
import { RAM } from '../../../rules/features/bosses/bellwether';
import { even, eye, MARK, onEgg, softBrow, spot, type Egg } from '../face';
import { COLORS } from '../palette';
import { bare, boulder, join, part, put } from '../shapes';
import { ball, bar, blob, BossFigure, over, Springy, stroke, tube, type P } from './boss-figure';

const { golds, teals, stones, leaves } = COLORS;
const CREAM = 0xf1dfc4, SHADED = 0xdcc3a8, HOOF = 0x5f3f48, HORN = 0xd9963f, RIDGE = 0xb8743c, BLUSH = 0xe9a08f;
/** From the top of the fleece to its shaded underside and the slate blue behind. */
const CALM = [0xb593c6, 0x9b78b4, 0x7f5f9e, 0x6c78b0] as const, STORM = [0x77689c, 0x5f5288, 0x4b3f70, 0x47527f] as const;

/** The puffs of the fleece: where, how big, and which color. */
const PUFFS: readonly (readonly [x: number, y: number, z: number, r: number, color: number])[] = [
  [0, 0.1, 0, 1.08, 1], [0, 0.55, 0.45, 0.85, 0], [0.55, 0.62, -0.1, 0.72, 0], [-0.55, 0.62, -0.05, 0.74, 0], [0, 0.8, -0.45, 0.78, 0],
  [0.9, 0.12, 0.4, 0.66, 1], [-0.9, 0.12, 0.4, 0.66, 1], [1, 0.1, -0.4, 0.7, 1], [-1, 0.1, -0.4, 0.7, 1],
  [0.62, 0.42, -1, 0.7, 3], [-0.62, 0.42, -1, 0.7, 3], [0, 0.28, -1.35, 0.72, 3], [0.72, -0.32, 0.5, 0.56, 2], [-0.72, -0.32, 0.5, 0.56, 2],
  [0.82, -0.36, -0.4, 0.6, 2], [-0.82, -0.36, -0.4, 0.6, 2], [0.5, -0.3, -1.1, 0.6, 3], [-0.5, -0.3, -1.1, 0.6, 3], [0, -0.45, 0.1, 0.8, 2], [0, -0.1, 0.95, 0.68, 1], [0.42, 0.25, 1, 0.5, 1], [-0.42, 0.25, 1, 0.5, 1],
];
const fleece = (colors: readonly number[]) => join(PUFFS.map(([x, y, z, r, c]) => part(put(ball(24, 18), [x, y, z], [0, x * 3 + z, 0], [r, r * 0.93, r]), colors[c]!)));
/** A small zigzag of lightning, lying on the fleece. */
const zigzag = () => { const s = new THREE.Shape([[0.02, 0.3], [0.17, 0.3], [0.07, 0.07], [0.18, 0.07], [-0.08, -0.32], [0, -0.03], [-0.13, -0.03]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }); };
const sparks = () => join(([[0.62, 1.02, 0.62, 0.7, -0.5, 0.2], [-0.95, 0.72, 0.35, -0.9, -0.5, -0.2], [0.2, 1.52, -0.5, 0.75, -0.9, 0.3], [1.25, 0.66, -0.55, 1.3, -0.4, 0.1], [0.1, 1.33, 0.75, 0.3, -0.9, -0.3]] as const)
  .map(([x, y, z, yaw, pitch, roll]) => part(put(zigzag(), [x, y, z], [pitch, yaw, roll], 1.05), golds[2])));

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
/** Where the legs begin: front left, front right, back left, back right. */
const HIPS: readonly P[] = [[-0.62, 1, 0.62], [0.62, 1, 0.62], [-0.62, 1, -0.78], [0.62, 1, -0.78]];
const leg = (s: number, back: boolean) => join([bar([0, 0.15, 0], [s * 0.05, -0.42, back ? -0.05 : 0.03], 0.27, 0.185, SHADED, 14), bar([s * 0.05, -0.4, back ? -0.05 : 0.03], [s * 0.07, -0.8, 0.03], 0.185, 0.19, CREAM, 14), part(new THREE.CylinderGeometry(0.2, 0.25, 0.24, 16), HOOF, s * 0.07, -0.88, 0.04)]);

const NECK: P = [0, 1.62, 1.42], BODY: P = [0, 1.72, -0.15];
let shapes: { fleece: THREE.BufferGeometry; storm: THREE.BufferGeometry; sparks: THREE.BufferGeometry; head: THREE.BufferGeometry; tuft: THREE.BufferGeometry; dark: THREE.BufferGeometry; collar: THREE.BufferGeometry; bell: THREE.BufferGeometry; legs: THREE.BufferGeometry[]; tail: THREE.BufferGeometry } | null = null;
const make = () => shapes ??= {
  fleece: fleece(CALM), storm: fleece(STORM), sparks: sparks(), head: head(), tuft: tuft(CALM), dark: tuft(STORM), bell: bell(), tail: join([blob([0, 0, -0.1], [0.3, 0.3, 0.34], CALM[0])]),
  collar: part(put(new THREE.TorusGeometry(0.44, 0.1, 10, 30), [0, -0.3, -0.06], [1.15, 0, 0], [1, 1, 1.2]), teals[1]), legs: HIPS.map((_, i) => leg(i % 2 ? 1 : -1, i > 1)),
};

export class BellwetherFigure extends BossFigure {
  private readonly tilt = this.joint(this.whole); private readonly wool = this.joint(this.tilt, BODY); private readonly head = this.joint(this.tilt, NECK); private readonly bell: THREE.Group;
  private readonly tail = this.joint(this.wool, [0, 0.35, -1.95]);
  private readonly legs: THREE.Group[]; private readonly pale: THREE.Object3D[]; private readonly dark: THREE.Object3D[]; private readonly sparks: THREE.Object3D;
  private readonly bob = new Springy(0, 110, 7); private readonly nod = new Springy(0, 90, 6.5); private readonly sway = new Springy(0, 90, 6.5);
  private storm = 0; private ring = 0; private swing = 0; private speed = 0;
  constructor() {
    super();
    const s = make();
    this.head.scale.setScalar(1.16);
    this.pale = [this.add(this.wool, s.fleece), this.add(this.head, s.tuft)]; this.dark = [this.add(this.wool, s.storm), this.add(this.head, s.dark)];
    this.sparks = this.add(this.wool, s.sparks, true); this.add(this.tail, s.tail);
    this.add(this.head, s.head); this.add(this.head, s.collar);
    this.bell = this.joint(this.head, [0, -0.62, 0.3]); this.add(this.bell, s.bell);
    this.legs = HIPS.map((at, i) => { const l = this.joint(this.whole, at); this.add(l, s.legs[i]!); return l; });
  }
  /** A knock on the bell. */
  strike(strong: number) { this.speed += strong * 9; }

  protected move(act: string, age: number, seconds: number, more: Record<string, unknown>) {
    const { time, going, jolt, stride } = this, breath = Math.sin(time * 1.7);
    let y = breath * 0.025 + Math.abs(Math.sin(stride)) * 0.15 * going, pitch = Math.sin(stride * 2 + 0.6) * 0.045 * going, roll = Math.sin(stride) * 0.06 * going - this.turning * 0.05, neckX = 0.12 + breath * 0.02 + Math.sin(stride * 2) * 0.04 * going, neckZ = 0, neckY = Math.sin(time * 0.7) * 0.12 * (1 - going) + this.turning * 0.12, low = 0, forward = 0;
    const lift = [0, 0, 0, 0], swing = this.legs.map((_, i) => Math.sin(stride + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.6 * going);
    let puff = 1 + breath * 0.012, storm = more.dark === true ? 1 : 0, spread = 0;
    if (act === 'wait') {
      // It can't stand still: now and then it paws the ground and tosses its head.
      const t = time % 3.4, toss = over(t, 0.2, 0.45) * (1 - over(t, 0.6, 0.95)), paw = over(t, 1.7, 1.8) * (1 - over(t, 2.4, 2.5));
      neckX -= toss * 0.45; y += toss * 0.07; swing[0] = Math.sin(t * 15) * 0.5 * paw; lift[0] = Math.max(0, Math.cos(t * 15)) * 0.25 * paw;
    }
    if (act === 'rise') {
      // It shakes the rain out of its fleece, rears and strikes its bell.
      const shake = over(age, 0.1, 0.35) * (1 - over(age, 0.9, 1.1)), rear = over(age, 1, 1.35) * (1 - over(age, 1.6, 1.8));
      roll += Math.sin(age * 34) * 0.07 * shake; puff += 0.05 * shake; pitch -= rear * 0.34; y += rear * 0.25; neckX -= rear * 0.5; lift[0] = lift[1] = rear * 0.9;
    } else if (act === 'butt') {
      // Down to one side, and up across in one swing.
      const { lands, lasts } = RAM.butt, back = over(age, 0, lands - 0.18), hit = over(age, lands - 0.16, lands + 0.05), rest = over(age, lands + 0.25, lasts);
      neckX += back * 0.55 * (1 - hit) - hit * 0.35 * (1 - rest); neckY = (back * -0.75 * (1 - hit) + hit * 0.8 * (1 - rest)); forward = -back * 0.22 * (1 - hit) + hit * 0.42 * (1 - rest); pitch += back * 0.08 * (1 - hit) - hit * 0.07 * (1 - rest); neckZ = neckY * 0.3;
    } else if (act === 'charge') {
      const again = more.again === true, { goes } = again ? RAM.charge.next : RAM.charge, run = more.runs === true ? 1 : 0, down = over(age, 0, again ? 0.15 : 0.35);
      // One hoof scrapes the ground, twice, and then all of it leans back before it goes.
      const scrape = over(age, 0.1, 0.2) * (1 - over(age, goes - 0.3, goes - 0.15)), back = over(age, goes - 0.35, goes - 0.05) * (1 - run);
      neckX += down * 0.62; pitch += down * 0.07 + run * 0.06; forward = -back * 0.35; y -= back * 0.1;
      if (scrape) { swing[1] = Math.sin(age * 13) * 0.65 * scrape; lift[1] = Math.max(0, Math.cos(age * 13)) * 0.25 * scrape; }
      if (run) { y += Math.abs(Math.sin(stride * 0.8)) * 0.34; pitch += Math.sin(stride * 1.6) * 0.15; for (let i = 0; i < 4; i++) swing[i] = Math.sin(stride * 0.8 + (i > 1 ? 2.4 : 0)) * 1.05; }
    } else if (act === 'toll') {
      // It rears up and comes down for each stroke.
      const { lands, second } = RAM.toll, strokes = typeof more.strokes === 'number' ? more.strokes : 1, n = Math.min(strokes - 1, Math.max(0, Math.floor((age - lands - 0.12) / second) + 1)), after = n > 0 ? age - lands - 0.12 - (n - 1) * second : -1, wind = after >= 0 ? second - 0.12 : lands, t = after >= 0 ? after : age;
      const rear = over(t, 0.1, wind - 0.22) * (1 - over(t, wind - 0.12, wind + 0.02));
      pitch -= rear * 0.42; y += rear * 0.36; neckX -= rear * 0.35; lift[0] = lift[1] = rear * 1.15; const thud = Math.max(0, 1 - Math.abs(t - wind - 0.06) * 6); y -= thud * 0.1; neckX += thud * 0.3;
    } else if (act === 'burst') {
      const up = over(age, 0, 0.5); neckX -= up * 0.42; puff += up * 0.06 + up * Math.sin(time * 5) * 0.015; spread = up * 0.1; y -= up * 0.06;
    } else if (act === 'fork') {
      // Up on its hind legs with its horns to the sky, and then they come down on the ground, twice.
      const { lands, second } = RAM.fork, next = age > lands + 0.14, t = next ? age - lands : age, wind = next ? second : lands, rear = over(t, next ? 0.14 : 0.05, wind - 0.3) * (1 - over(t, wind - 0.14, wind)), hit = over(t, wind - 0.12, wind) * (1 - over(t, wind + 0.16, wind + 0.45)), most = next ? 0.7 : 1;
      pitch += -rear * 0.5 * most + hit * 0.16; y += rear * 0.42 * most - hit * 0.12; neckX += -rear * 0.75 * most + hit * 0.75; lift[0] = lift[1] = rear * 1.2 * most; forward += -rear * 0.2 + hit * 0.35; puff += rear * 0.05; spread = hit * 0.14;
    } else if (act === 'leap') {
      // It sinks down, shoots up with its legs tucked in, and drops on you with all four.
      const { up, lands, ends } = RAM.leap, air = this.flown, squat = over(age, 0.05, up - 0.12) * (1 - over(age, up - 0.1, up + 0.02)), flies = age > up && age < lands ? 1 : 0, thud = age >= lands ? Math.exp(-(age - lands) * 7) * Math.cos((age - lands) * 13) : 0;
      y += -squat * 0.42 - thud * 0.5; puff += squat * 0.07 + thud * 0.14; neckX += squat * 0.35 + flies * (air < 0.5 ? -0.55 : 0.5) * Math.sin(air * Math.PI) + thud * 0.35; pitch += flies * (air - 0.42) * 0.85;
      for (let i = 0; i < 4; i++) { lift[i] = flies * Math.sin(Math.min(1, air * 1.25) * Math.PI) * 0.75; swing[i] = flies * (i < 2 ? 0.7 : -0.8) * Math.sin(air * Math.PI); }
      spread = squat * 0.12 + Math.max(0, thud) * 0.3 * (1 - over(age, lands + ends - 0.2, lands + ends));
    } else if (act === 'shed') {
      // It shakes itself like a wet dog, hops, and the lambs fly out of its fleece.
      const { shakes, lasts } = RAM.shed, shake = over(age, 0.05, 0.25) * (1 - over(age, shakes, shakes + 0.15)), hop = over(age, shakes - 0.2, shakes) * (1 - over(age, shakes, lasts - 0.1));
      roll += Math.sin(age * 32) * 0.15 * shake; neckY += Math.sin(age * 32 + 1.4) * 0.35 * shake; puff += 0.1 * shake + hop * 0.12; y += hop * 0.4 - shake * 0.08; neckX -= hop * 0.45; spread = shake * 0.12; for (let i = 0; i < 4; i++) lift[i] = hop * 0.35;
    } else if (act === 'wheel') {
      // Head up high, it stamps around with the lightning.
      const { starts, spins, ends } = RAM.wheel, up = over(age, 0.05, 0.6) * (1 - over(age, starts + spins, starts + spins + ends)), kick = over(age, starts - 0.25, starts - 0.08) * (1 - over(age, starts - 0.06, starts + 0.05)), on = age > starts && age < starts + spins ? 1 : 0;
      neckX -= up * 0.55; pitch -= up * 0.07 + kick * 0.3; y += kick * 0.35 + on * Math.abs(Math.sin(age * 7)) * 0.13; puff += up * 0.05 + on * Math.sin(age * 14) * 0.02; roll += on * Math.sin(age * 7) * 0.05; lift[0] = lift[1] = kick * 0.9;
      if (on) for (let i = 0; i < 4; i++) lift[i] = Math.max(0, Math.sin(age * 7 + (i === 0 || i === 3 ? 0 : Math.PI))) * 0.32;
    } else if (act === 'stuck') {
      // Its horns are in the boulder. It pulls and pulls, and comes loose at the end.
      const out = over(age, BOSS.stunned - 0.22, BOSS.stunned), pull = Math.max(0, Math.sin(age * 5.2)) ** 2, shock = Math.exp(-age * 7);
      neckX += 0.6 * (1 - out); forward = 0.28 * (1 - out) - pull * 0.16 * (1 - out) - out * 0.3; pitch += 0.09 * (1 - out) + shock * Math.sin(age * 50) * 0.05; roll += Math.sin(age * 10.4) * 0.04 * pull; spread = 0.16 * (1 - out); y -= 0.12 * (1 - out); swing[0] = swing[1] = 0.35 * pull; swing[2] = swing[3] = -0.25 - pull * 0.1;
    } else if (act === 'stunned') {
      const down = over(age, 0, 0.35) * (1 - over(age, BOSS.stunned - 0.45, BOSS.stunned)); low = down; neckX += down * 0.55; neckZ = Math.sin(time * 3.4) * 0.16 * down; roll += Math.sin(time * 3.4 + 1) * 0.03 * down;
    } else if (act === 'beaten') {
      // Its knees give way, it lies down, and the cloud drifts off.
      const down = over(age, 0.15, BOSS.falls), sway = Math.sin(age * 6) * 0.08 * (1 - down); low = down * 1.15; roll += sway; neckX += down * 0.62; storm = 0; const thud = age > BOSS.falls ? Math.exp(-(age - BOSS.falls) * 6) : 0; y -= thud * 0.06; puff += thud * 0.05;
      const gone = over(age, BOSS.beaten - 1.3, BOSS.beaten); this.whole.position.y = -3.4 * gone; this.calm();
    }
    this.storm += (storm - this.storm) * Math.min(1, seconds * 6);
    const dark = this.storm > 0.5; for (const o of this.pale) o.visible = !dark; for (const o of this.dark) o.visible = dark;
    // The change of color comes with one soft swell of the fleece.
    puff += Math.sin(Math.min(1, Math.max(0, this.storm)) * Math.PI) * 0.07 + jolt * 0.05;
    this.sparks.visible = dark ? Math.sin(time * 9) > -0.55 : Math.sin(time * 1.3) > 0.1;
    y -= low * 0.72;
    // The fleece and the head come after the body, and swing a little too far.
    const lagY = Math.max(-0.3, Math.min(0.3, this.bob.to(y + this.high * 1.2, seconds) - y - this.high * 1.2)), lagX = Math.max(-0.22, Math.min(0.22, this.nod.to(pitch, seconds) - pitch)), lagZ = Math.max(-0.22, Math.min(0.22, this.sway.to(roll, seconds) - roll));
    this.wool.position.set(BODY[0], BODY[1] + lagY * 0.45, BODY[2]); this.wool.rotation.set(lagX * 0.8, 0, lagZ * 0.9);
    this.tilt.position.set(0, y - jolt * 0.05, forward); this.tilt.rotation.set(pitch - jolt * 0.06, 0, roll, 'YXZ');
    this.wool.scale.set(puff + jolt * 0.03, puff - jolt * 0.05 - low * 0.05 + lagY * 0.35, puff); this.tail.rotation.y = Math.sin(time * 6) * 0.25;
    this.head.rotation.set(neckX - low * 0.1 + lagX * 0.6 - lagY * 0.5, neckY, neckZ, 'YXZ');
    this.ring += (Math.sin(this.stride * 1) * going - this.ring) * Math.min(1, seconds * 6);
    this.speed += (-this.swing * 90 - this.speed * 2.6) * seconds; this.swing += this.speed * seconds;
    this.bell.rotation.set(-this.head.rotation.x - pitch + this.swing + this.ring * 0.25, 0, -neckZ - roll + this.swing * 0.3);
    this.legs.forEach((l, i) => {
      const hip = HIPS[i]!, s = i % 2 ? 1 : -1, high = Math.max(0.35, hip[1] + Math.min(0, y) * 0.95);
      l.position.set(hip[0], high + lift[i]! * 0.75 + Math.max(0, y) * 0.3 * (i < 2 ? 1 : 0), hip[2] + (i < 2 ? forward * 0.4 : 0));
      l.scale.y = high / hip[1]; l.rotation.set(-swing[i]! - lift[i]! * 0.7, 0, s * (spread + low * 0.42));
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
    part(put(zigzag(), [0.24, 0.66, 0.02], [-0.3, 1.1, 0.1], 0.42), golds[2]),
  ]);
};

/** The boulders that stand in its clearing. */
export const boulderShape = () => join([
  part(put(boulder(1, 3, 2), [0, 0.62, 0], [0, 0.4, 0], [1.02, 1.02, 0.96]), stones[2]), part(put(boulder(0.55, 8, 1), [0.62, 0.3, 0.5], [0, 1, 0]), stones[3]), part(put(boulder(0.42, 5, 1), [-0.72, 0.22, 0.42], [0, 2, 0]), stones[1]),
  part(put(boulder(0.45, 2, 1), [-0.1, 1.5, -0.1], [0, 0, 0.1], [1.35, 0.28, 1.15]), leaves[2]), part(put(boulder(0.24, 7, 1), [0.36, 1.38, 0.22], [0, 0, -0.3], [1.2, 0.35, 1]), leaves[3]),
]);
export const chunk = () => part(boulder(0.2, 4, 0), stones[2]);

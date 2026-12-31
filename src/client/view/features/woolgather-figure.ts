// How the Woolgather looks: a long, striped creature like a knitted scarf that got up and walks, with a teal collar, soft red paws and a fringe for a tail.
// Its body is a chain of short pieces along a curve through four points, so that it can bound, stretch, rear up and curl. A stripe lies over every joint.
// It drifts by curled up inside a tuft of wool. Its claws are put where they strike, and its legs reach from the body to where the paws then are.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { COAT, crouchOf } from '../../../rules/features/kinds/fleecer';
import { WOOL, WOOLGATHER } from '../../../rules/features/kinds/woolgather';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, onEgg, spot, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, bare, Beast, faceOn, hump, join, O, onFace, part, past, put, type P } from './beast';
import { biteOf, fluffy } from './fleecer-figure';
import { reactsFor, whiteAt } from './reacts';

const CREAM = 0xfff0d6, RED = 0xc9566f, DEEP = 0xa8425c, TEAL = 0x5aa79b, WHITE = 0xffffff, BLUSH = 0xf5a08f;
const HEAD: Egg = { at: O, size: [0.28, 0.225, 0.25] }, MUZZLE: Egg = { at: [0, -0.08, 0.18], size: [0.14, 0.082, 0.125] };
/** How many pieces the body has, how thick it is at the rump and at the chest, and how many pieces the tail has. */
const PIECES = 7, THICK = [0.225, 0.19] as const, TAIL = 4;
/** Its face is turned up a little, or its ears would hide it from above. */
const LOOKS_UP = 0.24;
type Look = 'calm' | 'cross' | 'ouch';
type Four = [P, P, P, P];
/** How it stands: its body from the rump to the chest, its head, and its paws: front left and right, then back left and right. */
const BODY: Four = [[0, 0.55, -0.72], [0, 0.65, -0.4], [0, 0.45, 0], [0, 0.43, 0.36]], FACE: P = [0, 0.6, 0.58], PAWS: Four = [[-0.23, 0, 0.44], [0.23, 0, 0.44], [-0.22, 0, -0.56], [0.22, 0, -0.56]];
/** Curled up, as it lies inside its wool. */
const CURLED: Four = [[0.14, 0.24, -0.2], [-0.16, 0.26, -0.2], [-0.2, 0.26, 0.06], [0.02, 0.28, 0.16]];

/** A stripe over the back of something round along z, that gets thin toward both ends. */
const stripe = (r: number, wide: number, over: number, bend = 0.03) => tube(Array.from({ length: 13 }, (_, i): P => { const a = (i / 12 * 2 - 1) * over; return [Math.sin(a) * r, Math.cos(a) * r, Math.cos(a * 1.5) * bend]; }), t => wide * (0.15 + 0.85 * Math.sin(Math.PI * t)), 24, 7);
function shapes() {
  // Every piece is one thick and one long, and is made to fit where it goes.
  const piece = new Model(), collar = new Model(), leg = new Model(), paw = new Model(), tail = new Model(), fringe = new Model(), head = new Model(), wool = new Model();
  piece.parts.push(even(part(put(ball(20, 14), O, O, [1, 1, 0.98]), CREAM), 0.4));
  piece.mark(stripe(0.985, 0.2, 2), RED);
  collar.add(new THREE.TorusGeometry(0.17, 0.075, 12, 26), TEAL);
  // A leg goes from the body at 0 to the paw at 1 along +y.
  leg.add(tube([[0, -0.04, 0], [0, 0.35, 0], [0, 1, 0]], t => 0.108 - 0.045 * t, 10, 12), CREAM);
  for (const y of [0.5, 0.74]) leg.mark(new THREE.TorusGeometry(0.108 - 0.045 * y, 0.02, 6, 16), RED, [0, y, 0], [Math.PI / 2, 0, 0], [1, 1, 1.9]);
  paw.add(ball(16, 12), RED, [0, 0.075, 0.02], O, [0.12, 0.08, 0.138]);
  for (const k of [-1, 0, 1]) {
    paw.add(ball(12, 8), RED, [k * 0.066, 0.05, 0.12 - Math.abs(k) * 0.016], O, [0.043, 0.048, 0.05]);
    paw.add(new THREE.ConeGeometry(0.019, 0.12, 8).translate(0, 0.06, 0), TEAL, [k * 0.067, 0.045, 0.152 - Math.abs(k) * 0.016], [Math.PI / 2 + 0.3, 0, 0]);
  }
  tail.add(tube([[0, 0, 0.03], [0, 0, -0.08], [0, 0, -0.2]], () => 0.066, 8, 12), CREAM); tail.mark(new THREE.TorusGeometry(0.066, 0.017, 6, 18), RED, [0, 0, -0.1], O, [1, 1, 1.7]);
  for (const s of [-1.5, -0.5, 0.5, 1.5]) fringe.add(tube([[s * 0.02, 0, 0], [s * 0.045, 0.02, -0.08], [s * 0.075, -0.01, -0.19]], t => 0.03 * (1 - 0.45 * t), 8, 6), TEAL);
  for (const s of [-1, 1]) {
    head.add(new THREE.ConeGeometry(0.1, 0.32, 16).scale(1, 1, 0.5), CREAM, [s * 0.172, 0.262, -0.03], [-0.15, 0, -s * 0.38]); head.add(new THREE.ConeGeometry(0.06, 0.215, 14).scale(1, 1, 0.5), RED, [s * 0.172, 0.253, 0.014], [-0.15, 0, -s * 0.38]);
    for (const [y, long, turn] of [[-0.004, 0.17, 0.1], [-0.079, 0.2, -0.28], [-0.149, 0.15, -0.7]] as const) head.add(new THREE.ConeGeometry(0.07, long, 10).scale(1, 1, 0.6).translate(0, long * 0.4, 0), WHITE, [s * (0.257 + y * 0.15), y, 0.02], [0, 0, -s * (Math.PI / 2 - turn)]);
  }
  head.parts.push(even(part(put(ball(28, 22), O, O, HEAD.size), CREAM), 0.7), even(part(put(ball(20, 14), MUZZLE.at, O, MUZZLE.size), WHITE), 0.8), ...onEgg(MUZZLE, 0, 0.045, 0.004, [spot(DEEP, O, [0.04, 0.027, 0.023])]));
  // Three short stripes on its forehead, and two on each cheek.
  const dash = (size: P, turn: number) => [bare(put(part(ball(12, 8), RED), O, [0, 0, turn], size))];
  head.parts.push(...onEgg(HEAD, 0, 0.15, 0, dash([0.022, 0.075, 0.013], 0)));
  for (const s of [-1, 1]) { head.parts.push(...onEgg(HEAD, s * 0.062, 0.158, 0, dash([0.02, 0.056, 0.013], s * 0.35))); for (const y of [0.09, 0.015]) head.parts.push(...onEgg(HEAD, s * 0.243, y, 0, dash([0.062, 0.017, 0.013], s * 0.25))); }
  fluffy(wool, O, [0.36, 0.27, 0.36], 46, 0.17, (_x, ny) => ny < -0.6);
  const face = (look: Look) => join([...faceOn(HEAD, look, { apart: 0.125, eyes: 0.03, w: 0.074, h: 0.092, brow: DEEP, blush: BLUSH, cheek: [0.195, -0.055, 0.042] }), ...onFace(MUZZLE, look === 'ouch' ? 'oh' : look === 'cross' ? 'frown' : 'smile', -0.022, 0.034)]);
  return { piece: join(piece.parts), collar: join(collar.parts), leg: join(leg.parts), paw: join(paw.parts), tail: join(tail.parts), fringe: join(fringe.parts), head: join(head.parts), wool: join(wool.parts), calm: face('calm'), cross: face('cross'), ouch: face('ouch') };
}
let made: ReturnType<typeof shapes> | null = null;
const UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1), from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), at = new THREE.Vector3();
function stretch(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { way.subVectors(b, a); const long = Math.max(0.05, way.length()), thin = Math.min(1.1, Math.sqrt(0.45 / Math.max(0.4, long))); g.position.copy(a); g.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); g.scale.set(thin, long, thin); }
const four = (fn: (i: number) => P) => [fn(0), fn(1), fn(2), fn(3)] as Four;

export class WoolgatherFigure extends Beast {
  private readonly whole; private readonly pieces; private readonly collar; private readonly head; private readonly faces: Record<Look, THREE.Group>; private readonly legs; private readonly paws; private readonly tail: THREE.Group[] = []; private readonly wool;
  private readonly points = BODY.map(p => new THREE.Vector3(...p)); private readonly spine = new THREE.CatmullRomCurve3(this.points);
  private stride = 0; private face: P = FACE; private feet: Four = PAWS; private at = { pitch: 0, turn: 0, tilt: 0, roll: 0, hides: 1, tail: 0.5 };
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group);
    this.pieces = Array.from({ length: PIECES }, () => this.add(s.piece, this.whole));
    this.collar = this.add(s.collar, this.whole); this.head = this.joint(this.whole, FACE); this.add(s.head, this.head);
    this.faces = { calm: this.add(s.calm, this.head), cross: this.add(s.cross, this.head), ouch: this.add(s.ouch, this.head) };
    this.legs = PAWS.map(() => this.add(s.leg, this.whole)); this.paws = PAWS.map(p => this.add(s.paw, this.whole, p));
    for (let i = 0; i < TAIL; i++) this.tail.push(this.add(s.tail, this.tail[i - 1] ?? this.whole, [0, 0, -0.17]));
    this.add(s.fringe, this.tail[TAIL - 1]!, [0, 0, -0.19]);
    this.wool = this.add(s.wool, this.whole);
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, head, collar, pieces, paws } = this;
    return [{ own: { head: this.head, collar: this.collar, pieces: this.pieces, paws: this.paws, tail: this.tail }, flash, head: { on: head, at: [0, 0.22, 0], wide: 0.17 }, brow: { on: head, at: [0.125, 0.12, 0.2], turn: 0.4 }, neck: { on: collar, at: O, wide: 0.23 }, back: { on: pieces[2]!, at: [0, 0.9, 0], wide: 0.2 },
      hands: paws.slice(0, 2).map(on => ({ on, at: [0, 0.07, 0.06] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return { on: this.pieces[3]!, at: O, wide: 1 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const n = biteOf(imp), { state, t } = imp, { leap, bite } = WOOL, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), dressed = imp.form === COAT, go = clamp(imp.speed / 1.4), fast = clamp((imp.speed - 1.5) / 3);
    this.stride += imp.speed * seconds * mix(4.2, 2.9, fast);
    const s = this.stride, breath = Math.sin(time * 2.2) * 0.012;
    // It walks with its paws crosswise, and bounds when it runs: the back curves up and down, and both front paws reach out together.
    const beat = (i: number) => mix(s + [0, Math.PI, Math.PI, 0][i]!, s + (i < 2 ? 0.25 * i : Math.PI + 0.25 * i), smooth(fast));
    let body = four(i => { const [x, y, z] = BODY[i]!, wave = Math.sin(s - i * 1.1); return [x + Math.sin(s * 0.5 - i * 0.9) * 0.045 * go * (1 - fast), y + breath + wave * mix(0.025, 0.12, fast) * go, z]; });
    let paws = four(i => { const [x, , z] = PAWS[i]!, b = beat(i), far = mix(0.13, 0.27, fast) * go; return [x, Math.max(0, Math.sin(b)) * mix(0.12, 0.2, fast) * go, z + Math.cos(b) * far]; });
    let face: P = [body[3][0] * 1.4, FACE[1] + breath + Math.sin(s - 3.6) * 0.05 * go, FACE[2]], pitch = 0, turn = 0, tilt = 0, roll = 0, hides = 0, tail = 0.5, hot = 0, size = 1, high = 0, look: Look = 'calm', quick = 26;
    const front = (i: 0 | 1, x: number, y: number, z: number) => { paws[i] = [i ? x : -x, y, z]; }, both = (x: number, y: number, z: number) => { front(0, x, y, z); front(1, x, y, z); }, back = (y: number, z: number) => { paws[2] = [-0.23, y, z]; paws[3] = [0.23, y, z]; };
    switch (state) {
      // A tuft of wool that the wind blows along, with the tips of its ears and its tail looking out.
      case 'idle': case 'lurk': hides = 1; body = CURLED; face = [0.1, 0.33, 0.16]; pitch = 0.35; turn = 0.5; high = Math.abs(Math.sin(time * 2.2)) * 0.09 * go; roll = Math.sin(time * 1.1) * 0.1; both(0.1, 0.02, 0.12); back(0.02, -0.12); tail = 0.2; quick = 14; break;
      case 'wind': case 'crouch': {
        // It lies down flat in front, with its paws ahead and its rump in the air, and wiggles.
        const most = crouchOf(state, WOOL), e = out3(clamp(t / most * 2)), held = most - t < leap.lock, wiggle = held ? 0 : Math.sin(t * 0.022) * 0.1 * e; look = 'cross';
        body = [[wiggle, 0.6 + 0.06 * e, -0.66], [wiggle * 0.6, 0.66, -0.4], [0, mix(0.45, 0.3, e), -0.06], [0, mix(0.43, 0.21, e), 0.24]]; face = [0, mix(FACE[1], 0.32, e), 0.46]; pitch = -0.1 * e; tail = 0.9; both(0.27, 0, 0.6); back(0, -0.52); hot = held ? 0.4 : 0.1 * e;
        break;
      }
      case 'pounce': case 'spring': {
        // As long as it can get, like a thrown scarf.
        const q = clamp(t / 380), y = 0.5 + 0.62 * hump(q), nose = mix(0.2, -0.3, q); look = 'cross'; quick = 40; hot = 0.15; tail = -0.1;
        body = [[0, y - nose, -0.92], [0, y - nose * 0.4, -0.5], [0, y + nose * 0.2, 0], [0, y + nose * 0.6, 0.48]]; face = [0, y + nose + 0.12, 0.74]; both(0.16, Math.max(0, y + nose - 0.12 - 0.2 * q), 1.06); back(Math.max(0, y - nose - 0.3), -1.05);
        break;
      }
      case 'snarl': {
        // It rears up. One paw goes up for each quick stitch, and both, high over its head, for the last.
        const warns = bite.warns[n]!, lock = bite.lock[n]!, e = out3(clamp(t / (warns - lock) * 1.3)), held = t > warns - lock, last = n === 2, y = last ? 0.98 : 0.74, z = (last ? -0.22 : -0.1) * e; look = 'cross'; hot = held ? 0.42 : 0.1 * e; tail = 0.75;
        body = [[0, mix(0.55, 0.4, e), -0.6 + z], [0, mix(0.65, 0.5, e), -0.36 + z], [0, mix(0.45, last ? 0.72 : 0.6, e), -0.04 + z], [0, mix(0.43, y, e), 0.24 + z]]; face = [0, mix(FACE[1], y + 0.2, e), 0.42 + z]; pitch = -0.12 * e; back(0, -0.42);
        if (last || n === 1) front(0, last ? 0.3 : 0.34, mix(0.2, last ? 1.42 : 1.12, e), last ? 0.1 : 0.3); else front(0, 0.24, 0, 0.42);
        if (last || n === 0) front(1, last ? 0.3 : 0.34, mix(0.2, last ? 1.42 : 1.12, e), last ? 0.1 : 0.3); else front(1, 0.24, 0, 0.42);
        break;
      }
      case 'snap': {
        // The whole body goes along with the paw.
        const q = out3(clamp(t / 90)), last = n === 2, z = (last ? 0.42 : 0.28) * q, hit = (i: 0 | 1) => front(i, last ? 0.17 : 0.06, mix(0.8, 0, q), last ? 1.32 : 1.12); look = 'cross'; quick = 60; tail = 0.1;
        body = [[0, 0.56, -0.66 + z * 0.4], [0, 0.6, -0.34 + z * 0.6], [0, 0.48, 0.06 + z * 0.8], [0, mix(0.6, 0.4, q), 0.4 + z]]; face = [0, mix(0.8, 0.53, q), 0.6 + z]; pitch = 0.2 * q; back(0, -0.5);
        if (last || n === 1) hit(0); else front(0, 0.26, 0, 0.5); if (last || n === 0) hit(1); else front(1, 0.26, 0, 0.5);
        break;
      }
      case 'tired': {
        look = 'ouch';
        if (n === 2) {
          // After the last stitch its claws are stuck, and it pulls and pulls.
          const free = smooth(clamp((t - (WOOL.stuck ?? 0) + 220) / 200)), pull = Math.max(0, Math.sin(t * 0.011)) * (1 - free), z = -0.24 * pull;
          if (free < 0.5) { both(0.17, 0, 1.3); body = [[0, 0.56 + 0.1 * pull, -0.5 + z], [0, 0.66 + 0.06 * pull, -0.2 + z], [0, 0.46, 0.2 + z], [0, 0.34 - 0.06 * pull, 0.58 + z]]; face = [0, 0.5 - 0.04 * pull, 0.8 + z]; }
          pitch = -0.35 * pull; turn = Math.sin(t * 0.03) * 0.2 * pull; back(0, -0.4 - 0.14 * pull); tail = 0.9;
        } else { body = four(i => [BODY[i]![0], BODY[i]![1] - 0.07 + Math.sin(time * 13) * 0.02, BODY[i]![2]]); face = [0, 0.47 + Math.sin(time * 13) * 0.02, 0.58]; pitch = 0.15; tail = -0.2; }
        break;
      }
      // It sits, and its head goes around.
      case 'dizzy': body = [[0, 0.24, -0.5], [0, 0.34, -0.3], [0, 0.48, 0], [Math.sin(time * 5) * 0.1, 0.56, 0.22]]; face = [Math.sin(time * 5) * 0.15, 0.76 + Math.cos(time * 5) * 0.03, 0.42 + Math.cos(time * 5) * 0.06]; tilt = Math.sin(time * 5) * 0.3; look = 'ouch'; both(0.24, 0, 0.36); back(0, -0.3); tail = -0.2; break;
      // It uncurls and shakes off its wool.
      case 'peel': { const e = 1 - smooth(clamp((t - 600) / 250)); roll = Math.sin(t * 0.06) * 0.2 * e; tilt = Math.sin(t * 0.06 + 1) * 0.4 * e; tail = 0.8; break; }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / WOOLGATHER.hurt))); body = four(i => [BODY[i]![0], BODY[i]![1] + (i === 1 || i === 2 ? 0.14 : -0.03) * e, BODY[i]![2] * (1 - 0.14 * e) - 0.06 * e]); face = [0, FACE[1] + 0.08 * e, FACE[2] - 0.16 * e]; pitch = -0.45 * e; look = 'ouch'; break; }
      // It falls over on its side, and goes slack like a scarf that somebody dropped.
      case 'dead': { const q = clamp(t / 420); roll = 1.45 * q * q; high = 0.16 * q; look = 'ouch'; both(0.2, 0.12 * q, 0.62); back(0.12 * q, -0.76); tilt = -0.3 * q; tail = 0; size = 1 - smooth(clamp((t - 460) / 300)); break; }
      case 'sprout': hides = 1; body = CURLED; face = [0.1, 0.33, 0.16]; pitch = 0.35; both(0.1, 0.02, 0.12); back(0.02, -0.12); size = past(clamp(t / WOOLGATHER.sprout)); break;
    }
    if (sinceHit < 0.4 && state !== 'dead') { const e = reacts.bend * Math.exp(-sinceHit * 10); tilt += Math.sin(sinceHit * 45) * 0.16 * e; roll += Math.sin(sinceHit * 45) * 0.06 * e; }
    const ease = Math.min(1, seconds * quick), p = this.at, near = (old: P, f: P): P => [mix(old[0], f[0], ease), mix(old[1], f[1], ease), mix(old[2], f[2], ease)];
    p.pitch += (pitch - p.pitch) * ease; p.turn += (turn - p.turn) * ease; p.tilt += (tilt - p.tilt) * ease; p.roll += (roll - p.roll) * ease; p.tail += (tail - p.tail) * Math.min(1, seconds * 10); p.hides += (hides - p.hides) * Math.min(1, seconds * 9);
    this.points.forEach((v, i) => v.set(...near(v.toArray() as P, body[i]!))); this.face = near(this.face, face); this.feet = four(i => near(this.feet[i]!, paws[i]!));
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(Math.max(0.01, size));
    this.whole.position.y = high; this.whole.rotation.z = p.roll;

    // Three.js would measure it in 200 pieces, anew in each picture.
    this.spine.arcLengthDivisions = 48; this.spine.needsUpdate = true; this.spine.updateArcLengths();
    const gap = this.spine.getLength() / (PIECES - 1), jolt = sinceHit < 0.5 ? reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0;
    this.pieces.forEach((g, i) => { const u = i / (PIECES - 1), wide = mix(...THICK, u) * (1 + 0.12 * jolt); this.spine.getPointAt(u, g.position); this.spine.getTangentAt(u, way); g.quaternion.setFromUnitVectors(AHEAD, way); g.scale.set(wide, wide, Math.max(wide * 0.9, gap * 1.05)); });
    const chest = this.pieces[PIECES - 1]!, rump = this.pieces[0]!;
    this.head.position.set(...this.face); this.head.rotation.set(p.pitch - LOOKS_UP, p.turn, p.tilt);
    // The collar sits between the chest and the head.
    this.collar.position.lerpVectors(chest.position, this.head.position, 0.35); way.subVectors(this.head.position, chest.position).normalize().add(this.spine.getTangentAt(1, at)).normalize(); this.collar.quaternion.setFromUnitVectors(AHEAD, way);
    this.feet.forEach((f, i) => {
      const side = i % 2 ? 1 : -1, hip = i < 2 ? chest : rump, reaches = i < 2 ? clamp((f[2] - 0.75) / 0.4) : 0, lifted = clamp((f[1] - 0.35) / 0.5);
      from.set(side * 0.12, -0.05, i < 2 ? -0.04 : 0.08).add(hip.position); to.set(f[0], f[1] + 0.08, f[2] - 0.03); stretch(this.legs[i]!, from, to);
      this.paws[i]!.position.set(...f); this.paws[i]!.rotation.set(i < 2 ? -1.1 * lifted + 0.15 * reaches : state === 'pounce' || state === 'spring' ? 1.2 : 0, side * 0.1, 0);
    });
    // The tail starts at the end of the rump and curls up, each part a little later than the one before.
    this.spine.getTangentAt(0, way); this.tail[0]!.position.copy(rump.position).addScaledVector(way, -0.14).add(at.set(0, 0.06, 0));
    this.tail.forEach((g, i) => { g.rotation.set(p.tail * [0.35, 0.75, 1.05, 1.1][i]!, Math.sin(time * 2.4 - i * 0.8) * mix(0.1, 0.2, go) + (p.hides > 0.5 ? 0.5 : 0), 0); });
    // The wool is all around it while it hides, and else lies on its back.
    this.wool.visible = dressed; const middle = this.pieces[4]!.position, puff = 1 + (sinceHit < 0.4 ? 0.16 * reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 30) : 0);
    this.wool.position.set(middle.x * (1 - p.hides), mix(middle.y + 0.13, 0.34, p.hides), mix(middle.z, 0, p.hides)); this.wool.scale.setScalar(mix(0.46, 1.12, p.hides) * puff);
    const shown: Look = look === 'ouch' || state === 'hurt' || (!dressed && sinceHit < 0.2) ? 'ouch' : look;
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === shown;
    this.light(whiteAt(imp, now), hot);
  }
}

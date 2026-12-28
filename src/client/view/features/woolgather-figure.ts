// How the Woolgather looks: a plump ball of yarn with a face, on two knitted boots, under a tuft of wool. It holds a knitting needle in each mitten, and a loose thread trails behind it.
// The tips of the needles are put where they strike first, and the arms reach from the ball to where the hands then are.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { COAT, crouchOf } from '../../../rules/features/kinds/fleecer';
import { WOOL, WOOLGATHER } from '../../../rules/features/kinds/woolgather';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, O, onFace, part, past, put, type P } from './beast';
import { biteOf, fluffy } from './fleecer-figure';
import { whiteAt } from './reacts';

const YARN = 0xd9758f, STRAND = 0xeb9fb0, BROW = 0x9c4562, WOOD = 0xdcb36a, KNOB = 0x5aa79b, MITT = 0xfff0d6, BOOT = 0x5aa79b, SOLE = 0xfff0d6, BLUSH = 0xf29a86;
const BODY: Egg = { at: O, size: [0.42, 0.38, 0.39] }, STANDS = 0.46;
/** Its face is turned up a little, or its wool would hide it from above. */
const LOOKS_UP = 0.3;
/** Where its arms begin on the ball, where its two feet stand, and where the tips of its needles are while it walks. */
const SHOULDERS: readonly P[] = [[-0.38, -0.04, 0.12], [0.38, -0.04, 0.12]], FEET: readonly P[] = [[-0.18, 0, 0.06], [0.18, 0, 0.06]], TIPS: readonly P[] = [[-0.56, 1.02, 0.42], [0.56, 1.02, 0.42]];
/** How long a needle is from its tip to the hand that holds it. */
const NEEDLE = 0.62;
type Look = 'calm' | 'cross' | 'ouch';

/** A strand of the ball that runs around its face, `out` from the middle of it as an angle, and turned a little so that they cross at the sides. */
const strand = (out: number, turn: P, wide: number) => put(new THREE.TorusGeometry(Math.sin(out), wide, 7, 48).translate(0, 0, Math.cos(out)), O, turn, [BODY.size[0], BODY.size[1], BODY.size[2]]);
function shapes() {
  const yarn = new Model();
  yarn.parts.push(even(part(put(ball(28, 22), O, O, BODY.size), YARN), 0.6));
  for (const [out, turn] of [[1.12, [0.1, 0.12, 0]], [1.28, [-0.1, -0.12, 0]], [1.46, [0.08, 0.16, 0]], [1.62, [-0.16, 0, 0]], [1.8, [0.1, -0.2, 0]]] as const) yarn.mark(strand(out, turn, 0.05), STRAND);
  const face = (look: Look) => join([...faceOn(BODY, look, { apart: 0.135, eyes: 0.0, w: 0.082, h: 0.1, brow: BROW, blush: BLUSH, cheek: [0.25, -0.1, 0.052] }), ...onFace(BODY, look === 'ouch' ? 'oh' : look === 'cross' ? 'frown' : 'smile', -0.125, 0.036)]);
  // The tip of a needle is at 0, and the rest goes up along +y. A round button is on its other end.
  const needle = new Model(), arm = new Model(), mitt = new Model(), boot = new Model();
  needle.add(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 9).translate(0, 0.53, 0), WOOD); needle.add(new THREE.CylinderGeometry(0.036, 0.008, 0.22, 9).translate(0, 0.11, 0), WOOD); needle.add(ball(14, 10), KNOB, [0, 0.87, 0], O, [0.082, 0.06, 0.082]);
  // One long before it is stretched from the ball to the hand.
  arm.add(new THREE.CylinderGeometry(0.05, 0.062, 1, 10).translate(0, 0.5, 0), YARN);
  mitt.add(ball(14, 10), MITT, O, O, 0.096);
  boot.add(ball(16, 12), BOOT, [0, 0.085, 0.035], O, [0.115, 0.092, 0.16]); boot.add(ball(16, 8), SOLE, [0, 0.03, 0.035], O, [0.122, 0.034, 0.168]); boot.add(new THREE.TorusGeometry(0.075, 0.03, 8, 16), SOLE, [0, 0.16, -0.015], [Math.PI / 2, 0, 0]);
  const wool = new Model(); fluffy(wool, [0, 0.22, -0.14], [0.42, 0.24, 0.35], 46, 0.18, (_x, ny, nz) => ny < -0.5 || (nz > 0.3 && ny < 0.45));
  const thread = new Model(); thread.add(tube([[0, 0, 0], [0.05, -0.14, -0.16], [-0.06, -0.27, -0.32], [0.06, -0.33, -0.5], [-0.04, -0.33, -0.7]], () => 0.022, 22, 6), STRAND);
  return { yarn: join(yarn.parts), calm: face('calm'), cross: face('cross'), ouch: face('ouch'), needle: join(needle.parts), arm: join(arm.parts), mitt: join(mitt.parts), boot: join(boot.parts), wool: join(wool.parts), thread: join(thread.parts) };
}
let made: ReturnType<typeof shapes> | null = null;
const UP = new THREE.Vector3(0, 1, 0), from = new THREE.Vector3(), to = new THREE.Vector3(), mid = new THREE.Vector3(), way = new THREE.Vector3(), turned = new THREE.Euler(0, 0, 0, 'YXZ');
function stretch(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { way.subVectors(b, a); const long = Math.max(0.01, way.length()); g.position.copy(a); g.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); g.scale.set(1, long, 1); }

export class WoolgatherFigure extends Beast {
  private readonly whole; private readonly body; private readonly wool; private readonly thread; private readonly faces: Record<Look, THREE.Group>; private readonly hands; private readonly boots;
  private stride = 0; private tips: P[] = TIPS.map(f => f); private feet: P[] = FEET.map(f => f); private at = { y: STANDS, z: 0, pitch: 0, roll: 0, tall: 1, out: 1 };
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.body = this.joint(this.whole, [0, STANDS, 0]);
    this.add(s.yarn, this.body);
    this.faces = { calm: this.add(s.calm, this.body), cross: this.add(s.cross, this.body), ouch: this.add(s.ouch, this.body) };
    this.wool = this.add(s.wool, this.body); this.thread = this.add(s.thread, this.body, [0.14, -0.08, -0.33]);
    this.hands = SHOULDERS.map(() => ({ needle: this.add(s.needle, this.whole), arm: this.add(s.arm, this.whole), mitt: this.add(s.mitt, this.whole) }));
    this.boots = FEET.map(f => this.add(s.boot, this.whole, f));
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, body } = this;
    return [{ flash, head: { on: body, at: [0, 0.4, 0], wide: 0.26 }, brow: { on: body, at: [0.14, 0.08, 0.36], turn: 0.4 }, neck: { on: body, at: [0, -0.26, 0], wide: 0.31 }, back: { on: body, at: [0, 0.16, -0.32], wide: 0.22 },
      hands: this.hands.map(n => ({ on: n.mitt, at: O, way: [0, 0.6, 1] as P })) }];
  }
  get core(): Core { return { on: this.body, at: O, wide: 0.38 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const n = biteOf(imp), { state, t } = imp, { leap, bite } = WOOL, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsOf(imp.kind), dressed = imp.form === COAT, go = clamp(imp.speed / 1.4);
    this.stride += imp.speed * seconds * 2.3;
    // It waddles: from one foot to the other, with a small hop for each.
    const hop = Math.abs(Math.sin(this.stride)) * go, sway = Math.cos(this.stride) * go;
    let y = STANDS + hop * 0.11 + Math.sin(time * 2) * 0.01, z = 0, pitch = 0.05 * go, roll = sway * 0.13, hot = 0, size = 1, sinks = 0, look: Look = 'calm', quick = 26, tall = 0.96 + hop * 0.09 + Math.sin(time * 2) * 0.015, out = 1;
    let feet: P[] = FEET.map(([x, , fz], i) => { const beat = this.stride + i * Math.PI; return [x, Math.max(0, Math.sin(beat)) * 0.13 * go, fz + Math.cos(beat) * 0.13 * go]; });
    let tips: P[] = TIPS.map(([x, up, fz], i) => [x, up + (hop - 0.5) * 0.1 * go + Math.sin(time * 2 + i) * 0.02, fz + (i ? sway : -sway) * 0.1]);
    const tip = (i: number, x: number, up: number, fz: number) => { tips[i] = [i ? x : -x, up, fz]; }, both = (x: number, up: number, fz: number) => { tip(0, x, up, fz); tip(1, x, up, fz); };
    switch (state) {
      // A tuft of wool that the wind blows along: low, with its needles pulled in. Now and then an eye looks out.
      case 'idle': case 'lurk': look = 'calm'; out = 0; y = 0.4 + Math.abs(Math.sin(time * 2.2)) * 0.1 * go; pitch = Math.sin(time * 1.5) * 0.12; roll = Math.sin(time * 1.1) * 0.14; both(0.36, 0.5, 0.1); break;
      case 'wind': case 'crouch': {
        // It squeezes itself flat like a cushion, with its needles held out in front.
        const most = crouchOf(state, WOOL), e = out3(clamp(t / most * 2)), held = most - t < leap.lock; look = 'cross';
        tall = 1 - 0.27 * e; y = mix(STANDS, 0.36, e); z = -0.12 * e; pitch = -0.12 * e; roll = held ? 0 : Math.sin(t * 0.045) * 0.06 * e; hot = held ? 0.4 : 0.1 * e; both(0.4, 0.5, 0.66);
        break;
      }
      case 'pounce': case 'spring': { const q = clamp(t / 380); look = 'cross'; y = 0.52 + 0.6 * hump(q); tall = 1 + 0.16 * hump(q) - 0.1 * q; pitch = mix(-0.25, 0.4, q); quick = 40; both(0.2, y - 0.1 - 0.12 * q, 1.0); feet = FEET.map(([x, , fz]) => [x, Math.max(0, y - 0.5), fz - 0.16]); hot = 0.15; break; }
      case 'snarl': {
        // One needle goes up for each quick stitch, and both, high over its head, for the last.
        const warns = bite.warns[n]!, lock = bite.lock[n]!, e = out3(clamp(t / (warns - lock) * 1.3)), held = t > warns - lock, last = n === 2; look = 'cross';
        z = (last ? -0.18 : -0.08) * e; y = STANDS + (last ? 0.12 : 0.03) * e; tall = 1 + (last ? 0.16 : 0.07) * e; pitch = -(last ? 0.34 : 0.18) * e; hot = held ? 0.42 : 0.1 * e;
        if (last || n === 0) tip(1, last ? 0.26 : 0.3, last ? 1.62 : 1.34, last ? 0.05 : 0.2);
        if (last || n === 1) tip(0, last ? 0.26 : 0.3, last ? 1.62 : 1.34, last ? 0.05 : 0.2);
        if (last) feet = FEET.map(([x, , fz]) => [x, 0.05 * e, fz]);
        break;
      }
      case 'snap': { const q = out3(clamp(t / 90)), last = n === 2; look = 'cross'; z = 0.24 * q; y = STANDS - 0.08 * q; tall = 1 - 0.14 * q; pitch = 0.3 * q; quick = 60; if (last || n === 0) tip(1, last ? 0.2 : 0.08, mix(0.8, 0, q), last ? 1.35 : 1.15); if (last || n === 1) tip(0, last ? 0.2 : 0.08, mix(0.8, 0, q), last ? 1.35 : 1.15); break; }
      case 'tired': {
        // After the last stitch both needles are stuck, and it pulls and pulls.
        if (n === 2) { const free = smooth(clamp((t - (WOOL.stuck ?? 0) + 220) / 200)), pull = Math.max(0, Math.sin(t * 0.011)) * (1 - free); look = 'ouch'; z = 0.2 - 0.34 * pull - 0.2 * free; y = STANDS - 0.05 * (1 - free); tall = 0.95 + 0.12 * pull; pitch = 0.15 - 0.42 * pull - 0.15 * free; roll = Math.sin(t * 0.05) * 0.06 * pull; if (free < 0.5) both(0.2, 0, 1.35); feet = FEET.map(([x, , fz]) => [x * 1.25, 0, fz + 0.16 * pull]); }
        else { tall = 0.92 + Math.sin(time * 13) * 0.025; both(0.52, 0.5, 0.6); look = 'ouch'; }
        break;
      }
      case 'dizzy': y = STANDS - 0.04; roll = Math.sin(time * 5) * 0.26; pitch = Math.cos(time * 5) * 0.15; look = 'ouch'; both(0.72, 0.08, 0.4); break;
      // It shakes off its wool.
      case 'peel': { const e = 1 - smooth(clamp((t - 600) / 250)); y = STANDS + 0.05 * e; tall = 1 + 0.06 * e; roll = Math.sin(t * 0.06) * 0.26 * e; pitch = -0.15 * e; break; }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / WOOLGATHER.hurt))); pitch = -0.4 * e; z = -0.12 * e; tall = 1 - 0.12 * e; look = 'ouch'; break; }
      // It rolls over like any ball of yarn, and its boots go up.
      case 'dead': { const q = clamp(t / 420); y = mix(STANDS, 0.38, q * q); roll = 1.5 * q; look = 'ouch'; feet = [[0.28 * q - 0.18, 0.12 * q, 0.06], [0.18 + 0.2 * q, 0.42 * q, 0.06]]; both(0.75, 0.04, 0.3); size = 1 - smooth(clamp((t - 460) / 300)); sinks = 0.05 * q; break; }
      case 'sprout': size = past(clamp(t / WOOLGATHER.sprout)); y = 0.42; look = 'calm'; out = 0; break;
    }
    if (sinceHit < 0.4 && state !== 'dead') { const e = reacts.bend * Math.exp(-sinceHit * 10); roll += Math.sin(sinceHit * 45) * 0.1 * e; tall -= 0.1 * e; }
    const ease = Math.min(1, seconds * quick), p = this.at, near = (old: P, f: P): P => [mix(old[0], f[0], ease), mix(old[1], f[1], ease), mix(old[2], f[2], ease)];
    p.y += (y - p.y) * ease; p.z += (z - p.z) * ease; p.pitch += (pitch - p.pitch) * ease; p.roll += (roll - p.roll) * ease; p.tall += (tall - p.tall) * ease; p.out += (out - p.out) * Math.min(1, seconds * 12);
    this.tips = this.tips.map((old, i) => near(old, tips[i]!)); this.feet = this.feet.map((old, i) => near(old, feet[i]!));
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(1.15 * Math.max(0.01, size));
    this.whole.position.y = -sinks;
    const wide = 1 / Math.sqrt(p.tall);
    this.body.position.set(0, p.y - (1 - p.tall) * BODY.size[1], p.z); this.body.rotation.set(p.pitch - LOOKS_UP, 0, p.roll); this.body.scale.set(wide, p.tall, wide); turned.copy(this.body.rotation);
    this.hands.forEach(({ needle, arm, mitt }, i) => {
      needle.visible = arm.visible = mitt.visible = p.out > 0.05;
      from.set(...SHOULDERS[i]!).applyEuler(turned).add(this.body.position); to.set(...this.tips[i]!);
      way.subVectors(from, to); const far = Math.max(0.01, way.length()); way.divideScalar(far);
      // The hand is where the needle ends, but always a little away from the ball.
      mid.copy(to).addScaledVector(way, Math.min(NEEDLE, far - 0.12));
      needle.position.copy(to); needle.quaternion.setFromUnitVectors(UP, way); needle.scale.setScalar(p.out); mitt.position.copy(mid); mitt.scale.setScalar(p.out); stretch(arm, from, mid);
    });
    this.boots.forEach((b, i) => { b.position.set(...this.feet[i]!); b.rotation.set(state === 'dead' ? -0.6 : this.feet[i]![1] * 1.6, i ? 0.22 : -0.22, 0); });
    this.wool.visible = dressed; this.wool.scale.setScalar(1 + (sinceHit < 0.4 ? 0.16 * reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 30) : 0));
    this.thread.rotation.set(0.25 * go - p.pitch, Math.sin(time * 2.2) * 0.35, 0);
    const shown: Look = look === 'ouch' || state === 'hurt' || (!dressed && sinceHit < 0.2) ? 'ouch' : look;
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === shown;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}

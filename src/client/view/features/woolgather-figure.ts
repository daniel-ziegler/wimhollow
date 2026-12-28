// How the Woolgather looks: a ball of dark yarn with a face, on four long knitting needles that bend in the middle, under a tuft of wool. A red thread trails behind it.
// The tips of the needles are put on the ground first, and the needles reach from the ball to there.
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

const YARN = 0x4b5d96, STRAND = 0x6f83bd, BROW = 0x2f3b68, WOOD = 0xdcb36a, KNOB = 0xc2703a, THREAD = 0xe2564c, BLUSH = 0xd98aa8;
const BODY: Egg = { at: O, size: [0.31, 0.29, 0.29] }, STANDS = 0.72;
/** Its face is turned up a little, or its wool would hide it from above. */
const LOOKS_UP = 0.38;
/** Where each needle leaves the ball, and where its tip stands: front left and right, back left and right. */
const HIPS: readonly P[] = [[-0.2, 0.02, 0.14], [0.2, 0.02, 0.14], [-0.2, 0.02, -0.14], [0.2, 0.02, -0.14]], FEET: readonly P[] = [[-0.42, 0, 0.36], [0.42, 0, 0.36], [-0.44, 0, -0.36], [0.44, 0, -0.36]];
type Look = 'calm' | 'cross' | 'ouch';

/** A strand that runs around the ball. */
const strand = (turn: P, wide: number) => put(new THREE.TorusGeometry(1, wide, 5, 40), O, turn, [BODY.size[0] * 1.005, BODY.size[1] * 1.005, BODY.size[2] * 1.005]);
function shapes() {
  const yarn = new Model();
  yarn.parts.push(even(part(put(ball(26, 20), O, O, BODY.size), YARN), 0.6));
  // Wound in a few bundles that cross each other, but none across its face.
  for (const [a, b] of [[1.35, 0.3], [1.5, 0.15], [1.65, 0], [0.3, 1.45], [0.15, 1.57], [0, 1.7]] as const) yarn.mark(strand([a, b, 0], 0.045), STRAND);
  const face = (look: Look) => join([...faceOn(BODY, look, { apart: 0.11, eyes: 0.0, w: 0.068, h: 0.08, brow: BROW, blush: BLUSH, cheek: [0.19, -0.1, 0.036] }), ...onFace(BODY, look === 'ouch' ? 'oh' : look === 'cross' ? 'frown' : 'smile', -0.12, 0.034)]);
  // One long and two wide before it is stretched between two points, along +y from 0.
  const upper = new Model(), lower = new Model(), knee = new Model();
  upper.add(new THREE.CylinderGeometry(0.036, 0.036, 1, 9).translate(0, 0.5, 0), WOOD); lower.add(new THREE.CylinderGeometry(0.01, 0.034, 1, 9).translate(0, 0.5, 0), WOOD); knee.add(ball(12, 9), KNOB, O, O, 0.056);
  const wool = new Model(); fluffy(wool, [0, 0.17, -0.12], [0.33, 0.2, 0.28], 40, 0.15, (_x, ny, nz) => ny < -0.5 || (nz > 0.3 && ny < 0.45));
  const thread = new Model(); thread.add(tube([[0, 0, 0], [0.05, -0.2, -0.16], [-0.06, -0.42, -0.3], [0.04, -0.6, -0.46], [-0.04, -0.66, -0.66]], () => 0.017, 22, 6), THREAD);
  return { yarn: join(yarn.parts), calm: face('calm'), cross: face('cross'), ouch: face('ouch'), upper: join(upper.parts), lower: join(lower.parts), knee: join(knee.parts), wool: join(wool.parts), thread: join(thread.parts) };
}
let made: ReturnType<typeof shapes> | null = null;
const UP = new THREE.Vector3(0, 1, 0), from = new THREE.Vector3(), to = new THREE.Vector3(), mid = new THREE.Vector3(), way = new THREE.Vector3(), turned = new THREE.Euler(0, 0, 0, 'YXZ');
function stretch(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) { way.subVectors(b, a); const long = Math.max(0.01, way.length()); g.position.copy(a); g.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); g.scale.set(1, long, 1); }

export class WoolgatherFigure extends Beast {
  private readonly whole; private readonly body; private readonly wool; private readonly thread; private readonly faces: Record<Look, THREE.Group>; private readonly needles;
  private stride = 0; private shown: P[] = FEET.map(f => f); private pose3 = { y: STANDS, z: 0, pitch: 0, roll: 0 };
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.body = this.joint(this.whole, [0, STANDS, 0]);
    this.add(s.yarn, this.body);
    this.faces = { calm: this.add(s.calm, this.body), cross: this.add(s.cross, this.body), ouch: this.add(s.ouch, this.body) };
    this.wool = this.add(s.wool, this.body); this.thread = this.add(s.thread, this.body, [0.12, -0.06, -0.24]);
    this.needles = HIPS.map(() => ({ upper: this.add(s.upper, this.whole), lower: this.add(s.lower, this.whole), knee: this.add(s.knee, this.whole) }));
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, body } = this;
    return [{ flash, head: { on: body, at: [0, 0.3, 0], wide: 0.2 }, brow: { on: body, at: [0.105, 0.06, 0.27], turn: 0.4 }, neck: { on: body, at: [0, -0.2, 0], wide: 0.22 }, back: { on: body, at: [0, 0.12, -0.24], wide: 0.17 },
      hands: this.needles.slice(0, 2).map(n => ({ on: n.knee, at: O, way: [0, 0.6, 1] as P })) }];
  }
  get core(): Core { return { on: this.body, at: O, wide: 0.28 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const n = biteOf(imp), { state, t } = imp, { leap, bite } = WOOL, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsOf(imp.kind), dressed = imp.form === COAT, go = clamp(imp.speed / 1.4);
    this.stride += imp.speed * seconds * 2.1;
    let y = STANDS + Math.sin(this.stride * 2) * 0.03 * go + Math.sin(time * 2) * 0.012, z = 0, pitch = 0.06 * go, roll = Math.sin(this.stride) * 0.05 * go, hot = 0, size = 1, sinks = 0, look: Look = 'cross', quick = 26;
    // Needles across from each other step together.
    let feet: P[] = FEET.map(([x, , fz], i) => { const beat = this.stride + (i === 0 || i === 3 ? 0 : Math.PI); return [x, Math.max(0, Math.cos(beat)) * 0.2 * go, fz + Math.sin(beat) * 0.24 * go]; });
    const put3 = (i: number, x: number, up: number, fz: number) => { feet[i] = [i % 2 ? x : -x, up, fz]; };
    switch (state) {
      // A tuft of wool that the wind blows along: low, with its needles pulled in. Now and then an eye looks out.
      case 'idle': case 'lurk': look = 'calm'; y = 0.36 + Math.abs(Math.sin(time * 2.2)) * 0.1 * go; pitch = Math.sin(time * 1.5) * 0.12; roll = Math.sin(time * 1.1) * 0.14; feet = FEET.map(([x, , fz]) => [x * 0.55, Math.max(0, y - 0.36) * 0.8, fz * 0.55]); break;
      case 'wind': case 'crouch': {
        const most = crouchOf(state, WOOL), e = out3(clamp(t / most * 2)), held = most - t < leap.lock;
        y = mix(STANDS, 0.36, e); z = -0.12 * e; pitch = -0.15 * e; roll = held ? 0 : Math.sin(t * 0.045) * 0.05 * e; hot = held ? 0.4 : 0.1 * e; for (const i of [0, 1]) put3(i, 0.5, 0, 0.42); for (const i of [2, 3]) put3(i, 0.5, 0, -0.46);
        break;
      }
      case 'pounce': case 'spring': { const q = clamp(t / 380); y = 0.62 + 0.55 * hump(q); pitch = mix(-0.3, 0.45, q); quick = 40; for (const i of [0, 1]) put3(i, 0.24, y - 0.34 + 0.1 * q, 0.85); for (const i of [2, 3]) put3(i, 0.28, y - 0.2, -0.75); hot = 0.15; break; }
      case 'snarl': {
        // One needle goes up for each quick stitch, and both, high over its head, for the last.
        const warns = bite.warns[n]!, lock = bite.lock[n]!, e = out3(clamp(t / (warns - lock) * 1.3)), held = t > warns - lock, last = n === 2;
        z = (last ? -0.2 : -0.1) * e; y = STANDS + (last ? 0.16 : 0.04) * e; pitch = -(last ? 0.42 : 0.2) * e; hot = held ? 0.42 : 0.1 * e;
        if (last || n === 0) put3(1, last ? 0.3 : 0.24, (last ? 1.6 : 1.15) * e, 0.3 + 0.1 * e);
        if (last || n === 1) put3(0, last ? 0.3 : 0.24, (last ? 1.6 : 1.15) * e, 0.3 + 0.1 * e);
        break;
      }
      case 'snap': { const q = out3(clamp(t / 90)), last = n === 2; z = 0.22 * q; y = STANDS - 0.14 * q; pitch = 0.32 * q; quick = 60; if (last || n === 0) put3(1, last ? 0.2 : 0.08, mix(0.8, 0, q), last ? 1.35 : 1.15); if (last || n === 1) put3(0, last ? 0.2 : 0.08, mix(0.8, 0, q), last ? 1.35 : 1.15); break; }
      case 'tired': {
        // After the last stitch both needles are stuck, and it pulls and pulls.
        if (n === 2) { const free = smooth(clamp((t - (WOOL.stuck ?? 0) + 220) / 200)), pull = Math.max(0, Math.sin(t * 0.011)) * (1 - free); look = 'ouch'; z = 0.16 - 0.32 * pull - 0.16 * free; y = STANDS - 0.16 * (1 - free); pitch = 0.2 - 0.45 * pull - 0.2 * free; roll = Math.sin(t * 0.05) * 0.05 * pull; for (const i of [0, 1]) put3(i, mix(0.2, 0.42, free), 0.18 * hump(free), mix(1.35, 0.36, free)); }
        else { y = STANDS - 0.14 + Math.sin(time * 13) * 0.015; look = 'ouch'; }
        break;
      }
      case 'dizzy': y = 0.55; roll = Math.sin(time * 5) * 0.24; pitch = Math.cos(time * 5) * 0.15; look = 'ouch'; for (const i of [0, 1, 2, 3]) put3(i, 0.55, 0, i < 2 ? 0.42 : -0.42); break;
      // It shakes off its wool.
      case 'peel': { const e = 1 - smooth(clamp((t - 600) / 250)); y = STANDS + 0.1 * e; roll = Math.sin(t * 0.06) * 0.24 * e; pitch = -0.2 * e; break; }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / WOOLGATHER.hurt))); pitch = -0.4 * e; z = -0.12 * e; look = 'ouch'; break; }
      case 'dead': { const q = clamp(t / 420); y = mix(STANDS, 0.26, q * q); roll = 0.9 * q; look = 'ouch'; feet = FEET.map(([x, , fz]) => [x * (1 + 0.8 * q), 0.02, fz * (1 + 0.8 * q)]); size = 1 - smooth(clamp((t - 460) / 300)); sinks = 0.05 * q; break; }
      case 'sprout': size = past(clamp(t / WOOLGATHER.sprout)); y = 0.4; look = 'calm'; feet = FEET.map(([x, , fz]) => [x * 0.55, 0, fz * 0.55]); break;
    }
    if (sinceHit < 0.4 && state !== 'dead') { const e = reacts.bend * Math.exp(-sinceHit * 10); roll += Math.sin(sinceHit * 45) * 0.1 * e; y -= 0.05 * e; }
    const ease = Math.min(1, seconds * quick), p = this.pose3;
    p.y += (y - p.y) * ease; p.z += (z - p.z) * ease; p.pitch += (pitch - p.pitch) * ease; p.roll += (roll - p.roll) * ease;
    this.shown = this.shown.map((old, i): P => { const f = feet[i]!; return [mix(old[0], f[0], ease), mix(old[1], f[1], ease), mix(old[2], f[2], ease)]; });
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(1.15 * Math.max(0.01, size));
    this.whole.position.y = -sinks;
    this.body.position.set(0, p.y, p.z); this.body.rotation.set(p.pitch - LOOKS_UP, 0, p.roll); turned.copy(this.body.rotation);
    this.needles.forEach(({ upper, lower, knee }, i) => {
      from.set(...HIPS[i]!).applyEuler(turned).add(this.body.position); to.set(...this.shown[i]!);
      // It bends outwards and up, and less the further it reaches.
      const far = from.distanceTo(to), out = Math.sqrt(Math.max(0.02, 0.62 ** 2 - (Math.min(1.2, far) / 2) ** 2));
      mid.addVectors(from, to).multiplyScalar(0.5); mid.x += (i % 2 ? 1 : -1) * out * 0.7; mid.y += out * 0.75; mid.z += (i < 2 ? 0.25 : -0.45) * out;
      knee.position.copy(mid); stretch(upper, from, mid); stretch(lower, mid, to);
    });
    this.wool.visible = dressed; this.wool.scale.setScalar(1 + (sinceHit < 0.4 ? 0.16 * reacts.squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 30) : 0));
    this.thread.rotation.set(0.25 * go - p.pitch, Math.sin(time * 2.2) * 0.35, 0);
    const shown: Look = look === 'ouch' || state === 'hurt' || (!dressed && sinceHit < 0.2) ? 'ouch' : look;
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === shown;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}

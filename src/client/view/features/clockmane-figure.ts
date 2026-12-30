// How the Clockmane looks: a big sandy lion with a white dandelion clock for a mane. The seeds stand out all around its head on thin stalks, and are gone when it is bare.
// A seed that flew off, and the small cub that comes out of it, are enemies of the same kind, so they are drawn here too.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { CLOCK, CLOCKMANE, clockWind, KIT, MANED, SEED, SMALL_ONE } from '../../../rules/features/kinds/clockmane';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, O, onFace, part, past, put, TAU, type P } from './beast';
import type { Strip } from './figures';
import { whiteAt } from './reacts';

const FUR = 0xd9a05c, DARK = 0xb5773f, PALE = 0xf3dcb0, DOWN = 0xfffaf0, SHADE = 0xe4e0ea, STALK = 0xcdbb8c, GRAIN = 0x7a5334, LEAF = 0x6fa04c, BROW = 0x8a5630, BLUSH = 0xe58f6a, NOSE = 0x5a2a3d;
const HEAD: Egg = { at: [0, 0, 0], size: [0.3, 0.27, 0.26] }, BABY: Egg = { at: [0, 0, 0], size: [0.21, 0.19, 0.18] };
type Look = 'calm' | 'cross' | 'ouch';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch'];

/** The parasol of one seed: fine hairs that open like an umbrella, around +y. */
function parasol(m: Model, wide: number, hairs: number, up: number) {
  for (let i = 0; i < hairs; i++) m.add(petal(4, 4), i % 2 ? DOWN : SHADE, O, [Math.PI / 2 - up, i / hairs * TAU, 0], [wide * 0.17, wide, wide * 0.06]);
  m.mark(ball(6, 5), DOWN, [0, wide * 0.1, 0], O, wide * 0.17);
}
/** Where the seeds of its mane stand: rings around the head, from beside the face to the back. */
const RINGS = [[11, 1.25, 0.56], [12, 1.62, 0.62], [10, 2.05, 0.6], [6, 2.55, 0.56]] as const;

function shapes() {
  const body = new Model(), tail = new Model(), head = new Model(), stubs = new Model(), seed = new Model(), sprout = new Model(), baby = new Model(), babyHead = new Model();
  body.add(ball(20, 14), FUR, [0, 0, 0.16], O, [0.27, 0.28, 0.32]).add(ball(18, 12), FUR, [0, -0.02, -0.28], O, [0.225, 0.22, 0.34]).add(ball(14, 10), PALE, [0, -0.08, 0.3], O, [0.19, 0.21, 0.2]);
  const leg = (back: boolean) => { const m = new Model(); m.add(tube([[0, 0.05, 0], [0, -0.17, back ? -0.05 : 0.02], [0, -0.38, 0]], t => (back ? 0.12 : 0.105) - 0.03 * t, 9, 9), DARK).add(ball(12, 8), PALE, [0, -0.4, 0.05], O, [0.1, 0.07, 0.13]); return join(m.parts); };
  tail.add(tube([O, [0.05, 0.02, -0.22], [0.12, 0.2, -0.38], [0.12, 0.42, -0.4]], t => 0.045 - 0.014 * t, 12, 7), FUR);
  tail.in([0.12, 0.44, -0.4], [0, 0, 0], () => { for (let i = 0; i < 14; i++) { const y = 1 - 1.7 * (i + 0.5) / 14, a = i * 2.4; tail.add(petal(4, 4), i % 3 ? DOWN : SHADE, O, [Math.acos(y), a, 0], [0.028, 0.17, 0.018]); } });
  head.parts.push(even(part(put(ball(24, 18), O, O, HEAD.size), FUR)));
  // The knob that the seeds stand on is behind its head.
  head.add(ball(18, 12), DARK, [0, 0.02, -0.13], O, [0.31, 0.29, 0.2]);
  for (const s of [-1, 1]) head.add(ball(12, 9), FUR, [s * 0.23, 0.22, 0], [0, 0, -s * 0.5], [0.095, 0.1, 0.055]).mark(ball(10, 7), BLUSH, [s * 0.23, 0.22, 0.04], [0, 0, -s * 0.5], [0.055, 0.06, 0.03]);
  head.parts.push(even(part(put(ball(16, 12), [0, -0.1, 0.19], O, [0.145, 0.1, 0.115]), PALE)));
  head.mark(ball(12, 8), NOSE, [0, -0.045, 0.3], O, [0.05, 0.032, 0.026]);
  for (const s of [-1, 1]) head.mark(tube([[0, -0.085, 0.302], [s * 0.04, -0.118, 0.292], [s * 0.085, -0.1, 0.268]], () => 0.009, 6, 5), NOSE);
  // A tuft of down under its chin.
  for (const [x, long] of [[0, 0.19], [-0.05, 0.15], [0.05, 0.15]] as const) head.add(petal(5, 5), DOWN, [x, -0.16, 0.19], [Math.PI - 0.25, 0, x * 3], [0.036, long, 0.03]);
  const mane = [0, 1].map(which => { const m = new Model(); RINGS.forEach(([count, from, long], k) => { for (let i = 0; i < count; i++) if ((i + k) % 2 === which) {
    const a = (i + (k % 2) * 0.5) / count * TAU, l = long * (1 + 0.07 * Math.sin(i * 5.1 + k)), lean = from;
    // Along the way it stands: `lean` from straight ahead, `a` around the face.
    m.in([0, 0.02, -0.1], [0, 0, a], () => m.in(O, [-(lean - Math.PI / 2), 0, 0], () => { m.add(new THREE.CylinderGeometry(0.009, 0.012, l - 0.2, 5).translate(0, 0.2 + (l - 0.2) / 2, 0), STALK); m.in([0, l - 0.02, 0], O, () => parasol(m, 0.21, 9, 0.42)); }));
  } }); return join(m.parts); });
  for (const [count, lean] of [[11, 1.35], [12, 1.75], [9, 2.2], [5, 2.65]] as const) for (let i = 0; i < count; i++) stubs.in([0, 0.02, -0.13], [0, 0, i / count * TAU + lean], () => stubs.in(O, [-(lean - Math.PI / 2), 0, 0], () => stubs.mark(ball(6, 5), PALE, [0, 0.27, 0], O, 0.026)));
  // A seed, from its grain at 0 to its parasol.
  seed.add(ball(9, 8), GRAIN, [0, 0.1, 0], O, [0.055, 0.13, 0.055]).add(new THREE.CylinderGeometry(0.013, 0.017, 0.52, 6).translate(0, 0.45, 0), STALK); seed.in([0, 0.7, 0], O, () => { parasol(seed, 0.42, 13, 0.5); parasol(seed, 0.3, 9, 0.95); });
  // What comes out of the ground around it: jagged dandelion leaves.
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, long = i % 2 ? 0.26 : 0.34; sprout.add(petal(6, 6), LEAF, [Math.sin(a) * 0.04, 0.01, Math.cos(a) * 0.04], [1.1, a, 0], [0.06, long, 0.02]); for (const s of [-1, 1]) sprout.add(new THREE.ConeGeometry(0.035, 0.1, 4).translate(0, 0.05, 0), LEAF, [Math.sin(a) * long * 0.52 + Math.cos(a) * s * 0.03, 0.13, Math.cos(a) * long * 0.52 - Math.sin(a) * s * 0.03], [1.35, a + s * 1.1, 0]); }
  baby.add(ball(14, 10), FUR, [0, 0, -0.06], O, [0.14, 0.135, 0.2]);
  const paw = new Model(); paw.add(tube([O, [0, -0.13, 0.01]], () => 0.05, 3, 7), DARK).add(ball(9, 7), PALE, [0, -0.145, 0.025], O, [0.055, 0.035, 0.065]);
  baby.add(tube([[0, 0.03, -0.24], [0.05, 0.13, -0.33], [0.05, 0.23, -0.33]], () => 0.022, 7, 5), FUR).add(ball(9, 7), DOWN, [0.05, 0.26, -0.33], O, 0.07);
  babyHead.parts.push(even(part(put(ball(20, 14), O, O, BABY.size), FUR)));
  for (const s of [-1, 1]) babyHead.add(ball(10, 8), FUR, [s * 0.15, 0.16, 0.02], O, [0.06, 0.065, 0.035]);
  babyHead.mark(ball(8, 6), NOSE, [0, -0.03, 0.178], O, [0.026, 0.018, 0.016]);
  for (const [count, tilt, long] of [[13, -0.5, 0.2], [11, -0.15, 0.17]] as const) for (let i = 0; i < count; i++) babyHead.in(O, [0, 0, (i + tilt) / count * TAU], () => babyHead.add(petal(4, 4), i % 2 ? DOWN : SHADE, [0, 0.13, -0.07 + tilt * 0.06], [tilt, 0, 0], [0.042, long, 0.024]));
  const faces = (egg: Egg, k: number, low: number) => Object.fromEntries(LOOKS.map(look => [look, join([...faceOn(egg, look, { apart: 0.125 * k, eyes: 0.045 * k, w: 0.075 * k, h: 0.085 * k, brow: BROW, blush: BLUSH, cheek: [0.205 * k, -0.06 * k, 0.045 * k] }), ...(low ? onFace(egg, look === 'cross' ? 'grin' : look === 'ouch' ? 'oh' : 'smile', low, 0.035) : [])])])) as Record<Look, THREE.BufferGeometry>;
  return { body: join(body.parts), tail: join(tail.parts), head: join(head.parts), front: leg(false), back: leg(true), mane, stubs: join(stubs.parts), seed: join(seed.parts), sprout: join(sprout.parts), baby: join(baby.parts), babyHead: join(babyHead.parts), paw: join(paw.parts), faces: faces(HEAD, 1, 0), babyFaces: faces(BABY, 0.8, -0.085) };
}
let made: ReturnType<typeof shapes> | null = null;
const HIGH = 0.66;

export class ClockmaneFigure extends Beast {
  private readonly lion; private readonly trunk; private readonly head; private readonly mane; private readonly stubs; private readonly tail; private readonly legs: THREE.Group[]; private readonly faces: Record<Look, THREE.Group>;
  private readonly seed; private readonly sprout; private readonly kit; private readonly kitHead; private readonly paws: THREE.Group[]; private readonly babyFaces: Record<Look, THREE.Group>;
  private stride = 0; private fluff = -1; private rear = 0; private low = 0;
  constructor() {
    super();
    const s = made ??= shapes(), all = (shapes: Record<Look, THREE.BufferGeometry>, to: THREE.Object3D) => Object.fromEntries(LOOKS.map(look => [look, this.add(shapes[look], to)])) as Record<Look, THREE.Group>;
    this.lion = this.joint(this.group); this.trunk = this.joint(this.lion, [0, HIGH, 0]);
    this.add(s.body, this.trunk); this.tail = this.add(s.tail, this.trunk, [0, 0.06, -0.58]);
    this.head = this.joint(this.trunk, [0, 0.32, 0.47]); this.add(s.head, this.head); this.faces = all(s.faces, this.head);
    this.mane = this.joint(this.head); for (const half of s.mane) this.add(half, this.mane);
    this.stubs = this.add(s.stubs, this.head);
    this.legs = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([x, z]) => this.add(z > 0 ? s.front : s.back, this.lion, [x * 0.16, HIGH - 0.19, z > 0 ? 0.27 : -0.42]));
    this.seed = this.add(s.seed, this.group); this.sprout = this.add(s.sprout, this.group);
    this.kit = this.joint(this.group); this.add(s.baby, this.kit, [0, 0.25, 0]); this.kitHead = this.joint(this.kit, [0, 0.4, 0.14]); this.add(s.babyHead, this.kitHead); this.babyFaces = all(s.babyFaces, this.kitHead);
    this.paws = ([[1, 1], [-1, 1], [1, -1], [-1, -1]] as const).map(([x, z]) => this.add(s.paw, this.kit, [x * 0.09, 0.18, z > 0 ? 0.06 : -0.17]));
  }
  get bare() { return [...Object.values(this.faces), ...Object.values(this.babyFaces)]; }
  get spots(): Spots[] {
    const { flash, head, trunk, mane } = this;
    return [{ own: { mane, head, trunk, tail: this.tail, legs: this.legs }, flash, size: 1.2, head: { on: head, at: [0, 0.25, 0.02], wide: 0.2 }, brow: { on: head, at: [0.125, 0.13, 0.22], turn: 0.4 }, neck: { on: trunk, at: [0, 0.14, 0.32], wide: 0.2 }, back: { on: trunk, at: [0, 0.22, -0.2], wide: 0.2 }, hands: this.legs.slice(0, 2).map(on => ({ on, at: [0, -0.4, 0.15] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return this.kit.visible ? { on: this.kit, at: [0, 0.27, 0], wide: 0.15 } : this.seed.visible ? { on: this.seed, at: [0, 0.4, 0], wide: 0.08 } : { on: this.trunk, at: [0, 0, 0], wide: 0.24, long: 0.45 }; }

  pose(imp: SeenImp, now: number, seconds: number) {
    const lion = imp.form < SEED, sinceHit = (now - imp.hitAt) / 1000;
    this.lion.visible = lion; this.seed.visible = imp.form === SEED; this.kit.visible = imp.form === SMALL_ONE;
    this.sprout.visible = false;
    this.stride += imp.speed * seconds * (lion ? 3 : 5);
    this.group.position.set(imp.x, 0, imp.z); this.group.rotation.set(0, imp.facing, 0);
    const jolt = sinceHit < 0.5 ? reactsOf(imp.kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = 1 - 0.14 * jolt;
    this.group.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); this.group.visible = true;
    const hot = lion ? this.big(imp, now, seconds, sinceHit) : imp.form === SEED ? this.flies(imp, now) : this.little(imp, now, sinceHit);
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
  private show(faces: Record<Look, THREE.Group>, look: Look) { for (const name of LOOKS) faces[name].visible = name === look; }

  private big(imp: SeenImp, now: number, seconds: number, sinceHit: number): number {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, go = clamp(imp.speed / 2.5), maned = imp.form === MANED;
    /** rear: how far it stands up on its hind legs, down below 0. low: how far it crouches, in tiles. */
    let rear = 0, low = 0, up = 0, size = 1, hot = 0, look: Look = 'calm', nod = Math.sin(time * 1.4) * 0.04, turn = 0, shake = 0, rush = 12, reach = 0;
    switch (state) {
      case 'chase': look = 'cross'; low = 0.04; break;
      case 'wind': { const e = out3(clamp(t / (clockWind(imp.form) - CLOCK.lock))); low = 0.2 * e; rear = -0.12 * e; nod = -0.12 * e; look = 'cross'; hot = t > clockWind(imp.form) - CLOCK.lock ? 0.4 : 0.1 * e; shake = Math.sin(t * 0.05) * 0.05 * e; rush = 20; break; }
      case 'pounce': { const q = clamp(t / CLOCK.jump); up = 0.55 * hump(q); rear = mix(0.4, -0.35, q); reach = 1; look = 'cross'; rush = 40; break; }
      // It draws itself up and shakes its head faster and faster, until the mane lets go.
      case 'swell': { const q = clamp(t / CLOCK.shakes); rear = 0.5 * smooth(clamp(q * 2.2)); turn = Math.sin(t * (0.02 + 0.022 * q)) * 0.55 * q; nod = -0.25 * q; look = 'cross'; rush = 14; break; }
      case 'tired': { const w = 1 - smooth(clamp((t - CLOCK.rest + 250) / 250)); low = 0.08 * w + Math.sin(time * 9) * 0.012 * w; nod = 0.3 * w; look = 'ouch'; break; }
      case 'hurt': case 'stunned': nod = -0.25; look = 'ouch'; break;
      case 'dead': { const q = clamp(t / 420); rear = 0.25 * hump(q); shake = 1.5 * smooth(q); low = 0.24 * q; look = 'ouch'; size = 1 - smooth(clamp((t - 460) / 260)); break; }
      case 'sprout': size = past(clamp(t / CLOCKMANE.sprout)); break;
      default:
    }
    const ease = Math.min(1, seconds * rush);
    this.rear += (rear - this.rear) * ease; this.low += (low - this.low) * ease;
    // The mane pops back up when it has grown again.
    if (this.fluff < 0) this.fluff = maned ? 1 : 0;
    this.fluff = maned ? Math.min(1, this.fluff + seconds * 1.6) : 0;
    const puff = state === 'swell' ? 1 + 0.14 * clamp(t / CLOCK.shakes) + 0.03 * Math.sin(t * 0.06) : 1 + 0.018 * Math.sin(time * 2.1);
    this.mane.visible = maned; this.mane.scale.setScalar(Math.max(0.02, past(this.fluff) * puff)); this.stubs.visible = !maned;
    this.mane.rotation.z = Math.sin(time * 1.1) * 0.05 - turn * 0.35;
    this.lion.scale.setScalar(Math.max(0.01, size)); this.lion.position.y = up;
    // Around its hind legs.
    const bend = -this.rear, step = Math.abs(Math.sin(this.stride)) * 0.05 * go;
    this.trunk.position.set(0, HIGH - this.low + step + Math.sin(this.rear) * 0.42, -0.42 + 0.42 * Math.cos(this.rear)); this.trunk.rotation.set(bend, 0, shake);
    this.head.rotation.set(nod - bend * 0.7 + 0.05 * Math.sin(this.stride) * go, turn, 0);
    this.tail.rotation.set(-0.15 * go, Math.sin(time * (look === 'cross' ? 5 : 1.8)) * 0.4, 0);
    this.legs.forEach((leg, i) => {
      const front = i < 2, walk = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * go;
      leg.position.y = HIGH - 0.19 - this.low * 0.55 + (front ? Math.max(0, Math.sin(this.rear)) * 0.8 : 0); leg.position.z = front ? 0.27 - Math.max(0, this.rear) * 0.12 : -0.42;
      leg.rotation.set(walk * 0.5 - (front ? 1.15 * reach + Math.max(0, this.rear) * 0.9 : -0.95 * reach), 0, 0); leg.scale.y = clamp(1 - this.low * 1.3);
    });
    this.show(this.faces, look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look);
    return hot;
  }
  /** On its way it hangs from its parasol. In the ground it trembles more and more, while leaves come up around it. */
  private flies(imp: SeenImp, now: number): number {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, { seed, sprout } = this;
    seed.scale.setScalar(1); seed.rotation.set(0, 0, 0);
    if (state === 'dead') { const q = clamp(t / 300); seed.position.y = 0.3 * hump(q); seed.rotation.z = q * 2; seed.scale.setScalar(Math.max(0.01, 1 - smooth(q))); return 0; }
    if (state === 'tumble') { const q = clamp(t / CLOCK.flies); seed.position.y = mix(1.05, 0, q * q) + 0.45 * hump(q); seed.rotation.set(Math.sin(time * 2.3) * 0.28, time * 1.1, Math.cos(time * 1.9) * 0.28); seed.scale.setScalar(mix(0.6, 1, clamp(q * 4))); return 0; }
    const q = clamp(t / CLOCK.roots), late = clamp((q - 0.55) / 0.45);
    seed.position.y = -0.07 - 0.1 * smooth(q); seed.rotation.z = Math.sin(t * (0.006 + 0.022 * late)) * (0.05 + 0.16 * late);
    sprout.visible = true; sprout.scale.setScalar(Math.max(0.01, past(clamp(q * 1.6)) * (0.7 + 0.5 * q)));
    return 0.45 * late * (0.5 + 0.5 * Math.sin(t * 0.02));
  }
  private little(imp: SeenImp, now: number, sinceHit: number): number {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, go = clamp(imp.speed / 2.5), { kit } = this;
    let up = Math.abs(Math.sin(this.stride)) * 0.08 * go, pitch = 0, roll = 0, size = 1, flat = 1, look: Look = 'cross', hot = 0;
    switch (state) {
      case 'gather': { const q = clamp(t / KIT.pops); size = past(q); up = 0.45 * hump(q); this.sprout.visible = q < 0.7; this.sprout.scale.setScalar(1 - q); look = 'calm'; break; }
      case 'crouch': { const e = out3(clamp(t / (KIT.wind - KIT.lock))); flat = 1 - 0.22 * e; pitch = 0.12 * e; roll = Math.sin(t * 0.06) * 0.07 * e; hot = t > KIT.wind - KIT.lock ? 0.4 : 0; break; }
      case 'spring': up = 0.28 * hump(t / KIT.jump); pitch = -0.3; break;
      case 'tired': flat = 0.92 + 0.03 * Math.sin(time * 11); look = 'ouch'; break;
      case 'hurt': case 'stunned': pitch = -0.3; look = 'ouch'; break;
      case 'dead': { const q = clamp(t / 380); up = 0.35 * hump(q); roll = q * 3; size = 1 - smooth(clamp((q - 0.4) / 0.6)); look = 'ouch'; break; }
      default:
    }
    kit.position.y = up; kit.rotation.set(pitch, 0, roll); size = Math.max(0.01, size) * 1.12; kit.scale.set(size / Math.sqrt(flat), size * flat, size / Math.sqrt(flat));
    this.kitHead.rotation.x = -pitch * 0.6 + Math.sin(time * 2) * 0.05;
    this.paws.forEach((paw, i) => { paw.rotation.x = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * go; });
    this.show(this.babyFaces, look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look);
    return hot;
  }
}
export const tallOfClock = (imp: SeenImp) => (imp.form === SEED ? 1.45 : imp.form === SMALL_ONE ? 0.95 : imp.form === MANED ? 1.95 : 1.62);
/** The way that it pounces. */
export function clockStrip(imp: SeenImp): Strip | null {
  const { reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp;
  if (imp.form === SMALL_ONE) {
    const strip = { long: KIT.hop, wide: KIT.wide, look: 'leap' as const };
    return state === 'crouch' ? { ...strip, fill: clamp(t / (KIT.wind - 40)), show: clamp(t / 110), aims: true } : state === 'spring' ? { ...strip, fill: 1, show: 1 - clamp(t / KIT.jump), aims: false } : null;
  }
  const strip = { long: CLOCK.leap * reach, wide: CLOCK.wide * reach, look: 'leap' as const };
  return state === 'wind' ? { ...strip, fill: clamp(t / (clockWind(imp.form) - 50)), show: clamp(t / 110), aims: true } : state === 'pounce' ? { ...strip, fill: 1, show: 1 - clamp(t / CLOCK.jump), aims: false } : null;
}

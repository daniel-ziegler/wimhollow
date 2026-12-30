// How the Barkguard looks: an old round stump on root feet that holds a great curved shield of bark in front of it with both arms. Only its eyes look over the top.
// Its back is open: pale soft wood with rings, and mushrooms that glow there, so that everyone sees where to hit it.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { BARK, BARKGUARD, rushOf, slamOf } from '../../../rules/features/kinds/barkguard';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, join, lathe, O, part, past, put, TAU, type P } from './beast';
import type { Strip } from './figures';
import { whiteAt } from './reacts';

const BODY = 0xdca873, BARKS = 0x8a5f42, DARK = 0x6a4632, PLANK = 0x9c6c48, RIM = 0x5a3a2c, WOOD = 0xfbe4b8, RING = 0xe8b478, GLOW = 0xff9a5a, CAP = 0xf2703f, SPOTS = 0xfff0c8, LEAF = 0xe0a03a, BROW = 0x54341f, BLUSH = 0xd98a62;
const HEAD: Egg = { at: [0, 0.92, 0], size: [0.42, 0.36, 0.4] };
type Look = 'calm' | 'cross' | 'ouch';
/** Where the shield stands, so far ahead of its middle. It leans over there. */
const FOOT = 0.55;
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch'];
/** The shield bends around its front: so far out, for an angle from straight ahead. */
const bent = (a: number, y: number, r = 0.66): P => [Math.sin(a) * r, y, Math.cos(a) * r - 0.08];

function shapes() {
  const body = new Model(), foot = new Model(), arm = new Model(), shield = new Model();
  body.add(lathe([[0.36, 0.12], [0.45, 0.2], [0.43, 0.5], [0.4, 0.9]], 11), BODY); body.parts.push(even(part(put(ball(22, 16), HEAD.at, O, HEAD.size), BODY), 0.4));
  // Bark is left only around its foot.
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; body.add(petal(5, 5), i % 2 ? DARK : BARKS, [Math.sin(a) * 0.4, 0.1, Math.cos(a) * 0.39], [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], [0.16, 0.26 + 0.07 * (i % 3), 0.09]); }
  // Jagged wood around the top, and leaves of autumn.
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; body.add(new THREE.ConeGeometry(0.1, 0.24 + 0.08 * (i % 3), 5), i % 2 ? DARK : BARKS, [Math.sin(a) * 0.27, 1.22 + 0.03 * (i % 3), Math.cos(a) * 0.25], [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25]); }
  for (const [x, turn] of [[0.12, -0.5], [-0.06, 0.4], [0.02, 0]] as const) body.add(petal(6, 6), LEAF, [x, 1.28, -0.04], [0.2, x * 5, turn], [0.085, 0.27, 0.03]);
  // Its soft back: a pale oval with rings in it.
  ([[1, WOOD], [0.76, RING], [0.66, WOOD], [0.44, RING], [0.32, WOOD]] as const).forEach(([k, color], i) => body[i ? 'mark' : 'add'](ball(20, 14), color, [0, 0.62, -0.3 - 0.018 * i], [0.05, 0, 0], [0.34 * k, 0.4 * k, 0.17]));
  for (const [x, y, s, lean] of [[0.2, 0.42, 1, 0.5], [-0.18, 0.55, 1.25, -0.45], [0.1, 0.82, 0.85, 0.25], [-0.05, 0.33, 0.75, -0.1]] as const) body.in([x, y, -0.43], [-1.05, lean, 0], () => {
    body.add(new THREE.CylinderGeometry(0.03 * s, 0.04 * s, 0.16 * s, 7), SPOTS, [0, 0.07 * s, 0]).add(new THREE.SphereGeometry(0.105 * s, 14, 7, 0, TAU, 0, Math.PI / 2), CAP, [0, 0.14 * s, 0]).mark(new THREE.CylinderGeometry(0.095 * s, 0.05 * s, 0.03 * s, 12), GLOW, [0, 0.13 * s, 0]);
    for (const a of [0.3, 2.2, 4.4]) body.mark(ball(6, 5), SPOTS, [Math.sin(a) * 0.058 * s, 0.224 * s, Math.cos(a) * 0.058 * s], O, 0.017 * s);
  });
  for (const a of [-0.5, 0, 0.5]) foot.add(tube([[0, 0.17, 0], [Math.sin(a) * 0.1, 0.1, Math.cos(a) * 0.12], [Math.sin(a) * 0.17, 0.02, Math.cos(a) * 0.23]], t => 0.095 - 0.06 * t, 7, 7), DARK);
  // An arm is one tile long here, and stretched from its shoulder to the shield.
  arm.add(tube([O, [0.05, -0.05, 0.5], [0, 0, 1]], t => 0.085 - 0.02 * t, 10, 8), DARK);
  // Seven thick planks, higher in the middle, with a rim of roots, two bands and a knot like an eye.
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.3, high = 0.94 - 0.07 * Math.abs(i - 3), low = 0.1 + 0.035 * Math.abs(i - 3), [x, , z] = bent(a, 0);
    shield.in([x, 0, z], [0, a, 0], () => { shield.add(new THREE.BoxGeometry(0.21, high - low, 0.11).translate(0, (high + low) / 2, 0), i % 2 ? PLANK : BARKS); shield.add(new THREE.ConeGeometry(0.142, 0.13, 4).rotateY(Math.PI / 4), i % 2 ? PLANK : BARKS, [0, high + 0.055, 0], O, [1, 1, 0.62]); for (const k of [-0.035, 0.04]) shield.mark(new THREE.BoxGeometry(0.014, (high - low) * 0.55, 0.01), RIM, [k, low + (high - low) * (k > 0 ? 0.62 : 0.4), 0.057]); });
  }
  for (const y of [0.27, 0.68]) shield.add(tube(Array.from({ length: 9 }, (_, i) => bent((i - 4) * 0.245, y + 0.02 * Math.sin(i * 2), 0.73)), () => 0.042, 22, 7), RIM);
  shield.add(ball(16, 10), DARK, bent(0, 0.46, 0.73), O, [0.17, 0.19, 0.08]).mark(ball(14, 9), WOOD, bent(0, 0.46, 0.765), O, [0.12, 0.14, 0.065]).mark(ball(12, 8), RING, bent(0, 0.46, 0.79), O, [0.075, 0.09, 0.055]).mark(ball(10, 7), RIM, bent(0, 0.46, 0.81), O, [0.035, 0.05, 0.045]);
  const face = (look: Look) => join(faceOn(HEAD, look, { apart: 0.15, eyes: 0.17, w: 0.085, h: 0.095, brow: BROW, blush: BLUSH, cheek: [0.27, 0.08, 0.045] }));
  return { body: join(body.parts), foot: join(foot.parts), arm: join(arm.parts), shield: join(shield.parts), faces: Object.fromEntries(LOOKS.map(l => [l, face(l)])) as Record<Look, THREE.BufferGeometry> };
}
let made: ReturnType<typeof shapes> | null = null;

export class BarkguardFigure extends Beast {
  private readonly whole; private readonly trunk; private readonly front; private readonly shield; private readonly arms: THREE.Group[]; private readonly feet: THREE.Group[]; private readonly faces: Record<Look, THREE.Group>;
  private stride = 0; private pitch = 0; private rise = 0; private out = 0; private tip = 0;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.trunk = this.joint(this.whole); this.add(s.body, this.trunk);
    this.faces = Object.fromEntries(LOOKS.map(l => [l, this.add(s.faces[l], this.trunk)])) as Record<Look, THREE.Group>;
    this.front = this.joint(this.whole); this.shield = this.add(s.shield, this.front, [0, 0, -FOOT]);
    this.arms = [-1, 1].map(x => this.add(s.arm, this.whole, [x * 0.4, 0.62, 0.05]));
    this.feet = [[-0.22, 0.1], [0.22, 0.1], [-0.18, -0.2], [0.18, -0.2]].map(([x, z]) => this.add(s.foot, this.whole, [x!, 0, z!]));
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { trunk, shield, flash } = this;
    return [{ own: { trunk, shield, feet: this.feet }, flash, size: 1.25, head: { on: trunk, at: [0, 1.14, -0.02], wide: 0.3 }, brow: { on: trunk, at: [0.15, 1.12, 0.32], turn: 0.35 }, neck: { on: trunk, at: [0, 0.3, 0], wide: 0.42 }, back: { on: trunk, at: [0, 1.0, -0.34], wide: 0.25 }, hands: this.feet.slice(0, 2).map(on => ({ on, at: [0, 0.05, 0.2] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return { on: this.trunk, at: [0, 0.6, 0], wide: 0.36 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, go = clamp(imp.speed / 2), { slam, rush: run } = BARK;
    this.stride += imp.speed * seconds * 3.1;
    /** rise: how high it lifts the shield. out: how far ahead it is. tip: how far the shield leans over. */
    let pitch = 0, rise = 0.02 * Math.sin(time * 2), out = 0, tip = 0, up = Math.abs(Math.sin(this.stride)) * 0.05 * go, roll = Math.sin(this.stride) * 0.09 * go, size = 1, hot = 0, look: Look = 'calm', rush = 11;
    switch (state) {
      case 'chase': look = 'cross'; break;
      case 'wind': { const e = out3(clamp(t / (slam.wind * 0.7))), late = clamp((t - slam.wind + 160) / 160); rise = 0.62 * e; tip = -0.35 * e; pitch = -0.22 * e; look = 'cross'; hot = late ? 0.38 : 0.08 * e; roll = Math.sin(t * 0.05) * 0.025 * e; rush = 14; break; }
      case 'slash': rise = 0; out = 0.12; tip = 1.2; pitch = 0.32; look = 'cross'; rush = 48; break;
      case 'crouch': { const e = out3(clamp(t / (run.wind - run.lock))); out = -0.12 * e; pitch = 0.2 * e; rise = -0.03; look = 'cross'; hot = t > run.wind - run.lock ? 0.4 : 0.1 * e; roll = Math.sin(t * 0.045) * 0.05 * e; rush = 18; break; }
      case 'spring': out = 0.2; pitch = 0.36; tip = 0.12; up = 0.08 * Math.abs(Math.sin(t * 0.03)); look = 'cross'; rush = 36; break;
      // The shield is stuck in the ground for a moment, and it tugs at it.
      case 'tired': { const w = 1 - smooth(clamp((t - BARK.rest + 280) / 280)), tug = Math.max(0, Math.sin(t * 0.016)) * w; tip = 1.15 * w - 0.25 * tug; out = 0.12 * w; rise = 0; pitch = 0.2 * w - 0.16 * tug; look = 'ouch'; break; }
      case 'hurt': case 'stunned': case 'dizzy': look = 'ouch'; roll = Math.sin(time * 5) * 0.1; break;
      case 'dead': { const q = clamp(t / 480); pitch = -1.3 * smooth(q); tip = 1.4 * smooth(clamp(q * 1.6)); look = 'ouch'; size = 1 - smooth(clamp((t - 520) / 270)); break; }
      case 'sprout': size = past(clamp(t / BARKGUARD.sprout)); break;
      default:
    }
    const ease = Math.min(1, seconds * rush); this.pitch += (pitch - this.pitch) * ease; this.rise += (rise - this.rise) * ease; this.out += (out - this.out) * ease; this.tip += (tip - this.tip) * ease;
    const jolt = sinceHit < 0.5 ? reactsOf(imp.kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = 1 - 0.08 * jolt, full = Math.max(0.01, size);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.set(full / Math.sqrt(tall), full * tall, full / Math.sqrt(tall));
    this.whole.position.y = up; this.whole.rotation.z = roll; this.trunk.rotation.x = this.pitch;
    // The shield turns over its lower edge, and gives a little with every hit.
    const lean = this.tip, z = FOOT + this.out - 0.07 * jolt;
    this.front.position.set(0, this.rise, z); this.front.rotation.x = lean;
    // Both hands keep hold of it, wherever it is.
    this.arms.forEach((arm, i) => { const x = i ? 1 : -1, y = this.rise + 0.5 * Math.cos(lean) + 0.08 * Math.sin(lean) - 0.62, dz = z + 0.5 * Math.sin(lean) - 0.08 * Math.cos(lean) - 0.05, long = Math.hypot(y, dz, 0.05); arm.rotation.set(-Math.asin(y / long), -x * 0.05 / long, 0, 'YXZ'); arm.scale.set(x, 1, long); });
    this.feet.forEach((f, i) => { const w = Math.sin(this.stride + (i === 0 || i === 3 ? 0 : Math.PI)) * go; f.position.y = Math.max(0, w) * 0.09; f.position.z = (i < 2 ? 0.1 : -0.2) + 0.09 * w; });
    const seen: Look = look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look;
    for (const name of LOOKS) this.faces[name].visible = name === seen;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}
/** The fan in front of it that its shield comes down on, and the way that it runs. */
export function barkStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp, { slam, rush } = BARK;
  if (state === 'wind' || state === 'slash') { const { far, arc } = slamOf(reach), fan = { long: far, wide: 0, arc }; return state === 'wind' ? { ...fan, fill: clamp(t / (slam.wind + 40)), show: clamp(t / 110), aims: true } : { ...fan, fill: 1, show: 1 - clamp(mix(-0.5, 1, t / slam.down)), aims: false }; }
  const strip = { ...rushOf(size, reach), look: 'charge' as const };
  return state === 'crouch' ? { ...strip, fill: clamp(t / (rush.wind - 60)), show: clamp(t / 110), aims: true } : state === 'spring' ? { ...strip, fill: 1, show: 1 - clamp(t / rush.run), aims: false } : null;
}

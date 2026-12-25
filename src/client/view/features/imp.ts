// The thistle imp: a grumpy plum bud with a big pink thistle for hair. From the combat prototype.
import * as THREE from 'three';
import { IMP } from '../../../rules/features/imps';
import type { SeenImp } from '../../fight';
import { ink, inked, Parts, place, type Ink } from './ink';

const C = {
  body: 0x8a65a0, under: 0x6d4d86, belly: 0xf4dfc0, scaleDark: 0x4b3560, scale: 0x74528e, foot: 0x5f3943, cream: 0xfff3c0, ink: 0x1d1830,
  tuft: [0x8b78d8, 0xc94f86, 0xe27fa6, 0xf58fbd, 0xffc4dc],
} as const;
/** The models are made in small units, and the imp is about 1 tile tall. */
const UNIT = 0.0275;
const TAU = Math.PI * 2;
const ball = (wide = 14, high = 10) => new THREE.SphereGeometry(1, wide, high);
/** A flat, pointed leaf that is closed on all sides, so that it gets a line all round. It points along +y from 0. */
const spike = () => new THREE.SphereGeometry(1, 6, 6).translate(0, 1, 0).scale(1, 0.5, 1);

function shapes() {
  const torso = new Parts()
    .add(ball(20, 16), C.body, place(0, 12.5, 0, [0, 0, 0], [10.4, 10.2, 9.4]))
    .add(ball(), C.under, place(0, 9.8, -0.4, [0, 0, 0], [9.9, 8, 8.9]))
    .add(ball(), C.belly, place(0, 10, 3.7, [0, 0, 0], [6.6, 6.4, 6.6]));
  for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) {
    const a = (i + row * 0.5) / 9 * TAU;
    if (Math.cos(a) > 0.45) continue; // not over the face
    torso.add(spike(), row ? C.scale : C.scaleDark, place(Math.sin(a) * (8.6 - row * 1.6), 17 + row * 2.4, Math.cos(a) * (7.8 - row * 1.4), [2.35, a, 0], [2.9, 9, 0.9]));
  }
  torso.add(ball(), C.scaleDark, place(0, 20, -1.6, [0, 0, 0], [6.8, 3, 6]));

  const eyes = new Parts(), ouch = new Parts();
  for (const s of [-1, 1]) {
    eyes.add(ball(), C.cream, place(s * 4, 15, 7.4, [0, 0, 0], [3.7, 4.1, 2.5]))
      .add(ball(10, 8), C.ink, place(s * 3.5, 14.7, 9.3, [0, 0, 0], [1.9, 2.6, 1]))
      .add(ball(8, 6), 0xffffff, place(s * 3.5 - 0.6, 15.8, 10.2, [0, 0, 0], [0.75, 0.85, 0.4]))
      .add(ball(10, 6), C.scaleDark, place(s * 4.3, 18.4, 8.8, [0, 0, s * 0.45], [4.4, 1.3, 1.7]));
    for (const q of [-1, 1]) ouch.add(new THREE.CapsuleGeometry(0.9, 4.2, 3, 6), C.ink, place(s * 3.9, 14.8 + q * 1.35, 9.6, [0, 0, Math.PI / 2 + s * q * 0.62]));
  }
  const mouth = new Parts().add(ball(), C.ink, place(0, 8.9, 9.5, [0, 0, 0], [3.9, 1.7, 1]));
  for (const s of [-1, 1]) mouth.add(new THREE.ConeGeometry(0.95, 2.3, 5), C.cream, place(s * 2.1, 9.3, 10.4, [Math.PI, 0, 0]));

  const tuft = new Parts();
  C.tuft.forEach((color, k) => {
    const count = [12, 11, 9, 7, 3][k]!, up = [0.2, 0.48, 0.78, 1.08, 1.4][k]!, long = [11, 13.5, 15, 16, 16][k]!;
    for (let i = 0; i < count; i++) {
      const a = (i + k * 0.5) / count * TAU, short = Math.cos(a) > 0.4 && k < 2 ? 0.62 : 1;
      tuft.add(spike(), color, place(Math.sin(a) * (4 - k * 0.8), k * 0.5, Math.cos(a) * (4 - k * 0.8), [Math.PI / 2 - up, a, 0], [1.75, long * short * (0.92 + (i * 7 % 5) * 0.04), 1]));
    }
  });
  const foot = new Parts().add(ball(10, 7), C.foot, place(0, 1.7, 1.4, [0, 0, 0], [3.1, 2, 4.4]));
  const arm = (s: number) => {
    const parts = new Parts().add(new THREE.CapsuleGeometry(1.4, 6, 3, 7), C.scaleDark, place(s * 3.6, 0, 0, [0, 0, Math.PI / 2]));
    for (const q of [-0.65, 0, 0.65]) parts.add(spike(), C.scale, place(s * 6.4, 0, 0, [Math.PI / 2, s * Math.PI / 2 + q, 0], [1.3, 5.6, 0.8]));
    return parts;
  };
  return { torso: torso.shape(), eyes: eyes.shape(), ouch: ouch.shape(), mouth: mouth.shape(), tuft: tuft.shape(), foot: foot.shape(), left: arm(1).shape(), right: arm(-1).shape() };
}
let made: ReturnType<typeof shapes> | null = null;

const clamp = (v: number) => Math.max(0, Math.min(1, v)), smooth = (t: number) => t * t * (3 - 2 * t), out3 = (t: number) => 1 - (1 - t) ** 3;

export class ImpFigure {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hair = new THREE.Group();
  private readonly paint: Ink = ink();
  private readonly eyes; private readonly ouch; private readonly feet; private readonly arms;
  private stride = 0;

  constructor() {
    const s = made ??= shapes(), add = (shape: THREE.BufferGeometry, to: THREE.Object3D) => { const m = inked(shape, this.paint); to.add(m); return m; };
    this.group.add(this.body);
    add(s.torso, this.body); add(s.mouth, this.body);
    this.eyes = add(s.eyes, this.body); this.ouch = add(s.ouch, this.body);
    this.hair.position.set(0, 21.8, -2.4); this.body.add(this.hair); add(s.tuft, this.hair);
    this.feet = [add(s.foot, this.group), add(s.foot, this.group)];
    this.arms = [add(s.left, this.body), add(s.right, this.body)];
    this.arms.forEach((a, i) => a.position.set(i ? -8.6 : 8.6, 12.5, 1));
    this.body.rotation.order = 'YXZ';
    this.group.scale.setScalar(UNIT);
  }
  dispose() { this.paint.paint.dispose(); this.paint.line.dispose(); }

  /** The poses follow the prototype, state by state. Heights are in the model's units. */
  pose(imp: SeenImp, now: number, seconds: number) {
    const time = now / 1000 + imp.id * 1.7, t = imp.t / 1000, sinceHit = (now - imp.hitAt) / 1000, sp = Math.min(1, imp.speed / IMP.speed);
    // Your own punch shows at once, and the server's answer follows.
    const state = sinceHit < 0.25 && imp.state !== 'dead' && !(imp.mad && imp.state !== 'hurt') ? 'hurt' : imp.state;
    let tall = 1, y = 0, pitch = 0, roll = 0, turn = 0, flare = 0, arms = 0, armX = 0, hot = 0, spin = 0, walk = 0;
    this.stride += imp.speed * seconds * 3.6;
    switch (state) {
      case 'idle': case 'chase': {
        const run = state === 'chase' ? 1 : 0.6, up = Math.abs(Math.sin(this.stride));
        walk = sp;
        y = up * 4.5 * sp * run; tall = 1 + (up - 0.5) * 0.12 * sp + (1 - sp) * Math.sin(time * 2.4) * 0.025;
        pitch = 0.16 * sp * run; roll = Math.sin(this.stride) * 0.1 * sp; turn = (1 - sp) * Math.sin(time * 0.9) * 0.3; arms = 0.35 * run; armX = Math.sin(this.stride) * 0.5 * sp;
        break;
      }
      case 'notice': { const q = clamp(imp.t / IMP.notice); y = Math.sin(Math.min(1, q * 1.7) * Math.PI) * 9; flare = out3(Math.min(1, q * 2.5)) * (1 - q * 0.6); arms = 1 - q; tall = q > 0.6 ? 1 - Math.sin((q - 0.6) / 0.4 * Math.PI) * 0.14 : 1.08; break; }
      case 'wind': {
        const q = clamp(imp.t / IMP.wind), e = out3(Math.min(1, q * 1.6)), last = imp.t > IMP.wind - IMP.lock;
        tall = 1 - 0.3 * e; pitch = -0.3 * e; roll = Math.sin(time * 48) * 0.035 * q; flare = e * 1.1 + (last ? 0.4 : 0); arms = e;
        hot = last ? 0.5 : (imp.mad ? 0.36 : 0.2) * e * (0.5 + 0.5 * Math.sin(t * 24));
        break;
      }
      case 'pounce': { const q = clamp(imp.t / IMP.pounce); y = Math.sin(q * Math.PI) * 13; tall = 1.1; pitch = 0.75 - 0.4 * q; arms = 1.3; armX = -1.1; flare = -0.35; hot = 0.2; break; }
      case 'tired': { const q = clamp(imp.t / IMP.tired); tall = 1 - 0.26 * Math.exp(-t * 7) + Math.sin(time * 11) * 0.03; roll = Math.sin(t * 9) * 0.12 * (1 - q); turn = Math.sin(t * 7) * 0.25 * (1 - q); flare = -0.3 * (1 - q); arms = -0.3; break; }
      case 'hurt': { const q = clamp(Math.min(imp.state === 'hurt' ? imp.t / IMP.hurt : 0, sinceHit / 0.5) || sinceHit / 0.5), e = 1 - smooth(q); y = Math.sin(Math.min(1, q * 1.5) * Math.PI) * 5; pitch = -0.5 * e; arms = 1.2 * e; flare = 0.5 * e; break; }
      case 'dead': { const q = clamp(imp.t / 220); y = Math.sin(q * 1.6) * 14; pitch = -0.9 * q; spin = q * 5; tall = 1 + q * 0.15; arms = 1.4; flare = 0.8; break; }
      case 'sprout': { const q = clamp(imp.t / IMP.sprout), u = (q - 0.45) / 0.55 - 1, e = q < 0.45 ? 0.32 * out3(q / 0.45) : 0.32 + 0.68 * (1 + 2.4 * u ** 3 + 1.4 * u ** 2); y = -30 * (1 - e); roll = q < 0.55 ? Math.sin(time * 40) * 0.05 : 0; flare = q < 0.5 ? -0.35 : 0.3 * (1 - q); arms = 1 - q; break; }
    }
    // A hit squashes it for a moment, and nudges it before the server's push arrives.
    const squash = sinceHit < 0.35 ? -0.28 * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 26) : 0, nudge = 0.16 * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    tall *= 1 + squash;
    const wide = 1 / Math.sqrt(Math.max(0.4, tall));
    this.group.visible = !(imp.state === 'dead' && imp.t > 220);
    this.group.position.set(imp.x + Math.sin(imp.hitDir) * nudge, 0, imp.z + Math.cos(imp.hitDir) * nudge);
    this.group.rotation.y = imp.facing + spin;
    this.body.position.y = y; this.body.scale.set(wide, tall, wide); this.body.rotation.set(pitch - 0.2, turn, roll);
    this.hair.scale.set(1 + flare * 0.34, 1 + Math.abs(flare) * 0.14, 1 + flare * 0.34); this.hair.rotation.x = -pitch * 0.6 - 0.1;
    this.arms[0]!.rotation.set(0, armX, arms * 0.9 - 0.35); this.arms[1]!.rotation.set(0, armX, -arms * 0.9 + 0.35);
    const w = Math.sin(this.stride) * walk, air = y > 1 ? y * 0.8 : 0, under = state === 'sprout' ? y : 0;
    this.feet[0]!.position.set(4.4, Math.max(0, w) * 3 + air + under, w * 5); this.feet[1]!.position.set(-4.4, Math.max(0, -w) * 3 + air + under, -w * 5);
    const sore = state === 'hurt' || state === 'dead';
    this.ouch.visible = sore; this.eyes.visible = !sore;
    const blink = 1.2 - sinceHit * 13;
    if (blink > hot) this.paint.flash.set(1, 0.9, 0.62, Math.min(1, blink)); else this.paint.flash.set(0.87, 0.12, 0.07, hot);
  }
}

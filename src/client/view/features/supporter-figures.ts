// How the three supporters look and move: the Drizzlepot, a pitcher plant full of water, the Sipcap, a mushroom that drinks through threads, and the Coddlehen,
// a plump snow hen in a scarf. What they do to others is in tending.ts.
import * as THREE from 'three';
import { DRIZZLEPOT } from '../../../rules/features/kinds/drizzlepot';
import { CODDLEHEN } from '../../../rules/features/kinds/coddlehen';
import { SHY, SHY_KIND } from '../../../rules/features/kinds/shy';
import { SIPCAP } from '../../../rules/features/kinds/sipcap';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, spot, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, lathe, O, onFace, past, TAU, type Mood, type P } from './beast';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { whiteAt } from './reacts';

type Look = 'calm' | 'cross' | 'ouch';
type Faces = Readonly<Record<Look, THREE.BufferGeometry>>;
const LOOKS = ['calm', 'cross', 'ouch'] as const;
const facesOf = (egg: Egg, numbers: Parameters<typeof faceOn>[2], mouth: readonly [y: number, w: number], more: (mood: Look) => THREE.BufferGeometry[] = () => []): Faces =>
  Object.fromEntries(LOOKS.map(m => [m, join([...faceOn(egg, m as Mood, numbers), ...(mouth[1] ? onFace(egg, m === 'calm' ? 'smile' : m === 'ouch' ? 'oh' : 'frown', ...mouth) : []), ...more(m)])])) as unknown as Faces;
/** A leaf that is thick enough for a line all round, along +y. */
const blade = () => petal(8, 7);

/** What every pose sets, for whatever moves alike in all three. */
interface Pose { pitch: number; roll: number; tall: number; y: number; look: number; mood: Look; hot: number; size: number; arms: number; walk: number }
abstract class Supporter extends Beast {
  protected readonly all = this.joint(this.group);
  protected readonly body = this.joint(this.all);
  private readonly faces: { readonly [L in Look]: THREE.Group };
  private readonly feet: THREE.Group[];
  protected stride = 0;
  protected constructor(faces: Faces, face: THREE.Object3D | null, foot: THREE.BufferGeometry, private readonly apart: number, private readonly scale: number) {
    super();
    this.faces = Object.fromEntries(LOOKS.map(m => [m, this.add(faces[m], face ?? this.body)])) as { [L in Look]: THREE.Group };
    this.feet = [1, -1].map(s => this.add(foot, this.all, [s * apart, 0, 0.04]));
  }
  protected facesTo(on: THREE.Object3D, at: P = O) { for (const f of Object.values(this.faces)) { on.add(f); f.position.set(...at); } }
  /** Its own part of the pose, after what all three do. */
  protected abstract own(imp: SeenImp, p: Pose, time: number, seconds: number): void;
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsOf(imp.kind), sp = clamp(imp.speed / 2.6);
    const p: Pose = { pitch: 0, roll: 0, tall: 1 + Math.sin(time * 2.3) * 0.02, y: 0, look: 0, mood: 'calm', hot: 0, size: 1, arms: 0.1, walk: 0 };
    this.stride += imp.speed * seconds * 3.8;
    switch (state) {
      case 'idle': case 'chase': { const up = Math.abs(Math.sin(this.stride)); p.walk = sp; p.y = up * 0.1 * sp; p.tall += (up - 0.5) * 0.1 * sp; p.roll = Math.sin(this.stride) * 0.12 * sp; p.pitch = 0.1 * sp; p.look = (1 - sp) * Math.sin(time * 0.8) * 0.25; p.arms = 0.1 + 0.4 * sp; if (state === 'chase') p.mood = 'cross'; break; }
      case 'scoot': { const q = clamp(t / SHY.takes); p.y = hump(q) * 0.75; p.tall = 1.12 - 0.2 * (1 - hump(q)); p.pitch = 0.4 - 0.5 * q; p.arms = 1.2; p.mood = 'cross'; break; }
      case 'tired': p.tall = 0.94 + Math.sin(time * 9) * 0.035; p.pitch = 0.12; p.arms = -0.15; p.look = Math.sin(time * 2) * 0.12; break;
      case 'stunned': p.roll = Math.sin(time * 5) * 0.2; p.pitch = Math.cos(time * 5) * 0.12; p.tall = 0.92; p.mood = 'ouch'; p.arms = 0.5; break;
      case 'hurt': { const q = 1 - smooth(clamp(t / SHY_KIND.hurt)); p.pitch = -0.45 * q * reacts.bend; p.y = 0.12 * hump(t / 300) * reacts.bend; p.mood = 'ouch'; p.arms = 1 * q; break; }
      case 'dead': { const q = clamp(t / 420); p.y = hump(q) * 0.4 * reacts.fling; p.roll = 1.2 * out3(q); p.size = 1 - smooth(clamp((t - 380) / 300)); p.mood = 'ouch'; p.arms = 1.3; break; }
      case 'sprout': p.size = past(clamp(t / SHY_KIND.sprout)); break;
    }
    this.own(imp, p, time, seconds);
    const hit = sinceHit < 0.4 && state !== 'dead' ? Math.exp(-sinceHit * 9) : 0;
    if (hit) { p.tall *= 1 - 0.16 * reacts.squash * hit * Math.cos(sinceHit * 26); if (sinceHit < 0.25) p.mood = 'ouch'; }
    this.group.visible = p.size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(this.scale * Math.max(0.01, p.size));
    const wide = 1 / Math.sqrt(Math.max(0.5, p.tall));
    this.body.position.y = p.y; this.body.scale.set(wide, p.tall, wide); this.body.rotation.set(p.pitch, p.look, p.roll);
    this.feet.forEach((f, i) => { const w = Math.sin(this.stride) * p.walk * (i ? -1 : 1); f.position.set((i ? -1 : 1) * this.apart, Math.max(0, w) * 0.09 + p.y * 0.8, 0.04 + w * 0.13); });
    for (const m of LOOKS) this.faces[m].visible = m === p.mood;
    this.light(whiteAt(imp.kind, sinceHit), p.hot);
  }
}

// The Drizzlepot.
const PITCHER = { green: 0x7fb24f, deep: 0x4f8a45, lip: 0xd9527a, lipPale: 0xf2a0b0, lid: 0x94c45a, water: 0x6fd0e0, shine: 0xdff8fa, root: 0x6b7a3a, vein: 0xc2607a } as const;
const POT: Egg = { at: [0, 0.42, 0], size: [0.4, 0.42, 0.38] }, MOUTH = 0.92;
function pot() {
  const body = new Model();
  // Round below, a narrow neck, and wide again at the lip.
  body.add(lathe([[0.02, 0.08], [0.2, 0.1], [0.34, 0.2], [0.4, 0.38], [0.37, 0.56], [0.27, 0.72], [0.235, 0.8], [0.27, 0.88], [0.3, MOUTH], [0.24, MOUTH - 0.02], [0.2, 0.8]], 30), PITCHER.green); even(body.parts[0]!, 0.45);
  body.add(new THREE.TorusGeometry(0.285, 0.062, 10, 30), PITCHER.lip, [0, MOUTH, 0], [Math.PI / 2, 0, 0]);
  // Pale ridges on the lip.
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; body.mark(ball(6, 5), PITCHER.lipPale, [Math.sin(a) * 0.3, MOUTH + 0.045, Math.cos(a) * 0.3], [0, a, 0], [0.018, 0.022, 0.05]); }
  // Two wings run down its front, as on a real one, with the face between them.
  for (const s of [-1, 1]) body.add(tube([[s * 0.24, 0.8, 0.16], [s * 0.35, 0.6, 0.22], [s * 0.37, 0.4, 0.2], [s * 0.27, 0.18, 0.18]], t => 0.03 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.008, 14, 7), PITCHER.deep);
  for (const [a, y] of [[2.2, 0.5], [2.9, 0.62], [3.6, 0.42], [4.2, 0.56], [3.1, 0.34], [1.8, 0.3], [4.6, 0.3]] as const) { const r = 0.385 - Math.abs(y - 0.4) * 0.16; body.spot(PITCHER.vein, [Math.sin(a) * r, y, Math.cos(a) * r * 0.98], [0.035, 0.05, 0.035]); }
  const water = new Model(); water.mark(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 24), PITCHER.water); water.mark(ball(10, 6), PITCHER.shine, [-0.08, 0.012, -0.06], [0, 0.6, 0], [0.075, 0.008, 0.026]);
  // The lid stands up behind the mouth like a hood.
  const lid = new Model(); lid.add(tube([[0, 0, 0], [0, 0.12, -0.05], [0, 0.22, -0.02]], () => 0.035, 8, 7), PITCHER.deep); lid.add(blade(), PITCHER.lid, [0, 0.14, -0.04], [0.55, 0, 0], [0.27, 0.42, 0.05]); lid.add(blade(), PITCHER.lip, [0, 0.18, 0.012], [0.55, 0, 0], [0.05, 0.31, 0.03]);
  const arm = (s: number) => { const m = new Model(); m.add(blade(), PITCHER.lid, O, [0.2, 0, -s * 1.45], [0.105, 0.36, 0.035]); m.add(blade(), PITCHER.deep, [0, 0, 0.03], [0.2, 0, -s * 1.45], [0.018, 0.28, 0.018]); return join(m.parts); };
  const foot = new Model(); foot.add(ball(12, 8), PITCHER.root, [0, 0.055, 0.03], O, [0.105, 0.065, 0.14]);
  return { body: join(body.parts), water: join(water.parts), lid: join(lid.parts), arms: [1, -1].map(arm), foot: join(foot.parts), faces: facesOf(POT, { apart: 0.145, eyes: 0.06, w: 0.066, h: 0.08, brow: PITCHER.deep, blush: 0xe88a8a, cheek: [0.235, -0.03, 0.05] }, [-0.075, 0.042]) };
}
let pots: ReturnType<typeof pot> | null = null;
export class DrizzlepotFigure extends Supporter {
  private readonly lid; private readonly water; private readonly arms;
  constructor() {
    const s = pots ??= pot(); super(s.faces, null, s.foot, 0.15, 1.12);
    this.add(s.body, this.body); this.water = this.add(s.water, this.body, [0, 0.84, 0]); this.lid = this.add(s.lid, this.body, [0, MOUTH, -0.27]);
    this.arms = s.arms.map((a, i) => this.add(a, this.body, [i ? -0.36 : 0.36, 0.5, 0.04]));
  }
  get spots(): Spots[] { const { flash, body } = this; return [{ flash, head: { on: body, at: [0, MOUTH + 0.03, 0], wide: 0.34 }, brow: { on: body, at: [0.15, 0.6, 0.35], turn: 0.4 }, neck: { on: body, at: [0, 0.76, 0], wide: 0.27 }, back: { on: body, at: [0, 0.5, -0.34], wide: 0.26 }, hands: this.arms.map((on, i) => ({ on, at: [i ? -0.33 : 0.33, 0.04, 0.05], way: [i ? -1 : 1, 0, 0.4] })) }]; }
  get core(): Core { return { on: this.body, at: [0, 0.45, 0], wide: 0.38 }; }
  protected own({ state, t }: SeenImp, p: Pose, time: number) {
    let lid = 0.1 + Math.sin(time * 1.7) * 0.05 + p.walk * Math.sin(this.stride * 2) * 0.15, level = 0;
    // It leans back and fills to the brim, then tips over with the whole body, and pours.
    if (state === 'swell') { const q = clamp(t / DRIZZLEPOT.swells), back = out3(clamp(q * 1.6)), on = smooth(clamp((q - 0.72) / 0.28)); p.pitch = -0.38 * back + 1.1 * on; p.tall = 1 + 0.14 * back - 0.08 * on; p.arms = 1.1 * back; p.roll = Math.sin(t * 0.03) * 0.04 * back; p.mood = 'cross'; p.hot = q > 0.72 ? 0.25 : 0; lid = -0.7 * back; level = 0.05 * back; }
    if (state === 'toot') { const e = smooth(clamp((t - DRIZZLEPOT.pours + 260) / 260)); p.pitch = 0.72 * (1 - e); p.tall = 1 + Math.sin(t * 0.022) * 0.05; p.arms = 0.9 * (1 - e); p.mood = 'cross'; lid = -0.85 * (1 - e); }
    this.lid.rotation.x = lid; this.water.position.y = 0.84 + level;
    this.arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * p.arms; });
  }
}

// The Sipcap.
const SIP = { cap: 0x9c3f72, rim: 0xc45c8c, gill: 0xf4c3b4, spot: 0xf9dcc8, stem: 0xf0dcc4, thread: 0xf07a92, foot: 0xc89a86 } as const;
const STEM: Egg = { at: [0, 0.4, 0], size: [0.34, 0.4, 0.32] };
/** It wears its cap far back on its head, or the camera would never see its face. */
const BACK = -0.5;
function sip() {
  const body = new Model();
  body.add(lathe([[0.02, 0.05], [0.24, 0.07], [0.33, 0.22], [0.34, 0.42], [0.29, 0.62], [0.2, 0.76], [0.16, 0.86]], 26), SIP.stem); even(body.parts[0]!, 0.6);
  // A frilly collar under the cap.
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; body.add(blade(), SIP.gill, [Math.sin(a) * 0.17, 0.79, Math.cos(a) * 0.17 - 0.05], [2.0, a, 0], [0.06, 0.12, 0.022]); }
  // A wide cap that hangs down at its rim, with a hollow in the middle, which it drinks into.
  const cap = new Model();
  cap.add(lathe([[0.02, 0.16], [0.1, 0.17], [0.17, 0.26], [0.27, 0.26], [0.42, 0.17], [0.54, 0.03], [0.575, -0.09], [0.545, -0.12], [0.5, -0.07], [0.3, 0.0], [0.1, 0.02]], 34), SIP.cap); even(cap.parts[0]!, 0.3);
  cap.add(new THREE.TorusGeometry(0.562, 0.03, 8, 34), SIP.rim, [0, -0.095, 0], [Math.PI / 2, 0, 0]);
  cap.add(lathe([[0.5, -0.065], [0.3, 0.005], [0.12, 0.012]], 30), SIP.gill);
  for (const [a, r, s] of [[0.3, 0.42, 0.07], [1.35, 0.47, 0.052], [2.3, 0.39, 0.066], [3.35, 0.46, 0.058], [4.3, 0.4, 0.075], [5.3, 0.48, 0.05]] as const) { const y = 0.17 - (r - 0.42) * 1.15; cap.add(ball(10, 7), SIP.spot, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], [s, s * 0.42, s]); }
  // What it has drunk stands in the hollow.
  const cup = new Model(); cup.mark(ball(18, 8), SIP.thread, O, O, [0.15, 0.05, 0.15]); cup.mark(ball(8, 6), 0xffd9dc, [-0.05, 0.04, 0.03], O, [0.04, 0.016, 0.025]);
  // Threads for arms, which curl up at their ends.
  const arm = (s: number) => { const m = new Model(); m.add(tube([[0, 0, 0], [s * 0.13, -0.05, 0.05], [s * 0.24, -0.02, 0.1], [s * 0.29, 0.07, 0.13], [s * 0.23, 0.12, 0.13], [s * 0.19, 0.07, 0.13]], t => 0.036 * (1 - 0.6 * t), 18, 7), SIP.thread); return join(m.parts); };
  const foot = new Model(); foot.add(ball(12, 8), SIP.foot, [0, 0.05, 0.03], O, [0.1, 0.06, 0.13]);
  return { body: join(body.parts), cap: join(cap.parts), cup: join(cup.parts), arms: [1, -1].map(arm), foot: join(foot.parts), faces: facesOf(STEM, { apart: 0.135, eyes: 0.09, w: 0.07, h: 0.085, brow: SIP.cap, blush: 0xf09a9a, cheek: [0.215, -0.01, 0.052] }, [-0.045, 0.04]) };
}
let sips: ReturnType<typeof sip> | null = null;
export class SipcapFigure extends Supporter {
  private readonly cap; private readonly cup; private readonly arms; private full = 0;
  constructor() {
    const s = sips ??= sip(); super(s.faces, null, s.foot, 0.14, 1.1);
    this.add(s.body, this.body); this.cap = this.add(s.cap, this.body, [0, 0.86, -0.12]); this.cup = this.add(s.cup, this.cap, [0, 0.18, 0]);
    this.arms = s.arms.map((a, i) => this.add(a, this.body, [i ? -0.3 : 0.3, 0.38, 0.06]));
  }
  get spots(): Spots[] { const { flash, body, cap } = this; return [{ flash, head: { on: cap, at: [0, 0.25, 0], wide: 0.25 }, brow: { on: body, at: [0.135, 0.6, 0.29], turn: 0.4 }, neck: { on: body, at: [0, 0.72, -0.02], wide: 0.24 }, back: { on: cap, at: [0, 0.12, -0.45], wide: 0.24 }, hands: this.arms.map((on, i) => ({ on, at: [i ? -0.28 : 0.28, 0.1, 0.13], way: [i ? -1 : 1, 0.3, 0.6] })) }]; }
  get core(): Core { return { on: this.body, at: [0, 0.4, 0], wide: 0.32 }; }
  protected own({ state, t }: SeenImp, p: Pose, time: number, seconds: number) {
    let droop = 0, open = 1;
    // It pushes its threads into the ground, trembling, and stands wide while it drinks: every gulp runs up its body.
    if (state === 'swell') { const e = out3(clamp(t / 260)); p.tall = 1 - 0.2 * e + Math.sin(t * 0.05) * 0.02; p.pitch = 0.2 * e; p.arms = -1.05 * e; p.mood = 'cross'; droop = 0.14 * e; open = 1 + 0.08 * e; p.hot = t > SIPCAP.swells - 250 ? 0.25 : 0; }
    if (state === 'toot') { const gulp = hump((t % 500) / 330); p.tall = 0.93 + 0.13 * gulp; p.arms = -0.95; p.pitch = -0.08 * gulp; p.mood = 'cross'; open = 1 + 0.12 * gulp; droop = -0.1 * gulp; }
    this.full += ((state === 'toot' ? 1 : 0) - this.full) * Math.min(1, seconds * (state === 'toot' ? 1.2 : 0.7));
    this.cup.position.y = 0.15 + 0.09 * this.full; this.cup.scale.setScalar(0.6 + 0.5 * this.full);
    this.cap.rotation.set(BACK + droop + Math.sin(time * 2.3) * 0.02, 0, Math.sin(this.stride) * 0.08 * p.walk); this.cap.scale.set(open * 0.88, (2 - open) * 0.88, open * 0.88);
    this.arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * p.arms; });
  }
}

// The Coddlehen.
const HEN = { down: 0xf1f4f7, shade: 0xc3d3e6, tip: 0x7fa3cc, beak: 0xf0a03c, comb: 0xe4574c, scarf: 0x2f8f8a, scarfPale: 0xf6e2b8, leg: 0xe08a34 } as const;
const HEAD: Egg = { at: O, size: [0.235, 0.225, 0.225] };
function hen() {
  const body = new Model();
  // One big ball of feathers, pointed at the back.
  body.add(ball(30, 22), HEN.down, [0, 0.42, 0], O, [0.45, 0.39, 0.47]); even(body.parts[0]!, 0.4);
  // Rows of feathers over its breast and around its skirt.
  for (let row = 0; row < 2; row++) for (let i = 0; i < 13; i++) { const a = (i + row * 0.5) / 13 * TAU, r = row ? 0.43 : 0.37; body.add(blade(), row ? HEN.down : HEN.shade, [Math.sin(a) * r * 0.9, row ? 0.33 : 0.23, Math.cos(a) * r * 0.93], [2.72, a, 0], [0.1, 0.19, 0.03]); }
  const tail = new Model(); for (const [k, turn] of [[0, 0], [1, 0.42], [2, -0.42], [3, 0.8], [4, -0.8]] as const) tail.add(blade(), k % 2 ? HEN.shade : k ? HEN.tip : HEN.down, [0, 0, 0], [-0.75, 0, turn], [0.085, 0.36 - Math.abs(turn) * 0.1, 0.035]);
  const wing = (s: number) => { const m = new Model(); m.add(ball(18, 12), HEN.shade, [s * 0.03, -0.12, -0.03], [0.25, 0, 0], [0.075, 0.19, 0.25]); for (const i of [0, 1, 2]) m.add(blade(), i === 1 ? HEN.shade : HEN.tip, [s * 0.05, -0.18 + i * 0.02, -0.14 - i * 0.02], [-1.9 - i * 0.28, 0, 0], [0.045, 0.22, 0.05]); return join(m.parts); };
  const head = new Model(); head.add(ball(26, 18), HEN.down, O, O, HEAD.size); even(head.parts[0]!, 0.7);
  for (const [z, y, s] of [[0.1, 0.225, 0.062], [0, 0.265, 0.08], [-0.1, 0.235, 0.062]] as const) head.add(ball(10, 8), HEN.comb, [0, y, z], O, [s * 0.55, s, s]);
  head.add(new THREE.ConeGeometry(0.062, 0.14, 12), HEN.beak, [0, -0.035, 0.265], [Math.PI / 2 + 0.12, 0, 0]); for (const s of [-1, 1]) head.add(ball(8, 6), HEN.comb, [s * 0.022, -0.125, 0.215], O, [0.026, 0.045, 0.024]);
  const scarf = new Model(); for (const [y, r] of [[0, 0.225], [0.062, 0.21]] as const) scarf.add(new THREE.TorusGeometry(r, 0.055, 9, 26), HEN.scarf, [0, y, 0], [Math.PI / 2 + (y ? 0.08 : -0.05), 0, 0]);
  for (const a of [0.5, 1.7, 2.9, 4.1, 5.4]) scarf.mark(ball(8, 6), HEN.scarfPale, [Math.sin(a) * 0.255, 0.03, Math.cos(a) * 0.255], [0, a, 0], [0.024, 0.075, 0.026]);
  scarf.add(blade(), HEN.scarf, [0.16, 0.0, 0.2], [2.75, 0.5, 0.15], [0.06, 0.27, 0.028]); scarf.mark(ball(8, 6), HEN.scarfPale, [0.215, -0.2, 0.31], [0.4, 0.5, 0.1], [0.055, 0.02, 0.026]);
  const foot = new Model(); foot.add(new THREE.CylinderGeometry(0.022, 0.026, 0.12, 7), HEN.leg, [0, 0.09, 0]); for (const a of [-0.5, 0, 0.5]) foot.add(ball(8, 6), HEN.leg, [Math.sin(a) * 0.07, 0.025, Math.cos(a) * 0.07], [0, a, 0], [0.024, 0.022, 0.075]);
  const snow = new Model(); snow.add(ball(14, 10), 0xffffff, O, O, 0.14);
  return { body: join(body.parts), tail: join(tail.parts), wings: [1, -1].map(wing), head: join(head.parts), scarf: join(scarf.parts), foot: join(foot.parts), snow: join(snow.parts),
    faces: facesOf(HEAD, { apart: 0.115, eyes: 0.05, w: 0.052, h: 0.062, brow: HEN.tip, blush: 0xf2a6a6, cheek: [0.16, -0.035, 0.042] }, [0, 0], m => (m === 'ouch' ? [spot(0x5a1f48, [0, -0.1, 0.215], [0.03, 0.02, 0.012])] : [])) };
}
let hens: ReturnType<typeof hen> | null = null;
/** A snowball for tending.ts, 1 wide to each side. */
export const snowShape = () => { const m = new Model(); m.add(ball(14, 10), 0xffffff); return join(m.parts); };
export class CoddlehenFigure extends Supporter {
  private readonly head; private readonly tail; private readonly wings; private readonly scarf; private readonly snow;
  constructor() {
    const s = hens ??= hen(); super(s.faces, null, s.foot, 0.15, 1.12);
    this.add(s.body, this.body); this.tail = this.add(s.tail, this.body, [0, 0.52, -0.38]); this.scarf = this.add(s.scarf, this.body, [0, 0.72, 0.12]);
    this.head = this.joint(this.body, [0, 0.95, 0.16]); this.add(s.head, this.head); this.facesTo(this.head);
    this.wings = s.wings.map((w, i) => this.add(w, this.body, [i ? -0.42 : 0.42, 0.58, 0.02]));
    this.snow = this.add(s.snow, this.body, [0, 1.42, 0.1]); this.snow.visible = false;
  }
  get spots(): Spots[] { const { flash, body, head } = this; return [{ flash, head: { on: head, at: [0, 0.17, -0.02], wide: 0.17 }, brow: { on: head, at: [0.115, 0.13, 0.19], turn: 0.5 }, neck: { on: body, at: [0, 0.69, 0.1], wide: 0.29 }, back: { on: body, at: [0, 0.68, -0.26], wide: 0.3 }, hands: this.wings.map((on, i) => ({ on, at: [i ? -0.05 : 0.05, -0.28, 0.05], way: [i ? -0.3 : 0.3, -0.8, 0.4] })) }]; }
  get core(): Core { return { on: this.body, at: [0, 0.45, 0], wide: 0.42 }; }
  protected own({ state, t }: SeenImp, p: Pose, time: number) {
    let nod = Math.sin(time * 2.3) * 0.03 + Math.sin(this.stride * 2) * 0.16 * p.walk, wag = Math.sin(time * 3) * 0.06, flap = p.arms, held = 0;
    // She puffs herself up to twice her size and spreads her wings, as over a nest.
    if (state === 'swell') { const e = out3(clamp(t / 300)), last = clamp((t - CODDLEHEN.swells + 160) / 160); p.tall = 1 + 0.1 * e; p.y = 0.06 * e; flap = 1.75 * e + Math.sin(t * 0.045) * 0.28 * e - 0.9 * last; nod = -0.3 * e + 0.5 * last; p.mood = 'cross'; wag = 0.35 * e; p.roll = Math.sin(t * 0.045) * 0.05; }
    // Both wings hold a snowball over her head, and throw it.
    if (state === 'wind') { const e = out3(clamp(t / 320)); flap = 2.5 * e; held = e; p.pitch = -0.2 * e; p.tall = 1 + 0.06 * e; p.mood = 'cross'; p.hot = t > CODDLEHEN.wind - 200 ? 0.25 : 0; nod = -0.12 * e; }
    if (state === 'snap') { const e = out3(clamp(t / 130)); flap = 2.5 - 2 * e; p.pitch = mix(-0.2, 0.4, e) * (1 - smooth(clamp((t - 160) / 100))); p.mood = 'cross'; nod = 0.2; }
    this.head.rotation.set(nod, 0, 0); this.tail.rotation.set(wag, Math.sin(time * 4.2) * 0.12, 0); this.scarf.rotation.z = -p.roll * 0.5;
    this.wings.forEach((w, i) => { w.rotation.set(0, 0, (i ? -1 : 1) * Math.max(-0.05, flap)); });
    this.snow.visible = held > 0; this.snow.scale.setScalar(Math.max(0.001, held));
  }
}

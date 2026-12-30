// How the Huffball looks: a round puffball that sits in the purple rays of an earthstar, with stubby feet and a hole on top where its air comes out.
// Each size is drawn rounder and tighter than the one before, and cracks of light show in its skin before it bursts.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { burstAt, HUFF, HUFFBALL, landsAt, leapOf, sizeOf } from '../../../rules/features/kinds/huffball';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, lathe, O, onFace, part, past, put, TAU, type P } from './beast';
import type { Strip } from './figures';
import { whiteAt } from './reacts';

const SKIN = 0xe3c08e, WART = 0xc99a68, PALE = 0xfbeccb, RAY = 0x9a6fb0, INNER = 0xd3b0dc, FOOT = 0xf0dcb8, BROW = 0xa8754a, BLUSH = 0xe88f7a, GLOW = 0xffc45a;
const BODY: Egg = { at: [0, 0.4, 0], size: [0.42, 0.38, 0.4] };
type Look = 'calm' | 'cross' | 'ouch' | 'full';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch', 'full'];
const onSkin = (a: number, up: number, out = 1): P => { const c = Math.cos(up), [w, h, d] = BODY.size; return [Math.sin(a) * c * w * out, BODY.at[1] + Math.sin(up) * h * out, Math.cos(a) * c * d * out]; };

function shapes() {
  const body = new Model(), rays = new Model(), foot = new Model(), hole = new Model(), cracks = new Model();
  body.parts.push(even(part(put(ball(30, 22), BODY.at, O, BODY.size), SKIN), 0.5));
  // Warts all over but on the face, larger toward the top.
  for (let i = 0; i < 46; i++) {
    const up = Math.asin(1 - 1.35 * (i + 0.5) / 46), a = i * 2.39996, front = Math.cos(a) * Math.cos(up);
    if (front > 0.42 && up < 0.75 || up > 1.25) continue;
    const s = 0.03 + 0.022 * clamp(up + 0.3); body.add(new THREE.ConeGeometry(s, s * 1.5, 5), i % 3 ? WART : PALE, onSkin(a, up, 1.02), [Math.PI / 2 - up, a, 0]);
  }
  // The rays are the skin that it came out of, open like a star and curled back at their tips.
  for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * TAU, at = (r: number, y: number): P => [Math.sin(a) * r, y, Math.cos(a) * r];
    rays.add(tube([at(0.12, 0.13), at(0.36, 0.13), at(0.55, 0.2), at(0.66, 0.12)], t => 0.125 * (1 - t ** 1.7) + 0.012, 10, 8), RAY).mark(tube([at(0.3, 0.185), at(0.46, 0.225), at(0.6, 0.225)], t => 0.055 * (1 - t) + 0.008, 7, 6), INNER); }
  foot.add(ball(12, 8), FOOT, [0, 0.05, 0.04], O, [0.1, 0.065, 0.14]);
  hole.add(lathe([[0.16, 0], [0.13, 0.06], [0.075, 0.12], [0.095, 0.17], [0.06, 0.165], [0.045, 0.1]], 14), RAY); hole.mark(ball(10, 6), 0x4a2a52, [0, 0.13, 0], O, [0.055, 0.02, 0.055]);
  for (const [a, up, way, long] of [[0.95, 0.3, 0.5, 0.55], [-1.05, 0.15, -0.6, 0.6], [2.3, 0.35, 0.5, 0.6], [-2.4, 0.2, -0.4, 0.6], [3.1, 0.7, 0.3, 0.5], [0.4, 0.95, 1.2, 0.35], [-0.5, 1.0, -1.1, 0.35], [1.6, -0.25, 0.3, 0.4], [-1.7, -0.3, 0.4, 0.4]] as const) {
    const points = Array.from({ length: 6 }, (_, i): P => { const q = i / 5 - 0.5; return onSkin(a + q * long * Math.sin(way) + (i % 2 ? 0.07 : -0.07), up + q * long * Math.cos(way), 1.012); });
    cracks.mark(tube(points, t => 0.004 + 0.02 * Math.sin(Math.PI * t), 14, 5), GLOW);
  }
  const face = (look: Look) => join([...faceOn(BODY, look === 'full' ? 'cross' : look, { apart: 0.135, eyes: 0.1, w: look === 'full' ? 0.062 : 0.078, h: look === 'full' ? 0.066 : 0.092, brow: BROW, blush: BLUSH, cheek: look === 'full' ? [0.25, 0.0, 0.1] : [0.23, 0.005, 0.052] }), ...onFace(BODY, look === 'cross' ? 'frown' : look === 'calm' ? 'smile' : 'oh', -0.025, look === 'ouch' ? 0.055 : 0.042)]);
  return { body: join(body.parts), rays: join(rays.parts), foot: join(foot.parts), hole: join(hole.parts), cracks: join(cracks.parts), faces: Object.fromEntries(LOOKS.map(l => [l, face(l)])) as Record<Look, THREE.BufferGeometry> };
}
let made: ReturnType<typeof shapes> | null = null;

export class HuffballFigure extends Beast {
  private readonly whole; private readonly round; private readonly hole; private readonly cracks; private readonly star; private readonly feet: THREE.Group[]; private readonly faces: Record<Look, THREE.Group>;
  private stride = 0; private wide = 0; private flat = 1;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.star = this.add(s.rays, this.whole); this.round = this.joint(this.whole, [0, 0.06, 0]);
    this.add(s.body, this.round); this.hole = this.add(s.hole, this.round, [0, 0.76, 0]); this.cracks = this.add(s.cracks, this.round);
    this.faces = Object.fromEntries(LOOKS.map(l => [l, this.add(s.faces[l], this.round)])) as Record<Look, THREE.Group>;
    this.feet = [-1, 1].map(x => this.add(s.foot, this.whole, [x * 0.17, 0, 0.16]));
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, round, star, hole } = this;
    return [{ own: { round, star, hole }, flash, size: 1.15, head: { on: round, at: [0, 0.7, 0], wide: 0.24 }, brow: { on: round, at: [0.14, 0.53, 0.36], turn: 0.4 }, neck: { on: star, at: [0, 0.16, 0], wide: 0.3 }, back: { on: round, at: [0, 0.6, -0.3], wide: 0.25 }, hands: this.feet.map(on => ({ on, at: [0, 0.05, 0.16] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return { on: this.round, at: [0, 0.4, 0], wide: 0.36 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, size = sizeOf(imp.form), time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, go = clamp(imp.speed / 2.2), full = size === HUFF.body.length - 1;
    this.stride += imp.speed * seconds * 3.4 / (0.7 + 0.3 * HUFF.body[size]!);
    /** wide: how large it is. flat: how tall next to that. puff: how far the ball swells out of its star. */
    let wide = HUFF.body[size]!, flat = 1 + 0.02 * Math.sin(time * 2.4), puff = 1, up = Math.abs(Math.sin(this.stride)) * 0.1 * go, roll = Math.sin(this.stride) * 0.1 * go, pitch = 0, hot = 0, shown = 1, look: Look = 'calm', rush = 9, glow = full ? 0.75 + 0.25 * Math.sin(time * 5) : 0, open = 0;
    switch (state) {
      case 'chase': look = full ? 'full' : 'cross'; break;
      // A huge breath: it draws in air bit by bit and strains.
      case 'swell': { const q = clamp(t / HUFF.breath), next = HUFF.body[Math.min(HUFF.body.length - 1, size + 1)]!; wide = mix(wide, next, smooth(q) * 0.85); puff = 1 + 0.1 * Math.sin(t * 0.017) * (1 - q * 0.4); flat = 1.08 + 0.05 * Math.sin(t * 0.017); look = 'full'; roll = Math.sin(t * 0.045) * 0.035 * q; pitch = -0.16 * hump(q); open = 1; rush = 20; break; }
      case 'brace': { const q = clamp(t / HUFF.warns); wide *= 1 + 0.24 * q; puff = 1 + 0.07 * Math.sin(t * (0.02 + 0.03 * q)); look = 'full'; roll = Math.sin(t * 0.06) * 0.07 * q; hot = 0.55 * q * (0.6 + 0.4 * Math.sin(t * (0.012 + 0.03 * q))); glow = 1; rush = 20; break; }
      case 'crouch': { const e = out3(clamp(t / (HUFF.wind - HUFF.lock))); flat = 1 - 0.28 * e; look = full ? 'full' : 'cross'; hot = t > HUFF.wind - HUFF.lock ? 0.4 : 0.08 * e; roll = Math.sin(t * 0.05) * 0.03 * e; rush = 22; break; }
      case 'spring': { const q = clamp(t / HUFF.flight), land = clamp((t - HUFF.flight) / 160); up = (0.75 + 0.3 * size) * hump(q); flat = q < 1 ? 1.12 : 1 - 0.38 * hump(0.25 + land * 0.75); pitch = q < 1 ? mix(-0.25, 0.25, q) : 0; look = full ? 'full' : 'cross'; rush = 45; break; }
      case 'tired': flat = 0.93 + 0.04 * Math.sin(time * 9); look = 'ouch'; break;
      // Limp, after its air came out.
      case 'dizzy': { const w = clamp(t / 200); flat = mix(1.1, 0.72, w) + 0.04 * Math.sin(time * 7); roll = Math.sin(time * 5) * 0.16; up = 0.35 * hump(t / 260); look = 'ouch'; open = 1 - w; rush = 30; break; }
      case 'stunned': look = 'ouch'; break;
      case 'dead': { const q = clamp(t / 420); flat = 1 - 0.6 * smooth(q); up = 0.3 * hump(q); roll = q * 0.8; look = 'ouch'; shown = 1 - smooth(clamp((t - 420) / 250)); break; }
      case 'sprout': shown = past(clamp(t / HUFFBALL.sprout)); break;
      default:
    }
    if (!this.wide) this.wide = wide;
    const ease = Math.min(1, seconds * rush); this.wide += (wide - this.wide) * Math.min(1, seconds * (state === 'dizzy' ? 16 : rush)); this.flat += (flat - this.flat) * ease;
    const jolt = sinceHit < 0.5 ? reactsOf(imp.kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = this.flat * (1 - 0.18 * jolt), broad = 1 / Math.sqrt(tall);
    this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(Math.max(0.01, shown * this.wide)); this.group.visible = shown > 0.01;
    this.whole.position.y = up / this.wide; this.whole.rotation.set(pitch, 0, roll);
    this.round.scale.set(broad * puff, tall * puff, broad * puff); this.round.position.y = 0.06;
    this.star.rotation.y = 0; this.star.scale.set(broad, 1 - 0.25 * clamp(1 - tall), broad);
    this.hole.scale.set(1 + 0.35 * open, 1 + 0.25 * open, 1 + 0.35 * open);
    this.cracks.visible = glow > 0;
    this.feet.forEach((f, i) => { const w = Math.sin(this.stride + (i ? Math.PI : 0)) * go; f.position.set((i ? 1 : -1) * 0.17, Math.max(0, w) * 0.07, 0.17 + 0.09 * w); });
    const seen: Look = state !== 'swell' && state !== 'brace' && sinceHit < 0.16 ? 'ouch' : look;
    for (const name of LOOKS) this.faces[name].visible = name === seen;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}
export const tallOfHuff = (imp: SeenImp) => 1.12 * HUFF.body[sizeOf(imp.form)]! * (imp.state === 'brace' ? 1.2 : 1) + 0.1;
/** The circle where it lands, and the one of its burst. */
export function huffStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp, arc = Math.PI;
  if (state === 'brace') return { long: burstAt(size, reach), wide: 0, arc, fill: clamp(t / (HUFF.warns - 60)), show: clamp(t / 160), aims: true };
  const strip = { long: landsAt(imp.form, size, reach), wide: 0, arc, ahead: leapOf(imp.form) };
  return state === 'crouch' ? { ...strip, fill: 0.6 * clamp(t / HUFF.wind), show: clamp(t / 110), aims: true } : state === 'spring' ? { ...strip, fill: 0.6 + 0.4 * clamp(t / HUFF.flight), show: 1 - clamp((t - HUFF.flight) / 160), aims: false } : null;
}

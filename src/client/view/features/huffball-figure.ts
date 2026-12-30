// How the Huffball looks: a round puffball in the purple rays of an earthstar, which walks on wavy tentacles. The sting of a scorpion is on its head, and from Elite on it has more of them.
// It is rounder and larger the more it has drunk. The tentacles that hold people are in tendrils.ts beside this.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { kindOf } from '../../../rules/features/kinds';
import { HUFF, HUFFBALL, landsAt, leapOf, sizeOf, stingOf } from '../../../rules/features/kinds/huffball';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, lathe, O, onFace, part, past, put, TAU, type P } from './beast';
import type { Strip } from './figures';
import { whiteAt } from './reacts';

const SKIN = 0xe3c08e, WART = 0xc99a68, PALE = 0xfbeccb, RAY = 0x9a6fb0, INNER = 0xd3b0dc, BROW = 0xa8754a, BLUSH = 0xe88f7a, GLOW = 0xffc45a;
const BODY: Egg = { at: [0, 0.4, 0], size: [0.42, 0.38, 0.4] };
type Look = 'calm' | 'cross' | 'ouch' | 'full';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch', 'full'];
const onSkin = (a: number, up: number, out = 1): P => { const c = Math.cos(up), [w, h, d] = BODY.size; return [Math.sin(a) * c * w * out, BODY.at[1] + Math.sin(up) * h * out, Math.cos(a) * c * d * out]; };

function shapes() {
  const body = new Model(), rays = new Model(), arm = new Model(), tip = new Model(), link = new Model(), sting = new Model(), hole = new Model(), cracks = new Model();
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
  // A tentacle in two parts, along +z, with pale suckers below.
  arm.add(tube([O, [0, 0.03, 0.17], [0, 0, 0.34]], t => 0.085 - 0.025 * t, 8, 8), RAY); tip.add(tube([O, [0, -0.02, 0.15], [0, 0.03, 0.29], [0, 0.12, 0.36]], t => 0.06 - 0.045 * t, 10, 8), RAY);
  for (const z of [0.1, 0.22]) arm.mark(ball(7, 5), INNER, [0, 0.075, z], O, [0.03, 0.02, 0.035]); for (const z of [0.05, 0.15]) tip.mark(ball(7, 5), INNER, [0, 0.05, z], O, [0.024, 0.016, 0.028]);
  // One link of its tail, and the sting at its end.
  link.add(ball(12, 9), RAY, [0, 0.11, 0], O, [0.095, 0.135, 0.095]).add(ball(10, 7), INNER, [0, 0.11, 0.045], O, [0.062, 0.105, 0.065]);
  sting.add(ball(12, 9), 0x7c4a92, [0, 0.09, 0], O, [0.115, 0.13, 0.115]).add(tube([[0, 0.17, 0], [0, 0.29, -0.03], [0, 0.4, 0.05]], t => 0.055 * (1 - t) + 0.006, 9, 7), 0xffb14a).mark(ball(8, 6), PALE, [0.055, 0.12, 0.075], O, [0.025, 0.03, 0.02]);
  hole.add(lathe([[0.16, 0], [0.13, 0.06], [0.075, 0.12], [0.095, 0.17], [0.06, 0.165], [0.045, 0.1]], 14), RAY); hole.mark(ball(10, 6), 0x4a2a52, [0, 0.13, 0], O, [0.055, 0.02, 0.055]);
  for (const [a, up, way, long] of [[0.95, 0.3, 0.5, 0.55], [-1.05, 0.15, -0.6, 0.6], [2.3, 0.35, 0.5, 0.6], [-2.4, 0.2, -0.4, 0.6], [3.1, 0.7, 0.3, 0.5], [0.4, 0.95, 1.2, 0.35], [-0.5, 1.0, -1.1, 0.35], [1.6, -0.25, 0.3, 0.4], [-1.7, -0.3, 0.4, 0.4]] as const) {
    const points = Array.from({ length: 6 }, (_, i): P => { const q = i / 5 - 0.5; return onSkin(a + q * long * Math.sin(way) + (i % 2 ? 0.07 : -0.07), up + q * long * Math.cos(way), 1.012); });
    cracks.mark(tube(points, t => 0.004 + 0.02 * Math.sin(Math.PI * t), 14, 5), GLOW);
  }
  const face = (look: Look) => join([...faceOn(BODY, look === 'full' ? 'cross' : look, { apart: 0.135, eyes: 0.1, w: look === 'full' ? 0.062 : 0.078, h: look === 'full' ? 0.066 : 0.092, brow: BROW, blush: BLUSH, cheek: look === 'full' ? [0.25, 0.0, 0.1] : [0.23, 0.005, 0.052] }), ...onFace(BODY, look === 'cross' ? 'frown' : look === 'calm' ? 'smile' : 'oh', -0.025, look === 'ouch' ? 0.055 : 0.042)]);
  return { body: join(body.parts), rays: join(rays.parts), arm: join(arm.parts), tip: join(tip.parts), link: join(link.parts), sting: join(sting.parts), hole: join(hole.parts), cracks: join(cracks.parts), faces: Object.fromEntries(LOOKS.map(l => [l, face(l)])) as Record<Look, THREE.BufferGeometry> };
}
let made: ReturnType<typeof shapes> | null = null;
/** How many stings each step shows, where they grow, and how long one is while it rests, in tiles. */
const TAILS: Record<TierId, number> = { grunt: 1, scrapper: 1, veteran: 1, elite: 2, master: 3, champion: 3 }, PLACES = [[0, 0], [-0.24, 0.45], [0.24, -0.45]] as const, LINKS = 3, LINK = 0.2, LONG = LINKS * LINK + 0.4;
interface Tail { root: THREE.Group; joints: THREE.Group[]; skins: THREE.Group[] }

export class HuffballFigure extends Beast {
  private readonly whole; private readonly round; private readonly hole; private readonly cracks; private readonly star; private readonly arms: { root: THREE.Group; tip: THREE.Group; way: number }[]; private readonly tails: Tail[]; private readonly faces: Record<Look, THREE.Group>;
  private stride = 0; private turn = 0; private was = ''; private out = 0; private lift = 0; private wide = 0; private flat = 1;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.star = this.add(s.rays, this.whole); this.round = this.joint(this.whole, [0, 0.06, 0]);
    this.add(s.body, this.round); this.hole = this.add(s.hole, this.round, [0, 0.76, 0]); this.cracks = this.add(s.cracks, this.round);
    this.faces = Object.fromEntries(LOOKS.map(l => [l, this.add(s.faces[l], this.round)])) as Record<Look, THREE.Group>;
    this.arms = Array.from({ length: 6 }, (_, i) => { const way = (i + 0.5) / 6 * TAU, root = this.add(s.arm, this.whole, [Math.sin(way) * 0.2, 0.1, Math.cos(way) * 0.2]), tip = this.add(s.tip, root, [0, 0, 0.32]); root.rotation.y = way; return { root, tip, way }; });
    this.tails = PLACES.map(([x]) => {
      const root = this.joint(this.round, [x, 0.7 - Math.abs(x) * 0.5, -0.1]), joints: THREE.Group[] = [], skins: THREE.Group[] = [];
      let to = root;
      for (let k = 0; k <= LINKS; k++) { to = this.joint(to, [0, k ? LINK : 0, 0]); joints.push(to); skins.push(this.add(k < LINKS ? s.link : s.sting, to)); }
      return { root, joints, skins };
    });
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { flash, round, star, hole } = this;
    return [{ own: { round, star, hole }, flash, size: 1.15, head: { on: round, at: [0, 0.7, 0], wide: 0.24 }, brow: { on: round, at: [0.14, 0.53, 0.36], turn: 0.4 }, neck: { on: star, at: [0, 0.16, 0], wide: 0.3 }, back: { on: round, at: [0, 0.6, -0.3], wide: 0.25 }, hands: [this.arms[0]!, this.arms[5]!].map(({ tip }) => ({ on: tip, at: [0, 0.08, 0.32] as P, way: [0, 0.4, 1] as P })) }];
  }
  get core(): Core { return { on: this.round, at: [0, 0.4, 0], wide: 0.36 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, size = sizeOf(imp.form), time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, go = clamp(imp.speed / 2.2), full = size === HUFF.body.length - 1;
    this.stride += imp.speed * seconds * 2.6 / (0.7 + 0.3 * HUFF.body[size]!);
    /** wide: how large it is. flat: how tall next to that. puff: how far the ball swells out of its star. */
    let wide = HUFF.body[size]!, flat = 1 + 0.02 * Math.sin(time * 2.4), puff = 1, up = Math.abs(Math.sin(this.stride)) * 0.1 * go, roll = Math.sin(this.stride) * 0.1 * go, pitch = 0, hot = 0, shown = 1, look: Look = 'calm', rush = 9, glow = full ? 0.75 + 0.25 * Math.sin(time * 5) : 0, lift = 0, back = 0, whips = false;
    const { sting, leap } = HUFF, winds = state === 'wind' ? sting.wind : sting.next;
    if (state === 'slash' && this.was !== 'slash') this.turn++;
    this.was = state;
    switch (state) {
      case 'chase': look = full ? 'full' : 'cross'; break;
      // Its tentacles rise and spread before they fly.
      case 'swell': { const q = clamp(t / HUFF.raises); lift = smooth(clamp(q * 1.6)); puff = 1 + 0.08 * q; flat = 1 + 0.12 * q; look = 'full'; hot = 0.35 * q; roll = Math.sin(t * 0.05) * 0.06 * q; rush = 20; break; }
      // The sting draws back, and is out in no time.
      case 'wind': case 'peek': { const e = out3(clamp(t / (winds - sting.lock))); back = e; pitch = -0.2 * e; flat = 1 - 0.1 * e; look = full ? 'full' : 'cross'; hot = t > winds - sting.lock ? 0.4 : 0.08 * e; rush = 24; break; }
      case 'slash': whips = t < sting.out * 0.8; pitch = 0.28; look = full ? 'full' : 'cross'; rush = 45; break;
      case 'crouch': { const e = out3(clamp(t / (leap.wind - leap.lock))); flat = 1 - 0.3 * e; look = full ? 'full' : 'cross'; hot = t > leap.wind - leap.lock ? 0.4 : 0.08 * e; roll = Math.sin(t * 0.05) * 0.03 * e; rush = 22; break; }
      case 'spring': { const q = clamp(t / leap.flight), land = clamp((t - leap.flight) / 140); up = (1 + 0.25 * size) * hump(q); flat = q < 1 ? 1.14 : 1 - 0.38 * hump(0.25 + land * 0.75); pitch = q < 1 ? mix(-0.25, 0.25, q) : 0; lift = 0.6 * hump(q); look = full ? 'full' : 'cross'; rush = 45; break; }
      case 'tired': flat = 0.93 + 0.04 * Math.sin(time * 9); look = 'ouch'; break;
      case 'stunned': look = 'ouch'; break;
      case 'dead': { const q = clamp(t / 420); flat = 1 - 0.6 * smooth(q); up = 0.3 * hump(q); roll = q * 0.8; look = 'ouch'; shown = 1 - smooth(clamp((t - 420) / 250)); break; }
      case 'sprout': shown = past(clamp(t / HUFFBALL.sprout)); break;
      default:
    }
    if (!this.wide) this.wide = wide;
    const ease = Math.min(1, seconds * rush); this.wide += (wide - this.wide) * Math.min(1, seconds * rush); this.flat += (flat - this.flat) * ease;
    const jolt = sinceHit < 0.5 ? reactsOf(imp.kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = this.flat * (1 - 0.18 * jolt), broad = 1 / Math.sqrt(tall);
    this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(Math.max(0.01, shown * this.wide)); this.group.visible = shown > 0.01;
    this.whole.position.y = up / this.wide; this.whole.rotation.set(pitch, 0, roll);
    this.round.scale.set(broad * puff, tall * puff, broad * puff); this.round.position.y = 0.06;
    this.star.rotation.y = 0; this.star.scale.set(broad, 1 - 0.25 * clamp(1 - tall), broad);
    this.cracks.visible = glow > 0;
    this.lift += (lift - this.lift) * Math.min(1, seconds * 22);
    // A wave runs through the tentacles, one after the other, and pulls it along.
    this.arms.forEach(({ root, tip, way }, i) => {
      const wave = this.stride * 1.5 + time * 1.6 + i * 2.1, much = 0.16 + 0.34 * go;
      root.rotation.set(-0.12 - 1.1 * this.lift - Math.max(0, Math.sin(wave)) * much, way + Math.cos(wave) * much * 0.7, 0);
      tip.rotation.set(0.2 - 0.7 * this.lift - Math.sin(wave - 1) * much, Math.sin(wave * 0.8 + 1) * (0.25 + 0.4 * go), 0);
    });
    this.out += ((whips ? 1 : 0) - this.out) * Math.min(1, seconds * (whips ? 60 : 16));
    const many = TAILS[tierOf(imp.rank)], next = (state === 'slash' ? this.turn : this.turn + 1) % many, { reach = 1 } = kindOf(imp).power ?? {};
    /** So long the sting has to get to reach the end of its strip, in its own size. */
    const far = Math.max(1, (stingOf(1, reach).long - 0.1) / HUFF.body[size]! / LONG);
    this.tails.forEach(({ root, joints, skins }, i) => {
      root.visible = i < many;
      const mine = i === next, out = mine ? this.out : 0, draws = mine ? back : 0.25 * back, long = mix(1, far, out), sway = Math.sin(time * 2.6 + i * 2) * 0.12;
      root.rotation.set(0, mix(PLACES[i]![1] + sway, 0, Math.max(out, draws)), 0);
      const rest = [-0.75 - 0.5 * draws + sway * 0.5, 0.5 + 0.15 * draws, 0.85 + 0.2 * draws, 1.1 - 0.5 * draws], hits = [1.75, 0, 0, -0.06];
      joints.forEach((j, k) => { j.rotation.x = mix(rest[k]!, hits[k]!, out); if (k) j.position.y = LINK * long; skins[k]!.scale.set(1, k < LINKS ? long : 1 + 0.4 * out, 1); });
    });
    const seen: Look = state !== 'swell' && sinceHit < 0.16 ? 'ouch' : look;
    for (const name of LOOKS) this.faces[name].visible = name === seen;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}
export const tallOfHuff = (imp: SeenImp) => 1.4 * HUFF.body[sizeOf(imp.form)]! + 0.1;
/** The lane of a sting, and the circle where it lands. */
export function huffStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp, { sting, leap } = HUFF;
  if (state === 'wind' || state === 'peek' || state === 'slash') { const lane = stingOf(size, reach), winds = state === 'wind' ? sting.wind : sting.next; return state === 'slash' ? { ...lane, fill: 1, show: 1 - clamp(t / sting.out), aims: false } : { ...lane, fill: clamp(t / (winds - 40)), show: clamp(t / 80), aims: true }; }
  const strip = { long: landsAt(size, reach), wide: 0, arc: Math.PI, ahead: leapOf(imp.form) };
  return state === 'crouch' ? { ...strip, fill: 0.6 * clamp(t / leap.wind), show: clamp(t / 110), aims: true } : state === 'spring' ? { ...strip, fill: 0.6 + 0.4 * clamp(t / leap.flight), show: 1 - clamp((t - leap.flight) / 140), aims: false } : null;
}

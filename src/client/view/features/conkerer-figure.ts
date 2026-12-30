// How the Conkerer looks: a shiny chestnut with a pale face and a curled moustache, in a golden husk full of spines, with a cape of autumn leaves and a horn to blow.
// The husk shows how cracked it is, and is gone while it is bare. Its army are small chestnuts with a cap of husk, which roll head over heels.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { ARMY, CONKER, CONKERER, NUT, nutOf, OPEN, rollOf } from '../../../rules/features/kinds/conkerer';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, Beast, faceOn, hump, join, lathe, O, part, past, put, TAU, type P } from './beast';
import type { Strip } from './figures';
import { reactsFor, whiteAt } from './reacts';

const HUSK = 0xe0b04a, RIDGE = 0xc98a32, INSIDE = 0xfff0cc, NUTTY = 0x9a4e2a, DARK = 0x743620, SHINE = 0xd08a58, PALE = 0xf4dcae, LEAF = 0xe8793a, LEAF2 = 0xd8582f, VEIN = 0xf6b85a, HORN = 0xf3e2b8, GOLD = 0xf0c040, BROW = 0x5a2a18, BLUSH = 0xf09a7a, CRACK = 0x5a3416;
const BODY: Egg = { at: [0, 0.56, 0], size: [0.43, 0.44, 0.41] }, SMALL: Egg = { at: [0, 0, 0], size: [0.27, 0.26, 0.26] };
type Look = 'calm' | 'cross' | 'ouch';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch'];
/** One piece of the husk around its back and sides, from angle a to b (0 is straight ahead), with spines on it. */
function valve(from: number, to: number, crack: number) {
  const m = new Model(), wide = to - from, r = 1.17;
  // A sphere in three.js begins at -x and goes around over +z.
  m.add(new THREE.SphereGeometry(1, 9, 9, from + Math.PI / 2, wide, 0.42, 1.95), HUSK, BODY.at, O, [BODY.size[0] * r, BODY.size[1] * r, BODY.size[2] * r]);
  const at = (a: number, up: number, k: number): P => [Math.sin(a) * Math.cos(up) * BODY.size[0] * k, BODY.at[1] + Math.sin(up) * BODY.size[1] * k, Math.cos(a) * Math.cos(up) * BODY.size[2] * k];
  // Its pale edge, thick like a rind.
  for (const a of [from, to]) m.add(tube([-0.72, -0.35, 0, 0.35, 0.7, 1.12].map(up => at(a, up, r - 0.02)), () => 0.036, 14, 6), INSIDE);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) {
    const a = from + (i + 0.5 + 0.25 * (k % 2 ? 1 : -1)) / 4 * wide, up = -0.62 + k * 0.4, [x, y, z] = at(a, up, r);
    m.in([x, y, z], [Math.PI / 2 - up, a, 0], () => m.add(new THREE.ConeGeometry(0.05, 0.17, 5).translate(0, 0.07, 0), (i + k) % 2 ? HUSK : RIDGE));
  }
  // A crack like lightning, down the middle.
  if (crack) { const mid = (from + to) / 2; m.mark(tube([1.0, 0.7, 0.45, 0.1, -0.2, -0.5].map((up, i) => at(mid + (i % 2 ? 0.13 : -0.13), up, r + 0.02)), t => 0.05 * (1 - 0.6 * t), 5, 5), CRACK); }
  return join(m.parts);
}
const SIDES: readonly (readonly [number, number])[] = [[0.95, 2.35], [2.42, 3.86], [3.93, 5.33]];

function shapes() {
  const body = new Model(), foot = new Model(), arm = new Model(), horn = new Model(), cape = new Model(), nut = new Model(), cap = new Model();
  body.add(ball(24, 18), NUTTY, BODY.at, O, BODY.size);
  body.parts.push(even(part(put(ball(22, 16), [0, 0.58, 0.16], O, [0.345, 0.335, 0.3]), PALE), 0.4));
  body.mark(ball(8, 6), SHINE, [-0.2, 0.86, 0.12], [0.3, 0, 0.7], [0.1, 0.045, 0.05]).add(new THREE.ConeGeometry(0.075, 0.15, 9), DARK, [0, 1.03, 0]);
  // The moustache of an emperor.
  for (const s of [-1, 1]) body.add(tube([[0, 0.47, 0.46], [s * 0.09, 0.43, 0.46], [s * 0.19, 0.42, 0.42], [s * 0.28, 0.48, 0.38], [s * 0.27, 0.545, 0.385]], t => 0.036 * (1 - t) ** 0.7 + 0.008, 14, 7), DARK);
  foot.add(ball(12, 8), DARK, [0, 0.07, 0.05], O, [0.12, 0.08, 0.16]).add(new THREE.CylinderGeometry(0.05, 0.06, 0.14, 8), DARK, [0, 0.14, 0]);
  arm.add(tube([O, [0, -0.06, 0.12], [0, -0.04, 0.24]], t => 0.055 - 0.01 * t, 8, 7), DARK).add(ball(9, 7), PALE, [0, -0.03, 0.26], O, 0.068);
  // A horn that winds around once, with a wide mouth.
  horn.add(tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * 5.2; return [0, 0.02 + Math.sin(a) * (0.08 + 0.012 * i), 0.1 - Math.cos(a) * (0.08 + 0.012 * i)] as P; }), t => 0.022 + 0.04 * t, 30, 8), HORN);
  horn.in([0, -0.19, 0.0], [2.2, 0, 0], () => horn.add(lathe([[0.055, 0], [0.075, 0.08], [0.15, 0.17], [0.16, 0.18], [0.12, 0.15], [0.03, 0.05]], 14), HORN).add(new THREE.TorusGeometry(0.155, 0.018, 6, 16), GOLD, [0, 0.178, 0], [Math.PI / 2, 0, 0]));
  // Seven long leaves from one stalk, as on a chestnut tree.
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.34, long = 0.72 - 0.05 * Math.abs(i - 3); cape.in([0, 0, 0], [0, 0, a], () => cape.add(petal(7, 9), i % 2 ? LEAF2 : LEAF, [0, 0, 0.012 * (i % 2)], [Math.PI, 0, 0], [0.115, long, 0.03]).mark(new THREE.CylinderGeometry(0.008, 0.008, long * 0.8, 4), VEIN, [0, -long * 0.5, -0.026])); }
  cape.add(ball(10, 8), GOLD, [0, 0, -0.02], O, 0.07);
  nut.add(ball(18, 13), NUTTY, O, O, SMALL.size); nut.parts.push(even(part(put(ball(16, 12), [0, 0, 0.1], O, [0.21, 0.205, 0.185]), PALE), 0.4));
  cap.add(new THREE.SphereGeometry(1, 14, 7, 0, TAU, 0, 1.25), HUSK, [0, 0.01, -0.02], [-0.25, 0, 0], [0.32, 0.31, 0.31]);
  for (let i = 0; i < 13; i++) { const a = i * 2.4, up = 0.45 + 1.05 * (i / 13), c = Math.cos(up); cap.in([Math.sin(a) * c * 0.31, Math.sin(up) * 0.3, Math.cos(a) * c * 0.3 - 0.05], [Math.PI / 2 - up, a, 0], () => cap.add(new THREE.ConeGeometry(0.036, 0.12, 5).translate(0, 0.05, 0), i % 2 ? HUSK : RIDGE)); }
  const face = (egg: Egg, look: Look, k: number) => join(faceOn(egg, look, { apart: 0.145 * k, eyes: 0.1 * k, w: 0.078 * k, h: 0.09 * k, brow: BROW, blush: BLUSH, cheek: [0.25 * k, -0.02 * k, 0.045 * k] })), faces = (egg: Egg, k: number) => Object.fromEntries(LOOKS.map(l => [l, face(egg, l, k)])) as Record<Look, THREE.BufferGeometry>;
  return {
    body: join(body.parts), foot: join(foot.parts), arm: join(arm.parts), horn: join(horn.parts), cape: join(cape.parts), nut: join(nut.parts), cap: join(cap.parts),
    whole: SIDES.map(([a, b]) => valve(a, b, 0)), cracked: SIDES.map(([a, b]) => valve(a, b, 1)),
    faces: faces({ at: [0, 0.58, 0.16], size: [0.345, 0.335, 0.3] }, 1), small: faces({ at: [0, 0, 0.1], size: [0.21, 0.205, 0.185] }, 0.66),
  };
}
let made: ReturnType<typeof shapes> | null = null;

export class ConkererFigure extends Beast {
  private readonly whole; private readonly trunk; private readonly husk; private readonly cape; private readonly horn; private readonly arms: THREE.Group[]; private readonly feet: THREE.Group[]; private readonly valves: { fine: THREE.Group; cracked: THREE.Group; root: THREE.Group; way: number }[];
  private readonly faces: Record<Look, THREE.Group>; private readonly nut; private readonly ball; private readonly small: Record<Look, THREE.Group>;
  private stride = 0; private pitch = 0; private blows = 0; private bursts = 0; private rolled = 0;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.trunk = this.joint(this.whole); this.add(s.body, this.trunk);
    const looks = (of: Record<Look, THREE.BufferGeometry>, to: THREE.Object3D) => Object.fromEntries(LOOKS.map(l => [l, this.add(of[l], to)])) as Record<Look, THREE.Group>;
    this.faces = looks(s.faces, this.trunk); this.husk = this.joint(this.trunk);
    this.valves = SIDES.map(([a, b], i) => { const root = this.joint(this.husk); return { root, way: (a + b) / 2, fine: this.add(s.whole[i]!, root), cracked: this.add(s.cracked[i]!, root) }; });
    this.cape = this.add(s.cape, this.trunk, [0, 0.86, -0.5]);
    this.arms = [-1, 1].map(x => this.add(s.arm, this.trunk, [x * 0.38, 0.45, 0.16]));
    this.horn = this.add(s.horn, this.arms[1]!, [0, 0.03, 0.27]);
    this.feet = [-1, 1].map(x => this.add(s.foot, this.whole, [x * 0.17, 0, 0]));
    this.nut = this.joint(this.group); this.ball = this.joint(this.nut, [0, 0.27, 0]); this.add(s.nut, this.ball); this.add(s.cap, this.ball); this.small = looks(s.small, this.ball);
  }
  get bare() { return [...Object.values(this.faces), ...Object.values(this.small)]; }
  get spots(): Spots[] {
    const { trunk, husk, cape, flash } = this;
    return [{ own: { trunk, husk, cape }, flash, size: 1.15, head: { on: trunk, at: [0, 1.0, 0], wide: 0.24 }, brow: { on: trunk, at: [0.15, 0.76, 0.36], turn: 0.35 }, neck: { on: trunk, at: [0, 0.3, 0], wide: 0.38 }, back: { on: trunk, at: [0, 0.62, -0.5], wide: 0.25 }, hands: this.arms.map(on => ({ on, at: [0, -0.02, 0.27] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return { on: this.trunk, at: [0, 0.56, 0], wide: 0.38 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const army = imp.form === ARMY;
    this.whole.visible = !army; this.nut.visible = army;
    if (army) this.soldier(imp, now, seconds); else this.emperor(imp, now, seconds);
  }
  private place(imp: SeenImp, now: number, size: number, much: number) {
    const sinceHit = (now - imp.hitAt) / 1000, jolt = sinceHit < 0.5 ? reactsFor(imp).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = 1 - much * jolt, full = Math.max(0.01, size);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.set(full / Math.sqrt(tall), full * tall, full / Math.sqrt(tall));
    return sinceHit;
  }
  private soldier(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7;
    let up = 0.04 * Math.abs(Math.sin(time * 9)) * clamp(imp.speed / 3), size = 1, hot = 0, turns = 0, look: Look = 'cross', roll = 0;
    switch (state) {
      case 'tumble': { const q = clamp(t / NUT.out); up = 0.8 * hump(q); turns = 13; break; }
      case 'wind': { const late = t > NUT.wind - NUT.lock; roll = Math.sin(t * 0.07) * 0.12; hot = late ? 0.4 : 0.08; up = late ? 0.05 : 0; break; }
      case 'pounce': turns = 22; break;
      // Somebody hit it.
      case 'scoot': turns = 40; up = 0.35 * hump(clamp(t / 420)); look = 'ouch'; break;
      case 'tired': roll = Math.sin(time * 7) * 0.2; look = 'ouch'; break;
      case 'stunned': case 'hurt': look = 'ouch'; break;
      case 'dead': { const q = clamp(t / 200); size = (1 + 0.35 * q) * (1 - smooth(q)); look = 'ouch'; break; }
      default:
    }
    // Rolling it turns on, and then comes to rest upright.
    if (turns) this.rolled = (this.rolled + turns * seconds) % TAU; else this.rolled = this.rolled > 0.01 ? this.rolled + (TAU - this.rolled) * Math.min(1, seconds * 14) : 0;
    if (this.rolled > TAU - 0.05 && !turns) this.rolled = 0;
    this.place(imp, now, size, 0.12);
    this.nut.position.y = up; this.ball.rotation.set(this.rolled, 0, roll);
    for (const name of LOOKS) this.small[name].visible = name === look;
    this.light(state === 'scoot' ? whiteAt(imp, now) * 0.7 : whiteAt(imp, now), hot);
  }
  private emperor(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, go = clamp(imp.speed / 2.5), { roll: R } = CONKER, open = imp.form === OPEN;
    this.stride += imp.speed * seconds * 3;
    let pitch = -0.08 - 0.04 * go, up = Math.abs(Math.sin(this.stride)) * 0.07 * go, lean = Math.sin(this.stride) * 0.1 * go, size = 1, hot = 0, blows = 0, look: Look = 'calm', rush = 11, spins = false, flat = 1;
    switch (state) {
      case 'chase': look = 'cross'; break;
      // It breathes in, and blows with all it has.
      case 'toot': { const q = clamp(t / CONKER.toots), out = q > 0.4; blows = 1; pitch = out ? -0.3 : -0.12; flat = out ? 1 + 0.05 * Math.sin(t * 0.06) : 1 + 0.12 * q; up = out ? 0.05 * Math.abs(Math.sin(t * 0.03)) : 0; look = 'cross'; rush = 18; break; }
      case 'crouch': { const e = out3(clamp(t / (R.wind - R.lock))), late = t > R.wind - R.lock; flat = 1 - 0.2 * e; pitch = 0.3 * e; lean = Math.sin(t * 0.05) * 0.07 * e; hot = late ? 0.4 : 0.1 * e; look = 'cross'; rush = 20; break; }
      case 'spring': spins = true; up = 0.06; look = 'cross'; break;
      case 'tired': lean = Math.sin(time * 6) * 0.1; look = 'ouch'; break;
      case 'dizzy': lean = Math.sin(time * 5) * 0.2; pitch = Math.cos(time * 5) * 0.13; up = 0.7 * hump(clamp(t / 420)); look = 'ouch'; break;
      case 'hurt': case 'stunned': look = 'ouch'; pitch = -0.2; break;
      case 'dead': { const q = clamp(t / 460); pitch = -1.4 * smooth(q); up = 0.35 * hump(q); size = 1 - smooth(clamp((t - 500) / 240)); look = 'ouch'; break; }
      case 'sprout': size = past(clamp(t / CONKERER.sprout)); break;
      default:
    }
    const ease = Math.min(1, seconds * rush); this.pitch += (pitch - this.pitch) * ease; this.blows += (blows - this.blows) * Math.min(1, seconds * 14);
    this.rolled = spins ? this.rolled + seconds * 19 : 0;
    const sinceHit = this.place(imp, now, size, 0.1);
    this.whole.position.y = up; this.trunk.scale.set(1 / Math.sqrt(flat), flat, 1 / Math.sqrt(flat));
    // Rolling it turns around its own middle.
    const turned = this.rolled || this.pitch, mid = spins ? BODY.at[1] : 0.1;
    this.trunk.rotation.set(turned, 0, lean); this.trunk.position.set(0, mid - mid * Math.cos(turned), -mid * Math.sin(turned));
    // The husk flies off to all sides when it bursts, and grows back.
    this.bursts = open ? Math.min(1, this.bursts + seconds / 0.4) : Math.max(0, this.bursts - seconds / 0.35);
    this.husk.visible = this.bursts < 0.98;
    this.valves.forEach(({ root, fine, cracked, way }, i) => {
      const b = this.bursts, far = 1.5 * out3(b), shut = open ? 1 - smooth(b) * 0.9 : 1 - b, broken = !open && imp.form >= (i === 1 ? 2 : 1);
      root.position.set(Math.sin(way) * (open ? far : 0), open ? 0.9 * hump(b) : 0, Math.cos(way) * (open ? far : 0)); root.rotation.x = open ? b * 4 : 0; root.scale.setScalar(Math.max(0.01, shut));
      fine.visible = !broken; cracked.visible = broken;
    });
    this.cape.rotation.x = 0.28 + 0.3 * go + 0.06 * Math.sin(time * 3); this.cape.position.z = open ? -0.42 : -0.52;
    this.feet.forEach((f, i) => { const w = Math.sin(this.stride + (i ? Math.PI : 0)) * go; f.visible = !spins; f.position.set((i ? 1 : -1) * 0.17, Math.max(0, w) * 0.09, 0.02 + 0.12 * w); f.rotation.x = -0.4 * w; });
    this.arms.forEach((arm, i) => { const x = i ? 1 : -1; arm.visible = !spins; arm.rotation.set(i ? mix(0.35, -0.95, this.blows) : 0.5 + 0.3 * Math.sin(this.stride) * go, i ? mix(0.35, -0.75, this.blows) : -0.35, 0); arm.position.set(x * mix(0.38, i ? 0.33 : 0.38, this.blows), 0.45, mix(0.16, i ? 0.3 : 0.16, this.blows)); });
    this.horn.scale.setScalar(state === 'toot' && t > CONKER.toots * 0.4 ? 1.15 + 0.1 * Math.sin(t * 0.07) : 1);
    const seen: Look = look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look;
    for (const name of LOOKS) this.faces[name].visible = name === seen;
    this.light(Math.min(0.55, whiteAt(imp, now)), hot);
  }
}
export const tallOfConker = (imp: SeenImp) => (imp.form === ARMY ? 0.8 : 1.5);
/** The way that it rolls, and that one of its army does. */
export function conkerStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp, army = imp.form === ARMY, strip = { ...(army ? nutOf(size, reach) : rollOf(size, reach)), look: 'charge' as const };
  const winds = army ? 'wind' : 'crouch', runs = army ? 'pounce' : 'spring', long = army ? NUT.wind : CONKER.roll.wind;
  return state === winds ? { ...strip, fill: clamp(t / (long - 60)), show: clamp(t / 110), aims: true } : state === runs ? { ...strip, fill: 1, show: 1 - clamp(t / (army ? NUT.run : CONKER.roll.run)), aims: false } : null;
}

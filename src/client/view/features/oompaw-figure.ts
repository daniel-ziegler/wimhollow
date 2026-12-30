// How the Oompaw looks and moves: a small, very round marmot with a big head and a hat, behind an alphorn on a small sled. From the concept art.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { HORN, OOMPAW, type Horn } from '../../../rules/features/kinds/oompaw';
import { CLOSERS } from '../../../rules/features/kinds/closers';
import { reactsOf } from '../../../rules/features/reacts';
import { wayDone } from './closer-strip';
import { springOf, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { even, MARK, petal, spot, type Egg } from '../face';
import { ball, Beast, faceOn, hump, join, lathe, O, past, put, part, strokeOf, type Mood, type P } from './beast';
import { Model, tube } from '../model';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const FUR = 0xb5703f, DARK = 0x7c4a35, BELLY = 0xf0d3a2, MUZZLE = 0xf4dcb4, HAT = 0x3c8f88, BAND = 0x24595f, CHEEKS = 0xd49a64, WOOD = [0xc98d4c, 0xdba862, 0x9c6438] as const, BLUSH = 0xee8f74, BROW = 0x7c4a35;
const HEAD: Egg = { at: O, size: [0.33, 0.29, 0.29] };
/** Where the mouthpiece is, from the middle of its feet. */
const LIPS: P = [0, 0.86, 0.55];
/** How big its head is for its body. */
const BIG = 1.2;

function face(mood: Mood, puffed: boolean) {
  // Its cheeks bring their own blush, see `shapes`.
  const parts = faceOn(HEAD, mood, { apart: 0.15, eyes: 0.03, w: 0.092, h: 0.108, brow: BROW, blush: BLUSH, cheek: [0.245, -0.075, 0.001] });
  // Two big front teeth, unless its lips are on the horn.
  if (!puffed) { for (const k of [-1, 1]) parts.push(part(put(new THREE.BoxGeometry(0.034, 0.062, 0.018), [k * 0.019, -0.155, 0.315], [0.1, 0, 0]), 0xfffaf0), strokeOf([[k * 0.004, -0.105, 0.342], [k * 0.05, -0.135, 0.325], [k * 0.095, -0.108, 0.3]], 0.009)); }
  else parts.push(spot(MARK, [0, -0.115, 0.34], [0.03, 0.026, 0.012]));
  return join(parts);
}
function shapes() {
  const body = new Model();
  body.add(ball(28, 20), FUR, [0, 0.42, 0], O, [0.46, 0.43, 0.42]); even(body.parts[0]!, 0.45);
  body.mark(ball(26, 18), BELLY, [0, 0.385, 0.115], O, [0.33, 0.34, 0.325]); even(body.parts[1]!, 0.45);
  for (const k of [-1, 1]) {
    // Its feet stick out in front, with the soles up.
    body.add(ball(14, 10), FUR, [k * 0.3, 0.17, 0.24], O, [0.155, 0.145, 0.18]).add(ball(14, 10), DARK, [k * 0.32, 0.125, 0.41], [-0.5, k * 0.25, 0], [0.095, 0.12, 0.05]);
    for (const x of [-0.045, 0, 0.045]) body.add(ball(8, 6), DARK, [k * 0.33 + x, 0.235 - Math.abs(x) * 0.4, 0.4], O, 0.029);
  }
  body.add(petal(12, 8), DARK, [0, 0.17, -0.34], [-0.95, 0, 0.35], [0.14, 0.4, 0.12]);
  const head = new Model();
  head.add(ball(28, 20), FUR, O, O, HEAD.size); even(head.parts[0]!, 0.7);
  head.mark(ball(20, 14), MUZZLE, [0, -0.09, 0.19], O, [0.165, 0.115, 0.135]); even(head.parts[1]!, 0.7);
  head.mark(ball(12, 8), 0x4c3040, [0, -0.045, 0.325], O, [0.045, 0.032, 0.024]);
  for (const k of [-1, 1]) head.add(ball(12, 10), FUR, [k * 0.28, 0.17, -0.02], O, [0.095, 0.1, 0.055]).mark(ball(10, 8), 0xd98a72, [k * 0.286, 0.172, 0.022], O, [0.056, 0.061, 0.027]);
  const hat = new Model();
  hat.add(lathe([[0, 0.02], [0.29, 0.005], [0.31, 0.03], [0.27, 0.052], [0.19, 0.045]], 30), HAT).add(lathe([[0.2, 0.03], [0.185, 0.16], [0.15, 0.215], [0.06, 0.205], [0, 0.185]], 28), HAT).mark(lathe([[0.206, 0.045], [0.202, 0.095]], 28), BAND);
  hat.in([0.19, 0.08, 0.02], [-0.35, 0, -0.5], () => hat.add(petal(10, 8), 0xf3e2c0, O, O, [0.05, 0.32, 0.018]).mark(petal(8, 6), 0xd5895a, [0, 0.17, 0.004], O, [0.036, 0.14, 0.02]));
  const cheek = new Model(); cheek.add(ball(20, 14), CHEEKS, O, O, 1); even(cheek.parts[0]!, 0.75); cheek.mark(ball(12, 8), BLUSH, [0, 0.05, 0.87], O, [0.42, 0.32, 0.18]);
  // The long horn runs down from the lips to its bell, which looks up a little from the sled.
  const horn = new Model(), way: P[] = [O, [0, -0.2, 0.27], [0, -0.44, 0.57], [0, -0.6, 0.78]];
  horn.add(tube(way, t => 0.036 + 0.062 * t ** 1.3, 20, 14), WOOD[0]);
  for (const t of [0.04, 0.36, 0.66, 0.92]) { const at = new THREE.CatmullRomCurve3(way.map(p => new THREE.Vector3(...p))), p = at.getPointAt(t), d = at.getTangentAt(t); horn.add(new THREE.TorusGeometry(0.04 + 0.066 * t ** 1.3, 0.016, 6, 20), WOOD[2], [p.x, p.y, p.z], [Math.asin(-d.y), 0, 0]); }
  const bell = new Model();
  bell.add(lathe([[0.1, -0.02], [0.115, 0.08], [0.15, 0.17], [0.215, 0.25], [0.3, 0.3], [0.31, 0.32], [0.285, 0.325]], 30), WOOD[0], O, [1.28, 0, 0]);
  // Only the lining is inside. Wood right behind it would show through in places.
  bell.mark(lathe([[0.284, 0.304], [0.2, 0.26], [0.12, 0.165], [0, 0.13]], 26), 0x5c3436, O, [1.28, 0, 0]);
  bell.add(new THREE.TorusGeometry(0.3, 0.02, 8, 32), WOOD[1], [0, 0.32 * Math.cos(1.28), 0.32 * Math.sin(1.28)], [1.28 - Math.PI / 2, 0, 0]);
  const sled = new Model();
  for (const k of [-1, 1]) {
    sled.add(tube([[k * 0.17, 0.05, -0.36], [k * 0.17, 0.035, 0], [k * 0.17, 0.045, 0.3], [k * 0.17, 0.14, 0.42]], () => 0.024, 16, 6), WOOD[2]);
    for (const z of [-0.2, 0.14]) sled.add(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6), WOOD[2], [k * 0.16, 0.11, z], [0, 0, k * 0.15]);
  }
  for (const z of [-0.2, 0.14]) sled.add(new THREE.CapsuleGeometry(0.024, 0.32, 3, 7), WOOD[0], [0, 0.18, z], [0, 0, Math.PI / 2]);
  const arm = (k: number) => { const s = new Model(); s.add(tube([O, [k * 0.09, -0.06, 0.2], [-k * 0.12, 0.0, 0.38], [-k * 0.29, 0.03, 0.42]], t => 0.095 - 0.03 * t, 12, 10), FUR).add(ball(12, 9), DARK, [-k * 0.31, 0.03, 0.43], O, [0.07, 0.062, 0.062]); return join(s.parts); };
  return { body: join(body.parts), head: join(head.parts), hat: join(hat.parts), cheek: join(cheek.parts), horn: join(horn.parts), bell: join(bell.parts), sled: join(sled.parts), arms: [-1, 1].map(arm), faces: { calm: face('calm', false), puff: face('calm', true), cross: face('cross', true), ouch: face('ouch', false) } };
}
export type OompawShapes = ReturnType<typeof shapes>;
let made: OompawShapes | null = null;
const SIZE = 1.04;

export class OompawFigure extends Beast {
  private readonly whole; private readonly body; private readonly head; private readonly hat; private readonly cheeks; private readonly horn; private readonly bell; private readonly sled; private readonly arms; private readonly faces;
  private puffed = 0; private tip = 0;

  /** The new version has other shapes and numbers, see blarebell-figure.ts. */
  constructor(s: OompawShapes = made ??= shapes(), private readonly numbers: () => Horn = () => HORN) {
    super();
    this.whole = this.joint(this.group); this.body = this.joint(this.whole);
    this.add(s.body, this.body);
    this.head = this.joint(this.body, [0, 0.98, 0.13]); this.head.scale.setScalar(BIG); this.add(s.head, this.head);
    this.hat = this.add(s.hat, this.head, [0.02, 0.235, -0.03]); this.hat.rotation.z = -0.12;
    this.cheeks = [-1, 1].map(k => this.add(s.cheek, this.head, [k * 0.19, -0.1, 0.16]));
    this.faces = { calm: this.add(s.faces.calm, this.head), puff: this.add(s.faces.puff, this.head), cross: this.add(s.faces.cross, this.head), ouch: this.add(s.faces.ouch, this.head) };
    this.arms = s.arms.map((shape, i) => this.add(shape, this.body, [i ? 0.36 : -0.36, 0.7, 0.14]));
    this.horn = this.joint(this.whole, LIPS); this.add(s.horn, this.horn); this.bell = this.add(s.bell, this.horn, [0, -0.6, 0.76]);
    this.sled = this.add(s.sled, this.whole, [0, 0, 1.2]);
  }

  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash, body, head } = this;
    return [{ own: { body: this.body }, flash, size: 1.1, head: { on: this.hat, at: [0, 0.03, 0], wide: 0.29 }, brow: { on: head, at: [0.15, 0.09, 0.27], turn: 0.4 }, neck: { on: body, at: [0, 0.74, 0.05], wide: 0.34 }, back: { on: body, at: [0, 0.6, -0.36], wide: 0.3 },
      hands: this.arms.map((on, i) => ({ on, at: [i ? -0.31 : 0.31, 0.04, 0.45], way: [0, 0.2, 1] })) }];
  }
  get core(): Core { return { on: this.body, at: [0, 0.5, 0], wide: 0.46 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, { blast, toot, slide, plug } = this.numbers(), time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsOf(imp.kind), breath = Math.sin(time * 2.2);
    let puff = 0.05, y = 0, tall = 1 + breath * 0.012, pitch = 0, roll = 0, nod = 0.04 + breath * 0.02, look = 0, hatUp = 0, hatTilt = -0.12, bell = 1, tip = 0, back = 0, hot = 0, size = 1, spin = 0, armsUp = 0, shake = 0, mood: keyof OompawFigure['faces'] = state === 'idle' || state === 'tired' ? 'calm' : 'puff';
    if (state === 'chase' || state === 'idle') { const walk = clamp(imp.speed / 1); roll = Math.sin(time * 9) * 0.07 * walk; y = Math.abs(Math.sin(time * 9)) * 0.05 * walk; if (state === 'idle') { look = Math.sin(time * 0.6) * 0.35; roll += Math.sin(time * 1.1) * 0.03; } }
    switch (state) {
      case 'wind': {
        // It draws in all the air there is, leans far back and goes rounder and rounder. Then it holds its breath, trembling, while the horn swells.
        const q = clamp(t / blast.warns), e = smooth(clamp(q / 0.72)), held = smooth(clamp((q - 0.68) / 0.32)); puff = 0.1 + 1.0 * e + 0.35 * held; tall = 1 + 0.1 * e - 0.07 * held; pitch = -0.24 * e; back = 0.17 * e + 0.05 * held; hatUp = 0.05 * e + 0.09 * held; nod = -0.2 * e + 0.12 * held; shake = 0.008 * e + 0.022 * held; bell = 1 - 0.12 * e + (0.42 + 0.06 * Math.sin(t * 0.07)) * held; hot = 0.12 * e + 0.3 * held; mood = held > 0.1 ? 'cross' : 'puff'; break;
      }
      case 'brace': { const e = smooth(clamp(t / toot.breath)), q = clamp(t / toot.breath); puff = 0.1 + 0.95 * e; tall = 1 + 0.07 * e; pitch = -0.13 * e; back = 0.09 * e; hatUp = 0.05 * e; nod = -0.12 * e; shake = q > 0.7 ? 0.012 : 0; bell = 1 - 0.08 * e; hot = q > 0.75 ? 0.25 : 0; mood = 'cross'; break; }
      // For whoever shoots at it: it turns its back to them, breathes in until it is round, and lets its own blast throw it backwards.
      case 'crouch': { const C = CLOSERS.oompaw, q = clamp(t / C.wind), e = smooth(clamp(q / 0.75)), held = t > C.wind - C.lock; puff = 0.1 + 1.2 * e; tall = 1 + 0.08 * e; pitch = 0.16 * e; hatUp = 0.06 * e; nod = -0.1 * e; shake = held ? 0.022 : 0.006 * e; bell = 1 - 0.1 * e + (held ? 0.35 : 0); hot = held ? 0.3 : 0.1 * e; mood = 'cross'; break; }
      case 'spring': { const q = wayDone(imp), e = 1 - smooth(clamp((q - 0.75) / 0.25)); puff = 1.2 * (1 - q); pitch = 0.42 * e; y = 0.42 * hump(q); tall = 1 - 0.08 * e; back = 0.2 * e; hatUp = 0.3 * hump(q); hatTilt = -0.12 + 0.5 * e; bell = 1 + 0.55 * e * (1 + 0.2 * Math.sin(t * 0.09)); shake = 0.016 * e; mood = 'cross'; break; }
      case 'blow': {
        // All of it at once. It is thrown back behind the horn, and its hat flies up.
        const e = Math.exp(-t / 210); puff = 1.35 * Math.exp(-t / 90) + 0.05; pitch = 0.34 * Math.exp(-t / 70) - 0.3 * hump(t / 520); back = 0.34 * e; tall = 1 - 0.2 * e; hatUp = hump(t / 640) * 0.75; hatTilt = -0.12 + smooth(clamp(t / 640)) * 6.283; bell = 1 + 0.75 * e * (1 + 0.2 * Math.sin(t * 0.09)); shake = 0.03 * e; hot = 0.3 * e; mood = t < 420 ? 'cross' : 'calm'; break;
      }
      case 'toot': { const q = clamp(t / toot.blows), e = Math.exp(-q * 2.4); puff = 1.1 * (1 - q); pitch = -0.5 * e; y = 0.22 * hump(q * 1.6); tall = 1 + 0.16 * hump(q * 2) - 0.1 * e; hatUp = hump(q) * 0.35; hatTilt = -0.12 + q * 6.28; bell = 1 + 0.42 * e * (1 + 0.25 * Math.sin(t * 0.08)); shake = 0.014 * e; mood = 'cross'; break; }
      // Belly on the horn, holding on tight.
      case 'scoot': { const e = smooth(clamp(t / 130)) * (1 - smooth(clamp((t - slide.time + 150) / 150))); pitch = 0.62 * e; y = 0.17 * e; tip = 0.0; nod = -0.5 * e; roll = Math.sin(t * 0.03) * 0.07 * e; hatUp = 0.06 * e; hatTilt = -0.12 - 0.35 * e; armsUp = -0.2 * e; mood = 'calm'; back = -0.32 * e; break; }
      case 'tired': { const e = 1 - smooth(clamp((t / blast.rests - 0.7) / 0.3)); nod = 0.16 * e; tall = 1 - 0.05 * e + Math.sin(time * 9) * 0.02 * e; back = 0.08 * e; break; }
      case 'plug': {
        // Its own blast is stuck: the bell swells, then its cheeks, then all of it.
        const q = clamp(t / plug.swells), e = smooth(q); bell = 1 + 0.55 * hump(clamp(q * 1.6)) + 0.12 * Math.sin(t * 0.05) * q; puff = 0.2 + 1.6 * e; tall = 1 + 0.12 * e; shake = 0.03 * q; hatUp = 0.12 * e; hot = 0.25 * q; mood = q > 0.25 ? 'ouch' : 'puff'; break;
      }
      case 'topple': {
        // Pop! Over backwards with its feet in the air, and up again at the end.
        const e = out3(clamp(t / 420)) - smooth(clamp((t - plug.lies + 420) / 400)); pitch = -1.42 * e; y = 0.06 * e + hump(t / 420) * 0.45; back = 0.35 * e; roll = Math.sin(time * 3) * 0.09 * e; armsUp = 1.4 * e; hatUp = hump(t / 700) * 1.1; hatTilt = -0.12 + hump(t / 900) * 5; bell = 1 + 0.5 * hump(t / 260); puff = 0.05; mood = e > 0.2 ? 'ouch' : 'calm'; look = Math.sin(time * 4) * 0.3 * e; break;
      }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / OOMPAW.hurt))); pitch = -0.22 * e; tall = 1 - 0.13 * e; roll = Math.sin(t / 28) * 0.08 * e; hatUp = 0.12 * e; mood = 'ouch'; break; }
      case 'dead': { const q = clamp(t / 420); pitch = -1.5 * out3(q); y = hump(q) * 0.6 * reacts.fling; spin = q * 2 * reacts.fling; armsUp = 1.5; hatUp = q * 0.9; hatTilt = q * 5; mood = 'ouch'; size = 1 - smooth(clamp((t - 480) / 300)); break; }
      case 'sprout': size = past(clamp(t / OOMPAW.sprout)); y = hump(t / OOMPAW.sprout) * 0.3; break;
    }
    if (state !== 'dead') tall *= 1 + springOf(imp.kind, sinceHit, 0.2);
    this.puffed += (puff - this.puffed) * Math.min(1, seconds * 18); this.tip += (tip - this.tip) * Math.min(1, seconds * 12);
    const wide = (1 / Math.sqrt(tall)) * (1 + 0.1 * Math.max(0, this.puffed - 0.5)), sx = shake * Math.sin(now * 0.09);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing + spin; this.group.scale.setScalar(SIZE * Math.max(0.01, size));
    this.body.position.set(sx, y, -back); this.body.rotation.set(pitch, 0, roll); this.body.scale.set(wide, tall, wide);
    this.head.rotation.set(nod, look, 0);
    this.hat.position.y = 0.235 + hatUp; this.hat.rotation.z = hatTilt;
    this.cheeks.forEach((c, i) => { const r = mix(0.112, 0.235, this.puffed), k = i ? 1 : -1; c.scale.setScalar(r); c.position.set(k * mix(0.18, 0.25, this.puffed), mix(-0.1, -0.155, this.puffed), mix(0.15, 0.17, this.puffed)); c.rotation.y = k * 0.75; });
    this.arms.forEach((arm, i) => { arm.rotation.set(-armsUp, 0, (i ? 1 : -1) * armsUp * 0.35); });
    const lying = state === 'topple' || state === 'dead' ? clamp(t / 250) : 0;
    this.horn.position.set(LIPS[0] + sx, LIPS[1] - 0.42 * lying, LIPS[2]); this.horn.rotation.x = -0.42 * lying; this.bell.scale.setScalar(bell);
    this.sled.rotation.z = roll * 0.4;
    for (const [name, f] of Object.entries(this.faces)) f.visible = name === mood;
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}

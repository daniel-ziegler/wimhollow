// How the Fleecer looks and moves: a lanky slate wolf in a sheep's coat, with a ribbon, floppy borrowed ears and small horns. From the concept art.
import * as THREE from 'three';
import { COAT, FLEECE, FLEECER } from '../../../rules/features/kinds/fleecer';
import type { SeenImp } from '../../fight';
import { even, petal, spot, type Egg } from '../face';
import { COLORS } from '../palette';
import { ball, Beast, faceOn, hump, join, lathe, O, part, past, put, strokeOf, TAU, type Mood, type P } from './beast';
import { Model, tube } from '../model';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

export const WOOL = [0xf6ecd6, 0xeaddc2, 0xfbf4e4] as const;
const FUR = 0x66718f, DARK = 0x4d5677, PALE = 0x98a1b9, NOSE = 0x3a3350, HORN = 0xc9a274, RIBBON = COLORS.teals[1], PINK = 0xf0a9a4, BLUSH = 0xe88a8f, MOUTH = 0x5a1f48;
/** Its hips are this high, and its legs this long. */
const HIP = 0.74, LEG = 0.7;
const SKULL: Egg = { at: O, size: [0.215, 0.195, 0.225] };

/** Puffs of wool all over an egg, but not where `skip` says so. */
function fluffy(s: Model, [x, y, z]: P, [w, h, d]: P, count: number, size: number, skip: (nx: number, ny: number, nz: number) => boolean = () => false) {
  for (let i = 0; i < count; i++) {
    const ny = 1 - (i + 0.5) / count * 2, r = Math.sqrt(1 - ny * ny), a = i * 2.39996, nx = Math.sin(a) * r, nz = Math.cos(a) * r, k = size * (0.85 + 0.3 * ((i * 0.618) % 1));
    if (!skip(nx, ny, nz)) s.add(new THREE.SphereGeometry(1, 10, 8), WOOL[i % 5 === 0 ? 1 : i % 3 === 0 ? 2 : 0], [x + nx * w, y + ny * h, z + nz * d], O, k);
  }
  s.mark(ball(14, 10), WOOL[1], [x, y, z], O, [w, h, d]);
}
/** The coat that lies on the ground, or hangs on it. */
export const coatShape = () => { const s = new Model(); fluffy(s, [0, 0, -0.03], [0.27, 0.23, 0.47], 58, 0.135, (_x, ny) => ny < -0.86); return join(s.parts); };
/** The borrowed ears, horns and cap of wool. */
const capShape = () => {
  const s = new Model();
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, front = Math.cos(a); s.add(new THREE.SphereGeometry(1, 10, 8), WOOL[i % 3]!, [Math.sin(a) * 0.185, 0.115 + 0.03 * (front < 0 ? 1 : 0), -0.02 + front * 0.12], O, 0.068 + 0.012 * (i % 2)); }
  for (const [x, y, z, r] of [[0, 0.17, -0.02, 0.12], [0.09, 0.17, -0.07, 0.1], [-0.09, 0.17, -0.07, 0.1], [0, 0.13, -0.14, 0.12]] as const) s.add(new THREE.SphereGeometry(1, 10, 8), WOOL[0], [x, y, z], O, r);
  for (const k of [-1, 1]) {
    // Floppy ears to the side.
    s.add(petal(12, 8), WOOL[1], [k * 0.19, 0.1, -0.04], [0, 0, -k * 1.9], [0.075, 0.27, 0.04]).mark(petal(10, 6), PINK, [k * 0.2, 0.1, -0.012], [0, 0, -k * 1.9], [0.045, 0.2, 0.022]);
    // Small curled horns.
    const curl = Array.from({ length: 9 }, (_, i): P => { const a = i / 8 * 4.6 - 0.6, r = 0.095 * (1 - i * 0.055); return [k * (0.165 + i * 0.007), 0.2 + Math.cos(a) * r - 0.02, -0.06 - Math.sin(a) * r]; });
    s.add(tube(curl, t => 0.043 * (1 - 0.72 * t), 18, 8), HORN);
  }
  return join(s.parts);
};

function head(mood: Mood, open: number) {
  const s = new Model(), face = faceOn(SKULL, mood, { apart: 0.098, eyes: 0.032, w: 0.066, h: mood === 'shy' ? 0.082 : 0.071, brow: DARK, blush: BLUSH, cheek: [0.15, -0.06, 0.042] });
  // The jaw below, which drops when it bites.
  s.in([0, -0.085, 0.1], [open * 0.62, 0, 0], () => { s.add(ball(14, 10), PALE, [0, -0.015, 0.1], O, [0.072, 0.036, 0.15]); if (open) { s.mark(ball(12, 8), MOUTH, [0, 0.013, 0.1], O, [0.056, 0.016, 0.125]); s.mark(ball(12, 8), COLORS.pinks[2], [0, 0.024, 0.12], O, [0.036, 0.014, 0.09]); } });
  if (mood === 'cross' || open) for (const k of [-1, 1]) s.mark(new THREE.ConeGeometry(0.016, 0.055, 6), 0xfffaf0, [k * 0.05, -0.105, 0.29], [Math.PI, 0, 0]);
  const lip = (k: number): P[] => [[k * 0.012, -0.082, 0.392], [k * 0.05, -0.1, 0.33], [k * 0.088, -0.092, 0.22], [k * 0.112, mood === 'shy' ? -0.1 : -0.062, 0.165]];
  return join([...s.parts, ...face, ...(open ? [] : [-1, 1].map(k => strokeOf(lip(k), 0.009)))]);
}
function shapes() {
  const skull = new Model();
  skull.add(ball(24, 18), FUR, O, O, SKULL.size); even(skull.parts[0]!, 0.7);
  // A long muzzle, paler below, with a dark nose at its end.
  skull.add(tube([[0, -0.03, 0.1], [0, -0.042, 0.24], [0, -0.05, 0.385]], t => 0.115 - 0.055 * t, 10, 14), FUR); even(skull.parts[1]!, 0.6);
  skull.add(ball(14, 10), FUR, [0, -0.05, 0.38], O, [0.06, 0.05, 0.045]);
  skull.add(ball(14, 10), NOSE, [0, -0.018, 0.415], O, [0.043, 0.034, 0.032]);
  for (const k of [-1, 1]) {
    // Cheeks with a tuft of fur, and its own ears, which stand up through the cap.
    skull.add(petal(8, 6), FUR, [k * 0.15, -0.05, 0.03], [0.2, 0, -k * 2.1], [0.065, 0.17, 0.07]).add(petal(8, 6), FUR, [k * 0.13, -0.1, 0.03], [0.2, 0, -k * 2.6], [0.055, 0.14, 0.06]);
    skull.in([k * 0.1, 0.13, -0.03], [0.05, 0, -k * 0.22], () => skull.add(new THREE.ConeGeometry(0.075, 0.27, 10), FUR, [0, 0.12, 0], O, [1, 1, 0.55]).mark(new THREE.ConeGeometry(0.045, 0.19, 10), PALE, [0, 0.1, 0.022], O, [1, 1, 0.5]));
    skull.mark(ball(10, 8), PALE, [k * 0.1, 0.118, 0.166], [0, 0, k * 0.4], [0.03, 0.014, 0.012]);
  }
  const body = new Model();
  body.add(tube([[0, 0.02, -0.5], [0, 0.05, -0.25], [0, 0.03, 0.12], [0, 0, 0.44]], t => 0.125 + 0.05 * Math.sin(Math.PI * t) + 0.05 * t, 16, 16), FUR).add(ball(16, 12), FUR, [0, 0.0, 0.42], O, [0.175, 0.185, 0.14]).add(ball(14, 10), FUR, [0, 0.02, -0.48], O, [0.14, 0.14, 0.12]);
  body.mark(tube([[0, -0.07, -0.3], [0, -0.09, 0.1], [0, -0.12, 0.42]], t => 0.09 + 0.03 * t, 10, 12), PALE);
  // Tufts along its back, which show that it is a bit scruffy under there.
  for (let i = 0; i < 6; i++) body.add(petal(6, 5), DARK, [0, 0.17 - Math.abs(i - 2) * 0.008, 0.3 - i * 0.14], [-1.05, 0, (i % 2 ? 1 : -1) * 0.25], [0.045, 0.14, 0.035]);
  body.add(tube([[0, 0.02, 0.38], [0, 0.17, 0.52], [0, 0.32, 0.62]], t => 0.15 - 0.03 * t, 10, 14), FUR);
  const ribbon = new Model();
  ribbon.add(new THREE.TorusGeometry(0.142, 0.028, 8, 24), RIBBON, [0, 0.21, 0.55], [1.0, 0, 0]);
  for (const k of [-1, 1]) ribbon.add(petal(8, 6), RIBBON, [0, 0.12, 0.68], [0.3, 0, -k * 1.25], [0.06, 0.18, 0.035]).add(petal(8, 6), RIBBON, [0, 0.12, 0.68], [0.35, 0, -k * 2.65], [0.04, 0.24, 0.02]);
  ribbon.add(ball(10, 8), COLORS.teals[2], [0, 0.12, 0.7], O, 0.036);
  const leg = (back: boolean) => { const s = new Model(); s.add(tube(back ? [O, [0, -0.2, 0.1], [0, -0.4, -0.1], [0, -LEG + 0.04, 0.0]] : [O, [0, -0.22, -0.05], [0, -0.42, 0.03], [0, -LEG + 0.04, 0.02]], t => (back ? 0.1 : 0.085) - 0.048 * Math.min(1, t * 1.5), 14, 10), FUR); s.add(ball(12, 8), DARK, [0, -LEG + 0.045, 0.05], O, [0.07, 0.048, 0.1]); for (const x of [-0.035, 0, 0.035]) s.mark(new THREE.ConeGeometry(0.011, 0.04, 5), 0xf3ead8, [x, -LEG + 0.035, 0.155 - Math.abs(x)], [Math.PI / 2 + 0.3, 0, 0]); return join(s.parts); };
  const wool = () => { const s = new Model(); fluffy(s, [0, -0.02, 0], [0.085, 0.12, 0.09], 12, 0.062); return join(s.parts); };
  const tail = new Model();
  tail.add(tube([O, [0, 0.03, -0.16], [0, 0.12, -0.36], [0, 0.3, -0.5]], t => 0.04 + 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8, 16, 10), FUR);
  tail.add(petal(8, 6), DARK, [0, 0.24, -0.45], [-0.55, 0, 0], [0.085, 0.26, 0.075]).add(petal(8, 6), FUR, [0, 0.1, -0.3], [-0.9, 0, 0.3], [0.06, 0.22, 0.05]).add(petal(8, 6), FUR, [0, 0.06, -0.24], [-1.25, 0, -0.3], [0.06, 0.2, 0.05]);
  const stars = lathe([[0, 0.02], [0.02, 0], [0, -0.02]], 5);
  return { skull: join(skull.parts), cap: capShape(), coat: coatShape(), body: join(body.parts), ribbon: join(ribbon.parts), front: leg(false), back: leg(true), wool: wool(), tail: join(tail.parts), stars,
    heads: { sly: head('calm', 0), cross: head('cross', 0), bite: head('cross', 1), ouch: head('ouch', 0.4), shy: head('shy', 0) }, sweat: join([part(put(ball(10, 8), O, O, [0.03, 0.045, 0.03]), 0xa9dcee), spot(0xffffff, [0.01, 0.01, 0.026], [0.008, 0.012, 0.005])]), tongue: join([part(put(petal(10, 8), [0, -0.09, 0.26], [2.5, 0, 0.2], [0.04, 0.17, 0.018]), COLORS.pinks[2])]) };
}
let made: ReturnType<typeof shapes> | null = null;
const SIZE = 1.12;

export class FleecerFigure extends Beast {
  private readonly body; private readonly neck; private readonly tail; private readonly legs; private readonly coat; private readonly cap; private readonly ribbon; private readonly heads; private readonly sweat; private readonly tongue;
  private stride = 0; private lean = 0; private turned: number | null = null;

  constructor() {
    super();
    const s = made ??= shapes();
    this.body = this.joint(this.group, [0, HIP, 0]);
    this.add(s.body, this.body);
    this.neck = this.joint(this.body, [0, 0.36, 0.68]);
    this.add(s.skull, this.neck);
    this.heads = Object.fromEntries(Object.entries(s.heads).map(([name, shape]) => [name, this.add(shape, this.neck)])) as Record<keyof typeof s.heads, THREE.Group>;
    this.tongue = this.add(s.tongue, this.neck);
    this.cap = this.add(s.cap, this.neck); this.coat = this.add(s.coat, this.body); this.ribbon = this.add(s.ribbon, this.body);
    this.tail = this.add(s.tail, this.body, [0, 0.07, -0.56]);
    this.legs = ([[-0.13, 0.36, false], [0.13, 0.36, false], [-0.12, -0.42, true], [0.12, -0.42, true]] as const).map(([x, z, back]) => { const leg = this.add(back ? s.back : s.front, this.body, [x, -0.02, z]); return { leg, wool: this.add(s.wool, leg) }; });
    this.sweat = [0, 1, 2].map(() => this.add(s.sweat, this.neck));
  }

  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, { zigzag, snap, bare } = FLEECE, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, dressed = imp.form === COAT;
    const go = clamp(imp.speed / 3.4), run = clamp((imp.speed - 1) / 2.4);
    this.stride += imp.speed * seconds * 2.75;
    let y = 0, pitch = 0, roll = 0, twist = 0, long = 1, nod = 0, look = 0, tilt = 0, wag = 0.25, tailUp = 0, hot = 0, size = 1, mood: keyof FleecerFigure['heads'] = 'sly', pant = false, sweats = !dressed && state !== 'dead';
    /** Each leg: front left and right, back left and right. */
    let legs = [0, 0, 0, 0];
    // It gallops: both front legs almost together, then both back ones, and its back bends with them.
    const beat = this.stride, bound = Math.sin(beat);
    if (state === 'chase' || state === 'idle' || state === 'flee') {
      y = Math.max(0, Math.sin(beat + 0.5)) * 0.13 * run - 0.02; pitch = Math.cos(beat) * 0.13 * run; long = 1 + bound * 0.09 * run;
      const swing = mix(0.45 * go, 0.85, run);
      legs = [Math.sin(beat) * swing, Math.sin(beat + mix(Math.PI, 0.5, run)) * swing, Math.sin(beat + Math.PI) * swing, Math.sin(beat + mix(0, Math.PI + 0.5, run)) * swing];
      nod = -pitch * 0.8 + 0.1 * run; tailUp = 0.25 * run + bound * 0.2 * run;
      // Its body leans into the circle, and its eyes stay on you.
      if (state === 'chase' && dressed && imp.speed > 1) { roll = -0.1; look = this.toward(imp) * 0.9; mood = 'cross'; }
      // Nothing to see here, only a sheep: it chews grass.
      if (state === 'idle') { const eats = clamp(Math.sin(time * 0.5) * 3) * (1 - go); nod += eats * 0.95 + Math.sin(time * 7) * 0.05 * eats; pitch += eats * 0.14; look = Math.sin(time * 0.7) * 0.4 * (1 - eats); }
      if (state === 'flee') { mood = 'shy'; look = Math.sin(time * 6) * 0.35; tailUp = -1.15; nod += 0.12; roll = Math.sin(beat * 0.5) * 0.09; }
    }
    switch (state) {
      case 'wind': case 'crouch': {
        // Down on its front paws, its back up, and a wiggle that gets faster.
        const q = state === 'wind' ? clamp(t / zigzag.crouch) : 1, e = out3(clamp(q * 1.7)), last = q > 0.78;
        y = -0.24 * e; pitch = 0.2 * e; long = 1 - 0.1 * e; twist = last ? 0 : Math.sin(t * 0.026 * (1 + q)) * 0.12 * e; legs = [-0.75 * e, -0.75 * e, 0.55 * e, 0.55 * e]; nod = -0.25 * e; tailUp = 0.5 * e; wag = 0.9; mood = 'cross'; hot = last ? 0.3 : 0;
        if (state === 'crouch') { const r = clamp(t / zigzag.between); y = -0.26 * hump(r * 0.8 + 0.1); long = 1 - 0.16 * hump(r); }
        break;
      }
      case 'pounce': case 'spring': {
        const q = clamp(t / zigzag.spring), way = state === 'pounce' ? 1 : -1;
        y = hump(q) * 0.72; pitch = mix(-0.55, 0.5, smooth(q)); long = 1 + 0.16 * hump(q); roll = way * 0.28 * hump(q); legs = [mix(-1.35, -0.5, q), mix(-1.2, -0.6, q), mix(1.25, 0.2, q), mix(1.1, 0.3, q)]; nod = -pitch * 0.8; tailUp = mix(-0.4, 0.9, q); mood = 'bite';
        break;
      }
      case 'snarl': { const q = clamp(t / snap.warns), e = out3(clamp(q * 2)); y = -0.1 * e; pitch = -0.08 * e; long = 1 - 0.13 * e; nod = 0.16 * e; tilt = Math.sin(t * 0.09) * 0.05 * e; legs = [-0.35 * e, 0.25 * e, 0.3 * e, 0.45 * e]; mood = 'cross'; tailUp = 0.5; hot = q > 0.6 ? 0.3 : 0; break; }
      case 'snap': { const q = clamp(t / snap.bites), e = hump(Math.min(1, q * 0.75 + 0.12)); y = -0.04; long = 1 + 0.22 * e; pitch = 0.12 * e; nod = -0.3 * e; legs = [-0.8 * e, -0.5 * e, 0.9 * e, 0.7 * e]; mood = q < 0.6 ? 'bite' : 'cross'; break; }
      // Out of breath, with its tongue out.
      case 'tired': { const e = 1 - smooth(clamp((t / zigzag.pants - 0.8) / 0.2)), b = Math.sin(time * 15); y = -0.07 * e + b * 0.012 * e; pitch = 0.05 * e; nod = 0.2 * e + b * 0.05 * e; legs = [-0.2 * e, 0.1 * e, 0.18 * e, 0.05 * e]; pant = true; wag = 0.1; tailUp = -0.4 * e; break; }
      case 'peel': {
        // Straight up in the air with shock, then small, with its tail between its legs.
        const q = clamp(t / bare.startled), up = clamp(q / 0.45); y = q < 0.45 ? hump(up) * 0.55 : -0.12 * out3((q - 0.45) / 0.55); pitch = q < 0.45 ? -0.35 * hump(up) : 0; legs = q < 0.45 ? [-0.9 * hump(up), 0.9 * hump(up), 0.9 * hump(up), -0.7 * hump(up)] : [0.22, 0.22, -0.25, -0.25];
        look = q < 0.45 ? 0 : Math.sin((q - 0.45) * 16) * 0.6; tailUp = q < 0.45 ? 1.2 : -1.2; mood = 'shy'; break;
      }
      case 'dress': { const q = clamp(t / bare.dress); y = -0.12 * hump(q); roll = Math.sin(t * 0.035) * 0.24 * hump(q); twist = Math.sin(t * 0.03) * 0.25 * hump(q); nod = 0.4 * hump(q); mood = 'shy'; break; }
      case 'hurt': { const e = 1 - smooth(clamp(t / FLEECER.hurt)); pitch = -0.28 * e; y = 0.08 * e; twist = Math.sin(t / 30) * 0.12 * e; nod = -0.3 * e; legs = [-0.4 * e, 0.4 * e, 0.3 * e, -0.3 * e]; mood = 'ouch'; tailUp = -0.8; break; }
      case 'dead': { const q = clamp(t / 420); y = hump(q) * 0.5 - 0.55 * smooth(clamp((q - 0.6) / 0.4)); roll = 1.5 * out3(q); legs = [-0.5, -0.3, 0.4, 0.5]; mood = 'ouch'; size = 1 - smooth(clamp((t - 480) / 300)); sweats = false; break; }
      case 'sprout': { size = past(clamp(t / FLEECER.sprout)); y = hump(t / FLEECER.sprout) * 0.3; break; }
    }
    if (sinceHit < 0.3 && state !== 'hurt' && state !== 'dead' && state !== 'peel') { const e = Math.exp(-sinceHit * 11); long *= 1 - 0.13 * e; y += 0.05 * e; if (dressed) roll += Math.sin(sinceHit * 50) * 0.07 * e; }
    const ease = Math.min(1, seconds * 13);
    // It turns its body smoothly, also between two leaps.
    this.turned = this.turned === null ? imp.facing : this.turned + Math.atan2(Math.sin(imp.facing - this.turned), Math.cos(imp.facing - this.turned)) * Math.min(1, seconds * 17);
    this.lean += (roll - this.lean) * ease;
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = this.turned; this.group.scale.setScalar(SIZE * Math.max(0.01, size));
    this.body.position.y = HIP + y; this.body.rotation.set(pitch, twist, state === 'dead' ? roll : this.lean); this.body.scale.set(1 / Math.sqrt(long), 1 / Math.sqrt(long), long);
    this.neck.rotation.set(-0.12 + nod, look, tilt); this.tail.rotation.set(tailUp, Math.sin(time * 9) * wag, 0);
    // The paws stay on the ground when it crouches, so its legs fold.
    this.legs.forEach(({ leg, wool }, i) => { leg.rotation.x = legs[i]!; leg.scale.y = y < 0 && state !== 'dead' ? Math.max(0.55, (HIP + y + (i < 2 ? -0.36 : 0.42) * Math.sin(pitch)) / HIP) : 1; wool.visible = dressed; });
    for (const [name, h] of Object.entries(this.heads)) h.visible = name === mood;
    this.tongue.visible = pant;
    this.coat.visible = this.cap.visible = this.ribbon.visible = dressed || (state === 'dress' && t > bare.dress * 0.55);
    if (this.coat.visible) { const w = 1 + 0.025 * Math.sin(this.stride * 2) * run + (sinceHit < 0.4 ? 0.16 * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 30) : 0); this.coat.scale.set(w, w, 1); }
    this.sweat.forEach((drop, i) => { const q = (time * 1.4 + i / 3) % 1; drop.visible = sweats; drop.position.set((i - 1) * 0.22 * (0.7 + q), 0.22 + hump(q) * 0.12, -0.05); drop.scale.setScalar(hump(q) + 0.01); });
    this.light(sinceHit, hot);
  }
  /** How far its head turns towards the middle of the circle. It trots with whoever it is after on its side. */
  private toward(imp: SeenImp) { return imp.id % 2 ? -0.75 : 0.75; }
}

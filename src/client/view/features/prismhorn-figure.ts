// How the Prismhorn looks: a round cut gem that sits in a bowl of stone and walks on two stubby boots, with snow on its head and one long horn of crystal.
// Its shell comes off as the two halves of a geode: cut stone outside, and rings of crystal around a warm core inside. The closer they are to closing again, the faster that glows.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { BARE, chargeOf, HALF, halfOf, PRISM, PRISMHORN, sizeOf } from '../../../rules/features/kinds/prismhorn';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import type { Egg } from '../face';
import { Model } from '../model';
import { ball, Beast, faceOn, hump, join, O, onFace, past, TAU, type P } from './beast';
import type { Strip } from './figures';
import { reactsFor, whiteAt } from './reacts';

const GEM = 0xa183ea, LIGHT = 0xb79cf4, SIDE = 0x8b70dc, DEEP = 0x7a5fd0, PALE = 0xe2d4ff, ROCK = 0x8b90a6, DARK = 0x6a6f88, SNOW = 0xf4f8fb, BROW = 0x5a4aa0, BLUSH = 0xf0a0c8, WARM = 0xffc45a;
const BODY: Egg = { at: [0, 0.68, 0], size: [0.45, 0.46, 0.43] };
type Look = 'calm' | 'cross' | 'ouch';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch'];
const shard = (m: Model, at: P, turn: P, wide: number, long: number, color: number, tip = color) => m.in(at, turn, () => m.add(new THREE.CylinderGeometry(wide * 0.82, wide, long * 0.6, 6).translate(0, long * 0.3, 0), color).add(new THREE.ConeGeometry(wide * 0.82, long * 0.4, 6).translate(0, long * 0.8, 0), tip));
/** The gem is one flat facet beside the other, in three tones, and calm where its face is. */
function facets(m: Model, half = false) {
  const all = (half ? new THREE.SphereGeometry(1, 6, 7, Math.PI, Math.PI) : new THREE.SphereGeometry(1, 9, 7).rotateY(TAU / 36)).toNonIndexed(), at = all.getAttribute('position'), tones = [GEM, LIGHT, SIDE].map(color => ({ color, spots: [] as number[] }));
  for (let i = 0; i < at.count; i += 3) {
    const sum = (of: 'getX' | 'getY' | 'getZ') => at[of](i) + at[of](i + 1) + at[of](i + 2), y = sum('getY') / 3, a = Math.atan2(sum('getX'), sum('getZ')), front = Math.abs(a) < 0.75 && y > -0.4 && y < 0.5;
    const k = front ? 0 : (Math.floor((a + Math.PI) / TAU * 9) * 2 + Math.floor(y * 3 + 9)) % 3;
    for (let j = 0; j < 3; j++) tones[k]!.spots.push(at.getX(i + j), at.getY(i + j), at.getZ(i + j));
  }
  for (const { color, spots } of tones) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(spots.length / 3 * 2), 2)); g.computeVertexNormals(); m.add(g, color, BODY.at, O, BODY.size); }
}
/** Where the light comes out between its facets. */
const RAYS = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU, up: 0.25 + 0.3 * (i % 3) }));

function shapes() {
  const body = new Model(), horn = new Model(), boot = new Model(), mote = new Model(), shell = new Model(), core = new Model();
  // The gem has few corners, so that it looks cut, and the bowl even fewer.
  facets(body);
  for (let i = 0; i < 6; i++) { const a = 1.1 + i / 6 * 4.1; body.add(new THREE.OctahedronGeometry(1, 0), i % 2 ? DEEP : PALE, [Math.sin(a) * 0.36, 0.74 + 0.1 * (i % 3), Math.cos(a) * 0.34], [0.3, a, 0.3], [0.13, 0.17, 0.09]); }
  body.add(new THREE.SphereGeometry(1, 8, 5, 0, TAU, Math.PI * 0.56, Math.PI * 0.44), ROCK, [0, 0.66, 0], O, [0.51, 0.5, 0.49]);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; body.add(new THREE.DodecahedronGeometry(1, 0), i % 2 ? DARK : ROCK, [Math.sin(a) * 0.43, 0.47 + 0.03 * (i % 3), Math.cos(a) * 0.41], [i, a, 0], [0.13, 0.085, 0.1]); }
  body.add(ball(16, 8), SNOW, [0, 1.06, -0.05], [-0.1, 0, 0], [0.23, 0.1, 0.21]).add(ball(10, 7), SNOW, [0.17, 1.05, -0.03], O, [0.1, 0.065, 0.1]).add(ball(10, 7), SNOW, [-0.15, 1.05, -0.13], O, [0.11, 0.07, 0.11]);
  // The horn stands on its brow and points up and ahead, with rings around it.
  shard(horn, O, O, 0.1, 0.78, PALE, 0xffffff);
  for (const [y, w] of [[0.06, 0.13], [0.2, 0.115], [0.33, 0.105]] as const) horn.add(new THREE.CylinderGeometry(w, w * 1.06, 0.05, 6), DEEP, [0, y, 0], [0, 0.5, 0]);
  boot.add(new THREE.CylinderGeometry(0.1, 0.13, 0.22, 6), DARK, [0, 0.13, 0]).add(new THREE.DodecahedronGeometry(1, 0), ROCK, [0, 0.07, 0.06], O, [0.15, 0.08, 0.19]).mark(ball(9, 6), SNOW, [0, 0.13, 0.12], O, [0.08, 0.035, 0.08]);
  mote.add(new THREE.OctahedronGeometry(1, 0), PALE, O, O, [0.055, 0.105, 0.055]);
  // One half, whose inside looks ahead.
  facets(shell, true);
  shell.add(new THREE.SphereGeometry(1, 6, 5, Math.PI, Math.PI, Math.PI * 0.56, Math.PI * 0.44), ROCK, [0, 0.66, 0], O, [0.51, 0.5, 0.49]);
  for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + (i + 0.5) / 5 * Math.PI; shell.add(new THREE.DodecahedronGeometry(1, 0), i % 2 ? DARK : ROCK, [Math.sin(a) * 0.43, 0.47 + 0.03 * (i % 3), Math.cos(a) * 0.41], [i, a, 0], [0.13, 0.085, 0.1]); }
  shell.add(ball(12, 7), SNOW, [0, 1.06, -0.13], [-0.2, 0, 0], [0.2, 0.09, 0.13]);
  ([[1.06, ROCK], [0.94, DEEP], [0.82, PALE], [0.66, LIGHT], [0.5, 0xffffff]] as const).forEach(([k, color], n) => shell.add(new THREE.CylinderGeometry(1, 1, 1, 13), color, [0, 0.67, 0.008 * n], [Math.PI / 2, 0, 0], [0.455 * k, 0.02, 0.465 * k]));
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, r = 0.25 + 0.05 * (i % 2); shard(shell, [Math.sin(a) * r, 0.67 + Math.cos(a) * r, 0.02], [Math.PI / 2 - 0.35 * Math.cos(a), 0.35 * Math.sin(a), 0], 0.05, 0.13 + 0.04 * (i % 3), i % 2 ? LIGHT : PALE, 0xffffff); }
  core.mark(new THREE.OctahedronGeometry(1, 0), WARM, [0, 0.67, 0.05], O, [0.15, 0.17, 0.1]);
  const heart = (color: number) => { const m = new Model(); for (const { a, up } of RAYS) { const c = Math.cos(up); m.mark(new THREE.OctahedronGeometry(1, 0), color, [Math.sin(a) * c * 0.455, 0.68 + Math.sin(up) * 0.47, Math.cos(a) * c * 0.435], [0, a, 0], [0.05, 0.14, 0.03]); } m.mark(new THREE.TorusGeometry(0.5, 0.022, 5, 10), color, [0, 0.62, 0], [Math.PI / 2, 0, 0]); return join(m.parts); };
  const face = (look: Look) => join([...faceOn(BODY, look, { apart: 0.16, eyes: 0.09, w: 0.082, h: 0.092, brow: BROW, blush: BLUSH, cheek: [0.275, -0.02, 0.05] }), ...onFace(BODY, look === 'cross' ? 'frown' : look === 'ouch' ? 'oh' : 'smile', -0.035, look === 'ouch' ? 0.05 : 0.042)]);
  return { body: join(body.parts), horn: join(horn.parts), boot: join(boot.parts), mote: join(mote.parts), warm: heart(WARM), shell: join(shell.parts), core: join(core.parts), faces: Object.fromEntries(LOOKS.map(l => [l, face(l)])) as Record<Look, THREE.BufferGeometry> };
}
let made: ReturnType<typeof shapes> | null = null;

export class PrismhornFigure extends Beast {
  private readonly whole; private readonly trunk; private readonly horn; private readonly warm; private readonly shell; private readonly heart; private readonly boots: THREE.Group[]; private readonly motes: THREE.Group[]; private readonly faces: Record<Look, THREE.Group>;
  private stride = 0; private pitch = 0; private low = 0; private lowers = 0; private big = 0;
  constructor() {
    super();
    const s = made ??= shapes();
    this.whole = this.joint(this.group); this.trunk = this.joint(this.whole); this.add(s.body, this.trunk);
    this.horn = this.add(s.horn, this.trunk, [0, 0.98, 0.24]); this.warm = this.add(s.warm, this.trunk);
    this.shell = this.add(s.shell, this.group); this.heart = this.add(s.core, this.shell);
    this.faces = Object.fromEntries(LOOKS.map(l => [l, this.add(s.faces[l], this.trunk)])) as Record<Look, THREE.Group>;
    this.boots = [-1, 1].map(x => this.add(s.boot, this.whole, [x * 0.2, 0, 0]));
    this.motes = [0, 1, 2, 3].map(() => this.add(s.mote, this.whole));
  }
  get bare() { return Object.values(this.faces); }
  get spots(): Spots[] {
    const { trunk, horn, flash } = this;
    return [{ own: { trunk, horn, boots: this.boots }, flash, size: 1.15, head: { on: trunk, at: [0, 1.05, -0.04], wide: 0.25 }, brow: { on: trunk, at: [0.15, 0.82, 0.38], turn: 0.35 }, neck: { on: trunk, at: [0, 0.5, 0], wide: 0.42 }, back: { on: trunk, at: [0, 0.75, -0.38], wide: 0.25 }, hands: this.boots.map(on => ({ on, at: [0, 0.07, 0.22] as P, way: [0, 0.2, 1] as P })) }];
  }
  get core(): Core { return { on: this.trunk, at: [0, 0.68, 0], wide: 0.38 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, isShell = halfOf(imp.form) > 0;
    this.whole.visible = !isShell; this.shell.visible = isShell;
    if (isShell) this.lie(imp, now); else this.stand(imp, now, seconds, state, t);
  }
  /** One half of a shell. */
  private lie(imp: SeenImp, now: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, big = PRISM.body[sizeOf(imp.form)]! * 1.12;
    let up = 0, pitch = 0, roll = 0, size = 1, hot = 0, beat = 3;
    switch (state) {
      case 'tumble': { const q = clamp(t / HALF.flies); up = 0.9 * hump(q); pitch = -TAU * out3(q); break; }
      case 'scoot': { const late = clamp((t - HALF.lies + 350) / 350); pitch = -0.22 * hump(clamp(t / 260)); roll = Math.sin(t * 0.06) * 0.1 * late; beat = 5; break; }
      // It rocks along, faster and faster.
      case 'rush': { const q = clamp(t / 2200); roll = Math.sin(t * (0.012 + 0.004 * q)) * 0.16; up = 0.07 * Math.abs(Math.sin(t * 0.012)); pitch = 0.1; beat = 7 + 9 * q; hot = 0.22 * q * (0.5 + 0.5 * Math.sin(time * beat)); break; }
      case 'dead': { const q = clamp(t / 260); size = (1 + 0.2 * q) * (1 - smooth(q)); break; }
      default:
    }
    const jolt = sinceHit < 0.5 ? reactsFor(imp).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, full = Math.max(0.01, size * big);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(full);
    this.shell.position.y = up - 0.16; this.shell.rotation.set(pitch, 0, roll + 0.12 * jolt);
    this.heart.scale.setScalar(1); const glow = 1 + 0.25 * Math.sin(time * beat); this.heart.scale.set(glow, 1, glow);
    // Only half white, because the whole of it is one light color then.
    this.light(Math.min(0.55, whiteAt(imp, now)), hot);
  }
  private stand(imp: SeenImp, now: number, seconds: number, state: SeenImp['state'], t: number) {
    const time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, go = clamp(imp.speed / 3), winds = imp.mad ? PRISM.again : PRISM.wind;
    this.stride += imp.speed * seconds * 2.8;
    /** lowers: how far the horn points ahead. warm: how much of its light shows. */
    let pitch = 0.05 * go, low = 0, up = Math.abs(Math.sin(this.stride)) * 0.11 * go, roll = Math.sin(this.stride) * 0.09 * go, size = 1, hot = 0, lowers = 0, spin = 0, look: Look = 'calm', rush = 11, shines = 0, apart = 1;
    switch (state) {
      case 'chase': look = 'cross'; break;
      case 'peel': { const q = clamp(t / PRISM.shines); up = 0.35 * smooth(q); spin = 9 * q * q; shines = q; roll = Math.sin(t * 0.07) * 0.05 * q; apart = 1 + 0.7 * q; look = 'cross'; rush = 20; break; }
      // Two halves have just closed.
      case 'gather': { const q = clamp(t / HALF.closes); size = 0.75 + 0.25 * past(q); up = 0.45 * hump(q); shines = 1 - q; spin = TAU * out3(q); look = 'cross'; break; }
      case 'wind': { const e = out3(clamp(t / 260)), held = t > winds - PRISM.lock; lowers = e; pitch = 0.16 * e; low = 0.06 * e; look = 'cross'; hot = held ? 0.38 : 0; roll = held ? 0 : Math.sin(t * 0.03) * 0.05; rush = 18; break; }
      case 'pounce': lowers = 1; pitch = 0.24; up = 0.08 * Math.abs(Math.sin(t * 0.03)); look = 'cross'; rush = 34; break;
      case 'tired': { const w = 1 - smooth(clamp((t - PRISM.rest + 250) / 250)); low = 0.07 * w + 0.015 * Math.sin(time * 9) * w; look = 'ouch'; lowers = 0.4 * w; break; }
      case 'hurt': case 'stunned': look = 'ouch'; pitch = -0.2; break;
      case 'dead': { const q = clamp(t / 420); roll = 1.4 * smooth(q); size = 1 - smooth(clamp((t - 440) / 250)); look = 'ouch'; break; }
      case 'sprout': size = past(clamp(t / PRISMHORN.sprout)); break;
      default:
    }
    // Without its shell it is smaller, until a new one has grown.
    const wide = PRISM.body[sizeOf(imp.form)]! * (imp.form & BARE ? 0.84 : 1); this.big = this.big ? this.big + (wide - this.big) * Math.min(1, seconds * 7) : wide;
    const ease = Math.min(1, seconds * rush); this.pitch += (pitch - this.pitch) * ease; this.low += (low - this.low) * ease; this.lowers += (lowers - this.lowers) * ease;
    const jolt = sinceHit < 0.5 ? reactsFor(imp).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = 1 - 0.12 * jolt, full = Math.max(0.01, size * this.big);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing + spin; this.group.scale.set(full / Math.sqrt(tall), full * tall, full / Math.sqrt(tall));
    this.whole.position.y = up; this.trunk.position.y = -this.low; this.trunk.rotation.set(this.pitch, 0, roll);
    this.horn.rotation.x = mix(0.42, 1.36, this.lowers); this.horn.position.set(0, mix(0.98, 0.9, this.lowers), mix(0.24, 0.33, this.lowers));
    this.boots.forEach((b, i) => { const w = Math.sin(this.stride + (i ? Math.PI : 0)) * go; b.position.set((i ? 1 : -1) * 0.2, Math.max(0, w) * 0.1, 0.02 + 0.13 * w); b.rotation.x = -0.4 * w; });
    this.motes.forEach((m, i) => { const a = time * 0.9 + i / 4 * TAU, far = 0.72 * apart; m.position.set(Math.sin(a) * far, 0.75 + 0.16 * Math.sin(time * 1.7 + i * 2), Math.cos(a) * far); m.rotation.set(0.3, time * 2 + i, 0); });
    this.warm.visible = shines > 0.05; this.warm.scale.setScalar(0.94 + 0.1 * clamp(shines));
    const seen: Look = look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look;
    for (const name of LOOKS) this.faces[name].visible = name === seen;
    // Only half white, because the whole of it is one light color then.
    this.light(Math.min(0.55, whiteAt(imp, now)), hot);
  }
}
export const tallOfPrism = (imp: SeenImp) => (halfOf(imp.form) ? 1.45 : 1.75) * PRISM.body[sizeOf(imp.form)]! + 0.05;
/** The way that it charges. */
export function prismStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { state, t } = imp;
  if (halfOf(imp.form)) return null;
  const strip = { ...chargeOf(size, reach, imp.form), look: 'charge' as const };
  return state === 'wind' ? { ...strip, fill: clamp(t / ((imp.mad ? PRISM.again : PRISM.wind) - 60)), show: clamp(t / 110), aims: true } : state === 'pounce' ? { ...strip, fill: 1, show: 1 - clamp(t / PRISM.run), aims: false } : null;
}

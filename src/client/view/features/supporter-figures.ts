// How the Drizzlepot looks and moves: a pitcher plant full of water. Its water in the air is in pour.ts, and its pool in tending.ts.
import * as THREE from 'three';
import { AT_PERSON, DRIZZLEPOT } from '../../../rules/features/kinds/drizzlepot';
import { RAGE, RAGES } from '../../../rules/features/kinds/drizzlepot-rage';
import { SHY, SHY_KIND } from '../../../rules/features/kinds/shy';
import { clamp, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { yours } from '../mountain/ground';
import { ball, Beast, faceOn, hump, join, lathe, O, onFace, past, TAU, type Mood, type P } from './beast';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { reactsFor, whiteAt } from './reacts';

type Look = 'calm' | 'cross' | 'ouch';
type Faces = Readonly<Record<Look, THREE.BufferGeometry>>;
const LOOKS = ['calm', 'cross', 'ouch'] as const;
const facesOf = (egg: Egg, numbers: Parameters<typeof faceOn>[2], mouth: readonly [y: number, w: number], more: (mood: Look) => THREE.BufferGeometry[] = () => []): Faces =>
  Object.fromEntries(LOOKS.map(m => [m, join([...faceOn(egg, m as Mood, numbers), ...(mouth[1] ? onFace(egg, m === 'calm' ? 'smile' : m === 'ouch' ? 'oh' : 'frown', ...mouth) : []), ...more(m)])])) as unknown as Faces;
/** A leaf that is thick enough for a line all round, along +y. */
const blade = () => petal(8, 7);

/** What every pose sets. */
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
  /** Its own part of the pose, after what every supporter does. */
  protected abstract own(imp: SeenImp, p: Pose, time: number, seconds: number): void;
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), sp = clamp(imp.speed / 2.6);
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
    this.light(whiteAt(imp, now), p.hot);
  }
}

// The Drizzlepot.
const PITCHER = { green: 0x7fb24f, deep: 0x4f8a45, lip: 0xd9527a, lipPale: 0xf2a0b0, lid: 0x94c45a, water: 0x6fd0e0, shine: 0xdff8fa, root: 0x6b7a3a, vein: 0xc2607a } as const;
const POT: Egg = { at: [0, 0.42, 0], size: [0.4, 0.42, 0.38] }, MOUTH = 0.92;
/** What it looks like once it is full of its own water and angry: deep blue from the ground up, with foam where that ends. */
const FILLED = { green: 0x2f86c2, deep: 0x1f5f9c, vein: 0xa8e6ee } as const;
function potBody(PITCHER: { readonly [K in 'green' | 'deep' | 'lip' | 'lipPale' | 'vein']: number }) {
  const body = new Model();
  // Round below, a narrow neck, and wide again at the lip.
  body.add(lathe([[0.02, 0.08], [0.2, 0.1], [0.34, 0.2], [0.4, 0.38], [0.37, 0.56], [0.27, 0.72], [0.235, 0.8], [0.27, 0.88], [0.3, MOUTH], [0.24, MOUTH - 0.02], [0.2, 0.8]], 30), PITCHER.green); even(body.parts[0]!, 0.45);
  body.add(new THREE.TorusGeometry(0.285, 0.062, 10, 30), PITCHER.lip, [0, MOUTH, 0], [Math.PI / 2, 0, 0]);
  // Pale ridges on the lip.
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; body.mark(ball(6, 5), PITCHER.lipPale, [Math.sin(a) * 0.3, MOUTH + 0.045, Math.cos(a) * 0.3], [0, a, 0], [0.018, 0.022, 0.05]); }
  // Two wings run down its front, as on a real one, with the face between them.
  for (const s of [-1, 1]) body.add(tube([[s * 0.24, 0.8, 0.16], [s * 0.35, 0.6, 0.22], [s * 0.37, 0.4, 0.2], [s * 0.27, 0.18, 0.18]], t => 0.03 * Math.sin(Math.PI * (0.12 + 0.8 * t)) + 0.008, 14, 7), PITCHER.deep);
  for (const [a, y] of [[2.2, 0.5], [2.9, 0.62], [3.6, 0.42], [4.2, 0.56], [3.1, 0.34], [1.8, 0.3], [4.6, 0.3]] as const) { const r = 0.385 - Math.abs(y - 0.4) * 0.16; body.spot(PITCHER.vein, [Math.sin(a) * r, y, Math.cos(a) * r * 0.98], [0.035, 0.05, 0.035]); }
  return join(body.parts);
}
function pot() {
  const water = new Model(); water.mark(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 24), PITCHER.water); water.mark(ball(10, 6), PITCHER.shine, [-0.08, 0.012, -0.06], [0, 0.6, 0], [0.075, 0.008, 0.026]);
  // The lid stands up behind the mouth like a hood.
  const lid = new Model(); lid.add(tube([[0, 0, 0], [0, 0.12, -0.05], [0, 0.22, -0.02]], () => 0.035, 8, 7), PITCHER.deep); lid.add(blade(), PITCHER.lid, [0, 0.14, -0.04], [0.55, 0, 0], [0.27, 0.42, 0.05]); lid.add(blade(), PITCHER.lip, [0, 0.18, 0.012], [0.55, 0, 0], [0.05, 0.31, 0.03]);
  const arm = (s: number) => { const m = new Model(); m.add(blade(), PITCHER.lid, O, [0.2, 0, -s * 1.45], [0.105, 0.36, 0.035]); m.add(blade(), PITCHER.deep, [0, 0, 0.03], [0.2, 0, -s * 1.45], [0.018, 0.28, 0.018]); return join(m.parts); };
  const foot = new Model(); foot.add(ball(12, 8), PITCHER.root, [0, 0.055, 0.03], O, [0.105, 0.065, 0.14]);
  return { body: potBody(PITCHER), filled: potBody({ ...PITCHER, ...FILLED }), water: join(water.parts), lid: join(lid.parts), arms: [1, -1].map(arm), foot: join(foot.parts), faces: facesOf(POT, { apart: 0.145, eyes: 0.06, w: 0.066, h: 0.08, brow: PITCHER.deep, blush: 0xe88a8a, cheek: [0.235, -0.03, 0.05] }, [-0.075, 0.042]) };
}
let pots: ReturnType<typeof pot> | null = null;
const MOUTHS = new Map<number, THREE.Vector3>();
/** Where water leaves the lip of this one, as it is drawn now. */
export const mouthOf = (imp: SeenImp) => MOUTHS.get(imp.id) ?? new THREE.Vector3(imp.x + Math.sin(imp.facing) * 0.9, 0.6, imp.z + Math.cos(imp.facing) * 0.9);
export class DrizzlepotFigure extends Supporter {
  private readonly lid; private readonly water; private readonly arms; private readonly plain; private readonly filled;
  constructor() {
    const s = pots ??= pot(); super(s.faces, null, s.foot, 0.15, 1.12);
    this.plain = this.add(s.body, this.body); this.filled = this.add(s.filled, this.body); this.water = this.add(s.water, this.body, [0, 0.84, 0]); this.lid = this.add(s.lid, this.body, [0, MOUTH, -0.27]);
    this.arms = s.arms.map((a, i) => this.add(a, this.body, [i ? -0.36 : 0.36, 0.5, 0.04]));
  }
  get spots(): Spots[] { const { flash, body } = this; return [{ flash, head: { on: body, at: [0, MOUTH + 0.03, 0], wide: 0.34 }, brow: { on: body, at: [0.15, 0.6, 0.35], turn: 0.4 }, neck: { on: body, at: [0, 0.76, 0], wide: 0.27 }, back: { on: body, at: [0, 0.5, -0.34], wide: 0.26 }, hands: this.arms.map((on, i) => ({ on, at: [i ? -0.33 : 0.33, 0.04, 0.05], way: [i ? -1 : 1, 0, 0.4] })) }]; }
  get core(): Core { return { on: this.body, at: [0, 0.45, 0], wide: 0.38 }; }
  protected own(imp: SeenImp, p: Pose, time: number) {
    const { state, t } = imp;
    let lid = 0.1 + Math.sin(time * 1.7) * 0.05 + p.walk * Math.sin(this.stride * 2) * 0.15, level = 0;
    // It leans back and fills to the brim, then tips over with the whole body, and pours.
    // For its friends it only bobs up and tips at once.
    if (state === 'swell') { const person = imp.form === AT_PERSON, q = clamp(t / DRIZZLEPOT.swells), back = person ? out3(clamp(q * 1.6)) : 0.35 * clamp(t / 80), on = person ? smooth(clamp((q - 0.72) / 0.28)) : smooth(clamp((t - 60) / 130)); p.pitch = -0.38 * back + 1.1 * on; p.tall = 1 + 0.14 * back - 0.08 * on; p.arms = 1.1 * back; p.roll = Math.sin(t * 0.03) * 0.04 * back; p.mood = 'cross'; p.hot = q > 0.72 ? 0.25 : 0; lid = -0.7 * back; level = 0.05 * back; }
    if (state === 'toot') { const e = smooth(clamp((t - DRIZZLEPOT.pours + 90) / 160)) * 0.6; p.pitch = 0.72 * (1 - e); p.tall = 1 + Math.sin(t * 0.022) * 0.05; p.arms = 0.9 * (1 - e); p.mood = 'cross'; lid = -0.85 * (1 - e); }
    const rages = imp.form === RAGES && state !== 'sprout';
    if (rages) {
      p.size *= 1 + (RAGE.grows - 1) * (state === 'brace' ? past(clamp((t / RAGE.turns - 0.15) / 0.7)) : 1);
      p.mood = p.mood === 'ouch' ? 'ouch' : 'cross'; level = 0.07; lid = -0.95 + Math.sin(time * 9) * 0.07;
      switch (state) {
        // It draws in its water in three gulps, and swells with each. It shakes harder and harder, and stamps.
        case 'brace': { const q = clamp(t / RAGE.turns), gulp = Math.abs(Math.sin(q * Math.PI * 3.4)), last = clamp((q - 0.8) / 0.2); p.tall = 1 + 0.2 * gulp - 0.22 * hump(last); p.roll = Math.sin(t * 0.055) * (0.05 + 0.13 * q); p.pitch = -0.3 * smooth(clamp(q * 3)) * (1 - last); p.arms = 0.5 + gulp; p.y = 0.5 * hump(last); p.hot = 0.35 * gulp; break; }
        // It leans back, and then the whole body points where the jet goes.
        case 'wind': { const q = clamp(t / RAGE.jet.warns), back = out3(clamp(q * 1.5)), on = smooth(clamp((q - 0.85) / 0.15)); p.pitch = -0.5 * back + 1.55 * on; p.tall = 1 + 0.2 * back; p.arms = 1.2 * back; p.roll = Math.sin(t * 0.05) * 0.05 * q; p.hot = q > 0.7 ? 0.3 : 0; break; }
        case 'blow': p.pitch = 1.05; p.tall = 0.96 + Math.sin(t * 0.06) * 0.04; p.arms = 1.1; p.roll = Math.sin(t * 0.07) * 0.05; break;
        case 'snarl': { const q = clamp(t / RAGE.rain.gulps); p.tall = 1 - 0.28 * out3(q); p.arms = 0.9 * q; p.roll = Math.sin(t * 0.05) * 0.05; p.hot = q > 0.7 ? 0.3 : 0; break; }
        case 'toot': { const q = (t % RAGE.rain.every) / RAGE.rain.every; p.tall = 0.85 + 0.42 * Math.exp(-q * 5); p.arms = 0.6 + 0.9 * Math.exp(-q * 5); p.pitch = -0.12; break; }
        case 'crouch': { const q = clamp(t / RAGE.burst.warns); p.tall = 1 - 0.38 * out3(q); p.roll = Math.sin(t * 0.06) * 0.08 * q; p.arms = -0.2; p.hot = q > 0.7 ? 0.35 : 0; lid = -0.2; break; }
        case 'snap': { const q = clamp(t / RAGE.burst.lasts); p.tall = 1 + 0.38 * Math.exp(-q * 4); p.y = 0.35 * hump(q); p.arms = 1.5 * (1 - q); break; }
        case 'tired': lid = -0.35; break;
      }
    }
    // The other body, full of water, comes with the second gulp.
    const full = rages && (state !== 'brace' || t > RAGE.turns * 0.42);
    this.plain.visible = !full; this.filled.visible = full;
    this.lid.rotation.x = lid; this.water.position.y = 0.84 + level;
    this.arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * p.arms; });
  }
  override pose(imp: SeenImp, now: number, seconds: number) {
    super.pose(imp, now, seconds);
    if (!this.group.visible) { MOUTHS.delete(imp.id); return; }
    // Inside the lip, so that the water comes from behind it.
    if (imp.state === 'swell' || imp.state === 'toot' || imp.form === RAGES) { this.group.updateMatrixWorld(); const mouth = this.body.localToWorld(new THREE.Vector3(0, MOUTH - 0.02, 0.2)); mouth.y -= yours.lift; MOUTHS.set(imp.id, mouth); }
  }
}

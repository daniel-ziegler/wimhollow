// The new Healer imp: a lanky camomile. Its head is the blossom, its body a thin stem with leaves for a skirt and a shawl, and it walks on roots.
// In its long right arm it holds a branch that is still growing, with a bud that opens and shines while it mends (features/healer.ts draws the beam that flows from there).
// For its large heal it twirls the branch overhead with both hands, hops, and slams it into the ground in front of it.
import * as THREE from 'three';
import { NEW_MENDER, SAP } from '../../../rules/features/kinds/new-mender';
import { clamp, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, petal, type Egg } from '../face';
import { Model, tube } from '../model';
import { yours } from '../mountain/ground';
import { ball, Beast, faceOn, hump, join, lathe, O, onFace, past, TAU, type Mood } from './beast';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { reactsFor, whiteAt } from './reacts';

const HUES = { stem: 0x9a6b42, dark: 0x6e4a32, leaf: 0x3f8a4c, pale: 0x86bf5a, white: 0xfffaf0, shade: 0xeadfca, gold: 0xf4bd3f, amber: 0xd98f2a, light: 0xd8ffa0, bud: 0x9be86a } as const;
/** Everything stands this high: the hips, the shoulders, the middle of the head. */
const HIP = 0.84, SHOULDER = 1.36, HEAD = 1.72;
const FACE: Egg = { at: O, size: [0.255, 0.24, 0.2] };
const LOOKS = ['calm', 'cross', 'ouch'] as const;
type Look = (typeof LOOKS)[number];
const blade = () => petal(8, 7);

function shapes() {
  const body = new Model();
  // Thin at the waist, with a hip and a chest that are only a little wider, like a stem with two knots.
  body.add(lathe([[0.02, HIP - 0.1], [0.1, HIP - 0.06], [0.12, HIP + 0.03], [0.075, HIP + 0.17], [0.07, HIP + 0.3], [0.11, HIP + 0.44], [0.11, SHOULDER + 0.02], [0.055, SHOULDER + 0.09], [0.05, HEAD - 0.1]], 20), HUES.stem); even(body.parts[0]!, 0.4);
  // A skirt of long leaves, and a shawl of shorter ones.
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; body.add(blade(), i % 2 ? HUES.leaf : HUES.pale, [Math.sin(a) * 0.1, HIP + 0.1, Math.cos(a) * 0.1], [2.62, a, 0], [0.085, i % 2 ? 0.3 : 0.24, 0.028]); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; body.add(blade(), i % 2 ? HUES.pale : HUES.leaf, [Math.sin(a) * 0.06, SHOULDER + 0.07, Math.cos(a) * 0.06], [2.3, a, 0], [0.075, 0.23, 0.028]); }
  const head = new Model();
  // Two rows of petals around the face. The one behind is longer and a little darker.
  for (const [count, long, wide, back, color, turn] of [[11, 0.3, 0.095, -0.07, HUES.shade, 0.5], [11, 0.26, 0.085, -0.03, HUES.white, 0]] as const)
    for (let i = 0; i < count; i++) { const a = (i + turn) / count * TAU; head.add(blade(), color, [Math.sin(a) * 0.17, Math.cos(a) * 0.17, back], [0, 0, -a], [wide, long * (0.94 + 0.06 * Math.sin(i * 2.7)), 0.03]); }
  head.add(ball(24, 18), HUES.gold, O, O, [...FACE.size]); even(head.parts.at(-1)!, 0.6);
  // Tiny buds along the edge of its face, and two leaves behind the blossom.
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; head.mark(ball(7, 5), 0xe9a935, [Math.sin(a) * 0.236, Math.cos(a) * 0.222, 0.055], O, 0.024); }
  for (const s of [-1, 1]) head.add(blade(), HUES.leaf, [s * 0.05, -0.1, -0.12], [0.3, 0, -s * 2.0], [0.075, 0.36, 0.03]);
  /** From the hip out to a knee and down to three toes. Its place is the hip. */
  const leg = (s: number) => { const m = new Model(); m.add(tube([[0, 0, 0], [s * 0.11, -0.22, 0.1], [s * 0.15, -0.42, 0.08], [s * 0.1, -0.62, -0.02], [s * 0.1, -HIP + 0.06, 0]], t => 0.05 - 0.014 * t, 14, 7), HUES.dark);
    for (const a of [-0.8, 0, 0.8]) m.add(tube([[s * 0.1, -HIP + 0.09, 0], [s * 0.1 + Math.sin(a) * 0.08, -HIP + 0.045, Math.cos(a) * 0.08], [s * 0.1 + Math.sin(a) * 0.17, -HIP + 0.02, Math.cos(a) * 0.17]], t => 0.032 * (1 - 0.6 * t), 8, 6), HUES.dark); return join(m.parts); };
  /** It hangs down, with an elbow that points out, and ends in a hand of leaves. Its place is the shoulder. */
  const arm = (s: number) => { const m = new Model(); m.add(tube([[0, 0, 0], [s * 0.15, -0.2, -0.03], [s * 0.18, -0.4, 0.04], [s * 0.14, -0.61, 0.15]], t => 0.04 - 0.01 * t, 14, 7), HUES.stem);
    for (const q of [-0.6, 0, 0.6]) m.add(blade(), HUES.pale, [s * 0.14, -0.59, 0.14], [2.5, q, s * 0.1], [0.04, 0.19, 0.02]); m.add(ball(9, 7), HUES.leaf, [s * 0.02, 0.0, 0], O, [0.07, 0.055, 0.07]); return join(m.parts); };
  // The branch bends over at its top like a crook, and the bud hangs there.
  const staff = new Model();
  staff.add(tube([[0, -0.76, 0], [0.02, -0.25, 0], [-0.02, 0.25, 0], [0.02, 0.7, 0], [0.06, 0.98, 0.02], [0.02, 1.16, 0.09], [-0.03, 1.15, 0.22], [-0.03, 1.03, 0.25]], t => 0.036 - 0.016 * t, 34, 7), HUES.dark);
  for (const [y, a] of [[0.3, 1.3], [0.55, -1.5], [0.82, 1.9], [1.06, -1.2]] as const) staff.add(blade(), y > 0.6 ? HUES.pale : HUES.leaf, [0.01, y, 0], [0.7, a, 0], [0.05, 0.2, 0.022]);
  const leaves = new Model(); for (let i = 0; i < 5; i++) leaves.add(blade(), HUES.white, O, [2.85, i / 5 * TAU, 0], [0.06, 0.19, 0.026]);
  const bud = new Model(); bud.mark(ball(14, 10), HUES.bud); bud.mark(ball(10, 8), HUES.light, [0.02, 0.03, 0.05], O, [0.5, 0.5, 0.6]);
  const face = Object.fromEntries(LOOKS.map(m => [m, join([...faceOn(FACE, m as Mood, { apart: 0.105, eyes: 0.03, w: 0.082, h: 0.1, brow: HUES.amber, blush: 0xf08a6a, cheek: [0.165, -0.055, 0.042] }), ...onFace(FACE, m === 'calm' ? 'smile' : m === 'ouch' ? 'oh' : 'frown', -0.085, 0.036)])])) as unknown as Readonly<Record<Look, THREE.BufferGeometry>>;
  return { body: join(body.parts), head: join(head.parts), legs: [1, -1].map(leg), arms: [1, -1].map(arm), staff: join(staff.parts), petals: join(leaves.parts), bud: join(bud.parts), face };
}
let made: ReturnType<typeof shapes> | null = null;

const TIP = new THREE.Vector3();
/** Where the bud of each one's staff is now, for its vine. */
const TIPS = new Map<number, { x: number; y: number; z: number }>();
export const tipOf = (imp: SeenImp) => TIPS.get(imp.id) ?? { x: imp.x, y: 1.6, z: imp.z };

/** How long each one twirls its staff, in milliseconds. A high rank is quicker. */
export const TWIRLS = new Map<number, number>();
/** The staff turns so often overhead, and faster and faster. RAISED and DROPS: when it is all the way up and when it comes down, as parts of the whole. */
const TURNS = 4, RAISED = 0.16, DROPS = 0.86;

export class MenderFigure extends Beast {
  private readonly all = this.joint(this.group);
  private readonly body = this.joint(this.all);
  private readonly head; private readonly faces: { readonly [L in Look]: THREE.Group };
  private readonly legs; private readonly arms; private readonly staff; private readonly petals; private readonly bud;
  private stride = 0; private open = 0;
  constructor() {
    super();
    const s = made ??= shapes();
    this.add(s.body, this.body); this.head = this.add(s.head, this.body, [0, HEAD, 0.03]);
    this.faces = Object.fromEntries(LOOKS.map(m => [m, this.add(s.face[m], this.head)])) as { [L in Look]: THREE.Group };
    this.legs = s.legs.map((leg, i) => this.add(leg, this.all, [i ? -0.07 : 0.07, HIP, 0]));
    this.arms = s.arms.map((arm, i) => this.add(arm, this.body, [i ? -0.13 : 0.13, SHOULDER, 0.01]));
    this.staff = this.add(s.staff, this.body); this.staff.rotation.order = 'YXZ';
    this.bud = this.add(s.bud, this.staff, [-0.03, 0.96, 0.25]); this.petals = this.add(s.petals, this.staff, [-0.03, 1.03, 0.25]);
  }
  get bare() { return LOOKS.map(m => this.faces[m]); }
  get spots(): Spots[] {
    const { flash, body, head } = this;
    return [{ flash, size: 0.85, head: { on: head, at: [0, 0.2, -0.02], wide: 0.2 }, brow: { on: head, at: [0.1, 0.12, 0.17], turn: 0.4 }, neck: { on: body, at: [0, SHOULDER + 0.1, 0], wide: 0.13 }, back: { on: body, at: [0, SHOULDER - 0.05, -0.12], wide: 0.16 },
      hands: this.arms.map((on, i) => ({ on, at: [i ? -0.14 : 0.14, -0.65, 0.17], way: [0, -1, 0.3] })) }];
  }
  get core(): Core { return { on: this.body, at: [0, 1.2, 0], wide: 0.2 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), sp = clamp(imp.speed / 2.2);
    // Like a stem in the wind, more in the head than in the feet.
    let pitch = 0, roll = Math.sin(time * 1.3) * 0.035, look = 0, nod = Math.sin(time * 1.3 - 0.7) * 0.06, tilt = Math.sin(time * 0.9) * 0.08, tall = 1 + Math.sin(time * 2) * 0.012, y = 0, size = 1, mood: Look = 'calm', walk = 0;
    /** The staff: how far it is raised, and how far it points forward. The free arm: how far out it reaches, and how far forward. */
    let lift = 0, points = 0, out = 0.12, forward = 0, open = 0;
    /** How far the staff is overhead, how far it has turned there, and how far it stands in the ground in front. */
    let over = 0, spin = 0, planted = 0;
    this.stride += imp.speed * seconds * 3.1;
    switch (state) {
      case 'idle': case 'chase': {
        // Long steps, with a dip in every one.
        walk = sp; y = -0.05 * sp * Math.abs(Math.sin(this.stride)); pitch = 0.16 * sp; roll += Math.sin(this.stride) * 0.07 * sp; look = (1 - sp) * Math.sin(time * 0.7) * 0.3; forward = Math.sin(this.stride) * 0.6 * sp; nod -= 0.1 * sp;
        break;
      }
      case 'swell': {
        const e = out3(clamp(t / SAP.raises));
        lift = 0.14 * e; points = 0.4 * e; out = 0.5 * e; open = 0.7 * e; pitch = -0.1 * e;
        break;
      }
      case 'tumble': {
        const q = clamp(t / (TWIRLS.get(imp.id) ?? SAP.warns)), up = smooth(clamp(q / RAISED)), down = clamp((q - DROPS) / (1 - DROPS)) ** 2, whirl = clamp((q - RAISED * 0.6) / (DROPS + 0.04 - RAISED * 0.6));
        // It sways with the weight of the branch, stretches to its toes, and hops before the blow.
        over = up * (1 - down); planted = down; spin = TAU * TURNS * whirl ** 1.35; open = up;
        tall += 0.09 * up - 0.2 * down; pitch = -0.1 * up + 0.42 * down; roll += Math.sin(spin) * 0.09 * over; nod = -0.12 * up + 0.3 * down; y = 0.38 * hump((q - 0.76) / 0.24); mood = 'cross';
        break;
      }
      // It leans on the staff in the ground and shakes from the blow, and then stands up again.
      case 'plug': { const q = clamp(t / SAP.stands), rise = smooth(clamp((q - 0.55) / 0.45)), shake = Math.exp(-t / 110); planted = 1 - rise; open = 1 - rise; pitch = 0.36 * (1 - rise); tall -= 0.14 * (1 - rise) - 0.07 * Math.sin(t / 26) * shake; roll += Math.sin(t / 21) * 0.05 * shake; nod = 0.2 * (1 - rise); break; }
      // It leans into the beam, and its free hand helps along, with a small push at every beat.
      case 'toot': { const beat = hump((t % SAP.every) / 380); lift = 0.14 + 0.03 * beat; points = 0.4 + 0.07 * beat; out = 0.45; forward = 1.15 + 0.15 * beat; open = 0.85 + 0.15 * beat; pitch = 0.08 + 0.05 * beat; tall += 0.02 * beat; walk = sp; break; }
      case 'tired': tall = 0.95 + Math.sin(time * 8) * 0.02; pitch = 0.2; nod = 0.32 + Math.sin(time * 8) * 0.05; out = 0.05; break;
      case 'stunned': roll = Math.sin(time * 5) * 0.2; pitch = Math.cos(time * 5) * 0.12; tilt = Math.sin(time * 5 - 0.8) * 0.4; mood = 'ouch'; out = 0.5; break;
      case 'hurt': { const q = 1 - smooth(clamp(t / NEW_MENDER.hurt)); pitch = -0.55 * q * reacts.bend; nod = -0.35 * q; out = 1.3 * q; y = 0.08 * hump(t / 300); mood = 'ouch'; break; }
      case 'dead': { const q = clamp(t / 420); pitch = -1.25 * out3(q); y = hump(q) * 0.35 * reacts.fling; size = 1 - smooth(clamp((t - 380) / 300)); mood = 'ouch'; out = 1.6; nod = 0.4; break; }
      case 'sprout': size = past(clamp(t / NEW_MENDER.sprout)); break;
    }
    const hit = sinceHit < 0.4 && state !== 'dead' ? Math.exp(-sinceHit * 9) : 0;
    if (hit) { roll += 0.12 * hit * Math.sin(sinceHit * 40); tall *= 1 - 0.1 * reacts.squash * hit * Math.cos(sinceHit * 26); if (sinceHit < 0.25) mood = 'ouch'; }
    this.open += (open - this.open) * Math.min(1, seconds * 12);
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.setScalar(Math.max(0.01, size));
    this.body.position.y = y; this.body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); this.body.rotation.set(pitch, look * 0.4, roll);
    // It looks up a little, so that its face shows from above.
    this.head.rotation.set(-0.42 + nod - pitch * 0.5, look, tilt - roll);
    this.legs.forEach((leg, i) => { const w = Math.sin(this.stride + (i ? Math.PI : 0)) * walk; leg.rotation.x = -w * 0.62; leg.position.y = HIP + Math.max(0, Math.cos(this.stride + (i ? Math.PI : 0))) * 0.09 * walk + Math.max(0, y); });
    // The left arm is free. The right one holds the staff upright, whatever the body does.
    // Overhead both hands hold it, and in the ground too.
    const up = 1 - over - planted, hands = 0.12 * Math.sin(spin) * over;
    this.arms[0]!.rotation.set(-forward * up - 1.15 * planted, 0, out * up + 2.72 * over - 0.2 * planted + hands); this.arms[1]!.rotation.set((-0.35 - lift * 2.2 - points) * up - 1.15 * planted, 0, -0.18 * up - 2.72 * over + 0.2 * planted + hands);
    this.arms.forEach(arm => arm.scale.y = 1 + 0.25 * over);
    this.staff.position.set(-0.32 * up, (0.8 + lift) * up + 2.36 * over + 0.72 * planted - y * planted, (0.22 + 0.2 * points) * up + 0.05 * over + 0.5 * planted); this.staff.rotation.set(THREE.MathUtils.lerp(points - pitch, 1.5, over), spin, -roll * up);
    const swells = 0.05 + 0.05 * this.open + 0.012 * this.open * Math.sin(now / 70);
    this.bud.scale.setScalar(swells); this.petals.scale.set(1 + 1.5 * this.open, 1 - 0.25 * this.open, 1 + 1.5 * this.open);
    for (const m of LOOKS) this.faces[m].visible = m === mood;
    this.light(whiteAt(imp, now), 0);
    if (!this.group.visible) { TIPS.delete(imp.id); TWIRLS.delete(imp.id); } else { this.group.updateMatrixWorld(); this.bud.getWorldPosition(TIP); TIPS.set(imp.id, { x: TIP.x, y: TIP.y - yours.lift, z: TIP.z }); }
  }
}

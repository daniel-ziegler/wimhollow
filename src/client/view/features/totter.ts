// How the Totterstack looks and moves: three small mushrooms that play apart, stand on each other and slam down as one.
// From the concept art. Each mushroom is drawn by itself, so a tower can lose one and get it back.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { mushroomsIn, slamOf, TOTTER, TROUPE } from '../../../rules/features/kinds/totter';
import { reactsFor, springOf, whiteAt } from './reacts';
import type { SeenImp } from '../../fight';
import { kindOf } from '../../../rules/features/kinds';
import { softBrow, even, eye, MARK, onEgg, piece, spot } from '../face';
import { flashOf, litPart } from './lit';
import { ball, lathe, Model, O, tube, type P } from '../model';
import { COLORS } from '../palette';
import { bare, join, put } from '../shapes';
import { closing, wayDone } from './closer-strip';
import type { Strip } from './figures';
import { CLOSERS, withoutWay } from '../../../rules/features/kinds/closers';
import { tells, tempoOf } from '../../../rules/features/kinds/tells';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';

const { pinks, woods } = COLORS, CREAM = 0xfff0d4, SKIN = 0xf3dcc0, BLUSH = 0xec86aa;
/** From the ground up. r: half the width of its cap, in tiles. */
const LOOKS = [
  { r: 0.4, cap: 0x4c9d90, spots: 0xe2efdc, brow: 0x3f7570, mouth: 'pout' },
  { r: 0.33, cap: 0xdfaa50, spots: 0xf8e9c8, brow: 0xa9763c, mouth: 'open' },
  { r: 0.26, cap: 0xd66f5e, spots: 0xf8e4cc, brow: 0x9c5350, mouth: 'cat' },
  // Only the stronger ones have these.
  { r: 0.225, cap: 0x4c9d90, spots: 0xe2efdc, brow: 0x3f7570, mouth: 'open' },
  { r: 0.19, cap: 0xdfaa50, spots: 0xf8e9c8, brow: 0xa9763c, mouth: 'pout' },
] as const;
type Mood = 'play' | 'angry' | 'slam' | 'sore';
/** Where the next one stands on a cap, and how high a mushroom is, in shares of r. */
const STANDS = 1.98, BACK = -0.24, HIGH = 2.12;
const SIDES = [-1, 1] as const;

function shapes(i: number) {
  const { r, cap, spots, brow, mouth } = LOOKS[i]!, egg: P = [r * 0.88, r * 0.9, r * 0.82], high = r * 0.7, wide = r * 1.04;
  const body = new Model();
  body.in([0, r * 0.84, 0], [-0.12, 0, 0], () => { body.add(ball(28, 20), SKIN, O, O, egg); even(body.parts.at(-1)!); });
  body.in([0, r * 1.42, -r * 0.14], [-0.3, 0, 0], () => {
    body.add(lathe([[0, 0.02 * high], [wide * 0.9, 0], [wide * 0.99, high * 0.04], [wide * 1.02, high * 0.16], [wide * 0.95, high * 0.42], [wide * 0.74, high * 0.72], [wide * 0.42, high * 0.93], [0, high]]), cap);
    body.mark(new THREE.CylinderGeometry(wide * 0.86, wide * 0.4, high * 0.16, 24), CREAM, [0, -high * 0.05, 0]);
    for (const [a, h, s] of [[0.1, 0.34, 1.1], [1.15, 0.5, 0.8], [2.2, 0.3, 1], [3.3, 0.5, 1], [4.3, 0.3, 0.9], [5.3, 0.5, 1.15], [0.5, 0.86, 1]] as const) {
      const q = a + i, d = Math.sqrt(1 - h * h) * wide * 0.98;
      body.mark(ball(14, 10), spots, [Math.sin(q) * d, high * (0.1 + h * 0.9), Math.cos(q) * d], [Math.acos(h * 0.96), q, 0], [wide * 0.17 * s, wide * 0.05, wide * 0.17 * s]);
    }
  });

  const face = (mood: Mood) => {
    const w = r * 0.198, h = r * 0.233, on = (x: number, y: number, out: number, parts: THREE.BufferGeometry[]) => onEgg({ at: O, size: egg }, x * egg[0], y * egg[1], out, parts);
    const both = (fn: (s: number) => THREE.BufferGeometry[]) => SIDES.flatMap(fn), sore = mood === 'sore', play = mood === 'play';
    const shut = (s: number) => SIDES.map(q => bare(piece(new THREE.CapsuleGeometry(r * 0.032, r * 0.2, 4, 8), MARK, [0, q * r * 0.062, 0], [0, 0, Math.PI / 2 + s * q * 0.62])));
    const k = r * 0.21, line = (points: readonly (readonly [number, number])[]) => bare(piece(tube(points.map(([a, b]): P => { const x = a * k / egg[0], y = -0.44 + b * k / egg[1]; return [x * egg[0], y * egg[1], Math.sqrt(1 - x * x - y * y) * egg[2] + 0.002]; }), t => 0.011 * (0.6 + 0.4 * Math.sin(Math.PI * t)), 14, 6), MARK));
    const fang = (x: number, y: number) => on(x * k / egg[0], -0.44 + y * k / egg[1], 0.004, [piece(new THREE.ConeGeometry(0.018, 0.042, 8), 0xfffaf0, [0, -0.02, 0], [Math.PI, 0, 0])]);
    const says = mood === 'angry' ? mouth : 'open';
    const lips = says === 'pout' ? [line([[-0.6, -0.2], [-0.3, 0.12], [0, 0.2], [0.3, 0.12], [0.6, -0.2]]), ...fang(0.35, 0.05)]
      : says === 'cat' ? [line([[-0.9, 0.2], [-0.65, -0.2], [-0.25, -0.2], [0, 0.18]]), line([[0, 0.18], [0.25, -0.2], [0.65, -0.2], [0.9, 0.2]]), ...both(s => fang(s * 0.45, -0.22))]
      : [...on(0, -0.44, 0, [spot(0x5a1f48, O, [k * 0.85, k * (mood === 'slam' ? 0.8 : 0.62), 0.014]), spot(pinks[2], [0, -k * 0.28, 0.006], [k * 0.5, k * 0.27, 0.012])]), ...both(s => fang(s * 0.45, 0.5))];
    const parts = [...lips, ...both(s => [
      ...on(s * 0.44, 0, sore ? 0.012 : -w * 0.05, sore ? shut(s) : eye(w, h)), ...on(s * 0.44, 0, -w * 0.05, [softBrow(w, h, s, brow, !play)]),
      ...on(s * 0.74, -0.3, 0, [spot(BLUSH, O, [w * 0.55, w * 0.32, 0.008])]),
    ])];
    return join(parts.map(p => put(p, [0, r * 0.84, 0], [-0.12, 0, 0])));
  };

  // Around the shoulder, reaching out to its side.
  const arm = (s: number) => { const hand: P = [s * r * 0.55, -r * 0.05, r * 0.35]; return join(new Model().add(tube([[-s * r * 0.1, 0, 0], [s * r * 0.4, -r * 0.1, r * 0.1], hand], () => r * 0.12), SKIN).blob(SKIN, hand, r * 0.18).parts); };
  return { body: join(body.parts), faces: { play: face('play'), angry: face('angry'), slam: face('slam'), sore: face('sore') }, arms: SIDES.map(arm), foot: join(new Model().blob(woods[1], O, [r * 0.26, r * 0.16, r * 0.36]).parts) };
}
const made: ReturnType<typeof shapes>[] = [];
/** Makes the shapes of all of them ahead, one at a time. */
export function* totterSlowly(): Generator<void> { for (let n = 0; n < LOOKS.length; n++) { made[n] ??= shapes(n); yield; } }

// Marked like people, so that nobody's see-through version shows on top of it.

/** How far each one in a tower tips when it draws back and when it lies on the ground, by how many there are. */
const DRAWN = [-0.25, -0.5, -0.8, -0.95, -1.05] as const, FLAT = [[], [1.35], [0.95, 1.8], [0.9, 1.55, 2], [0.9, 1.45, 1.75, 2], [0.9, 1.4, 1.65, 1.8, 2]] as const;
/** Where they play, beside each other: right, forward, and which way each looks. */
const APART = [[-0.72, 0, 0.5], [0.25, 0.42, -0.35], [0.7, -0.3, -0.9], [-0.2, -0.62, 0.3], [0.95, 0.4, -0.7]] as const;
/** The feet's height is at the first one's place, and its own turning is around them. */
interface Place { x: number; y: number; z: number; pitch: number; yaw: number; roll: number; arms: number; feet: boolean; size: number }

/** Where its health floats, in tiles. */
export function tallOfTotter(imp: SeenImp) {
  const inside = mushroomsIn(imp.form), high = inside.reduce((sum, i, k) => sum + LOOKS[i]!.r * (k === inside.length - 1 ? HIGH : STANDS), 0);
  return (imp.state === 'idle' ? 0.9 : high) + 0.5;
}
/** How often each has slammed in a row, because the stronger ones do every further slam faster and larger. */
const rows = new WeakMap<SeenImp, { slams: number; state: SeenImp['state'] }>();
function afterSlams(imp: SeenImp) {
  const row = rows.get(imp) ?? { slams: 0, state: imp.state }, again = imp.state === 'bounce' || imp.state === 'crouch'; rows.set(imp, row);
  if (imp.state !== row.state) { if (again) row.slams++; else if (imp.state !== 'pounce') row.slams = 0; row.state = imp.state; }
  // One that was first seen in the middle of it.
  if (again) row.slams = Math.max(1, row.slams);
  return { slams: row.slams, rank: imp.rank ?? 0, mild: imp.mild };
}
/** Both slams show where they will land. */
export function slamStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { sweeps, long, wide, wind, bounce, late, fall, down } = slamOf(imp.form, imp.gear, size * reach, afterSlams(imp)), { state, t } = imp;
  if (tells('totter') && !sweeps) return null;
  const around = sweeps ? { arc: Math.PI, look: 'plain' as const } : { look: 'slam' as const };
  if (state === 'pounce') return { long, wide, ...around, fill: 1, show: 1 - clamp((t - fall) / (down - fall)), aims: false };
  if (state !== 'wind' && state !== 'bounce' && state !== 'crouch') return null;
  return { long, wide, ...around, fill: t / (state === 'wind' ? wind : state === 'crouch' ? late : bounce), show: clamp(t / 110), aims: true };
}

class Mushroom {
  readonly group = new THREE.Group();
  readonly faces; readonly arms; private readonly feet;
  /** When it climbed on, for one that came back. */
  joined = -1e9;
  get r() { return LOOKS[this.i]!.r; }
  constructor(private readonly i: number, flash: THREE.Material) {
    const s = (made[i] ??= shapes(i)), { r } = LOOKS[i]!;
    const add = (shape: THREE.BufferGeometry, x = 0, y = 0, z = 0) => {
      const whole = litPart(shape, flash);
      whole.position.set(x, y, z); this.group.add(whole);
      return whole;
    };
    this.group.rotation.order = 'YXZ';
    add(s.body);
    this.faces = { play: add(s.faces.play), angry: add(s.faces.angry), slam: add(s.faces.slam), sore: add(s.faces.sore) };
    this.arms = SIDES.map((q, n) => add(s.arms[n]!, q * r * 0.75, r * 0.6));
    this.feet = SIDES.map(q => add(s.foot, q * r * 0.4, r * 0.08, r * 0.2));
  }
  put(p: Place, mood: Mood, tall: number, stride: number, armless: boolean) {
    const { r } = LOOKS[this.i]!, wide = p.size / Math.sqrt(tall);
    this.group.position.set(p.x, p.y, p.z); this.group.rotation.set(p.pitch, p.yaw, p.roll); this.group.scale.set(wide, tall * p.size, wide);
    for (const [name, face] of Object.entries(this.faces)) face.visible = name === mood;
    this.arms.forEach((arm, n) => { arm.visible = !armless; arm.rotation.z = SIDES[n]! * p.arms; });
    this.feet.forEach((foot, n) => { const w = Math.sin(this.i * 2 + stride + n * Math.PI); foot.visible = p.feet; foot.position.y = r * (0.08 + Math.max(0, w) * 0.28); foot.position.z = r * (0.2 + Math.cos(this.i * 2 + stride + n * Math.PI) * (stride ? 0.2 : 0)); });
  }
}

export class TotterFigure {
  readonly group = new THREE.Group();
  /** Drawn over it when it is hit. */
  private readonly flash = flashOf(COLORS.golds[3]);
  private readonly all = LOOKS.map((_, i) => new Mushroom(i, this.flash));
  private stride = 0; private form = 0;
  /** When it came down from its jump. */
  private landed = -1e9; private jumped = false;

  constructor() { this.group.add(...this.all.map(m => m.group)); }
  get bare() { return this.all.flatMap(m => Object.values(m.faces)); }
  dispose() { this.flash.dispose(); }
  /** The mushroom in the middle of the tower. */
  /** Where its step on the ladder shows. */
  get spots(): Spots[] {
    const { flash } = this;
    return this.all.map(m => ({ own: { it: m.group }, flash, size: m.r / 0.36, head: { on: m.group, at: [0, m.r * 1.55, -m.r * 0.16], wide: m.r * 0.94, tip: -0.3 }, brow: { on: m.group, at: [m.r * 0.4, m.r * 0.98, m.r * 0.74], turn: 0.45 }, neck: { on: m.group, at: [0, m.r * 0.4, 0], wide: m.r * 0.72 },
      back: { on: m.group, at: [0, m.r * 0.85, -m.r * 0.75], wide: m.r * 0.6 }, hands: m.arms.map((on, i) => ({ on, at: [SIDES[i]! * m.r * 0.58, -m.r * 0.05, m.r * 0.4], way: [SIDES[i]! * 0.4, 0, 1] })) }));
  }
  get core(): Core { const there = this.all.filter(m => m.group.visible), m = there[there.length >> 1] ?? this.all[0]!; return { on: m.group, at: [0, m.r * 0.9, 0], wide: m.r * 0.9 }; }

  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, form = withoutWay(imp.form), jumps = closing(imp), time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, reacts = reactsFor(imp), sp = clamp(imp.speed / TOTTER.speed), inside = mushroomsIn(form), n = inside.length;
    if (this.form !== form) { for (const i of inside) if (this.form && !(this.form & (1 << i))) this.all[i]!.joined = now; this.form = form; }
    const tempo = tempoOf(imp.kind); this.stride += imp.speed * seconds * 5 * tempo.strides;
    const { sweeps, wind, bounce, late, tired, long, fall, down } = slamOf(form, imp.gear, 1, afterSlams(imp));

    // The tower: lean is -1 when it is drawn back, 1 when it lies on the ground.
    let lean = 0.05 * sp, tall = 1 + Math.sin(time * 2.4) * 0.02 * (1 - sp), y = Math.abs(Math.sin(this.stride)) * 0.05 * sp * tempo.bounds, shake = 0, up = 0.9, mood: Mood = 'angry', reach = 0, tossed = 0;
    const sway = (k: number) => Math.sin(this.stride + k * 0.9) * 0.1 * sp + Math.sin(time * 2 + k) * 0.035;
    /** Nothing on the ground shows this slam, so the tower leans back further and stretches. */
    const shows = tells('totter') && !sweeps, squeezes = state === 'crouch', since = now - this.landed;
    if (jumps) { this.jumped = state === 'spring'; } else if (this.jumped) { this.jumped = false; this.landed = now; }
    switch (jumps ? 'jump' : state) {
      // For whoever shoots at it: it squeezes itself together until it trembles, shoots up and forward, and comes down with all it has.
      case 'jump': {
        const q = squeezes ? clamp(t / CLOSERS.totter.wind) : wayDone(imp), e = smooth(clamp(q * 1.25));
        if (squeezes) { tall = 1 - 0.5 * e; shake = Math.sin(now * 0.1) * 0.03 * q; lean = -0.12 * e; up = 0.9 - 0.9 * e; }
        else { const falls = clamp((q - 0.72) / 0.28); y = 4 * q * (1 - q) * 2.9; tall = 1 + 0.42 * Math.exp(-q * 3) + 0.12 * falls; lean = 0.2 * Math.sin(q * Math.PI); up = 1.5; mood = 'slam'; }
        break;
      }
      case 'wind': { const q = clamp(t / wind), e = out3(clamp(q * 1.7)); lean = -e; tall = 1 - 0.09 * e; shake = Math.sin(now * 0.055) * 0.016 * q; up = 1.3; if (shows) { lean = -1.3 * e; tall = 1 + 0.1 * e; up = 1.5; } break; }
      case 'bounce': { const q = clamp(t / (bounce * 0.62)), e = smooth(q); lean = mix(1, -0.9, e); reach = 1 - e; y = Math.sin(q * Math.PI) * 0.34; tall = 1 + 0.12 * Math.sin(q * Math.PI); up = 1.3; if (shows) { lean = mix(1, -1.3, e); tall += 0.1 * e; up = 1.5; } break; }
      // The second slam comes late: the tower holds back and trembles, until the cap it threw up is down again.
      case 'crouch': { const e = smooth(clamp(t / 300)); lean = mix(1, -1, e); reach = 1 - e; tall = 1 - 0.08 * e; shake = Math.sin(now * 0.055) * 0.016 * clamp(t / late); up = 1.3; tossed = Math.sin(clamp((t - 120) / (late - 120)) * Math.PI) * 1.5; break; }
      case 'pounce': {
        const q = clamp(t / fall), after = clamp((t - fall) / 160);
        lean = q < 1 ? mix(shows ? -1.3 : -1, 1, q * q) : 1 - 0.1 * Math.sin(after * Math.PI); reach = q; mood = 'slam'; up = 1.4;
        tall = q < 1 ? mix(0.94, 1.22, q) : 1 + 0.22 * Math.exp(-after * 4) * Math.cos(after * 9);
        break;
      }
      // Dizzy on the ground, and then up again. Now is the time to hit it.
      case 'tired': { const q = clamp(t / tired), e = smooth(clamp((q - 0.5) / 0.38)); lean = 1 - e; reach = 1 - e; mood = q < 0.6 ? 'sore' : 'angry'; shake = Math.sin(time * 9) * 0.05 * (1 - e); up = 0.2 + 0.7 * e; break; }
      case 'hurt': { const e = reacts.bend * (1 - smooth(clamp(t / TOTTER.hurt))); lean = -0.7 * e; shake = Math.sin(t / 45) * 0.12 * e; mood = 'sore'; break; }
    }
    const apart = state === 'idle' || state === 'sprout', dead = state === 'dead', gone = clamp(t / 420), grown = state === 'sprout' ? out3(clamp(t / TOTTER.sprout)) : 1;
    if ((sinceHit < 0.25 || imp.wince) && state !== 'pounce' && state !== 'wind' && state !== 'bounce' && state !== 'crouch' && state !== 'spring') mood = 'sore';
    const nudge = 0.1 * reacts.jerk * clamp(sinceHit / 0.05) * (1 - smooth(clamp((sinceHit - 0.08) / 0.3)));
    tall *= 1 + springOf(imp, sinceHit, 0.16);
    if (since < 420 && !dead) { tall *= 1 - 0.5 * Math.exp(-since / 120) * Math.cos(since / 62); mood = 'slam'; }

    this.group.visible = !(dead && t > 420);
    this.group.position.set(imp.x + Math.sin(imp.hitDir) * nudge, 0, imp.z + Math.cos(imp.hitDir) * nudge);
    this.group.rotation.y = imp.facing + (sweeps && state === 'pounce' ? Math.PI * 2 * smooth(clamp(t / down)) : 0);

    // One on the other, each a little more tipped than the one below.
    const high = inside.reduce((sum, i, k) => sum + LOOKS[i]!.r * (k === n - 1 ? HIGH : STANDS), 0);
    const at = new THREE.Vector3(0, y, Math.max(0, long + 0.4 - high * 1.2) * reach), turn = new THREE.Euler(0, 0, 0, 'YXZ'), step = new THREE.Vector3();
    let roll = 0;
    this.all.forEach((m, i) => {
      const k = inside.indexOf(i), { r } = LOOKS[i]!;
      m.group.visible = k >= 0;
      if (k < 0) return;
      const pitch = lean < 0 ? DRAWN[k]! * -lean : (FLAT[n]?.[k] ?? 0) * lean;
      roll += sway(k) * (1 - Math.abs(lean)) + shake;
      // The lowest one lies on its belly and doesn't sink into the ground.
      if (k === 0) at.y += Math.max(0, r * 0.75 - r * 0.84 * Math.cos(pitch)) * clamp(lean * 2);
      const tower: Place = { x: at.x, y: at.y + (k === n - 1 ? tossed : 0), z: at.z, pitch, yaw: k === n - 1 ? tossed * 4 : 0, roll, arms: up + Math.sin(time * 7 + i) * 0.1, feet: k === 0, size: 1 };
      at.add(step.set(0, r * STANDS * tall, r * BACK).applyEuler(turn.set(pitch, 0, roll)));

      const [right, forward, look] = n === 1 ? [0, 0, 0] : APART[k]!, hop = Math.abs(Math.sin(time * 4.2 + i * 2.1)) * (0.1 + 0.12 * clamp(Math.sin(time * 0.9 + i * 2.1) * 3)), turns = n === 1 ? 0 : look + Math.sin(time * 1.1 + i) * 0.5;
      const loose: Place = { x: right, y: hop - (1 - grown) * 1.1, z: forward, pitch: Math.sin(time * 4.2 + i) * 0.06, yaw: mix(turns, 0, sp), roll: Math.sin(time * 4.2 + i * 2.1) * 0.1, arms: 0.35 + 0.75 * clamp(Math.sin(time * 0.9 + i * 2.1) * 3), feet: true, size: 1 };

      let place = apart ? loose : tower, face = apart ? 'play' as const : mood;
      // They jump up one after another. So does one that comes back.
      const climb = state === 'gather' ? clamp((t - k * 400 / Math.max(2, n - 1)) / (TROUPE.gather - 2 * 200 - 30)) : clamp((now - m.joined) / 260);
      if (climb < 1 && !apart && !dead) { const e = smooth(climb), from = state === 'gather' ? loose : { ...loose, x: 0.85, z: -0.2 }; place = { ...tower, x: mix(from.x, tower.x, e), y: mix(from.y, tower.y, e) + Math.sin(climb * Math.PI) * (0.3 + 0.2 * k), z: mix(from.z, tower.z, e), yaw: mix(from.yaw, 0, e), pitch: tower.pitch * e, roll: tower.roll * e, arms: 1.2, feet: climb < 0.9 || k === 0 }; }
      if (state === 'tumble') {
        // Head over heels, and then it sits there and sees stars.
        const q = clamp(t / TROUPE.flight), dizzy = clamp((t - TROUPE.flight) / 200) * (1 - clamp((t - TROUPE.tumble + 250) / 250)), spin = -Math.PI * 2 * q;
        place = { ...tower, x: 0, y: Math.sin(q * Math.PI) * 0.85 + r * 0.84 * (1 - Math.cos(spin)) * (q < 1 ? 1 : 0), z: 0, pitch: spin + Math.cos(time * 8) * 0.22 * dizzy, roll: Math.sin(time * 8) * 0.22 * dizzy, arms: q < 1 ? 1.2 : -0.2 + dizzy * 0.2, feet: true };
        face = 'sore';
      }
      if (dead) { const a = k * 2.1 + 0.8; place = { ...tower, x: tower.x + Math.sin(a) * gone * 0.9 * (n > 1 ? 1 : 0), y: tower.y * (1 - gone) + Math.sin(gone * Math.PI) * 0.5 * reacts.fling, z: tower.z + Math.cos(a) * gone * 0.9 * (n > 1 ? 1 : 0), pitch: -gone * 4 * reacts.fling, arms: 1.2, feet: true, size: 1 - gone * 0.45 }; face = 'sore'; }
      m.put(place, face, apart || dead || state === 'tumble' ? 1 : tall, apart || n === 1 || k === 0 ? this.stride * 2 : 0, !apart && state !== 'gather' && !dead && k > 0 && k < n - 1);
    });
    const white = whiteAt(imp, now, 1.5);
    this.flash.opacity = clamp(white); this.flash.visible = white > 0.01;
  }
}

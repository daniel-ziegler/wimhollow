// How the Geodeer looks: a stag of grey rock with snow on its back and antlers of crystal. It is a geode, so it is drawn as two halves that fit together:
// the outside is stone, and where it splits one sees white and violet bands around a hollow full of crystals.
// A half that is alone grows crystals out of its cut side, larger and larger, until its other half is back.
import * as THREE from 'three';
import type { Core } from './cores';
import type { Spots } from './rank-looks';
import { kindOf } from '../../../rules/features/kinds';
import { chargeOf, DEER, GEODEER, grownIn, LEFT, RIGHT, STAGES } from '../../../rules/features/kinds/geodeer';
import { reactsOf } from '../../../rules/features/reacts';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import type { SeenImp } from '../../fight';
import { even, eye, MARK, onEgg, petal, softBrow, spot, type Egg } from '../face';
import { Model, tube } from '../model';
import { ball, bare, Beast, hump, join, O, part, past, put, type P } from './beast';
import type { Strip } from './figures';
import { whiteAt } from './reacts';

const ROCK = 0x8b90a6, DEEP = 0x6a6f88, LIGHT = 0xc6cad8, SNOW = 0xf4f8fb, HOOF = 0x4a4c62, GEM = 0xb06fe0, GEMS = 0xe7b6ff, BAND = 0xfaf2ff, BROW = 0x5a5f78, BLUSH = 0xd9a0b8;
const TORSO: P = [0, 0.84, -0.02], HEAD: Egg = { at: [0, 0, 0], size: [0.205, 0.195, 0.215] }, FACE: P = [0, 1.46, 0.6];
type Look = 'calm' | 'cross' | 'ouch';
const LOOKS: readonly Look[] = ['calm', 'cross', 'ouch'];

/** Half of an egg, on the side `s`, open toward the other one. Few corners, so that it looks cut from stone. */
const half = (s: number, around = 5, rows = 7) => new THREE.SphereGeometry(1, around, rows, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI);
/** The cut side of it: bands of agate around a hollow. */
function cut(m: Model, s: number, at: P, turn: P, [, high, deep]: P) {
  ([[1, DEEP], [0.88, BAND], [0.74, GEMS], [0.6, GEM], [0.42, 0x5a2a86]] as const).forEach(([much, color], i) => m.in(at, turn, () => m[i ? 'mark' : 'add'](new THREE.CircleGeometry(1, 18).rotateY(-s * Math.PI / 2), color, [-s * 0.003 * i, 0, 0], O, [1, high * much, deep * much])));
}
const shard = (m: Model, at: P, turn: P, wide: number, long: number, color: number) => m.in(at, turn, () => m.add(new THREE.CylinderGeometry(wide, wide * 0.72, long * 0.66, 5).translate(0, long * 0.33, 0), color).add(new THREE.ConeGeometry(wide, long * 0.34, 5).translate(0, long * 0.83, 0), color));

function shapes(s: 1 | -1) {
  const trunk = new Model(), head = new Model(), leg = new Model(), grown = [new Model(), new Model(), new Model()] as const;
  const body: P = [0.28, 0.29, 0.5], neck: P = [0.155, 0.35, 0.185], lean: P = [0.42, 0, 0], at: P = [0, 0.27, 0.4];
  trunk.add(half(s), ROCK, O, O, body).add(half(s, 4, 6), ROCK, at, lean, neck).add(half(s, 4, 5), LIGHT, [0, -0.03, 0.36], [0.2, 0, 0], [0.19, 0.25, 0.2]);
  cut(trunk, s, O, O, body); cut(trunk, s, at, lean, neck);
  // Snow on its back and stones in its flank.
  trunk.add(half(s, 6, 6), SNOW, [0, 0.2, -0.1], [-0.06, 0, 0], [0.215, 0.135, 0.36]);
  for (const [y, z, r] of [[-0.02, -0.25, 0.13], [0.03, 0.2, 0.11]] as const) trunk.add(new THREE.DodecahedronGeometry(1, 0), DEEP, [s * 0.2, y, z], [0.4, s, z * 9], [r * 0.75, r, r]);
  trunk.add(petal(5, 5), SNOW, [s * 0.02, 0.1, -0.46], [-2.0, 0, -s * 0.12], [0.06, 0.24, 0.05]);
  // Small crystals that stand in the hollow. While it is whole they are inside the other half.
  for (const [y, z, long, wide, up, side] of [[0, 0, 0.21, 0.05, 0, 0], [0.09, 0.13, 0.15, 0.04, 0.4, 0.3], [-0.08, 0.16, 0.14, 0.04, -0.4, 0.4], [0.07, -0.16, 0.16, 0.042, 0.35, -0.4], [-0.09, -0.13, 0.13, 0.038, -0.4, -0.3], [0.02, 0.27, 0.1, 0.03, 0, 0.6], [0.0, -0.29, 0.1, 0.03, 0, -0.6]] as const) shard(trunk, [0, y, z], [side * 0.8, 0, s * (Math.PI / 2 - up)], wide, long, y > 0.05 ? GEMS : GEM);
  head.parts.push(even(part(put(half(s, 8, 9), O, O, HEAD.size), ROCK), 0.6)); cut(head, s, O, O, HEAD.size);
  head.parts.push(even(part(put(half(s, 7, 8), [0, -0.075, 0.2], [0.15, 0, 0], [0.125, 0.1, 0.16]), LIGHT), 0.6)); cut(head, s, [0, -0.075, 0.2], [0.15, 0, 0], [0.125, 0.1, 0.16]);
  head.mark(half(s, 6, 6), 0x3d3550, [0, -0.02, 0.345], O, [0.055, 0.036, 0.03]);
  head.add(petal(7, 6), ROCK, [s * 0.16, 0.08, -0.06], [-0.35, 0, -s * 1.25], [0.07, 0.25, 0.035]).mark(petal(6, 5), GEMS, [s * 0.18, 0.09, -0.035], [-0.35, 0, -s * 1.25], [0.038, 0.17, 0.022]);
  // One antler: a beam that sweeps out and up, and crystals for points.
  const beam: P[] = [[s * 0.09, 0.15, -0.03], [s * 0.2, 0.34, -0.12], [s * 0.4, 0.52, -0.14], [s * 0.45, 0.78, -0.05]];
  head.add(tube(beam, t => 0.05 - 0.02 * t, 9, 5), GEM);
  for (const [p, turn, wide, long] of [[[s * 0.12, 0.22, -0.05], [0.95, 0, -s * 0.15], 0.034, 0.24], [[s * 0.24, 0.38, -0.12], [0.25, 0, s * 0.1], 0.042, 0.3], [[s * 0.4, 0.53, -0.13], [-0.1, 0, -s * 1.0], 0.038, 0.24], [[s * 0.43, 0.66, -0.1], [0.4, 0, s * 0.55], 0.036, 0.23], [[s * 0.45, 0.75, -0.06], [0.1, 0, -s * 0.22], 0.044, 0.28]] as const) shard(head, p, turn, wide, long, GEMS);
  leg.add(tube([[0, 0.08, 0], [0, -0.2, 0.03], [0, -0.42, -0.02], [0, -0.62, 0]], t => 0.105 - 0.062 * smooth(clamp(t * 1.7)), 8, 6), DEEP).add(new THREE.CylinderGeometry(0.052, 0.078, 0.12, 6).translate(0, -0.68, 0.01), HOOF).mark(ball(8, 6), SNOW, [0, -0.6, 0], O, [0.062, 0.028, 0.062]);
  // What grows where the other half was, in three steps: a rough shape of it, legs too.
  for (const [k, list] of ([
    [[0.05, 0.12, 0.09, 0.3, 0.3], [-0.06, -0.12, 0.085, 0.27, -0.2], [0.02, -0.33, 0.07, 0.22, 0.1], [0.36, 0.42, 0.06, 0.2, 0.5]],
    [[-0.1, 0.28, 0.085, 0.42, -0.75], [-0.1, -0.28, 0.085, 0.42, -0.75], [0.1, 0, 0.12, 0.4, 0.2], [0.62, 0.6, 0.075, 0.27, 0.3]],
    [[-0.16, 0.3, 0.07, 0.72, -1.32], [-0.16, -0.32, 0.07, 0.72, -1.32], [0.14, 0.2, 0.1, 0.42, 0.55], [0.12, -0.2, 0.1, 0.42, 0.45], [0.74, 0.55, 0.06, 0.52, 1.05]],
  ] as const).entries()) for (const [y, z, wide, long, up] of list) shard(grown[k as 0 | 1 | 2], [-s * 0.02, y, z], [z * 0.5, 0, s * (Math.PI / 2 - up)], wide, long, (y + z) % 0.04 > 0.02 ? GEMS : GEM);
  const w = 0.068, h = 0.078, stroke = (turn: number, y: number) => bare(part(put(new THREE.CapsuleGeometry(w * 0.2, w * 1.15, 3, 6), [0, y, 0], [0, 0, turn]), MARK));
  const face = (look: Look) => join([
    ...onEgg(HEAD, s * 0.118, 0.045, look === 'ouch' ? w * 0.12 : -w * 0.05, look === 'ouch' ? [-1, 1].map(q => stroke(Math.PI / 2 + s * q * 0.6, q * w * 0.36)) : eye(w, h)),
    ...(look === 'cross' ? onEgg(HEAD, s * 0.118, 0.045, 0, [softBrow(w, h, s, BROW, true)]) : []), ...onEgg(HEAD, s * 0.165, -0.045, 0, [spot(BLUSH, O, [0.036, 0.022, 0.008])])]);
  return { trunk: join(trunk.parts), head: join(head.parts), leg: join(leg.parts), grown: grown.map(g => join(g.parts)), faces: Object.fromEntries(LOOKS.map(l => [l, face(l)])) as Record<Look, THREE.BufferGeometry> };
}
let made: { 1: ReturnType<typeof shapes>; [-1]: ReturnType<typeof shapes> } | null = null;

interface Half { side: 1 | -1; group: THREE.Group; trunk: THREE.Group; head: THREE.Group; legs: THREE.Group[]; grown: THREE.Group[]; faces: Record<Look, THREE.Group> }
export class GeodeerFigure extends Beast {
  private readonly whole; private readonly halves: readonly Half[];
  private stride = 0; private pitch = 0; private low = 0; private readonly out = [0, 0, 0];
  constructor() {
    super();
    const all = made ??= { 1: shapes(1), [-1]: shapes(-1) };
    this.whole = this.joint(this.group);
    this.halves = ([1, -1] as const).map(side => {
      const s = all[side], group = this.joint(this.whole), trunk = this.joint(group, TORSO), head = this.joint(trunk, [0, FACE[1] - TORSO[1], FACE[2] - TORSO[2]]);
      this.add(s.trunk, trunk); this.add(s.head, head);
      return { side, group, trunk, head, legs: [0.31, -0.36].map(z => this.add(s.leg, group, [side * 0.15, 0.74, z])), grown: s.grown.map(g => this.add(g, trunk)), faces: Object.fromEntries(LOOKS.map(l => [l, this.add(s.faces[l], head)])) as Record<Look, THREE.Group> };
    });
  }
  get bare() { return this.halves.flatMap(h => Object.values(h.faces)); }
  get spots(): Spots[] {
    return this.halves.map(({ side, trunk, head, legs }) => ({ own: { trunk, head, legs, [side > 0 ? 'left' : 'right']: trunk }, flash: this.flash, size: 1.1, head: { on: head, at: [side * 0.08, 0.17, 0] as P, wide: 0.1 }, brow: { on: head, at: [side * 0.118, 0.12, 0.18] as P, turn: side * 0.4 }, neck: { on: trunk, at: [side * 0.08, 0.2, 0.4] as P, wide: 0.12 }, back: { on: trunk, at: [side * 0.1, 0.2, -0.1] as P, wide: 0.12 }, hands: legs.slice(0, 1).map(on => ({ on, at: [0, -0.68, 0.06] as P, way: [0, 0.2, 1] as P })) }));
  }
  get core(): Core { const at = this.halves[0]!.group.visible ? this.halves[0]! : this.halves[1]!; return { on: at.trunk, at: [0, 0, 0], wide: 0.22, long: 0.42 }; }
  pose(imp: SeenImp, now: number, seconds: number) {
    const { state, t } = imp, time = now / 1000 + imp.id * 1.7, sinceHit = (now - imp.hitAt) / 1000, whole = (imp.form & (LEFT | RIGHT)) === (LEFT | RIGHT), charge = chargeOf(imp.form, 1, 1), go = clamp(imp.speed / 3), stage = grownIn(imp.form);
    this.stride += imp.speed * seconds * 2.5;
    /** pitch: down with its head and chest above 0. apart: how far the halves have come apart. */
    let pitch = Math.sin(time * 1.3) * 0.02, low = 0, up = Math.abs(Math.sin(this.stride)) * (whole ? 0.09 : 0.14) * go, apart = 0, roll = 0, size = 1, hot = 0, nod = 0, paw = 0, gallop = go, look: Look = 'calm', rush = 11, grow = stage;
    switch (state) {
      case 'chase': look = 'cross'; break;
      // Head down, antlers first, and one hoof scrapes the ground.
      case 'wind': { const e = out3(clamp(t / 260)), held = t > charge.wind - DEER.lock; pitch = 0.2 * e; nod = 0.62 * e; low = 0.05 * e; paw = held ? 0 : Math.max(0, Math.sin(t * 0.017)); look = 'cross'; hot = held ? 0.42 : 0.1 * e; rush = 16; break; }
      case 'pounce': pitch = 0.1; nod = 0.66; low = 0.03; up = 0.1 * Math.abs(Math.sin(t * 0.02)); gallop = 1.7; look = 'cross'; rush = 30; break;
      case 'tired': { const w = 1 - smooth(clamp((t - DEER.rest[whole ? 0 : 1]! + 250) / 250)); nod = 0.45 * w; low = 0.05 * w + 0.015 * Math.sin(time * 9) * w; look = 'ouch'; break; }
      // Light breaks out of it as it cracks open.
      case 'peel': { const q = clamp(t / DEER.cracks); apart = 0.04 * Math.floor(q * 3 + 1) + 0.12 * q ** 4; roll = Math.sin(t * 0.075) * 0.035 * (0.4 + q); pitch = -0.16 * hump(q); look = 'ouch'; hot = 0.3 * q; rush = 30; break; }
      case 'tumble': up = 0.4 * hump(t / DEER.tumbles); look = 'ouch'; break;
      case 'gather': { const q = clamp(t / DEER.pushes); grow = STAGES + 0.3 * q; roll = Math.sin(t * 0.07) * 0.05 * q; look = 'cross'; hot = 0.35 * q; break; }
      case 'hurt': case 'stunned': look = 'ouch'; nod = -0.2; break;
      case 'dead': { const q = clamp(t / 450); roll = 1.45 * smooth(q) * (whole || imp.form & LEFT ? -1 : 1); apart = whole ? 0.25 * q : 0; look = 'ouch'; size = 1 - smooth(clamp((t - 480) / 250)); break; }
      case 'sprout': size = past(clamp(t / GEODEER.sprout)); break;
      default:
    }
    const ease = Math.min(1, seconds * rush); this.pitch += (pitch - this.pitch) * ease; this.low += (low - this.low) * ease;
    const jolt = sinceHit < 0.5 ? reactsOf(imp.kind).squash * Math.exp(-sinceHit * 9) * Math.cos(sinceHit * 32) : 0, tall = 1 - 0.1 * jolt;
    this.group.visible = size > 0.01; this.group.position.set(imp.x, 0, imp.z); this.group.rotation.y = imp.facing; this.group.scale.set(Math.max(0.01, size) / Math.sqrt(tall), Math.max(0.01, size) * tall, Math.max(0.01, size) / Math.sqrt(tall));
    this.whole.position.y = up;
    // The steps in which it grows come out one after the other, each with a little jump.
    for (let k = 0; k < STAGES; k++) { const to = whole ? 0 : clamp(grow - k) * (state === 'gather' ? 1.15 : 1); this.out[k]! += (to - this.out[k]!) * Math.min(1, seconds * 9); }
    const shown: Look = look === 'ouch' || sinceHit < 0.16 ? 'ouch' : look;
    for (const h of this.halves) {
      const { side } = h;
      h.group.visible = (imp.form & (side > 0 ? LEFT : RIGHT)) !== 0;
      // A half stands with its legs under its middle, and leans a little to where the other one was.
      h.group.position.x = whole ? side * apart : -side * 0.1; h.group.rotation.z = roll * (apart && state === 'dead' ? side : 1) + (whole ? -side * apart * 0.35 : side * (0.05 + 0.05 * Math.sin(this.stride * 0.5) * go));
      h.trunk.position.y = TORSO[1] - this.low; h.trunk.rotation.x = this.pitch;
      h.head.rotation.x = nod + 0.05 * Math.sin(this.stride) * go; h.head.position.set(0, FACE[1] - TORSO[1] - 0.2 * clamp(nod), FACE[2] - TORSO[2] + 0.1 * clamp(nod));
      h.legs.forEach((leg, i) => {
        const beat = this.stride + (i ? Math.PI : 0) + (side > 0 ? 0 : whole ? 0.6 : 0);
        leg.position.y = 0.74 - this.low; leg.scale.y = 1 - this.low * 1.25; leg.rotation.set(Math.sin(beat) * 0.6 * gallop * (gallop > 1 || go > 0 ? 1 : 0) - (!i && (side > 0 || !whole) ? paw * 0.75 : 0), 0, whole ? 0 : side * mix(0.02, 0.06, go));
      });
      h.grown.forEach((g, k) => { const big = this.out[k]!; g.visible = big > 0.02; g.scale.setScalar(Math.max(0.02, big)); });
      for (const name of LOOKS) h.faces[name].visible = name === shown;
    }
    this.light(whiteAt(imp.kind, sinceHit), hot);
  }
}
/** The way that it charges. */
export function deerStrip(imp: SeenImp): Strip | null {
  const { size = 1, reach = 1 } = kindOf(imp).power ?? {}, { long, wide, wind, run } = chargeOf(imp.form, size, reach), strip = { long, wide, look: 'charge' as const };
  return imp.state === 'wind' ? { ...strip, fill: clamp(imp.t / (wind - 60)), show: clamp(imp.t / 110), aims: true } : imp.state === 'pounce' ? { ...strip, fill: 1, show: 1 - clamp(imp.t / run), aims: false } : null;
}

// Kitelets over the mountain: small gliders with a kite's tail and two colors each. Like the Flapkins of the forest they are only for looks, and each browser flies its own.
import * as THREE from 'three';
import { petal, piece } from '../face';
import { inkFill, inkLine, marks, SOLID } from '../ink';
import { join, part, put } from '../shapes';
import type { Breeze } from './breeze';
import { fromMountain, highIn } from './ground';
import { COS, SIN, type Seen } from './picture';
import { mountainOf } from '../../../rules/mountain';

const roomIn = (u: number, v: number) => mountainOf({}).roomIn(u, v);

const { sin, cos, PI, abs, hypot, sign, max, min, exp, sqrt, atan2 } = Math, sides = [-1, 1] as const, WIDE = 1.12, SIZE = 0.165;
type Three = readonly [number, number, number];
type Pair = readonly [number, number];
/** Body, and the tips of its wings with ears and tail. */
const COLORS: readonly Pair[] = [[0x5bb8ef, 0xffe08a], [0xf78bb0, 0xfff1d6], [0x9a86ea, 0xa8ece2]];
/** Where they fly their rounds: right and down on the screen, how wide, and how many. */
const HOMES = [[-10.2, 30.6, 2.6, 3], [1.6, 27.4, 2.4, 2], [-9.6, 15.4, 3.2, 4], [5.4, 14.6, 3, 3], [14.6, 14.6, 2.4, 2], [-9, 5.4, 3, 3], [8.4, 2.8, 3, 3], [-9.7, -11, 3.8, 4], [4.1, -11.4, 3.6, 4], [13.3, -11, 3, 3], [2.3, -17.8, 3.4, 3], [35, 31, 3, 2], [47, 1, 3.4, 3], [89, -4, 3.4, 3], [113, 30, 3, 2], [133, 3, 3, 2]] as const;
const SHY = 1.7, FLOOR = -8;

// ---- its shape, facing +z ----
const bump = (a: number, w: number) => exp(-((a / w) ** 2));
/** Head, body and wings in one smooth skin. */
function skin([body, tip]: Pair) {
  const n = 56, m = 16, at: number[] = [], cols: number[] = [], k = new THREE.Color();
  const front = (a: number) => 0.26 * (1 - a) ** 0.9 + 0.42 * exp(-((a / 0.19) ** 4)), back = (a: number) => 0.74 * (1 - a) ** 0.85 + 0.05 * abs(sin(a * PI * 3)) * (1 - a);
  const deep = (a: number, f: number) => 0.05 * (1 - 0.75 * a) * sqrt(max(0, 1 - f * f)) + 0.2 * bump(a, 0.15) * sqrt(max(0, f > 0 ? 1 - f ** 4 : (1 - f * f) * (1 + 0.75 * f)));
  const spot = (i: number, j: number): Three => { const q = i / n * 2 - 1, x = sign(q) * abs(q) ** 1.5, a = abs(x), t = j / m * PI * 2, f = cos(t); return [x * WIDE, sin(t) * deep(a, f) + 0.16 * a * a, (f > 0 ? f * front(a) : f * back(a)) - 0.16 * a]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const q = [spot(i, j), spot(i + 1, j), spot(i + 1, j + 1), spot(i, j + 1)];
    k.set(abs((i + 0.5) / n * 2 - 1) ** 1.5 > 0.66 ? tip : body);
    for (const c of [0, 1, 2, 0, 2, 3]) { at.push(...q[c]!); cols.push(k.r, k.g, k.b); }
  }
  const shape = part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), 0);
  shape.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return shape;
}
const EAR: readonly Pair[] = [[0, 0.035], [0.25, 0.1], [0.52, 0.06], [0.78, -0.12], [0.5, -0.09], [0.22, -0.06], [0, -0.035]];
function pane(points: readonly Pair[], color: number, thick: number) {
  const s = new THREE.Shape();
  s.moveTo(...points[0]!); s.splineThru(points.slice(1).map(p => new THREE.Vector2(...p))); s.closePath();
  return part(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 2, curveSegments: 5 }).rotateX(PI / 2), color, 0, thick / 2, 0);
}
const ears = (tip: number) => join(sides.map(s => put(pane(EAR, tip, 0.03), [s * 0.06, 0.13, 0.42], [0, s > 0 ? 0.62 : PI - 0.62, 0.62], 0.8)));
/** One streamer on each side, and one at the tip: Becca asked for a simple tail. */
const tail = ([body, tip]: Pair) => join([
  part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -0.6], [0, 0.02, -1], [0, 0, -1.4], [0, 0, -1.8]].map(p => new THREE.Vector3(p[0], p[1], p[2]))), 18, 0.034, 6), body),
  ...sides.map(s => piece(petal(10, 7), tip, [0, 0.01, -1.22], [0, 0.25 * s, -s * PI / 2], [0.045, 0.42, 0.18])), piece(petal(10, 7), tip, [0, 0, -1.74], [-PI / 2, 0, 0], [0.1, 0.34, 0.05]),
]);

interface Shapes { skin: THREE.BufferGeometry; tail: THREE.BufferGeometry; ears: THREE.BufferGeometry }
function figure(shapes: Shapes, paints: readonly THREE.Material[]) {
  const group = new THREE.Group(), body = new THREE.Group();
  group.rotation.order = body.rotation.order = 'YXZ'; body.scale.setScalar(SIZE); group.add(body);
  const add = (shape: THREE.BufferGeometry) => { for (const paint of paints) { const m = new THREE.Mesh(shape, paint); m.renderOrder = 1; m.frustumCulled = false; body.add(m); } };
  /** A part that bends: `bend(v)` moves each corner of its shape at rest. */
  const soft = (shape: THREE.BufferGeometry) => {
    const own = shape.clone(), p = own.getAttribute('position') as THREE.BufferAttribute, rest = p.array.slice(), v = new THREE.Vector3();
    add(own);
    return (bend: (v: THREE.Vector3) => void) => { for (let i = 0; i < p.count; i++) { v.set(rest[i * 3]!, rest[i * 3 + 1]!, rest[i * 3 + 2]!); bend(v); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; };
  };
  /** The wings have thousands of corners but only a few distances from the body, and all corners at one distance rise by the same. */
  const wings = (() => {
    const own = shapes.skin.clone(), p = own.getAttribute('position') as THREE.BufferAttribute, at = p.array as Float32Array, rest = at.slice();
    const slots = new Map<number, number>(), slot = new Uint16Array(p.count);
    for (let i = 0; i < p.count; i++) { const a = Math.round(abs(rest[i * 3]!) * 1e5); if (!slots.has(a)) slots.set(a, slots.size); slot[i] = slots.get(a)!; }
    const far = [...slots.keys()].map(a => a / 1e5 / WIDE), up = new Float32Array(far.length);
    add(own);
    return (rise: (a: number) => number) => { far.forEach((a, i) => { up[i] = rise(a); }); for (let i = 0; i < slot.length; i++) at[i * 3 + 1] = rest[i * 3 + 1]! + up[slot[i]!]!; p.needsUpdate = true; };
  })(), end = soft(shapes.tail);
  add(shapes.ears);
  /** w: where its wings are in their beat. hard: how far they beat. */
  const pose = (w: number, t: number, hard: number) => {
    wings(a => (sin(w - a * 1.4) * hard + (1 - hard) * 0.3) * 0.36 * a ** 1.5);
    end(v => { const k = max(0, -v.z - 0.6); v.x += sin(t * 2.6 + v.z * 2.1) * 0.22 * k; v.y += sin(t * 2.1 + v.z * 1.8) * 0.13 * k; });
    body.rotation.x = -0.2 + sin(w) * 0.03 * hard; body.position.y = -sin(w - 0.5) * 0.015 * hard;
  };
  return { group, pose };
}

interface Round { u: number; v: number; r: number; turn: number; from: number; pace: number }
interface Kitelet extends Round, ReturnType<typeof figure> {
  /** The height of its whole round, how high above that it flies, and how far it had to rise since. */
  level: number; high: number; up: number;
  t: number; beat: number; hard: number; off: number[]; drift: number[]; was: Pair | null; heading: number; lean: number;
}
/** A round that never repeats exactly. */
const spot = (f: Round, t: number): Pair => { const a = f.turn * t * f.pace + f.from, r = f.r * (0.78 + 0.22 * sin(t * 0.31 + f.from * 3)); return [f.u + cos(a) * r + sin(a * 2.3 + f.from) * r * 0.16, f.v + sin(a) * r * 0.72 + cos(a * 1.7 + f.from) * r * 0.14]; };
const ORIGIN = fromMountain(0, 0);
/** Which way a step on the mountain points in the world. */
const headingOf = (du: number, dv: number) => { const to = fromMountain(du, dv); return atan2(to.x - ORIGIN.x, to.z - ORIGIN.z); };

export class Kitelets {
  readonly group = new THREE.Group();
  private readonly all: Kitelet[];
  private readonly shapes: Shapes[];
  private readonly paints = [inkFill(marks(SOLID)), inkLine(marks(SOLID))];

  /** Call it once the ground is there. */
  constructor(private readonly breeze: Breeze) {
    this.shapes = COLORS.map(c => ({ skin: skin(c), tail: tail(c), ears: ears(c[1]) }));
    const open = (u: number, v: number) => highIn(u, v) < FLOOR || roomIn(u, v) > 0.45;
    let seed = 7;
    const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.all = HOMES.flatMap(([u, v, r, n], h) => Array.from({ length: n }, (_, i): Kitelet => {
      // Clear of trees and cliffs. A round that isn't gets another try, a little smaller each time.
      let best: Round | null = null, least = Infinity;
      for (let k = 0; k < 40 && least > 0; k++) {
        const size = r * (0.6 + chance() * 0.45) * (1 - k * 0.012), f = { u: u + (chance() - 0.5) * 2.4, v: v + (chance() - 0.5) * 1.8, r: size, turn: chance() < 0.5 ? -1 : 1, from: chance() * 6.3, pace: (1.05 + chance() * 0.35) / size };
        let bad = 0;
        for (let t = 0; t < 40; t += 0.5) if (!open(...spot(f, t))) bad++;
        if (bad < least) { least = bad; best = f; }
      }
      // One height for its whole round, above the highest ground there, so that it never drops where a cliff or an island ends.
      let level = -1;
      for (let t = 0; t < 60; t += 0.5) { const [a, b] = spot(best!, t); for (const [c, d] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]] as const) level = max(level, highIn(a + c, b + d)); }
      const made = figure(this.shapes[(h + i) % 3]!, this.paints);
      this.group.add(made.group);
      return { ...best!, ...made, level, high: 1.05 + chance() * 0.75, up: 0, t: chance() * 40, beat: chance() * 6, hard: 1, off: [0, 0, 0], drift: [0, 0, 0], was: null, heading: 0, lean: 0 };
    }));
  }

  /** me: where you are, in the mountain's own tiles. */
  frame(seconds: number, me: { u: number; v: number } | null, seen: Seen) {
    for (const f of this.all) {
      f.t += seconds;
      const [gu, gv] = spot(f, f.t), { off, drift } = f, inView = (u: number, v: number, y: number, more: number) => abs(u - seen.u) < seen.wide / 2 + more && abs(y * COS - v * SIN - seen.s) < seen.tall / 2 + more;
      if (!inView(gu, gv, f.level + f.high, 5)) { f.group.visible = false; f.was = null; continue; }
      const blow = this.breeze.at(gu), wave = (speed: number, n: number) => sin(f.t * speed + f.from * n);
      // Away from whoever comes close, and up.
      const du = me ? gu + off[0]! - me.u : 99, dv = me ? gv + off[1]! - me.v : 0, far = hypot(du, dv) || 0.01, near = max(0, SHY - far);
      drift[0]! += (du / far * near * 16 + blow * 2.6) * seconds; drift[1]! += dv / far * near * 16 * seconds; drift[2]! += (near * 5 + blow * 1.5) * seconds;
      const slow = exp(-seconds * 1.9);
      for (let i = 0; i < 3; i++) { drift[i] = (drift[i]! - off[i]! * 1.5 * seconds) * slow; off[i]! += drift[i]! * seconds; }
      off[2] = max(0, off[2]!);
      const u = gu + off[0]!, v = gv + off[1]!;
      // Where someone or the wind has pushed it over higher ground, it rises a little ahead of that.
      let over = 0;
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) over = max(over, highIn(u + a, v + b) + 0.7 - f.level - f.high);
      f.up += (over - f.up) * (1 - exp(-seconds * 1.2));
      const y = f.level + f.high + f.up + off[2] + wave(0.7, 2) * 0.18 + wave(1.9, 1) * 0.05, { was } = f;
      f.was = [u, v];
      if (!was) { const [a, b] = spot(f, f.t + 0.05); f.heading = headingOf(a - gu, b - gv); }
      else if (hypot(u - was[0], v - was[1]) > seconds * 0.15) {
        const by = headingOf(u - was[0], v - was[1]) - f.heading, turn = atan2(sin(by), cos(by)), k = 1 - exp(-seconds * 5);
        f.heading += turn * k; f.lean += (max(-0.6, min(0.6, -turn * 1.6)) - f.lean) * k;
      }
      // A few beats, then a long glide. On the breeze it holds its wings still.
      f.hard += ((near > 0 ? 1.2 : blow > 0.3 ? 0.15 : wave(0.8, 4) + wave(0.5, 2) * 0.7 > 0.1 ? 1 : 0.22) - f.hard) * (1 - exp(-seconds * 3.5));
      f.beat += seconds * (4.6 + f.hard * 2.4 + near * 8);
      f.group.visible = inView(u, v, y, 1);
      if (!f.group.visible) continue;
      const { x, z } = fromMountain(u, v);
      f.group.position.set(x, y, z); f.group.rotation.set(0, f.heading, f.lean + sin(f.t * 5) * 0.1 * blow); f.pose(f.beat, f.t, f.hard);
    }
  }
  dispose() { this.group.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); for (const s of this.shapes) for (const g of Object.values(s) as THREE.BufferGeometry[]) g.dispose(); for (const p of this.paints) p.dispose(); }
}

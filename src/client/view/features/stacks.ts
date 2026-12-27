// What the elements of patches put on enemies: small charms that go around whoever has them, one for each stack, and what is seen when they cash out.
// The rules are in rules/features/stacks.ts. The effects are those of client/pack/, drawn by elements.ts beside this.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STACKS, type Element } from '../../../rules/elementals';
import type { Mark, StacksNews } from '../../../rules/features/stacks';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { Effects } from '../../pack/fx';
import { airOf } from '../wind/wind';
import { FACING } from './combat';
import { middleOf } from './cores';
import type { FeatureView, Scene } from './scene';

type Point = readonly [x: number, y: number];
interface Drawing { /** Its outlines, about one tile high. */ parts: readonly { points: readonly Point[]; color: number }[]; rim: number; /** How it turns while it goes around: it spins, or sways like a leaf or a flame. */ spins?: number; sways?: number }
const around = (n: number, r: (i: number) => number): Point[] => Array.from({ length: n }, (_, i) => [Math.sin(i / n * 6.283) * r(i), Math.cos(i / n * 6.283) * r(i)] as const);
const FLAME: readonly Point[] = [[0, 0.62], [0.13, 0.32], [0.33, 0.08], [0.38, -0.18], [0.25, -0.42], [0, -0.5], [-0.25, -0.42], [-0.38, -0.18], [-0.3, 0.1], [-0.16, 0.02], [-0.12, 0.3]];
const smaller = (points: readonly Point[], much: number, y = 0): Point[] => points.map(([a, b]) => [a * much, b * much + y] as const);
/** A curl of air, thick where it begins and thin at both ends. */
const curl = (thick: number): Point[] => { const n = 22, line = (side: number) => Array.from({ length: n + 1 }, (_, i): Point => { const q = i / n, a = 0.6 + q * 7.4, r = 0.52 * (1 - q * 0.8) + side * thick * Math.sin(Math.PI * (0.12 + 0.88 * q)); return [Math.sin(a) * r, Math.cos(a) * r]; }); return [...line(1), ...line(-1).reverse()]; };
const moon = (out: number, cut: number, aside: number): Point[] => { const n = 16, open = 0.75; return [...Array.from({ length: n + 1 }, (_, i): Point => { const a = open + i / n * (6.283 - 2 * open); return [Math.cos(a) * out, Math.sin(a) * out]; }), ...Array.from({ length: n + 1 }, (_, i): Point => { const a = 6.283 - open * 1.25 - i / n * (6.283 - 2.5 * open); return [Math.cos(a) * cut + aside, Math.sin(a) * cut]; })]; };
/** The shape says which element it is, so that nobody needs the color. */
const DRAWINGS: Record<Element, Drawing> = {
  fire: { rim: 0x8a2412, sways: 0.16, parts: [{ points: FLAME, color: 0xff7a22 }, { points: smaller(FLAME, 0.62, -0.12), color: 0xffc846 }, { points: smaller(FLAME, 0.3, -0.22), color: 0xfff7c3 }] },
  lightning: { rim: 0x2d4a9e, sways: 0.1, parts: [{ points: [[0.16, 0.62], [-0.32, -0.06], [-0.04, -0.04], [-0.18, -0.62], [0.34, 0.12], [0.06, 0.1]], color: 0x9df4ff }] },
  life: { rim: 0x1f5c30, sways: 0.35, parts: [{ points: [[0, 0.6], [0.24, 0.32], [0.33, 0], [0.22, -0.32], [0, -0.52], [-0.22, -0.32], [-0.33, 0], [-0.24, 0.32]], color: 0x6fce5c }, { points: [[0, 0.46], [0.05, 0], [0, -0.46], [-0.05, 0]], color: 0xd8ffb4 }] },
  wind: { rim: 0x2f7f7c, spins: 3.2, parts: [{ points: curl(0.085), color: 0xeafff8 }] },
  shadow: { rim: 0xc565f0, sways: 0.12, parts: [{ points: moon(0.52, 0.4, 0.2), color: 0x241038 }] },
  radiance: { rim: 0xb0691a, spins: 0.9, parts: [{ points: around(16, i => (i % 2 ? 0.34 : 0.62)), color: 0xffcf3f }, { points: around(14, () => 0.26), color: 0xfffbe0 }] },
};
/** Flat, with a rim of the same width all around it, so that it shows on grass, on sand and at night. */
function charmOf({ parts, rim }: Drawing): THREE.BufferGeometry {
  const flat = (points: readonly Point[], color: number, x: number, y: number, z: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)))).translate(x, y, z), c = new THREE.Color(color), n = g.getAttribute('position').count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    return g;
  };
  return mergeGeometries([...Array.from({ length: 10 }, (_, i) => flat(parts[0]!.points, rim, Math.sin(i * 0.6283) * 0.12, Math.cos(i * 0.6283) * 0.12, 0)), ...parts.map((p, i) => flat(p.points, p.color, 0, 0, 0.03 * (i + 1)))]);
}

/** In tiles and milliseconds. size: of a charm. turn: how long a ring takes to go around. row: between the rings of two elements. */
const RING = { size: 0.2, wide: 0.3, turn: 3400, row: 0.25, tilt: 0.3, comes: 180, goes: 900 };
const MOST = 240;
const IDS = Object.keys(DRAWINGS) as Element[];
interface Has { element: Element; many: number; until: number; /** When the last one came. */ came: number }
interface On { mark: Mark; has: Has[]; burns: number; body: ReturnType<typeof middleOf> }
const AT = new THREE.Matrix4(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), SIZE = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1), TO = new THREE.Vector3(), RIGHT = new THREE.Vector3(), HIGH = new THREE.Vector3();
const out = (q: number) => { const p = Math.min(1, Math.max(0, q)) - 1; return 1 + 2.7 * p ** 3 + 1.7 * p ** 2; };

class StackScene implements Scene {
  readonly group = new THREE.Group();
  private readonly elements; private readonly fight;
  private readonly charms = new Map<Element, THREE.InstancedMesh>();
  private readonly on = new Map<number, On>();
  private readonly later: { at: number; run: () => void }[] = [];
  private now = performance.now();
  constructor(private readonly game: Game) {
    this.elements = elementsOf(game); this.fight = fightOf(game);
    for (const e of IDS) {
      const mesh = new THREE.InstancedMesh(charmOf(DRAWINGS[e]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), MOST);
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; this.charms.set(e, mesh); this.group.add(mesh);
    }
  }
  welcome() { this.on.clear(); this.later.length = 0; }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run }); }
  private draw(element: Element, ms: number, draw: (fx: Effects) => void) { this.elements.drawn.push({ element, ms, draw }); }
  private body([id, x, z]: Mark) { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.7, z }), front: 0 }; }
  private person(id: number) { let last = { x: 0, y: 0.75, z: 0 }; return () => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, y: 0.75, z: at.z }; return last; }; }

  news(message: unknown) {
    const m = message as StacksNews, now = performance.now(); this.now = now;
    if (m.t === 'fan') { for (const mark of m.who) this.fanned(mark); return; }
    if (m.t === 'cash') { this.cash(m); return; }
    const seen = new Set<number>();
    for (const { at, has, burns = 0 } of m.on) {
      const [id] = at, was = this.on.get(id); seen.add(id);
      this.on.set(id, { mark: at, burns: now + burns, body: was?.body ?? middleOf(this.game, this.group, ...at), has: has.map(([element, many, ms]) => { const old = was?.has.find(h => h.element === element); return { element, many, until: now + ms, came: old && old.many >= many ? old.came : now }; }) });
      if (burns && id) { const ail = this.elements.ail(id); if (now >= ail.burnt) ail.burn = now; ail.burnt = now + burns; }
    }
    for (const id of this.on.keys()) if (!seen.has(id)) { this.on.delete(id); const ail = this.elements.ails.get(id); if (ail) ail.burnt = Math.min(ail.burnt, now); }
  }

  private fanned(mark: Mark) {
    const body = this.body(mark), { x, z } = body.at();
    airOf(this.game).burst({ element: 'wind', x, z, from: 1.3, far: 0.25, at: this.now, ends: this.now + 260, inward: true, things: 0.5 });
    this.draw('fire', 700, fx => { fx.cloud('fire', x, z, 0.75, 420); fx.mark('fire', 0, 0.3, 0, 0.95, 900, 0, () => body.at()); });
  }
  private cash({ element, at, to, reach, ms = 0, healed = [] }: Extract<StacksNews, { t: 'cash' }>) {
    const body = this.body(at), { x, z } = body.at(), wide = Math.max(1, reach);
    switch (element) {
      case 'fire':
        this.draw('fire', 1200, fx => { fx.cloud('fire', x, z, wide * 0.55, 520); fx.ring('fire', x, z, 0.3, wide, 420); });
        break;
      case 'lightning': {
        const bodies = [body, ...to.map(m => this.body(m))];
        this.draw('lightning', 1600, fx => {
          fx.strike('lightning', x, z, 320, 1.3); fx.earth('lightning', x, z, 1.2); fx.zap('lightning', body.at, 1.4, body.front);
          bodies.slice(1).forEach((next, i) => fx.leap('lightning', bodies[i]!.at, next.at, { wait: 90 + i * 70, size: 1.2, front: Math.max(bodies[i]!.front, next.front), lands: () => this.draw('lightning', 300, f => f.zap('lightning', next.at, 1, next.front)) }));
        });
        break;
      }
      case 'life':
        this.draw('life', 1600, fx => { fx.bloom('life', () => ({ x, y: 0.05, z }), 1.15, 1100, true); fx.halo('life', body.at, 0.9, 420); healed.forEach((id, i) => fx.strand('life', body.at, this.person(id), { run: 180, stay: 420, bow: 0.2, many: i ? 2 : 3 })); });
        for (const id of healed) this.in(200, () => this.draw('life', 900, fx => { fx.lift('life', this.person(id), 4, 800); fx.coil('life', this.person(id), 800, { r: 0.42, high: 1.4, loose: 0.3, turns: 1.8 }); }));
        break;
      case 'wind': {
        const air = airOf(this.game), now = this.now;
        for (let i = 0; i < 3; i++) air.burst({ element: 'wind', x, z, from: wide * (1 - i * 0.12), far: 0.35, at: now + i * ms * 0.24, ends: now + i * ms * 0.24 + ms * 0.6, inward: true, air: 1.2, things: 1 });
        if (at[0]) this.elements.lifts.set(at[0], { from: now, ms: ms + 380, high: 0.95 });
        for (const [id] of to) if (id) this.elements.lifts.set(id, { from: now + 60, ms, high: 0.28 });
        this.in(ms, () => { const p = body.at(); air.burst({ element: 'wind', x: p.x, z: p.z, from: 0.3, far: 1.7, at: this.now, ends: this.now + 260, air: 0.8, things: 0.6 }); });
        break;
      }
      case 'shadow': {
        // It draws in, goes dark, and breaks open. If its enemy fell, it goes over to the next one first.
        const goal = to[0] ? this.body(to[0]) : body, wait = to[0] ? 150 : 0;
        if (to[0]) this.draw('shadow', 500, fx => fx.arcTo('shadow', body.at, goal.at, 260, 1.4, 0.3));
        this.in(wait, () => { const p = goal.at(); this.draw('shadow', 1500, fx => { fx.ring('shadow', p.x, p.z, 1.7, 0.15, 210); fx.open('shadow', goal.at, null, 1.5, 1.25, []); fx.shatter(p.x, p.z, 0, 1.5); }); this.in(170, () => this.draw('shadow', 900, fx => { fx.cloud('shadow', p.x, p.z, 0.85, 520); fx.ring('shadow', p.x, p.z, 0.2, 1.5, 420); })); });
        break;
      }
      case 'radiance':
        this.draw('radiance', 1300, fx => { fx.strike('radiance', x, z, 520, 1.1); fx.halo('radiance', body.at, wide * 0.62, 520, true); fx.ring('radiance', x, z, 0.3, wide, 460); for (const m of to) fx.halo('radiance', this.body(m).at, 0.6, 380); });
        break;
    }
  }

  frame(now: number) {
    this.now = now;
    for (const o of this.later.filter(o => o.at <= now)) { this.later.splice(this.later.indexOf(o), 1); o.run(); }
    for (const [id, l] of this.elements.lifts) if (now > l.from + l.ms) this.elements.lifts.delete(id);
    const count = new Map<Element, number>(IDS.map(e => [e, 0]));
    TO.set(0, 0, 1).applyQuaternion(FACING); RIGHT.set(1, 0, 0).applyQuaternion(FACING); HIGH.set(0, 1, 0).applyQuaternion(FACING);
    for (const [id, one] of this.on) {
      const imp = id ? this.fight.imps.get(id) : undefined;
      if (id && (!imp || imp.state === 'dead')) continue;
      // The picture of an enemy may come a moment after the news about it.
      one.body ??= middleOf(this.game, this.group, ...one.mark);
      if (!one.body) continue;
      const { x, y, z } = one.body.at(), { front } = one.body, broad = id ? 0.12 + front * 0.62 : 1.3, rows = one.has.length;
      one.has.forEach((h, row) => {
        const { sways, spins } = DRAWINGS[h.element], full = Math.round(STACKS.full), close = h.many >= full - 1, mesh = this.charms.get(h.element)!, left = h.until - now;
        if (left <= 0) return;
        const pulse = close ? 1 + 0.16 * Math.sin(now / 70) : 1, fades = Math.min(1, left / RING.goes), high = (row - (rows - 1) / 2) * RING.row;
        for (let i = 0; i < h.many; i++) {
          const n = count.get(h.element)!; if (n >= MOST) return;
          // They keep their places in the ring, so an empty place shows how many are missing. The whole ring is in front of the body.
          const a = now / RING.turn * 6.283 * (close ? 2 : 1) * (row % 2 ? -1 : 1) + i / full * 6.283 + id, near = Math.cos(a), fresh = i === h.many - 1 ? out((now - h.came) / RING.comes) : 1, size = (id ? 1 : 1.7) * RING.size * pulse * fades * fresh * (0.88 + 0.16 * near);
          PLACE.set(x, y, z).addScaledVector(RIGHT, Math.sin(a) * broad).addScaledVector(HIGH, high - near * broad * RING.tilt).addScaledVector(TO, front + 0.1 + near * 0.1);
          TURN.setFromAxisAngle(AHEAD, spins ? -now / 1000 * spins + i : (sways ?? 0) * Math.sin(now / 260 + i * 2)).premultiply(FACING);
          mesh.setMatrixAt(n, AT.compose(PLACE, TURN, SIZE.setScalar(Math.max(0.001, size)))); count.set(h.element, n + 1);
        }
      });
    }
    for (const [e, mesh] of this.charms) { mesh.count = count.get(e)!; mesh.visible = mesh.count > 0; if (mesh.count) mesh.instanceMatrix.needsUpdate = true; }
  }
}

export const stacks = { live: game => (game.gear ? new StackScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;

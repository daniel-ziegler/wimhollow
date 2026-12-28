// What the elements of patches put on enemies: small charms that go around whoever has them, one for each stack, flames that grow as wind stokes them, threads of shadow from one to the other, and what a hit sets off there.
// The rules are in rules/features/stacks.ts. The effects are those of client/pack/, drawn by elements.ts beside this.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mixed } from '../../../rules/elementals';
import type { Element } from '../../../rules/patchwork';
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
/** Flames on whoever burns: how often new ones come, and how big they are with one stack, with five, and with all the wind there is. */
const FLAMES = { every: 230, lasts: 430, one: 0.3, five: 0.62, stoked: 1.15, gust: 640 };
/** A thread of shadow: how wide it is at first and at its strongest, how far it hangs, and how many pieces it has. */
const THREAD = { thin: 0.035, thick: 0.13, rim: 0.035, hangs: 0.22, pieces: 9 };
const MOST = 240, TIES = 40;
const IDS = Object.keys(DRAWINGS) as Element[];
interface Has { element: Element; many: number; most: number; until: number; /** When the last one came. */ came: number }
interface On { mark: Mark; has: Has[]; body: ReturnType<typeof middleOf>; /** When its next flames come, and the next wind in them. */ flames: number; gust: number }
const AT = new THREE.Matrix4(), PLACE = new THREE.Vector3(), TURN = new THREE.Quaternion(), SIZE = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1), TO = new THREE.Vector3(), RIGHT = new THREE.Vector3(), HIGH = new THREE.Vector3();
const out = (q: number) => { const p = Math.min(1, Math.max(0, q)) - 1; return 1 + 2.7 * p ** 3 + 1.7 * p ** 2; };

class StackScene implements Scene {
  readonly group = new THREE.Group();
  private readonly elements; private readonly fight;
  private readonly charms = new Map<Element, THREE.InstancedMesh>();
  /** The dark middle of all threads, and their bright rim behind it. */
  private readonly threads = [0x1d0b30, 0xb55cf0].map(color => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }), TIES * THREAD.pieces); m.frustumCulled = false; m.count = 0; m.visible = false; return m; });
  private readonly on = new Map<number, On>();
  private ties: { a: number; b: number; strong: number; shown: number }[] = [];
  /** Until when a hit runs along the threads of this one. */
  private readonly runs = new Map<number, number>();
  private readonly later: { at: number; run: () => void }[] = [];
  private now = performance.now(); /** When the next ring of light may come. */ private rings = 0;
  constructor(private readonly game: Game) {
    this.elements = elementsOf(game); this.fight = fightOf(game);
    for (const e of IDS) {
      const mesh = new THREE.InstancedMesh(charmOf(DRAWINGS[e]), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), MOST);
      mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; this.charms.set(e, mesh); this.group.add(mesh);
    }
    this.group.add(...this.threads);
  }
  welcome() { this.on.clear(); this.ties = []; this.runs.clear(); this.later.length = 0; }
  private in(ms: number, run: () => void) { if (ms <= 0) run(); else this.later.push({ at: this.now + ms, run }); }
  private draw(element: Element, ms: number, draw: (fx: Effects) => void) { this.elements.drawn.push({ element, ms, draw }); }
  private body([id, x, z]: Mark) { return middleOf(this.game, this.group, id, x, z) ?? { at: () => ({ x, y: 0.7, z }), front: 0 }; }
  private person(id: number) { let last = { x: 0, y: 0.75, z: 0 }; return () => { const at = this.game.people.get(id)?.shown; if (at) last = { x: at.x, y: 0.75, z: at.z }; return last; }; }

  news(message: unknown) {
    const m = message as StacksNews, now = performance.now(); this.now = now;
    if (m.t === 'on') { this.shows(m, now); return; }
    // The server decides a blow before it lands on this screen.
    this.in(this.fight.untilContact(m.by, now), () => this.happens(m));
  }
  private shows(m: Extract<StacksNews, { t: 'on' }>, now: number) {
    const seen = new Set<number>();
    for (const { at, has } of m.on) {
      const [id] = at, was = this.on.get(id); seen.add(id);
      this.on.set(id, { flames: 0, gust: 0, ...was, mark: at, body: was?.body ?? middleOf(this.game, this.group, ...at), has: has.map(([element, many, ms, most]) => { const old = was?.has.find(h => h.element === element); return { element, many, most, until: now + ms, came: old && old.many >= many ? old.came : now }; }) });
      const fire = has.find(([e]) => e === 'fire');
      if (fire && id) { const ail = this.elements.ail(id); if (now >= ail.burnt) ail.burn = now; ail.burnt = now + fire[2]; }
    }
    for (const id of this.on.keys()) if (!seen.has(id)) { this.on.delete(id); const ail = this.elements.ails.get(id); if (ail) ail.burnt = Math.min(ail.burnt, now); }
    this.ties = m.ties.map(([a, b, strong]) => ({ a, b, strong, shown: this.ties.find(t => t.a === a && t.b === b)?.shown ?? 0 }));
  }

  private happens(m: Exclude<StacksNews, { t: 'on' }>) {
    switch (m.t) {
      case 'burst': {
        const struck = new Set(m.at.map(({ path }) => path[0]![0]));
        // One clean bolt from the sky for each, one shortly after the other. Those that are struck themselves don't get the jumps of the others on top.
        m.at.forEach(({ path }, n) => this.in(Math.min(180, n * 45), () => this.draw('lightning', 1400, fx => {
          const bodies = path.map(mark => this.body(mark)), first = bodies[0]!, { x, z } = first.at();
          fx.strike('lightning', x, z, 280, 1.25); fx.zap('lightning', first.at, 1.5, first.front);
          if (!n) fx.earth('lightning', x, z, 0.8);
          bodies.forEach((next, i) => { const from = bodies[i - 1]; if (from && !struck.has(path[i]![0])) fx.leap('lightning', from.at, next.at, { wait: 80 + i * 70, size: 1.2, front: Math.max(from.front, next.front), lands: () => this.draw('lightning', 300, f => f.zap('lightning', next.at, 1, next.front)) }); });
        })));
        break;
      }
      case 'shine':
        this.draw('radiance', 900, fx => m.at.forEach(({ at, reach, many }, i) => {
          const body = this.body(at), { x, z } = body.at(), strong = Math.min(1, many / 5);
          fx.halo('radiance', body.at, 0.35 + 0.3 * strong, 320, false);
          // A ring as far as it shines, but not with every hit, or they would never stop.
          if (!i && this.now >= this.rings) { this.rings = this.now + 1100; fx.ring('radiance', x, z, 0.3, reach, 260 + 200 * strong); }
        }));
        break;
      case 'share': this.runs.set(m.at[0], this.now + 260); for (const to of m.to) { const b = this.body(to); this.in(130, () => this.draw('shadow', 500, fx => { const p = b.at(); for (let i = 0; i < 3; i++) fx.spark('shadow', p); })); } break;
      case 'deep': { const b = this.body(m.at); if (m.part > 0.15) this.draw('shadow', 700, fx => { const { x, z } = b.at(); fx.open('shadow', b.at, null, 0.45 + 0.85 * m.part, 0.4 + 0.7 * m.part, []); if (m.part >= 1) fx.ring('shadow', x, z, 1.3, 0.2, 260); }); break; }
      case 'heal': { const from = this.body(m.at), many = this.on.get(m.at[0])?.has.find(h => h.element === 'life')?.many ?? 1; this.draw('life', 900, fx => { for (const id of m.to) { fx.strand('life', from.at, this.person(id), { run: 140, stay: 130, go: 200, size: 0.45 + 0.12 * many, bow: 0.18, many: many > 3 ? 2 : 1 }); fx.lift('life', this.person(id), 1 + Math.round(many / 3), 700); } }); break; }
    }
  }

  /** Whoever burns has flames on them: more and bigger ones for each stack, and with wind they roar. */
  private burn(one: On, now: number) {
    const fire = one.has.find(h => h.element === 'fire'), wind = one.has.find(h => h.element === 'wind');
    if (!fire || !one.body || now < one.flames) return;
    const stoked = wind ? mixed(fire.many, wind.many) : 0, { at, front } = one.body, part = Math.min(1, (fire.many - 1) / 4), size = (FLAMES.one + (FLAMES.five - FLAMES.one) * part) * (1 + (FLAMES.stoked / FLAMES.five - 1) * Math.min(1.4, stoked)), many = 1 + Math.round(part + 2 * Math.min(1.5, stoked)), aside = 0.1 + front * 0.22;
    one.flames = now + FLAMES.every;
    this.draw('fire', 700, fx => { for (let i = 0; i < many; i++) { const a = i / many * 6.283 + now / 500, x = many > 1 ? Math.sin(a) * aside : 0, z = many > 1 ? Math.cos(a) * aside : 0; fx.mark('fire', x, 0.25, z, size, FLAMES.lasts, i * 40, () => at()); } if (stoked > 0.5) { const p = at(); fx.spark('fire', p); fx.gleam({ ...p, y: 0.6 }, stoked); } });
    if (stoked && now > one.gust) { one.gust = now + FLAMES.gust; const { x, z } = at(); airOf(this.game).burst({ element: 'wind', x, z, from: 0.5 + 0.8 * Math.min(1, stoked), far: 0.2, at: now, ends: now + 300, inward: true, air: 0.35 + 0.6 * Math.min(1, stoked), things: 0.25 }); }
  }

  frame(now: number, elapsedMs: number) {
    this.now = now;
    for (const o of this.later.filter(o => o.at <= now)) { this.later.splice(this.later.indexOf(o), 1); o.run(); }
    const count = new Map<Element, number>(IDS.map(e => [e, 0]));
    TO.set(0, 0, 1).applyQuaternion(FACING); RIGHT.set(1, 0, 0).applyQuaternion(FACING); HIGH.set(0, 1, 0).applyQuaternion(FACING);
    for (const [id, one] of this.on) {
      const imp = id ? this.fight.imps.get(id) : undefined;
      if (id && (!imp || imp.state === 'dead')) continue;
      // The picture of an enemy may come a moment after the news about it.
      one.body ??= middleOf(this.game, this.group, ...one.mark);
      if (!one.body) continue;
      this.burn(one, now);
      const { x, y, z } = one.body.at(), { front } = one.body, broad = id ? 0.12 + front * 0.62 : 1.3, rows = one.has.length;
      one.has.forEach((h, row) => {
        const { sways, spins } = DRAWINGS[h.element], full = h.many >= h.most, mesh = this.charms.get(h.element)!, left = h.until - now;
        if (left <= 0) return;
        const fades = Math.min(1, left / RING.goes), high = (row - (rows - 1) / 2) * RING.row;
        for (let i = 0; i < h.many; i++) {
          const n = count.get(h.element)!; if (n >= MOST) return;
          // They keep their places in the ring, so an empty place shows how many are missing. The whole ring is in front of the body.
          const a = now / RING.turn * 6.283 * (full ? 1.6 : 1) * (row % 2 ? -1 : 1) + i / h.most * 6.283 + id, near = Math.cos(a), fresh = i === h.many - 1 ? out((now - h.came) / RING.comes) : 1, size = (id ? 1 : 1.7) * RING.size * (full ? 1.12 : 1) * fades * fresh * (0.88 + 0.16 * near);
          PLACE.set(x, y, z).addScaledVector(RIGHT, Math.sin(a) * broad).addScaledVector(HIGH, high - near * broad * RING.tilt).addScaledVector(TO, front + 0.1 + near * 0.1);
          TURN.setFromAxisAngle(AHEAD, spins ? -now / 1000 * spins + i : (sways ?? 0) * Math.sin(now / 260 + i * 2)).premultiply(FACING);
          mesh.setMatrixAt(n, AT.compose(PLACE, TURN, SIZE.setScalar(Math.max(0.001, size)))); count.set(h.element, n + 1);
        }
      });
    }
    for (const [e, mesh] of this.charms) { mesh.count = count.get(e)!; mesh.visible = mesh.count > 0; if (mesh.count) mesh.instanceMatrix.needsUpdate = true; }
    this.tie(now, Math.min(100, elapsedMs) / 1000);
  }
  /** The threads between enemies. They grow thicker with their bond, and a hit runs along them as a thicker place. */
  private tie(now: number, seconds: number) {
    const [dark, rim] = this.threads as unknown as [THREE.InstancedMesh, THREE.InstancedMesh]; let n = 0;
    for (const t of this.ties.slice(0, TIES)) {
      const from = this.on.get(t.a)?.body, to = this.on.get(t.b)?.body; if (!from || !to) continue;
      t.shown += (t.strong - t.shown) * Math.min(1, seconds * 4);
      const a = from.at(), b = to.at(), runs = Math.max(this.runs.get(t.a) ?? 0, this.runs.get(t.b) ?? 0) - now, wide = THREAD.thin + (THREAD.thick - THREAD.thin) * t.shown;
      const spot = (q: number) => new THREE.Vector3(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q - THREAD.hangs * 4 * q * (1 - q) + 0.05 * Math.sin(q * 9 + now / 180 + t.a), a.z + (b.z - a.z) * q);
      let last = spot(0);
      for (let i = 1; i <= THREAD.pieces; i++) {
        const next = spot(i / THREAD.pieces), way = next.clone().sub(last), long = way.length(), q = (i - 0.5) / THREAD.pieces, bulge = runs > 0 ? 1 + 1.6 * Math.exp(-40 * (((this.runs.get(t.a) ?? 0) > now ? q : 1 - q) - (1 - runs / 260)) ** 2) : 1;
        // It lies across the view, and is thinner in its middle.
        const angle = Math.atan2(way.dot(HIGH), way.dot(RIGHT)), w = wide * bulge * (0.7 + 0.6 * Math.abs(q - 0.5));
        PLACE.copy(last).add(next).multiplyScalar(0.5); TURN.setFromAxisAngle(AHEAD, angle).premultiply(FACING);
        const flat = Math.hypot(way.dot(HIGH), way.dot(RIGHT)) + Math.min(0.03, long * 0.2);
        dark.setMatrixAt(n, AT.compose(PLACE, TURN, SIZE.set(flat, w, 1)));
        rim.setMatrixAt(n++, AT.compose(PLACE.addScaledVector(TO, -0.03), TURN, SIZE.set(flat, w + 2 * THREAD.rim, 1)));
        last = next;
      }
    }
    for (const [id, until] of this.runs) if (until < now) this.runs.delete(id);
    for (const mesh of this.threads) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = true; }
  }
}

export const stacks = { live: game => (game.gear ? new StackScene(game) : { group: new THREE.Group() }) } satisfies FeatureView;

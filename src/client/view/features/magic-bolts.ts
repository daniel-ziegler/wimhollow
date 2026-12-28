// What the magic bolts of the Silver Staff look like (rules/features/magic-bolt.ts). Plain ones are a drop of silver light with a star in it. Any other is the ball that its element has everywhere (client/pack/fx.ts).
// tiers.ts hears of them and keeps the staff itself, the glow and the sparkles.
import * as THREE from 'three';
import { BOLTS, CHARGED, grown, widthOf } from '../../../rules/features/magic-bolt';
import { STORM } from '../../../rules/features/storm-staff';
import type { TierNews } from '../../../rules/features/tier-news';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { Element } from '../../pack/look';
import { knobsFor, tuned } from '../../tune';
import { DAWN } from '../gear/dawnsilver';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import { FACING } from './combat';

interface Spot { x: number; y: number; z: number }
type Orb = Extract<TierNews, { t: 'orb' }>;
type Spent = Extract<TierNews, { t: 'spent' }>;
type Twinkle = (one: { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; lasts: number; size: number }, colors: readonly number[]) => void;
type Halo = (color: number, strong: number) => THREE.Mesh;

const LOOKS = tuned('storm_staff', 'Magic bolt', { size: 1.2, long: 1.9, spin: 1, glow: 0.6, sparkles: 60, ball: 1.15 }, { size: ['Size without an element', 0.3, 3], long: ['Length of its tail', 0.5, 5], spin: ['Spin of its star', 0, 4], glow: ['Glow around it', 0, 1.5], sparkles: ['Sparkles a second', 0, 200], ball: ['Size with an element', 0.3, 3] });
for (const [name, way] of Object.entries(BOLTS)) if (way) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: how fast' : `Magic bolt with ${name}: how fast`, way, { speed: ['Speed, tiles a second', 2, 40] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.bursts) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: its burst' : `Magic bolt with ${name}: its burst`, way.bursts, { ...(!way.drags && { wide: ['How wide with a quick press, tiles', 0.3, 4] as const }), part: ['Damage to all others, as a part', 0, 1] });
knobsFor('storm_staff', 'Magic bolt: how wide it bursts', CHARGED, { bursts: ['With a full charge, times as wide', 1, 4], drags: ['Shadow drags with a full charge, times as wide', 1, 4] });
/** How high they fly, in tiles, and how long one takes to come out of the staff onto its way, in milliseconds. */
const HIGH = 0.68, OUT = 90;
const SILVER = [DAWN.body, DAWN.light, 0xffffff] as const, SPARKLES = [DAWN.light, DAWN.edge, 0xffffff];

/** A round ball of light that points along x, with a tail that wisps away `long` behind it. */
function dropShape(r: number, long: number) {
  const at: number[] = [], colors: number[] = [], index: number[] = [], parts = 26, tail = 14;
  const row = (x: number, half: number, alpha: number) => { at.push(x, half, 0, x, -half, 0); colors.push(1, 1, 1, alpha, 1, 1, 1, alpha); };
  for (let i = 0; i <= parts; i++) { const a = i / parts * Math.PI * 0.72; row(Math.cos(a) * r, Math.sin(a) * r, 1); }
  // From the back of the ball on it gets thin quickly, and fades.
  const x = Math.cos(Math.PI * 0.72) * r, half = Math.sin(Math.PI * 0.72) * r;
  for (let i = 1; i <= tail; i++) { const t = i / tail; row(x - (long + x) * t, half * (1 - t) ** 2.2, (1 - t) ** 1.2); }
  for (let i = 0; i < parts + tail; i++) { const p = i * 2; index.push(p, p + 1, p + 3, p, p + 3, p + 2); }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  return shape;
}
function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 0.22 : 1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const shape = new THREE.ShapeGeometry(s); shape.setAttribute('color', new THREE.Float32BufferAttribute(new Array(shape.getAttribute('position').count * 4).fill(1), 4)); return shape;
}

/** One that flies: from where and since when, so that it can be drawn between two messages. */
interface Flying { news: Orb; x: number; z: number; dir: number; left: number; since: number; from: (() => Spot) | null; start: Spot | null; over: boolean; mesh: THREE.Group | null; at: Spot }

export class MagicBolts {
  private readonly all = new Map<number, Flying>(); private readonly shapes = [dropShape(1, LOOKS.long * 2), dropShape(0.74, LOOKS.long * 1.3), starShape()];
  private readonly paints = SILVER.map(color => new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  /** Those that grow on somebody's staff, as many as there are in this picture. */
  private readonly growing: THREE.Group[] = []; private grew = 0;
  /** Around where yours will burst while you charge it. */
  private readonly mark = new THREE.Group(); private marked = false;
  constructor(private readonly game: Game, private readonly group: THREE.Group, private readonly halo: Halo, private readonly twinkle: Twinkle, private readonly calm: () => boolean) {
    for (const shape of [new THREE.RingGeometry(0.955, 1, 72), new THREE.CircleGeometry(0.955, 72)]) { const mesh = new THREE.Mesh(shape.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); mesh.renderOrder = 3; this.mark.add(mesh); }
    this.mark.visible = false; group.add(this.mark);
  }

  sample(): THREE.Object3D { return this.silver(); }
  private silver() {
    const own = new THREE.Group();
    this.shapes.forEach((shape, i) => { const mesh = new THREE.Mesh(shape, this.paints[i]); mesh.renderOrder = 5 + i; own.add(mesh); });
    return own;
  }
  /** Turns it toward the camera, with its front where it flies to. long: how much of its tail shows. */
  private lay(own: THREE.Group, at: Spot, dir: number, size: number, long: number, now: number) {
    const way = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)).applyQuaternion(FACING.clone().invert());
    own.position.set(at.x, at.y, at.z); own.quaternion.copy(FACING); own.rotateZ(Math.atan2(way.y, way.x)); own.scale.setScalar(Math.max(0.001, size));
    const [outer, inner, star] = own.children; const stretch = 0.55 + 0.45 * long; outer!.scale.set(stretch, 1, 1); inner!.scale.set(stretch, 1, 1);
    star!.rotation.z = now / 160 * LOOKS.spin; star!.scale.setScalar(0.8 + 0.12 * Math.sin(now / 40));
  }
  private shine(at: Spot, size: number, strong: number) { const glow = this.halo(DAWN.edge, LOOKS.glow * strong); glow.position.set(at.x, at.y, at.z); glow.quaternion.copy(FACING); glow.scale.setScalar(Math.min(0.9, size * 3.2)); }

  /** from: the end of the staff that it leaves, or null if it broke off another one. */
  leaves(news: Orb, from: (() => Spot) | null, now: number) {
    const { x, z, dir, far, element, size, speed, small } = news, one: Flying = { news, x, z, dir, left: far, since: now, from, start: null, over: false, mesh: null, at: { x, y: HIGH, z } };
    this.all.set(news.id, one);
    if (!element) { this.group.add(one.mesh = this.silver()); return; }
    elementsOf(this.game).drawn.push({ element, ms: 200, draw: fx => { fx.flies(element, () => (one.over ? null : { at: one.at, dir: one.dir, by: clamp((performance.now() - one.since) / 70 + 0.3) }), size / 0.3 * LOOKS.ball * (small ? 1.1 : 1), speed, far / speed * 1000 + 400); } });
  }
  bends(id: number, x: number, z: number, dir: number) { const one = this.all.get(id); if (one) { one.x = x; one.z = z; one.dir = dir; } }
  /** Returns what it was. */
  ends(news: Spent, now: number): { dir: number; small: boolean; power: number } | null {
    const one = this.all.get(news.id); if (!one) return null;
    this.drop(news.id);
    const { x, z, wide, met, hits, mended } = news, { news: { element, power, small, size }, dir } = one, imp = met ? fightOf(this.game).imps.get(met) : undefined;
    const last = { x: imp?.x ?? x, y: HIGH, z: imp?.z ?? z }, at = () => { const o = met ? fightOf(this.game).imps.get(met) : undefined; if (o) { last.x = o.x; last.z = o.z; } return last; };
    if (!element) {
      for (let i = this.calm() ? 0 : Math.round((hits ? 16 : 7) * (1 + 1.5 * power)); i > 0; i--) { const a = Math.random() * 6.28, v = (1 + 2.6 * Math.random()) * wide; this.twinkle({ x: last.x, y: HIGH, z: last.z, vx: Math.sin(a) * v, vy: 0.4 + 1.6 * Math.random(), vz: Math.cos(a) * v, at: now, lasts: 260 + 340 * Math.random(), size: 0.12 + 0.14 * Math.random() }, SPARKLES); }
      // One ring runs out to where it hits, and a stronger one stays further in.
      for (const part of [1, 0.6]) airOf(this.game).ring({ x, z, far: wide * part, from: 0.2, at: now, ends: now + 130 + 40 * wide * part, tint: tintOf('storm_staff', null) });
    } else {
      const way = BOLTS[element as keyof typeof BOLTS], big = size / 0.3;
      elementsOf(this.game).drawn.push({ element, ms: 900, draw: fx => {
        // What it drags closes in from all around before it bursts there.
        if (way?.drags && !small) { fx.ring(element, x, z, wide, 0.25, 300); fx.ring(element, x, z, wide * 0.65, 0.2, 240); }
        fx.open(element, at, dir, small ? 0.6 : big, small ? 0.6 : Math.max(0.8, wide), []);
        if (way?.bursts && !way.drags) { fx.ring(element, x, z, 0.3, wide, 260); fx.patch(element, x, z, wide * 0.6, 900); }
        const friend = mended ? this.game.people.get(mended) : undefined;
        if (friend) fx.strand(element, at, () => ({ x: friend.shown.x, y: 0.6, z: friend.shown.z }), { run: 170, stay: 160, go: 220, size: 1 + 0.5 * power });
      } });
    }
    return { dir, small, power };
  }
  private drop(id: number) { const one = this.all.get(id); this.all.delete(id); if (one) { one.over = true; if (one.mesh) this.group.remove(one.mesh); } }
  clear() { for (const id of [...this.all.keys()]) this.drop(id); }
  /** One that is being charged at the end of a staff. Call it in each picture. */
  grows(at: Spot, dir: number, element: Element | null, much: number, now: number) {
    const size = (0.1 + 0.22 * much) * (1 + 0.05 * Math.sin(now / 45));
    if (element) return;
    const own = this.growing[this.grew] ??= this.silver(); this.grew++; if (!own.parent) this.group.add(own);
    this.lay(own, at, dir, size * LOOKS.size, 0.35, now); this.shine(at, size, 0.4 + 0.6 * much);
    if (!this.calm() && Math.random() < 0.25 + 0.4 * much) { const a = Math.random() * 6.28, r = 0.45 + 0.35 * much; this.twinkle({ x: at.x + Math.sin(a) * r, y: at.y + (Math.random() - 0.3) * r, z: at.z + Math.cos(a) * r, vx: -Math.sin(a) * r * 3.4, vy: 0, vz: -Math.cos(a) * r * 3.4, at: now, lasts: 280, size: 0.13 }, SPARKLES); }
  }
  /** Shows where the one that you charge will burst, and how wide: at the first enemy on its way, or where it ends. */
  aims(from: { x: number; z: number }, dir: number, element: Element | null, much: number, bigger: number, color: THREE.ColorRepresentation, now: number) {
    const way = BOLTS[(element ?? 'none') as keyof typeof BOLTS], wide = way ? widthOf(way, much) * bigger : 0; if (!way || !wide) return;
    const far = STORM.reach * bigger, size = grown(way.size, much) * bigger, fight = fightOf(this.game); let on = 0.5, x = from.x, z = from.z;
    for (; on < far; on += 0.15) { x = from.x + Math.sin(dir) * on; z = from.z + Math.cos(dir) * on; if (this.game.land.stopsShot(x, z, 0.1) || fight.nearest(x, z, size + 0.3)) break; }
    this.marked = true; this.mark.position.set(x, 0.07, z); this.mark.scale.setScalar(wide);
    const [line, inside] = this.mark.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[], full = much >= 1 && !this.calm() ? 0.15 * Math.sin(now / 70) : 0;
    for (const { material } of [line!, inside!]) material.color.set(color);
    line!.material.opacity = 0.45 + 0.35 * much + full; inside!.material.opacity = 0.07 + 0.09 * much;
  }
  frame(now: number, ms: number) {
    this.mark.visible = this.marked; this.marked = false;
    this.growing.forEach((own, i) => { own.visible = i < this.grew; }); this.grew = 0;
    for (const [id, one] of this.all) {
      const { news: { speed, far, size, element }, since } = one, age = now - since, on = Math.min(one.left, speed * ms / 1000);
      // Its end is on its way by then, unless that got lost.
      if (age > far / speed * 1000 + 600) { this.drop(id); continue; }
      one.left -= on; one.x += Math.sin(one.dir) * on; one.z += Math.cos(one.dir) * on;
      // It comes out of the staff itself, and is on its way a moment later.
      one.start ??= one.from?.() ?? { x: one.x, y: HIGH, z: one.z };
      const q = clamp(age / OUT); one.at.x = one.x; one.at.z = one.z; one.at.y = one.start.y + (HIGH - one.start.y) * q;
      if (element || !one.mesh) continue;
      const big = size * LOOKS.size * (0.5 + 0.5 * q); this.lay(one.mesh, one.at, one.dir, big, clamp(age * speed / 1000 / (size * LOOKS.long * 2)), now); this.shine(one.at, big, 1);
      for (let much = this.calm() ? 0 : LOOKS.sparkles * ms / 1000; much > 0; much--) if (Math.random() < much) { const back = Math.random() * size * 3, side = (Math.random() - 0.5) * size * 1.6; this.twinkle({ x: one.x - Math.sin(one.dir) * back + Math.cos(one.dir) * side, y: HIGH + (Math.random() - 0.5) * size, z: one.z - Math.cos(one.dir) * back - Math.sin(one.dir) * side, vx: Math.sin(one.dir) * 1.5, vy: 0.3, vz: Math.cos(one.dir) * 1.5, at: now, lasts: 420 * (0.6 + 0.8 * Math.random()), size: 0.1 + 0.1 * Math.random() }, SPARKLES); }
    }
  }
}

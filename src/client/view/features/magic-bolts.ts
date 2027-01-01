// What the magic bolts of the Silver Staff look like (rules/features/magic-bolt.ts). Plain ones are a comet of silver light whose wisps tear off behind it. Any other is the ball that its element has everywhere (client/pack/fx.ts).
// tiers.ts hears of them and keeps the staff itself, the glow and the sparkles.
import * as THREE from 'three';
import { BOLTS, CHARGED, type Stays } from '../../../rules/features/magic-bolt';
import type { TierNews } from '../../../rules/features/tier-news';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { Effects } from '../../pack/fx';
import type { Element } from '../../pack/look';
import { knobsFor, tuned } from '../../tune';
import { LittleFlowers } from '../little-flowers';
import { DAWN } from '../gear/dawnsilver';
import { tintOf, type Tint } from '../wind/looks';
import { twister, twisterLasts, type TwisterOf } from '../wind/twister';
import { whirlpool, type WhirlpoolOf } from '../wind/whirlpool';
import { airOf } from '../wind/wind';
import { FACING } from './combat';
import { middleOf } from './cores';
import { carry, fades, hush, isQuiet } from '../../others';

interface Spot { x: number; y: number; z: number }
type Orb = Extract<TierNews, { t: 'orb' }>;
type Spent = Extract<TierNews, { t: 'spent' }>;
type Pours = Extract<TierNews, { t: 'pours' }>;
type Twinkle = (one: { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; lasts: number; size: number }, colors: readonly number[]) => void;
type Halo = (color: number, strong: number) => THREE.Mesh;

const LOOKS = tuned('storm_staff', 'Magic bolt', { size: 1.2, long: 1.9, glow: 0.6, ball: 1.15 }, { size: ['Size without an element', 0.3, 3], long: ['Length of its tail', 0.5, 5], glow: ['Glow around it', 0, 1.5], ball: ['Size with an element', 0.3, 3] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.speed) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: how fast' : `Magic bolt with ${name}: how fast`, way, { speed: ['Speed, tiles a second', 2, 40] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.bursts) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: its burst' : `Magic bolt with ${name}: its burst`, way.bursts, { wide: ['How wide with a quick press, tiles', 0.3, 4], part: ['Damage to all others, as a part', 0, 1] });
knobsFor('storm_staff', 'Magic bolt: how wide it bursts', CHARGED, { bursts: ['With a full charge, times as wide', 1, 5] });
for (const [name, way] of Object.entries(BOLTS)) { const lasts = way?.pours ?? way?.stays; if (way && lasts) { knobsFor('storm_staff', `Magic bolt with ${name}: how long`, lasts, { lasts: ['How long, ms', 500, 8000], part: ['Damage of all its hits together, as a part', 0, 3] }); knobsFor('storm_staff', `Magic bolt with ${name}: the wait after it`, way as { waits: number }, { waits: ['Times as long as without an element', 0.5, 5] }); }
  // How much it spares everyone but the one that it is meant for.
  if (lasts?.others !== undefined) knobsFor('storm_staff', `Magic bolt with ${name}: the other enemies`, lasts as { others: number }, { others: ['Damage to them, as a part', 0, 1] });
  if (lasts?.more) knobsFor('storm_staff', `Magic bolt with ${name}: stacks on the others`, lasts.more as unknown as { 1: number }, { 1: ['With a full charge', 0, 5] });
}
/** How high they fly, in tiles, and how long one takes from the tip of the staff onto its way, in milliseconds. The server counts from the middle of whoever shoots, and the tip is far ahead of that: so it sets off there, a little slower, until the server's has caught up. */
const HIGH = 0.68, OUT = 170, AHEAD = 0.35;
const GARDEN = tuned('storm_staff', 'Magic bolt with life: the garden', { flowers: 3.2, tall: 0.5 }, { flowers: ['Flowers on each tile', 0, 10], tall: ['How tall', 0.1, 1.5] });
/** How high the small sun of Radiance hangs. */
const SUN = 1.75;
const RAYS = { many: 11, r: 0.27, long: 0.38 }, GOLD = [0xffb52e, 0xffdf6b, 0xfffbe6] as const;
const GALE: Tint = [new THREE.Color(0xf6fffc), new THREE.Color(0x9fdcd2)];
const SILVER = [DAWN.body, DAWN.light, 0xffffff] as const, SPARKLES = [DAWN.light, DAWN.edge, 0xffffff];

/** A comet that points along x: a sharp head, and behind it three wisps of uneven length that bend and tear off, up to `long` behind it. */
function cometShape(r: number, long: number) {
  const at: number[] = [], colors: number[] = [], index: number[] = [], NOSE = 1.3, parts = 14;
  /** One lens from `from` back to `to`, `wide` at its thickest place, whose middle line bends off to the side. */
  const lens = (from: number, to: number, side: number, bends: number, wide: number, thick: number, fades: number) => {
    const first = at.length / 3;
    for (let i = 0; i <= parts; i++) {
      const t = i / parts, x = from + (to - from) * t, half = wide * (t < thick ? Math.sin(t / thick * Math.PI / 2) : (1 - (t - thick) / (1 - thick)) ** 1.5), y = side + bends * t * t, alpha = 1 - fades * t * t;
      at.push(x, y + half, 0, x, y - half, 0); colors.push(1, 1, 1, alpha, 1, 1, 1, alpha);
      if (i) { const p = first + i * 2 - 2; index.push(p, p + 1, p + 3, p, p + 3, p + 2); }
    }
  };
  lens(0.1 * r, -long, 0.1 * r, 0.16 * r, 0.34 * r, 0.12, 0.8);
  lens(0.35 * r, -long * 0.62, 0.36 * r, 0.42 * r, 0.24 * r, 0.25, 0.6);
  lens(0.3 * r, -long * 0.78, -0.36 * r, -0.26 * r, 0.26 * r, 0.22, 0.6);
  lens(NOSE * r, -1.25 * r, 0, 0, 0.76 * r, 0.5, 0);
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4)); shape.setIndex(index);
  return shape;
}
/** The glint in its head, longest the way it flies. */
function glintShape() {
  const s = new THREE.Shape();
  for (const [i, [x, y]] of ([[1.25, 0], [0.24, 0.16], [0.05, 0.62], [-0.18, 0.16], [-0.95, 0], [-0.18, -0.16], [0.05, -0.62], [0.24, -0.16]] as const).entries()) s[i ? 'lineTo' : 'moveTo'](x, y);
  const shape = new THREE.ShapeGeometry(s); shape.setAttribute('color', new THREE.Float32BufferAttribute(new Array(shape.getAttribute('position').count * 4).fill(1), 4)); return shape;
}

/** The small sun: uneven pointed rays around a round middle, `grow` times as large. */
function sunShape(grow: number, rays: boolean) {
  const s = new THREE.Shape(), steps = rays ? RAYS.many * 2 : 28;
  for (let i = 0; i <= steps; i++) { const a = i / steps * Math.PI * 2, tip = rays && i % 2 === 1, r = (RAYS.r + (tip ? RAYS.long * [1, 0.55, 0.8][(i >> 1) % 3]! : 0)) * grow; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  return new THREE.ShapeGeometry(s);
}
interface Sun { x: number; z: number; from: number; ends: number; quiet: boolean; rays: THREE.Mesh; group: THREE.Group }

/** Moves a glow that faces the camera closer to it, just enough that its lower half isn't cut off by the ground. It stays in its place in the picture. */
export function overGround(glow: THREE.Mesh) { glow.translateZ(Math.max(0, (glow.scale.x * 0.766 - glow.position.y + 0.05) / 0.643)); }

/** One that flies: from where and since when, so that it can be drawn between two messages. */
interface Flying { news: Orb; /** It isn't yours. */ quiet: boolean; x: number; z: number; dir: number; left: number; since: number; from: (() => Spot) | null; /** How far ahead of the server's it sets off, and how high. */ start: Spot | null; over: boolean; mesh: THREE.Group | null; at: Spot }

function setsOff({ from, x, z, left }: Flying): Spot {
  const tip = from?.(); if (!tip) return { x: 0, y: HIGH, z: 0 };
  // Never past the place where it ends.
  const ahead = Math.hypot(tip.x - x, tip.z - z), part = ahead > left ? left / ahead : 1;
  return { x: (tip.x - x) * part, y: tip.y, z: (tip.z - z) * part };
}

export class MagicBolts {
  private readonly all = new Map<number, Flying>(); private readonly shapes = [cometShape(1, LOOKS.long * 2), cometShape(0.76, LOOKS.long * 1.35), glintShape()];
  /** Yours, and those of others. */
  private readonly paints = [false, true].map(quiet => { hush(quiet); const own = SILVER.map(color => fades(new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); hush(false); return own; });
  /** Those that grow on somebody's staff, as many as there are in this picture. */
  private readonly growing: THREE.Group[] = []; private grew = 0;
  /** What is still to be drawn of what stays, and when. */
  private later: { element: Element; ms: number; draw: (fx: Effects) => void; at: number }[] = [];
  private readonly golds = [false, true].map(quiet => { hush(quiet); const own = GOLD.map(color => fades(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); hush(false); return own; });
  private readonly sunShapes = [sunShape(1, true), sunShape(1, false), sunShape(0.66, false)]; private suns: Sun[] = [];
  private readonly flowers = new LittleFlowers();
  private twisters: (TwisterOf & { over: () => boolean; quiet: boolean })[] = []; private pools: WhirlpoolOf[] = [];
  constructor(private readonly game: Game, private readonly group: THREE.Group, private readonly halo: Halo, private readonly twinkle: Twinkle, private readonly calm: () => boolean) { group.add(this.flowers.group); }

  sample(): THREE.Object3D { return this.silver(); }
  private silver() {
    const own = new THREE.Group();
    this.shapes.forEach((shape, i) => { const mesh = new THREE.Mesh(shape, this.paints[Number(isQuiet())]![i]); mesh.renderOrder = 5 + i; own.add(mesh); });
    return own;
  }
  /** Turns it toward the camera, with its front where it flies to. long: how much of its tail shows. */
  private lay(own: THREE.Group, at: Spot, dir: number, size: number, long: number, now: number) {
    const way = new THREE.Vector3(Math.sin(dir), 0, Math.cos(dir)).applyQuaternion(FACING.clone().invert());
    own.position.set(at.x, at.y, at.z); own.quaternion.copy(FACING); own.rotateZ(Math.atan2(way.y, way.x)); own.scale.setScalar(Math.max(0.001, size));
    // Its wisps change sides and lengths a few times each second, so that they flicker.
    const [outer, inner, glint] = own.children, beat = Math.floor(now / 65), stretch = (0.55 + 0.45 * long) * (0.9 + 0.2 * (beat * 0.618 % 1)), side = beat % 2 ? 1 : -1;
    outer!.scale.set(stretch, side, 1); inner!.scale.set(stretch, side, 1); glint!.scale.setScalar(0.62 + 0.1 * Math.sin(now / 40));
  }
  private shine(at: Spot, size: number, strong: number, color: number = DAWN.edge) { const glow = this.halo(color, LOOKS.glow * strong); glow.position.set(at.x, at.y, at.z); glow.quaternion.copy(FACING); glow.scale.setScalar(Math.min(0.9, size * 3.2)); overGround(glow); }

  /** from: the end of the staff that it leaves, or null if it broke off another one. */
  leaves(news: Orb, from: (() => Spot) | null, now: number) {
    const { x, z, dir, far, element, size, speed, small } = news, one: Flying = { news, quiet: isQuiet(), x, z, dir, left: far, since: now, from, start: null, over: false, mesh: null, at: { x, y: HIGH, z } };
    // It is at the tip from its first picture on.
    one.start = setsOff(one); one.at = { x: x + one.start.x, y: one.start.y, z: z + one.start.z };
    this.all.set(news.id, one);
    if (!element) { this.group.add(one.mesh = this.silver()); return; }
    // One that takes everyone along is a whirlwind, which opens toward the top.
    if (BOLTS[element as keyof typeof BOLTS]?.carries) {
      const goes = far / speed * 1000;
// One after the other winds up around it as it goes, so that it never stands still.
      for (let at = 0; at < Math.max(1, goes - 200); at += 230) this.twisters.push({ at: () => one.at, from: now + at, seed: Math.random(), size: 0.62 + 0.45 * size, over: () => one.over, quiet: one.quiet });
      for (let at = 0; at < goes - 100; at += 150) this.later.push({ element, ms: 420, at: now + at, draw: carry(fx => { if (!one.over) fx.ring(element, one.at.x, one.at.z, size * 0.35, size * 1.05, 330); }) });
      return;
    }
    elementsOf(this.game).drawn.push({ element, ms: 200, draw: fx => { fx.flies(element, () => (one.over ? null : { at: one.at, dir: one.dir, by: clamp((performance.now() - one.since) / 70 + 0.3) }), size / 0.3 * LOOKS.ball * (small ? 1.1 : 1), speed, far / speed * 1000 + 400); } });
  }
  bends(id: number, x: number, z: number, dir: number) { const one = this.all.get(id); if (one) { one.x = x; one.z = z; one.dir = dir; } }
  /** Returns what it was. */
  ends(news: Spent, now: number): { dir: number; small: boolean; power: number } | null {
    const one = this.all.get(news.id); if (!one) return null;
    this.drop(news.id);
    const { x, z, wide, met, hits, lasts } = news, { news: { element, power, small, size }, dir } = one;
    // It bursts out of the middle of the body that it hit, where people see that, however big it is and wherever it walks.
    const body = met === null ? null : middleOf(this.game, this.group, met, x, z), at = body?.at ?? (() => ({ x, y: HIGH, z })), last = { ...at() };
    if (!element) {
      for (let i = this.calm() ? 0 : Math.round((hits ? 16 : 7) * (1 + 1.5 * power)); i > 0; i--) { const a = Math.random() * 6.28, v = (1 + 2.6 * Math.random()) * wide; this.twinkle({ x: last.x, y: last.y, z: last.z, vx: Math.sin(a) * v, vy: 0.4 + 1.6 * Math.random(), vz: Math.cos(a) * v, at: now, lasts: 260 + 340 * Math.random(), size: 0.12 + 0.14 * Math.random() }, SPARKLES); }
      // One ring runs out to where it hits, and a stronger one stays further in.
      for (const part of [1, 0.6]) airOf(this.game).ring({ x: last.x, z: last.z, far: wide * part, from: 0.2, at: now, ends: now + 130 + 40 * wide * part, tint: tintOf('storm_staff', null) });
    } else {
      const { stays, bursts, carries } = BOLTS[element as keyof typeof BOLTS] ?? {}, big = size / 0.3;
      elementsOf(this.game).drawn.push({ element, ms: 900, draw: fx => {
        // A ring around whoever is hit would hide them, and one of these comes every few moments.
        if (element === 'radiance') fx.hit(element, at, dir, small ? 0.6 : 1.4);
        else fx.open(element, at, dir, small ? 0.6 : big, small ? 0.6 : Math.max(0.8, carries ? size : lasts ? 0.9 : wide), []);
        if (bursts && !lasts) { fx.ring(element, last.x, last.z, 0.3, wide, 260); fx.patch(element, last.x, last.z, wide * 0.6, 900); }
        if (carries) fx.ring(element, x, z, 0.3, size * 1.5, 280);
      } });
      if (stays && lasts) this.stays(element, stays, news);
    }
    return { dir, small, power };
  }
  /** What stays there for a while: a garden, a hole that pulls, or a small sun, by what it does. */
  private stays(element: Element, how: Stays, { x, z, wide, lasts, ends }: Spent) {
    const draws = elementsOf(this.game).drawn, spot = () => ({ x, z }), begun = performance.now(), later: { at: number; ms: number; draw: (fx: Effects) => void }[] = [];
    // Whoever stands in a garden is healed, so it is there for everyone.
    if (how.heals) hush(false);
    if (how.heals) {
      // Flowers open one after another from the middle out, and wisps go up from them for as long as it is there.
      draws.push({ element, ms: lasts, draw: fx => { fx.ring(element, x, z, 0.3, wide, 420); fx.bloom(element, () => ({ x, y: 0.05, z }), Math.min(1.5, wide * 0.55), lasts, true); } });
      const many = Math.round(GARDEN.flowers * wide * wide);
      for (let i = 0; i < many; i++) { const a = i * 2.4, r = wide * 0.95 * Math.sqrt((i + 0.6) / many), late = 380 * r / wide; this.flowers.add(x + Math.sin(a) * r, z + Math.cos(a) * r, GARDEN.tall * (0.75 + 0.5 * Math.random()), lasts - late, late); }
      for (let at = 200; at < lasts - 700; at += 500) later.push({ at, ms: 900, draw: fx => {
        fx.wisps(element, spot, wide, Math.round(3 + 2 * wide), 950, { big: 1.3 });
        for (const { shown } of this.game.people.values()) if (Math.hypot(shown.x - x, shown.z - z) <= wide) fx.lift(element, () => shown, 3, 700);
      } });
    } else if (how.pulls) {
      this.pools.push({ x, z, from: begun, ends: begun + lasts, far: wide, seed: Math.random(), quiet: isQuiet() });
      draws.push({ element, ms: lasts, draw: fx => { fx.puddle(element, x, z, wide * 0.42, lasts); fx.patch(element, x, z, wide * 0.55, lasts); } });
      for (let at = 0; at < lasts - 150; at += 230) later.push({ at, ms: 480, draw: fx => { fx.wisps(element, spot, wide, 5, 520, { big: 1.1 }); } });
      later.push({ at: lasts, ms: 900, draw: fx => { fx.open(element, () => ({ x, y: HIGH, z }), null, 1.5, Math.max(0.8, ends), []); } });
    } else {
      const at = { x, y: SUN, z }, own = new THREE.Group(), paint = this.golds[Number(isQuiet())]!;
      const rays = new THREE.Mesh(this.sunShapes[0], paint[0]), body = new THREE.Mesh(this.sunShapes[1], paint[1]), heart = new THREE.Mesh(this.sunShapes[2], paint[2]);
      [rays, body, heart].forEach((mesh, i) => { mesh.renderOrder = 5 + i; own.add(mesh); }); own.visible = false; this.group.add(own);
      this.suns.push({ x, z, from: begun, ends: begun + lasts, quiet: isQuiet(), rays, group: own });
      // The floor lights up as far as it finds an enemy.
      elementsOf(this.game).shines?.(x, z, wide, 4);
      later.push({ at: lasts - 60, ms: 600, draw: fx => { fx.flash(x, SUN, z, 1.4); fx.hit(element, () => at, 0, 1.1); } });
    }
    this.later.push(...later.map(l => ({ element, ms: l.ms, draw: carry(l.draw), at: begun + l.at })));
  }
  /** Flames, or whatever else pours out of a staff for a while. tip: where its end is, which they come out of. They reach as far and as wide as the server says. */
  pours({ by, x, z, dir, element, far, half, lasts }: Pours, tip: () => Spot) {
    if (!element) return;
    const person = () => this.game.people.get(by), at = () => (by === this.game.you ? this.game.position : person()?.shown ?? { x, z }), way = () => person()?.shown.facing ?? dir;
    // `breath` begins a little ahead of where it is told to.
    const lead = Math.max(0, Math.hypot(tip().x - at().x, tip().z - at().z) - AHEAD), r = far - lead, out = () => { const o = at(), a = way(); return { x: o.x + Math.sin(a) * lead, y: tip().y, z: o.z + Math.cos(a) * lead }; };
    fightOf(this.game).pouring.set(by, performance.now() + lasts);
    // Its last fifth only burns out, see `breath`.
    elementsOf(this.game).drawn.push({ element, ms: lasts * 1.25, draw: fx => fx.breath(element, out, way, r, Math.min(1.2, half * far / r), lasts * 1.25) });
  }
  private drop(id: number) { const one = this.all.get(id); this.all.delete(id); if (one) { one.over = true; if (one.mesh) this.group.remove(one.mesh); } }
  clear() { this.later = []; this.twisters = []; this.pools = []; for (const sun of this.suns) this.group.remove(sun.group); this.suns = []; this.flowers.clear(); for (const id of [...this.all.keys()]) this.drop(id); }
  /** One that is being charged at the end of a staff. Call it in each picture. */
  grows(at: Spot, dir: number, element: Element | null, much: number, now: number) {
    const size = (0.1 + 0.22 * much) * (1 + 0.05 * Math.sin(now / 45));
    if (element) return;
    const own = this.growing[this.grew] ??= this.silver(); this.grew++; if (!own.parent) this.group.add(own); own.children.forEach((mesh, i) => { (mesh as THREE.Mesh).material = this.paints[Number(isQuiet())]![i]!; });
    this.lay(own, at, dir, size * LOOKS.size, 0.35, now); this.shine(at, size, 0.4 + 0.6 * much);
    if (!this.calm() && Math.random() < 0.25 + 0.4 * much) { const a = Math.random() * 6.28, r = 0.45 + 0.35 * much; this.twinkle({ x: at.x + Math.sin(a) * r, y: at.y + (Math.random() - 0.3) * r, z: at.z + Math.cos(a) * r, vx: -Math.sin(a) * r * 3.4, vy: 0, vz: -Math.cos(a) * r * 3.4, at: now, lasts: 280, size: 0.13 }, SPARKLES); }
  }
  frame(now: number, ms: number) {
    this.flowers.frame(now);
    this.suns = this.suns.filter(sun => {
      const { x, z, from, ends, rays, group } = sun; if (now >= ends) { this.group.remove(group); return false; }
      // It opens a little too far, breathes, and flares before it is gone.
      const on = clamp((now - from) / 220), left = clamp((ends - now) / 140), big = (1 - (1 - on) ** 3) * (1 + 0.25 * Math.sin(Math.PI * on)) * (0.3 + 0.7 * left) * (1 + 0.04 * Math.sin(now / 90)), at = { x, y: SUN + 0.05 * Math.sin(now / 260), z };
      group.visible = true; group.position.set(at.x, at.y, at.z); group.quaternion.copy(FACING); group.scale.setScalar(Math.max(0.001, big)); rays.rotation.z = now / 900; rays.scale.setScalar(1 + 0.08 * Math.sin(now / 70));
      hush(sun.quiet); this.shine(at, 0.3 * big, 1.2, GOLD[1]); hush(false); return true;
    });
    if (this.twisters.length || this.pools.length) {
      const air = airOf(this.game);
      this.twisters = this.twisters.filter(t => now - t.from < twisterLasts && !(t.over() && now < t.from)); for (const t of this.twisters) { hush(t.quiet); twister(air, t, GALE, now); }
      this.pools = this.pools.filter(p => now < p.ends); for (const p of this.pools) { hush(p.quiet); whirlpool(air, p, now); }
      hush(false);
    }
    if (this.later.length) { const due = this.later.filter(l => now >= l.at); if (due.length) { this.later = this.later.filter(l => now < l.at); elementsOf(this.game).drawn.push(...due); } }
    this.growing.forEach((own, i) => { own.visible = i < this.grew; }); this.grew = 0;
    for (const [id, one] of this.all) {
      const { news: { speed, far, size, element }, since } = one, age = now - since, on = Math.min(one.left, speed * ms / 1000);
      // Its end is on its way by then, unless that got lost.
      if (age > far / speed * 1000 + 600) { this.drop(id); continue; }
      one.left -= on; one.x += Math.sin(one.dir) * on; one.z += Math.cos(one.dir) * on;
      // It comes out of the staff itself, and is on its way a moment later.
      const q = clamp(age / OUT), start = one.start!; one.at.x = one.x + start.x * (1 - q); one.at.z = one.z + start.z * (1 - q); one.at.y = start.y + (HIGH - start.y) * q;
      if (element || !one.mesh) continue;
      hush(one.quiet);
      const big = size * LOOKS.size * (0.7 + 0.3 * q); this.lay(one.mesh, one.at, one.dir, big, clamp(age * speed / 1000 / (size * LOOKS.long * 2)), now); this.shine(one.at, big, 1);
    }
    hush(false);
  }
}

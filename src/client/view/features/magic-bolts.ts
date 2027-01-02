// What the magic bolts of the Silver Staff look like (rules/features/magic-bolt.ts). Each is a ball of living light in its element, or in silver (client/pack/orb.ts), also while it grows on the staff, and so is the small sun of Radiance.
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
import { Orbs, type OrbOf } from '../../pack/orb';
import { knobsFor, tuned } from '../../tune';
import { LittleFlowers } from '../little-flowers';
import { DAWN } from '../gear/dawnsilver';
import { PIECES } from '../../makings/matter';
import { tintOf, type Tint } from '../wind/looks';
import { twister, twisterLasts, type TwisterOf } from '../wind/twister';
import { whirlpool, type WhirlpoolOf } from '../wind/whirlpool';
import { airOf } from '../wind/wind';
import { FACING } from './combat';
import { middleOf } from './cores';
import { carry, hush, isQuiet } from '../../others';

interface Spot { x: number; y: number; z: number }
type Orb = Extract<TierNews, { t: 'orb' }>;
type Spent = Extract<TierNews, { t: 'spent' }>;
type Pours = Extract<TierNews, { t: 'pours' }>;
type Twinkle = (one: { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; lasts: number; size: number }, colors: readonly number[]) => void;

const LOOKS = tuned('storm_staff', 'Magic bolt', { size: 0.75, long: 1, glow: 1, swells: 0.45 }, { size: ['Size', 0.3, 3], long: ['Length of its tail', 0, 1.5], glow: ['Light around it', 0, 2], swells: ['How much it still grows after letting go', 0, 1.5] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.speed) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: how fast' : `Magic bolt with ${name}: how fast`, way, { speed: ['Speed, tiles a second', 2, 40] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.bursts) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: its burst' : `Magic bolt with ${name}: its burst`, way.bursts, { wide: ['How wide with a quick press, tiles', 0.3, 4], part: ['Damage to all others, as a part', 0, 1] });
knobsFor('storm_staff', 'Magic bolt: how wide it bursts', CHARGED, { bursts: ['With a full charge, times as wide', 1, 5] });
for (const [name, way] of Object.entries(BOLTS)) { const lasts = way?.pours ?? way?.stays; if (way && lasts) { knobsFor('storm_staff', `Magic bolt with ${name}: how long`, lasts, { lasts: ['How long, ms', 500, 8000], part: ['Damage of all its hits together, as a part', 0, 3] }); knobsFor('storm_staff', `Magic bolt with ${name}: the wait after it`, way as { waits: number }, { waits: ['Times as long as without an element', 0.5, 5] }); }
  // How much it spares everyone but the one that it is meant for.
  if (lasts?.others !== undefined) knobsFor('storm_staff', `Magic bolt with ${name}: the other enemies`, lasts as { others: number }, { others: ['Damage to them, as a part', 0, 1] });
  if (lasts?.more) knobsFor('storm_staff', `Magic bolt with ${name}: stacks on the others`, lasts.more as unknown as { 1: number }, { 1: ['With a full charge', 0, 5] });
}
/** How high they fly, in tiles, and how long one takes from the tip of the staff onto its way, in milliseconds. The server counts from the middle of whoever shoots, and the tip is far ahead of that: so it sets off there, a little slower, until the server's has caught up. */
const HIGH = 0.68, OUT = 80, AHEAD = 0.35;
const GARDEN = tuned('storm_staff', 'Magic bolt with life: the garden', { flowers: 3.2, tall: 0.5 }, { flowers: ['Flowers on each tile', 0, 10], tall: ['How tall', 0.1, 1.5] });
/** How high the small sun of Radiance hangs. */
const SUN = 1.75;
/** How big it is without its rays, in tiles. */
const SUN_SIZE = 0.44;
const GALE: Tint = [new THREE.Color(0xf6fffc), new THREE.Color(0x9fdcd2)];
/** How long a ball takes to burst, in milliseconds, and the greens of what Life throws up. */
const POPS = 190, LEAVES = [0x2f9e5b, 0x5cc46a, 0xa5e07a] as const;
const SPARKLES = [DAWN.light, DAWN.edge, 0xffffff];

/** Moves a glow that faces the camera closer to it, just enough that its lower half isn't cut off by the ground. It stays in its place in the picture. */
export function overGround(glow: THREE.Mesh) { glow.translateZ(Math.max(0, (glow.scale.x * 0.766 - glow.position.y + 0.05) / 0.643)); }

/** One that flies: from where and since when, so that it can be drawn between two messages. */
interface Flying { news: Orb; /** It isn't yours. */ quiet: boolean; x: number; z: number; dir: number; left: number; since: number; from: (() => Spot) | null; /** How far ahead of the server's it sets off, and how high. */ start: Spot | null; over: boolean; /** What it is a ball of, or null for a whirlwind. */ orb: OrbOf | null; at: Spot }
interface Sun { x: number; z: number; from: number; ends: number; quiet: boolean }

function setsOff({ from, x, z, left }: Flying): Spot {
  const tip = from?.(); if (!tip) return { x: 0, y: HIGH, z: 0 };
  // Never past the place where it ends.
  const ahead = Math.hypot(tip.x - x, tip.z - z), part = ahead > left ? left / ahead : 1;
  return { x: (tip.x - x) * part, y: tip.y, z: (tip.z - z) * part };
}

export class MagicBolts {
  private readonly all = new Map<number, Flying>();
  private readonly orbs = new Orbs();
  /** What is still to be drawn of what stays, and when. */
  private later: { element: Element; ms: number; draw: (fx: Effects) => void; at: number }[] = [];
  private suns: Sun[] = [];
  /** Balls that burst: each opens up where it was for a moment and is gone. */
  private pops: { of: OrbOf; at: () => Spot; from: number; r: number; quiet: boolean }[] = [];
  private readonly flowers = new LittleFlowers();
  private twisters: (TwisterOf & { over: () => boolean; quiet: boolean })[] = []; private pools: WhirlpoolOf[] = [];
  constructor(private readonly game: Game, private readonly group: THREE.Group, private readonly twinkle: Twinkle, private readonly calm: () => boolean) { group.add(this.flowers.group, this.orbs.group); }

  sample(): THREE.Object3D { return Orbs.sample(); }

  /** from: the end of the staff that it leaves, or null if it broke off another one. */
  leaves(news: Orb, from: (() => Spot) | null, now: number) {
    const { x, z, dir, far, element, size, speed } = news, one: Flying = { news, quiet: isQuiet(), x, z, dir, left: far, since: now, from, start: null, over: false, orb: element && BOLTS[element as keyof typeof BOLTS]?.carries ? null : element ?? 'silver', at: { x, y: HIGH, z } };
    // It is at the tip from its first picture on.
    one.start = setsOff(one); one.at = { x: x + one.start.x, y: one.start.y, z: z + one.start.z };
    this.all.set(news.id, one);
    if (!element) return;
    // One that takes everyone along is a whirlwind, which opens toward the top.
    if (BOLTS[element as keyof typeof BOLTS]?.carries) {
      const goes = far / speed * 1000;
// One after the other winds up around it as it goes, so that it never stands still.
      for (let at = 0; at < Math.max(1, goes - 200); at += 230) this.twisters.push({ at: () => one.at, from: now + at, seed: Math.random(), size: 0.62 + 0.45 * size, over: () => one.over, quiet: one.quiet });
      for (let at = 0; at < goes - 100; at += 150) this.later.push({ element, ms: 420, at: now + at, draw: carry(fx => { if (!one.over) fx.ring(element, one.at.x, one.at.z, size * 0.35, size * 1.05, 330); }) });
      return;
    }
    elementsOf(this.game).drawn.push({ element, ms: 200, draw: fx => { fx.flies(element, () => (one.over ? null : { at: one.at, dir: one.dir, by: clamp((performance.now() - one.since) / 70 + 0.3) }), size / 0.3, speed, far / speed * 1000 + 400); } });
  }
  bends(id: number, x: number, z: number, dir: number) { const one = this.all.get(id); if (one) { one.x = x; one.z = z; one.dir = dir; } }
  /** Returns what it was. */
  ends(news: Spent, now: number): { dir: number; small: boolean; power: number } | null {
    const one = this.all.get(news.id); if (!one) return null;
    this.drop(news.id);
    const { x, z, wide, met, hits, lasts } = news, { news: { element, power, small, size }, dir } = one;
    // It bursts out of the middle of the body that it hit, where people see that, however big it is and wherever it walks.
    const body = met === null ? null : middleOf(this.game, this.group, met, x, z), at = body?.at ?? (() => ({ x, y: HIGH, z })), last = { ...at() };
    if (one.orb) this.pops.push({ of: one.orb, at, from: now, r: size * LOOKS.size * (small ? 0.9 : 1.25), quiet: isQuiet() });
    if (!element) {
      for (let i = this.calm() ? 0 : Math.round((hits ? 16 : 7) * (1 + 1.5 * power)); i > 0; i--) { const a = Math.random() * 6.28, v = (1 + 2.6 * Math.random()) * wide; this.twinkle({ x: last.x, y: last.y, z: last.z, vx: Math.sin(a) * v, vy: 0.4 + 1.6 * Math.random(), vz: Math.cos(a) * v, at: now, lasts: 260 + 340 * Math.random(), size: 0.12 + 0.14 * Math.random() }, SPARKLES); }
      // One gust runs out to where it hits.
      airOf(this.game).burst({ x: last.x, z: last.z, far: wide, from: 0.2, at: now, ends: now + 130 + 40 * wide, tint: tintOf('storm_staff', null), high: 0.4 });
    } else {
      const { stays, bursts, carries } = BOLTS[element as keyof typeof BOLTS] ?? {}, big = size / 0.3;
      elementsOf(this.game).drawn.push({ element, ms: 900, draw: fx => {
        // A ring around whoever is hit would hide them, and one of these comes every few moments.
        if (element === 'radiance') { if (hits || small) fx.hit(element, at, dir, small ? 0.6 : 1.4); }
        // Life goes up in the leaves that it is made of.
        else if (element === 'life') airOf(this.game).bits?.fling({ ...PIECES.leaf, size: [0.09, 0.17] }, this.calm() ? 5 : Math.round(12 + 12 * power), last.x, last.z, dir, Math.PI, 3.4 + 2 * power, LEAVES, last.y, 0.2);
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
      const at = { x, y: SUN, z }; this.suns.push({ x, z, from: begun, ends: begun + lasts, quiet: isQuiet() });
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
  private drop(id: number) { const one = this.all.get(id); this.all.delete(id); if (one) one.over = true; }
  clear() { this.later = []; this.twisters = []; this.pools = []; this.suns = []; this.pops = []; this.flowers.clear(); for (const id of [...this.all.keys()]) this.drop(id); }
  /** One that is being charged at the tip of a staff. Call it in each picture. swells: how much of its last growth after letting go is through, from 0 to 1. ago: how long ago it took its last step, in milliseconds, or null. */
  grows(at: Spot, element: Element | null, much: number, now: number, swells = 0, ago: number | null = null) {
    // With each step it jumps in size and gives way again, and toward the end it can hardly be held.
    const jumps = ago === null || this.calm() ? 0 : Math.exp(-ago / 75), wild = this.calm() ? 0 : much ** 2, r = (0.1 + 0.2 * much) * (1 + LOOKS.swells * swells) * (1 + 0.3 * jumps + 0.05 * wild * Math.sin(now / 23)) * LOOKS.size / 0.75;
    this.orbs.show(element ?? 'silver', { x: at.x, y: at.y + r * 0.35, z: at.z }, null, r, now * (1 + 0.5 * much), FACING, { light: LOOKS.glow * (0.8 + 0.5 * much + 0.6 * jumps + 0.5 * swells) });
    if (!element && !this.calm() && Math.random() < 0.25 + 0.4 * much) { const a = Math.random() * 6.28, r = 0.45 + 0.35 * much; this.twinkle({ x: at.x + Math.sin(a) * r, y: at.y + (Math.random() - 0.3) * r, z: at.z + Math.cos(a) * r, vx: -Math.sin(a) * r * 3.4, vy: 0, vz: -Math.cos(a) * r * 3.4, at: now, lasts: 280, size: 0.1 }, SPARKLES); }
  }
  /** Light that gathers at a point, such as the tip of a spear that is drawn back. Call it in each picture. */
  gathers(at: Spot, element: Element | null, r: number, now: number, light = 1, flares = 0) { if (r > 0.01) this.orbs.show(element ?? 'silver', at, null, r, now * 1.3, FACING, { light: LOOKS.glow * light, flares }); }
  frame(now: number, ms: number) {
    this.flowers.frame(now);
    this.suns = this.suns.filter(({ x, z, from, ends, quiet }) => {
      if (now >= ends) return false;
      // It opens a little too far, breathes, and draws together before it flares up and is gone.
      const on = clamp((now - from) / 240), left = clamp((ends - now) / 160), big = (1 - (1 - on) ** 3) * (1 + 0.3 * Math.sin(Math.PI * on)) * (0.45 + 0.55 * left) * (1 + 0.04 * Math.sin(now / 90));
      hush(quiet); this.orbs.show('radiance', { x, y: SUN + 0.05 * Math.sin(now / 260), z }, null, SUN_SIZE * big, now, FACING, { light: LOOKS.glow * 1.25, flares: 0.95 + 0.25 * Math.sin(now / 130) + 0.8 * Math.sin(Math.PI * on) }); hush(false); return true;
    });
    this.pops = this.pops.filter(({ of, at, from, r, quiet }) => {
      const q = (now - from) / POPS; if (q >= 1) return false;
      hush(quiet); this.orbs.show(of, at(), null, r * (1 + 1.1 * (1 - (1 - q) ** 3)), now * 1.6, FACING, { solid: 1 - q ** 2, light: LOOKS.glow * (1.9 - q), flares: 0.9 * (1 - q) }); hush(false); return true;
    });
    if (this.twisters.length || this.pools.length) {
      const air = airOf(this.game);
      this.twisters = this.twisters.filter(t => now - t.from < twisterLasts && !(t.over() && now < t.from)); for (const t of this.twisters) { hush(t.quiet); twister(air, t, GALE, now); }
      this.pools = this.pools.filter(p => now < p.ends); for (const p of this.pools) { hush(p.quiet); whirlpool(air, p, now); }
      hush(false);
    }
    if (this.later.length) { const due = this.later.filter(l => now >= l.at); if (due.length) { this.later = this.later.filter(l => now < l.at); elementsOf(this.game).drawn.push(...due); } }
    for (const [id, one] of this.all) {
      const { news: { speed, far, size, small }, since } = one, age = now - since, on = Math.min(one.left, speed * ms / 1000);
      // Its end is on its way by then, unless that got lost.
      if (age > far / speed * 1000 + 600) { this.drop(id); continue; }
      one.left -= on; one.x += Math.sin(one.dir) * on; one.z += Math.cos(one.dir) * on;
      // It comes out of the staff itself, and is on its way a moment later.
      const q = clamp(age / OUT), start = one.start!; one.at.x = one.x + start.x * (1 - q); one.at.z = one.z + start.z * (1 - q); one.at.y = start.y + (HIGH - start.y) * q;
      if (!one.orb) continue;
      // It stretches as it shoots off, and its tail is as long as its way so far.
      const r = size * LOOKS.size * (0.85 + 0.15 * q) * (1 + (small ? 0 : 0.35 * (1 - q)));
      hush(one.quiet); this.orbs.show(one.orb, one.at, { x: Math.sin(one.dir), y: 0, z: Math.cos(one.dir) }, r, now * 1.4, FACING, { tail: LOOKS.long * clamp(age * speed / 1000 / (r * 5)), light: LOOKS.glow });
    }
    hush(false); this.orbs.tidy();
  }
}

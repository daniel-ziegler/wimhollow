// What the magic bolts of the Silver Staff look like (rules/features/magic-bolt.ts). Each is a ball of living light in its element, or in silver (client/pack/orb.ts), also while it grows on the staff, and so is the small sun of Radiance.
// tiers.ts hears of them and keeps the staff itself, the glow and the sparkles.
import * as THREE from 'three';
import { BOLTS, CHARGED, shotOf, START, TIP, type Stays } from '../../../rules/features/magic-bolt';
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
import { touchOf } from '../touch';
import { middleOf } from './cores';
import { carry, hush, isQuiet } from '../../others';

interface Spot { x: number; y: number; z: number }
type Orb = Extract<TierNews, { t: 'orb' }>;
type Spent = Extract<TierNews, { t: 'spent' }>;
type Pours = Extract<TierNews, { t: 'pours' }>;
type Twinkle = (one: { x: number; y: number; z: number; vx: number; vy: number; vz: number; at: number; lasts: number; size: number }, colors: readonly number[]) => void;

const LOOKS = tuned('storm_staff', 'Magic bolt', { size: 0.75, long: 1, glow: 1, swells: 0.6 }, { size: ['Size', 0.3, 3], long: ['Length of its tail', 0, 1.5], glow: ['Light around it', 0, 2], swells: ['How much it still grows after letting go', 0, 1.5] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.speed) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: how fast' : `Magic bolt with ${name}: how fast`, way, { speed: ['Speed, tiles a second', 2, 40] });
for (const [name, way] of Object.entries(BOLTS)) if (way?.bursts) knobsFor('storm_staff', name === 'none' ? 'Magic bolt: its burst' : `Magic bolt with ${name}: its burst`, way.bursts, { wide: ['How wide with a quick press, tiles', 0.3, 4], part: ['Damage to all others, as a part', 0, 1] });
knobsFor('storm_staff', 'Magic bolt: how wide it bursts', CHARGED, { bursts: ['With a full charge, times as wide', 1, 5] });
for (const [name, way] of Object.entries(BOLTS)) { const lasts = way?.pours ?? way?.stays; if (way && lasts) { knobsFor('storm_staff', `Magic bolt with ${name}: how long`, lasts, { lasts: ['How long, ms', 500, 8000], part: ['Damage of all its hits together, as a part', 0, 3] }); knobsFor('storm_staff', `Magic bolt with ${name}: the wait after it`, way as { waits: number }, { waits: ['Times as long as without an element', 0.5, 5] }); }
  // How much it spares everyone but the one that it is meant for.
  if (lasts?.others !== undefined) knobsFor('storm_staff', `Magic bolt with ${name}: the other enemies`, lasts as { others: number }, { others: ['Damage to them, as a part', 0, 1] });
  if (lasts?.more) knobsFor('storm_staff', `Magic bolt with ${name}: stacks on the others`, lasts.more as unknown as { 1: number }, { 1: ['With a full charge', 0, 5] });
}
/** How high they fly, in tiles, and how far ahead of a person's hands `pours` begins. */
const HIGH = 0.68, AHEAD = 0.35;
/** A ball comes off the side of a swing and has to get in front. It flies a bend there, without a corner at either end: it sets off the way the tip moves, so much faster than it flies, and is on its way after the time it takes for so many tiles. */
const BEND = { faster: 1.35, tiles: 3.3 };
/** How long one that turns in flight takes for that at least, in milliseconds. */
const TURNS = 80;
/** How long the ball of one that becomes a whirlwind is still seen. */
const MELTS = 260;
const GARDEN = tuned('storm_staff', 'Magic bolt with life: the garden', { flowers: 3.2, tall: 0.5 }, { flowers: ['Flowers on each tile', 0, 10], tall: ['How tall', 0.1, 1.5] });
/** How high the small sun of Radiance hangs. */
const SUN = 1.75;
/** How big it is without its rays, in tiles. */
const SUN_SIZE = 0.44;
const GALE: Tint = [new THREE.Color(0xf6fffc), new THREE.Color(0x9fdcd2)];
/** How long a ball takes to burst, in milliseconds, and the greens of what Life throws up. */
const POPS = 230, LEAVES = [0x2f9e5b, 0x5cc46a, 0xa5e07a] as const;
const SPARKLES = [DAWN.light, DAWN.edge, 0xffffff];

/** Moves a glow that faces the camera closer to it, just enough that its lower half isn't cut off by the ground. It stays in its place in the picture. */
export function overGround(glow: THREE.Mesh) { glow.translateZ(Math.max(0, (glow.scale.x * 0.766 - glow.position.y + 0.05) / 0.643)); }

/** A straight piece of its way, and how far it has come where that begins. */
interface Piece { x: number; z: number; dir: number; from: number }
/** One that flies. Its place in any picture follows from the time alone: as far along its way as its speed takes it, so it never waits, jumps or catches up. What the server says comes a little ahead and only changes the way, not where it is on it. */
interface Flying { news: Orb; /** It isn't yours. */ quiet: boolean; way: Piece[]; /** How far it goes, and how far along its way it began. */ far: number; began: number; /** When it set off, or null while it is still on the staff. */ since: number | null; told: number; off: Off | null; /** What it was like on the staff, or null if it broke off another one. */ start: { r: number; light: number; tail: number } | null; /** How it gets onto its way from somewhere beside it, or null if it is on it. */ bend: Bend | null; over: boolean; /** What it is a ball of, or null for a whirlwind. */ orb: OrbOf | null; at: Spot; /** Which way it is drawn. */ dir: number; /** It ends as soon as it is seen to get there. */ ends: (() => void) | null }
/** From where and how fast, in tiles a second. after: so long after it set off, and for so long, in milliseconds. */
interface Bend { at: Spot; vx: number; vz: number; after: number; takes: number }
/** tip: where the end of the staff is. goes: what happens as it leaves there. */
interface Off { tip: () => Spot; goes: () => void }
/** The last picture of a ball that grows on someone's staff. */
interface Grown { at: Spot; dir: number; r: number; light: number; tail: number; when: number }
interface Sun { x: number; z: number; from: number; ends: number; quiet: boolean }

/** Where it is after so many tiles. */
function alongWay({ way, far }: Flying, tiles: number): { x: number; z: number; dir: number } {
  const on = Math.min(tiles, far), { x, z, dir, from } = way.findLast(p => p.from <= on) ?? way[0]!; return { x: x + Math.sin(dir) * (on - from), z: z + Math.cos(dir) * (on - from), dir };
}
const farAfter = (one: Flying, age: number) => one.began + one.news.speed * age / 1000;
/** When it is on its way for good, in milliseconds after it set off. */
const onWay = ({ bend }: Flying) => (bend ? bend.after + bend.takes : 0);
/** Where it is so long after it set off, and how fast it goes there. */
function flight(one: Flying, age: number) {
  const { bend, news: { speed } } = one, on = alongWay(one, farAfter(one, Math.max(age, onWay(one)))), vx = Math.sin(on.dir) * speed, vz = Math.cos(on.dir) * speed;
  if (!bend || age >= onWay(one)) return { x: on.x, y: HIGH, z: on.z, vx, vz };
  const u = clamp((age - bend.after) / bend.takes), t = bend.takes / 1000, { at } = bend;
  const a = 2 * u ** 3 - 3 * u ** 2 + 1, b = (u ** 3 - 2 * u ** 2 + u) * t, c = 3 * u ** 2 - 2 * u ** 3, d = (u ** 3 - u ** 2) * t, e = (6 * u ** 2 - 6 * u) / t, f = 3 * u ** 2 - 4 * u + 1, g = 3 * u ** 2 - 2 * u;
  return { x: a * at.x + b * bend.vx + c * on.x + d * vx, y: at.y + (HIGH - at.y) * c, z: a * at.z + b * bend.vz + c * on.z + d * vz, vx: e * (at.x - on.x) + f * bend.vx + g * vx, vz: e * (at.z - on.z) + f * bend.vz + g * vz };
}
/** Moves it to where it is now. */
function moves(one: Flying, now: number) { const { x, y, z, vx, vz } = flight(one, now - one.since!); Object.assign(one.at, { x, y, z }); one.dir = Math.atan2(vx, vz); }

export class MagicBolts {
  private readonly all = new Map<number, Flying>();
  private readonly grown = new Map<number, Grown>();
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

  /** off: how it comes off a staff, or null if it broke off another one. Then it flies at once. */
  leaves(news: Orb, off: Off | null, now: number) {
    const { x, z, dir, far, element } = news, one: Flying = { news, quiet: isQuiet(), way: [{ x, z, dir, from: 0 }], far, began: off ? TIP - START : 0, since: off ? null : now, told: now, off, start: null, bend: null, over: false, orb: element && BOLTS[element as keyof typeof BOLTS]?.carries ? null : element ?? 'silver', at: { x, y: HIGH, z }, dir, ends: null };
    this.all.set(news.id, one);
    const lasts = (news.in ?? 0) + far / news.speed * 1000 + 400, wide = news.size * 0.8;
    // Its foremost edge, by which its hits show. See touch.ts.
    touchOf(this.game).flies(news.by, shotOf(news), { dir, ends: now + lasts, edge: when => {
      if (one.since === null) return null;
      moves(one, when); const sin = Math.sin(one.dir), cos = Math.cos(one.dir), tip = { x: one.at.x + sin * wide, z: one.at.z + cos * wide }; return [-1, 0, 1].map(s => ({ x: tip.x + cos * s * wide, z: tip.z - sin * s * wide }));
    } });
    if (!off) this.flies(one, now);
  }
  /** Those whose moment has come leave the staff. Call it in each picture before those that grow are drawn. */
  sets(now: number) {
    for (const one of this.all.values()) {
      if (one.since !== null || now < one.told + (one.news.in ?? 0)) continue;
      const { by, dir } = one.news, had = this.grown.get(by), tip = one.off!.tip(), body = by === this.game.you ? this.game.position : this.game.people.get(by)?.shown, fresh = had && now - had.when < 120 ? had : null;
      const who = this.game.people.get(by)?.shown ?? body ?? one.way[0]!;
      // From where its owner is drawn, so that it flies straight out of their hands.
      const first = one.way[0]!, dx = who.x + Math.sin(dir) * START - first.x, dz = who.z + Math.cos(dir) * START - first.z;
      for (const piece of one.way) { piece.x += dx; piece.z += dz; }
      const r = fresh?.r ?? one.news.size * LOOKS.size, turn = Math.atan2(tip.x - who.x, tip.z - who.z) + Math.PI / 2;
      one.start = { r, light: fresh?.light ?? 1, tail: fresh?.tail ?? 0 };
      const { speed } = one.news, fast = Math.max(speed * BEND.faster, Math.min(speed * 2.2, 30)); one.bend = { at: { x: tip.x, y: tip.y + r * 0.35, z: tip.z }, vx: Math.sin(turn) * fast, vz: Math.cos(turn) * fast, after: 0, takes: BEND.tiles / speed * 1000 };
      one.since = now; moves(one, now); one.off!.goes();
      hush(one.quiet); this.flies(one, now); hush(false);
    }
  }
  private flies(one: Flying, now: number) {
    const { element, far, speed, size } = one.news;
    if (!element) return;
    // One that takes everyone along is a whirlwind, which opens toward the top.
    if (BOLTS[element as keyof typeof BOLTS]?.carries) {
      const goes = far / speed * 1000;
      // One after the other winds up around it as it goes, so that it never stands still.
      for (let at = 0; at < Math.max(1, goes - 200); at += 230) this.twisters.push({ at: () => one.at, from: now + at, seed: Math.random(), size: 0.62 + 0.45 * size, over: () => one.over, quiet: one.quiet });
      for (let at = 0; at < goes - 100; at += 150) this.later.push({ element, ms: 420, at: now + at, draw: carry(fx => { if (!one.over) fx.ring(element, one.at.x, one.at.z, size * 0.35, size * 1.05, 330); }) });
      return;
    }
    elementsOf(this.game).drawn.push({ element, ms: 200, draw: fx => { fx.flies(element, () => (one.over ? null : { at: one.at, dir: one.dir, by: clamp((performance.now() - now) / 70 + 0.3) }), size / 0.3, speed, far / speed * 1000 + 400); } });
  }
  /** It flies another way from there on. Where it is drawn it may not have got there yet, or be past it, so it bends onto its new way from wherever it is. */
  bends(id: number, x: number, z: number, dir: number, now: number) {
    const one = this.all.get(id); if (!one) return;
    const last = one.way.at(-1)!, from = last.from + Math.max(0, (x - last.x) * Math.sin(last.dir) + (z - last.z) * Math.cos(last.dir));
    if (from >= one.far) return;
    const age = now - (one.since ?? now), { vx, vz, ...at } = flight(one, age);
    one.way.push({ ...alongWay(one, from), dir, from });
    if (one.since !== null) one.bend = { at, vx, vz, after: age, takes: Math.max(TURNS, onWay(one) - age) };
  }
  /** then: gets what it was, as soon as it is seen to end. */
  ends(news: Spent, now: number, then: (was: { dir: number; small: boolean; power: number }) => void) {
    const one = this.all.get(news.id); if (!one) { then({ dir: 0, small: false, power: 0 }); return; }
    const goes = () => { this.opens(one, news, performance.now()); then({ dir: one.dir, small: one.news.small, power: one.news.power }); };
    // Whoever it hit has been touched by now. If it just ends somewhere, it flies on to there first.
    if (news.met !== null || one.since !== null && farAfter(one, now - one.since) >= this.endOf(one, news)) goes(); else { one.far = Math.min(one.far, this.endOf(one, news)); one.ends = goes; }
  }
  /** How far along its way it ends. */
  private endOf(one: Flying, { x, z }: Spent) { const last = one.way.at(-1)!; return last.from + Math.max(0, (x - last.x) * Math.sin(last.dir) + (z - last.z) * Math.cos(last.dir)); }
  private opens(one: Flying, news: Spent, now: number) {
    this.drop(news.id);
    const { x, z, wide, met, hits, lasts } = news, { news: { element, power, small, size }, dir } = one;
    // It bursts out of the middle of the body that it hit, where people see that, however big it is and wherever it walks.
    const body = met === null ? null : middleOf(this.game, this.group, met, x, z), at = body?.at ?? (() => ({ x, y: HIGH, z })), last = { ...at() };
    if (one.orb) this.pops.push({ of: one.orb, at, from: now, r: size * LOOKS.size * (small ? 0.9 : 1.5), quiet: isQuiet() });
    if (!element) {
      for (let i = this.calm() ? 0 : Math.round((hits ? 24 : 9) * (1 + 1.5 * power)); i > 0; i--) { const a = Math.random() * 6.28, v = (1 + 2.6 * Math.random()) * wide; this.twinkle({ x: last.x, y: last.y, z: last.z, vx: Math.sin(a) * v, vy: 0.4 + 1.6 * Math.random(), vz: Math.cos(a) * v, at: now, lasts: 260 + 340 * Math.random(), size: 0.12 + 0.14 * Math.random() }, SPARKLES); }
      // One gust runs out to where it hits.
      airOf(this.game).burst({ x: last.x, z: last.z, far: wide * 1.2, from: 0.2, at: now, ends: now + 130 + 40 * wide, tint: tintOf('storm_staff', null), high: 0.4 });
    } else {
      const { stays, bursts, carries } = BOLTS[element as keyof typeof BOLTS] ?? {}, big = size / 0.3;
      elementsOf(this.game).drawn.push({ element, ms: 900, draw: fx => {
        // A ring around whoever is hit would hide them, and one of these comes every few moments.
        if (element === 'radiance') { if (hits || small) fx.hit(element, at, dir, small ? 0.6 : 1.9); if (hits && !small) fx.flash(last.x, last.y, last.z, 1.1); }
        // Life goes up in the leaves that it is made of.
        else if (element === 'life') airOf(this.game).bits?.fling({ ...PIECES.leaf, size: [0.09, 0.17] }, this.calm() ? 5 : Math.round(18 + 16 * power), last.x, last.z, dir, Math.PI, 3.4 + 2 * power, LEAVES, last.y, 0.2);
        else fx.open(element, at, dir, small ? 0.6 : big * 1.25, small ? 0.6 : Math.max(0.8, carries ? size : lasts ? 0.9 : wide), []);
        if (bursts && !lasts) { fx.ring(element, last.x, last.z, 0.3, wide, 260); fx.patch(element, last.x, last.z, wide * 0.6, 900); }
        if (carries) fx.ring(element, x, z, 0.3, size * 1.5, 280);
      } });
      if (stays && lasts) this.stays(element, stays, news);
    }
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
    const person = () => this.game.people.get(by), at = () => (by === this.game.you ? this.game.position : person()?.shown ?? { x, z }), way = () => fightOf(this.game).looks.get(by) ?? person()?.shown.facing ?? dir;
    // `breath` begins a little ahead of where it is told to.
    const lead = Math.max(0, Math.hypot(tip().x - at().x, tip().z - at().z) - AHEAD), r = far - lead, out = () => { const o = at(), a = way(); return { x: o.x + Math.sin(a) * lead, y: tip().y, z: o.z + Math.cos(a) * lead }; };
    fightOf(this.game).pouring.set(by, performance.now() + lasts);
    // Its last fifth only burns out, see `breath`.
    elementsOf(this.game).drawn.push({ element, ms: lasts * 1.25, draw: fx => fx.breath(element, out, way, r, Math.min(1.2, half * far / r), lasts * 1.25) });
  }
  private drop(id: number) { const one = this.all.get(id); this.all.delete(id); if (one) one.over = true; }
  clear() { this.later = []; this.twisters = []; this.pools = []; this.suns = []; this.pops = []; this.flowers.clear(); for (const id of [...this.all.keys()]) this.drop(id); }
  /** One that is being charged at the tip of a staff. Call it in each picture. who, body: whose, and where they stand. swells: how much of its last growth after letting go is through, from 0 to 1 and a little more while they wait. ago: how long ago it took its last step, in milliseconds, or null. swing: how far they have swung it forward, from 0 to 1. */
  grows(who: number, body: { x: number; z: number }, at: Spot, element: Element | null, much: number, now: number, swells = 0, ago: number | null = null, swing = 0) {
    // With each step it jumps in size and gives way again, and toward the end it can hardly be held.
    const jumps = ago === null || this.calm() ? 0 : Math.exp(-ago / 75), wild = this.calm() ? 0 : much ** 2, r = (0.1 + 0.2 * much) * (1 + LOOKS.swells * swells) * (1 + 0.3 * jumps + 0.05 * wild * Math.sin(now / 23)) * LOOKS.size / 0.75;
    // It lies the way the tip goes as they swing, and its tail begins there. Until then it sits right around the crystal, and it is a little above the tip when it leaves, where its flight begins.
    const dir = Math.atan2(at.x - body.x, at.z - body.z) + Math.PI / 2, tail = 0.4 * swing ** 2, light = 0.8 + 0.5 * much + 0.6 * jumps + 0.5 * swells, spot = { x: at.x, y: at.y + r * 0.35 * swing ** 2, z: at.z };
    this.grown.set(who, { at: spot, dir, r, light, tail, when: now });
    this.orbs.show(element ?? 'silver', spot, { x: Math.sin(dir), y: 0, z: Math.cos(dir) }, r, now, FACING, { tail: LOOKS.long * tail, light: LOOKS.glow * light });
    if (!element && !this.calm() && Math.random() < 0.25 + 0.4 * much) { const a = Math.random() * 6.28, r = 0.45 + 0.35 * much; this.twinkle({ x: at.x + Math.sin(a) * r, y: at.y + (Math.random() - 0.3) * r, z: at.z + Math.cos(a) * r, vx: -Math.sin(a) * r * 3.4, vy: 0, vz: -Math.cos(a) * r * 3.4, at: now, lasts: 280, size: 0.1 }, SPARKLES); }
  }
  /** Light that gathers at a point, such as the tip of a spear that is drawn back. Call it in each picture. */
  gathers(at: Spot, element: Element | null, r: number, now: number, light = 1, flares = 0) { if (r > 0.01) this.orbs.show(element ?? 'silver', at, null, r, now, FACING, { light: LOOKS.glow * light, flares }); }
  frame(now: number) {
    this.flowers.frame(now);
    this.suns = this.suns.filter(({ x, z, from, ends, quiet }) => {
      if (now >= ends) return false;
      // It opens a little too far, breathes, and draws together before it flares up and is gone.
      const on = clamp((now - from) / 240), left = clamp((ends - now) / 160), big = (1 - (1 - on) ** 3) * (1 + 0.3 * Math.sin(Math.PI * on)) * (0.45 + 0.55 * left) * (1 + 0.04 * Math.sin(now / 90));
      hush(quiet); this.orbs.show('radiance', { x, y: SUN + 0.05 * Math.sin(now / 260), z }, null, SUN_SIZE * big, now, FACING, { light: LOOKS.glow * 1.25, flares: 0.95 + 0.25 * Math.sin(now / 130) + 0.8 * Math.sin(Math.PI * on) }); hush(false); return true;
    });
    // Before those that burst, so that one is seen to burst in the very picture in which it gets there.
    for (const [id, one] of [...this.all]) {
      const { news: { speed, far, size, small }, start } = one;
      // Its end is on its way by then, unless that got lost.
      if (now - (one.since ?? one.told + (one.news.in ?? 0)) > far / speed * 1000 + 600) { this.drop(id); continue; }
      if (one.since === null) continue;
      const age = now - one.since; moves(one, now);
      if (one.ends && age >= onWay(one) && farAfter(one, age) >= one.far) { hush(one.quiet); one.ends(); hush(false); continue; }
      if (!one.orb) {
        // A whirlwind leaves the staff as the ball that it was there, which comes apart as the air around it winds up.
        const q = age / MELTS;
        if (start && one.news.element && q < 1) { hush(one.quiet); this.orbs.show(one.news.element, one.at, { x: Math.sin(one.dir), y: 0, z: Math.cos(one.dir) }, start.r * (1 + 0.9 * q), now, FACING, { tail: LOOKS.long * clamp(start.tail + 0.5 * q), solid: 1 - q ** 1.5, light: LOOKS.glow * start.light }); hush(false); }
        continue;
      }
      // It is as big and as bright as it was on the staff, and its tail goes on growing from there.
      const q = clamp(age / 140), soft = q * q * (3 - 2 * q), own = Math.max(size * LOOKS.size * (small ? 0.85 + 0.15 * q : 1), 0.95 * (start?.r ?? 0)), r = start ? start.r + (own - start.r) * soft : own;
      hush(one.quiet); this.orbs.show(one.orb, one.at, { x: Math.sin(one.dir), y: 0, z: Math.cos(one.dir) }, r, now, FACING, { tail: LOOKS.long * clamp((start?.tail ?? 0) + age * speed / 1000 / (r * 7)), light: LOOKS.glow * (start ? start.light + (1 - start.light) * soft : 1) });
    }
    hush(false);
    this.pops = this.pops.filter(({ of, at, from, r, quiet }) => {
      const q = (now - from) / POPS; if (q >= 1) return false;
      hush(quiet); this.orbs.show(of, at(), null, r * (1 + 1.1 * (1 - (1 - q) ** 3)), now, FACING, { solid: 1 - q ** 2, light: LOOKS.glow * (1.9 - q), flares: 0.9 * (1 - q) }); hush(false); return true;
    });
    if (this.twisters.length || this.pools.length) {
      const air = airOf(this.game);
      this.twisters = this.twisters.filter(t => now - t.from < twisterLasts && !(t.over() && now < t.from)); for (const t of this.twisters) { hush(t.quiet); twister(air, t, GALE, now); }
      this.pools = this.pools.filter(p => now < p.ends); for (const p of this.pools) { hush(p.quiet); whirlpool(air, p, now); }
      hush(false);
    }
    if (this.later.length) { const due = this.later.filter(l => now >= l.at); if (due.length) { this.later = this.later.filter(l => now < l.at); elementsOf(this.game).drawn.push(...due); } }
    hush(false); this.orbs.tidy();
  }
}

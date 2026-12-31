// The Wooden Sickle's way out of the hand and back into it, as one movement with the throw in moves/hurl.ts. The way itself is the one of the rules (flyOn in rules/features/right-clicks.ts), so what it goes through is what it hits.
// It is the same sickle as in the hand (`flying` in people.ts), so its element, its edge and its shadow come along. It leaves the hand from where that is, spinning on the way the swing turned it, and is turned the way the hand holds it by the time it lands there.
import * as THREE from 'three';
import { WEAPONS } from '../../rules/features/combat';
import { cutsOf, flyOn, hurled, type RightNews, THROW, turnHome, type Hurled } from '../../rules/features/right-clicks';
import { clamp, far as gap, mix, smooth } from '../../rules/numbers';
import { elementsOf } from '../elements';
import { fightOf, msOf, type Swing } from '../fight';
import type { Game } from '../game';
import { POWERS } from '../makings/matter';
import type { Element } from '../pack/look';
import { tuned } from '../tune';
import { GIVES } from './moves/hurl';
import { flying, GRIP, inHands, SIZE } from './people';
import { tinted } from './wind/burst';
import { tintOf, type Tint } from './wind/looks';
import { airOf, type FlyingRow, type RibbonPoint, type SweepOf } from './wind/wind';
<<<<<<< HEAD
=======
import { RINGS } from '../pack/flying-slash';
>>>>>>> c6f9e9421

/** turns: in a second. high: how high it flies, in tiles. trail: how much of its circle each of its ends draws behind it, in degrees. */
export const FLIES = tuned('harvest_sickle', 'Throw', { far: THROW.far, out: THROW.out, home: THROW.home, bow: THROW.bow, wide: THROW.wide, hits: THROW.hits, more: THROW.more, each: WEAPONS.harvest_sickle.special.damage, size: 1.12, turns: 13, faster: 0.1, high: 0.62, trail: 180, strong: 0.9, cuts: 1.15, coils: 150, smoke: 340, sheds: 1.7 }, {
  far: ['How far, in tiles', 2, 12], out: ['Speed on the way out, tiles a second', 4, 40], home: ['Speed on the way back, tiles a second', 4, 40], bow: ['How far it curves to the side, in tiles', 0, 2], wide: ['How wide it hits, in tiles', 0.2, 2], hits: ['Hits on each enemy, out and again back', 1, 8], more: ['More hits with twice the attack speed', 0, 10], each: ['Damage of each hit', 0.1, 7],
  size: ['Size', 0.5, 3], turns: ['Spins in a second', 0, 16], faster: ['How much faster it spins with twice the hits', 0, 1], high: ['Height', 0.2, 1.4], trail: ['How much of the circle each end draws, degrees', 0, 180], strong: ['Strength of the trail', 0, 1], cuts: ['Size of the cut that each hit shows', 0, 2.5], coils: ['How long its element stays in the air behind it, ms', 0, 400], smoke: ['How long its wisps and smoke stay behind it, ms', 0, 1000], sheds: ['How much its element leaves on its way', 0, 3],
}, () => { const { far, out, home, wide, bow, hits, more, each } = FLIES; Object.assign(THROW, { far, out, home, wide, bow, hits, more }); (WEAPONS.harvest_sickle.special as { damage: number }).damage = each; });

const spotOn = (x: number, y: number) => new THREE.Vector3(x / SIZE, (y - GRIP) / SIZE, 0);
/** Where on it things are: the middle that it spins around, and its two ends, which draw the trail. */
const MIDDLE = spotOn(0.12, 0.55), ENDS = [[spotOn(0.5, 1.04), 0.15, 1], [spotOn(0.02, -0.06), 0.09, 0.7]] as const;
/** The loops of wind: how far in from the end of the blade, how wide, and how strong. */
const GUSTS = [[0, 0.2, 1], [0.4, 0.13, 0.75], [0.75, 0.07, 0.6]] as const;
/** It spins parallel to the ground, with the blade ahead of the grip. */
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), UP = new THREE.Vector3(0, 1, 0), ROUND = Math.PI * 2;
/** It never turns further than this from one picture to the next, in radians. Its two ends look alike, so beyond a quarter turn it would seem to stand still or to turn backwards. */
const SEEN = 1.45;
/** How fast it still turns from the swing as it leaves the hand, in radians a second. */
const SWUNG = 33;
/** For so many milliseconds it is still on its way from the hand onto the way of the rules. */
const JOINS = 230;
/** From so many tiles away on it comes toward the hand itself, and this close it lies in it. That is where the arm holds it, stretched out, and so a moment before the rules say that it is back. */
const HOMES = 2.6, LANDS = 1.3;
/** When the server says that it is back, it gets there within so many milliseconds. */
const HURRIES = 70;
/** yaw: how far it has turned in all, so that what lies between two pictures goes the right way around. */
interface Placed { at: number; p: THREE.Vector3; q: THREE.Quaternion; s: number; yaw?: number }
/** Where one throw went lately, which its trail and its element are drawn from. key: each element's own, for pack/flying-slash.ts. came: how far it has flown, in tiles. left: how much of its way has already lost something. */
interface Way { all: Placed[]; keys: Map<Element, object>; came: number; left: number }
interface Flight {
  by: number; flies: Hurled; since: number; /** How far along it is, which may run a little slower than the clock. */ gone: number; /** So many milliseconds it still has to lose, because the server began later. */ late: number;
  /** From where the rules begin to where the hand let go. */ off: THREE.Vector3; yaw: number; /** What the hand held it differently from flat. */ tilt: THREE.Quaternion; size: number; /** Told that it is back. */ told: number | null; from: number; /** Whom it met on this way, and whether it is on its way back. */ met: Set<number>; back: boolean;
}
const matrixOf = ({ p, q, s }: Placed, out = new THREE.Matrix4()) => out.compose(p, q, new THREE.Vector3().setScalar(s)).multiply(new THREE.Matrix4().makeTranslation(-MIDDLE.x, -MIDDLE.y, -MIDDLE.z));
function placedAt(m: THREE.Matrix4, at: number): Placed { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); return { at, p: MIDDLE.clone().applyMatrix4(m), q, s: s.y }; }
const yawOf = (q: THREE.Quaternion) => { const v = UP.clone().applyQuaternion(q); return Math.atan2(v.x, v.z); };
const flat = (yaw: number) => new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(FLAT);
/** The same, turned further around the way up. */
const spun = (q: THREE.Quaternion, by: number) => new THREE.Quaternion().setFromAxisAngle(UP, by).multiply(q);
const isThrow = (swing: Swing | undefined): swing is Swing => swing?.weapon === 'harvest_sickle' && swing.move === WEAPONS.harvest_sickle.moves.length;

export class SickleFlights {
  private readonly flights = new Map<number, Flight>(); private readonly thrown = new WeakSet<Swing>(); private readonly ways = new Map<number, Way>(); private was = 0; private readonly seen = new Map<string, number>(); private due: { at: number; by: number; sweep: Omit<SweepOf, 'tint'> }[] = [];
  constructor(private readonly game: Game) {}
  private get fight() { return fightOf(this.game); }

  clear() { for (const id of [...this.flights.keys(), ...this.ways.keys()]) this.drop(id); this.seen.clear(); this.due = []; }
  private drop(id: number) { this.flights.delete(id); this.ways.delete(id); this.fight.awaited.delete(id); flying.delete(id); }
  private launch(by: number, dir: number, now: number, ago: number) {
    const hand = inHands.get(by), person = this.game.people.get(by); if (!hand || !person) return;
    const { p, q, s } = placedAt(hand, now), { shown } = person, yaw = yawOf(q);
    const one: Flight = { by, flies: hurled(shown.x, shown.z, dir, THROW.far * this.fight.bigOf(by)), since: now - ago, gone: 0, late: 0, off: p.clone().sub(new THREE.Vector3(shown.x, 0, shown.z)), yaw, tilt: flat(yaw).invert().multiply(q), size: s, told: null, from: p.y, met: new Set(), back: false };
    this.flights.set(by, one); this.fight.awaited.set(by, { way: dir, near: 0, caughtAt: null });
    this.goes(one, ago);
  }
  out(by: number, dir: number, now: number) {
    const one = this.flights.get(by), swing = this.fight.swings.get(by);
    if (one) one.late = Math.min(250, now - one.since);
    else if (!(isThrow(swing) && !this.thrown.has(swing) && this.fight.busy(by, now))) this.launch(by, dir, now, 0);
  }
  home(by: number) { const one = this.flights.get(by), to = this.game.people.get(by)?.shown; if (one && to && one.flies.home === null) turnHome(one.flies, to); }
  /** The server says that it is back. */
  caught(by: number, now: number) { const one = this.flights.get(by); if (one) one.told ??= now; }

  private goes(one: Flight, ms: number) {
    const lost = Math.min(one.late, ms * 0.4), part = ms - lost, to = this.game.people.get(one.by)!.shown; one.late -= lost; one.gone += part;
    for (let rest = part; rest > 0.01; rest -= 10) { flyOn(one.flies, to, Math.min(10, rest), (x, z) => this.game.land.stopsShot(x, z, 0.05)); this.passes(one, performance.now()); }
  }
  /** The more hits it brings, the faster it spins, as far as a screen can still show it. */
  private turns(by: number) { return Math.min(14, FLIES.turns * (1 + FLIES.faster * (cutsOf(this.fight.quickOf(by)) / Math.max(1, THROW.hits) - 1))); }
  /** Each hit is a cut that can be seen: they cross one another, and those of the same moment come one after the other. */
  cut(m: Extract<RightNews, { t: 'cut' }>, now: number) { if (now - (this.seen.get(`${m.by} ${m.id}`) ?? -1e9) > 350) this.shows(m, now); }
  /** Whoever it passes on this screen is cut right then, and not only when the server says so. */
  private passes(one: Flight, now: number) {
    const { at, home, dir, way } = one.flies, wide = THROW.wide * this.fight.bigOf(one.by), of = cutsOf(this.fight.quickOf(one.by));
    if (home !== null && !one.back) { one.back = true; one.met.clear(); }
    for (const imp of this.fight.imps.values()) {
      if (imp.state === 'dead' || one.met.has(imp.id) || gap(at, imp) - 0.3 > wide) continue;
      one.met.add(imp.id); this.seen.set(`${one.by} ${imp.id}`, now);
      for (let nth = 0; nth < of; nth++) this.shows({ by: one.by, x: imp.x, z: imp.z, dir: home === null ? dir : way, nth, of }, now + Math.floor(nth / Math.ceil(of / 3)) * 50);
    }
  }
  private shows({ by, x, z, dir, nth, of }: Omit<Extract<RightNews, { t: 'cut' }>, 't' | 'id'>, now: number) {
    if (FLIES.cuts <= 0) return;
    const each = Math.ceil(of / 3), way = dir + (nth % 2 ? -1 : 1) * (0.8 + 0.35 * Math.floor(nth / 2)), far = FLIES.cuts;
    this.due.push({ at: now + (nth % each) * 50 / each, by, sweep: { x: x - Math.sin(way) * far * 0.8, z: z - Math.cos(way) * far * 0.8, y: 0.5 + 0.18 * (nth % 3), dir: way, arc: 1, far, deep: 0.4, ms: 45, back: nth % 2 === 1, hard: 1.4 } });
  }
  private place(one: Flight, now: number, ms: number): Placed | null {
    const hand = inHands.get(one.by), to = this.game.people.get(one.by)!.shown, { flies } = one; if (!hand) return null;
    const held = placedAt(hand, now), away = gap(flies, to), lands = one.told === null ? 0 : (now - one.told) / HURRIES, home = flies.home === null ? 0 : clamp(1 - (away - LANDS) / HOMES), s = Math.max(home * home * (2 - home), clamp(lands));
    if (flies.home !== null && away <= LANDS || lands >= 1) return null;
    const joined = 1 - smooth(clamp(one.gone / JOINS)), p = new THREE.Vector3(flies.at.x + one.off.x * joined, mix(FLIES.high, one.from, joined), flies.at.z + one.off.z * joined).lerp(held.p, s);
    // It keeps turning the way the swing did, and just so fast that it lies in the hand as it gets there.
    const usual = this.turns(one.by) * ROUND, most = SEEN / Math.max(1, ms) * 1000, quick = Math.min(most, usual + (SWUNG - usual) * Math.exp(-one.gone / 160));
    let step = quick * ms / 1000;
    if (home > 0.05) { const left = Math.max(ms, (away - LANDS) / THROW.home * 1000), wants = ((yawOf(held.q) - one.yaw) % ROUND + ROUND) % ROUND, all = wants + ROUND * Math.max(0, Math.round((quick * 0.8 * left / 1000 - wants) / ROUND)); step = Math.min(most, quick * 1.4, Math.max(quick * 0.35, all / left * 1000)) * ms / 1000; }
    one.yaw += step;
    const q = flat(one.yaw).multiply(new THREE.Quaternion().slerp(one.tilt, 1 - smooth(clamp(one.gone / 130)))).slerp(held.q, smooth(clamp((s - 0.72) / 0.28)));
    return { at: now, p, q, yaw: one.yaw, s: mix(one.size * mix(1, FLIES.size, smooth(clamp(one.gone / 200))), held.s, s) };
  }

  frame(now: number) {
    const { game, fight } = this, ms = Math.min(100, now - this.was); this.was = now;
    for (const [by, swing] of fight.swings) {
      if (!isThrow(swing) || this.thrown.has(swing) || fight.down.has(by)) continue;
      const since = msOf(swing, now) - WEAPONS.harvest_sickle.special.contact, hand = inHands.get(by); if (since > 200) { this.thrown.add(swing); continue; }
      // What the swing draws in the air goes on as the trail of its flight.
      if (since > -60 && hand) this.wayOf(by).all.push(placedAt(hand, now - ms));
      if (since >= 0) { this.thrown.add(swing); if (fight.busy(by, now)) this.launch(by, swing.dir, now, since / swing.quick); }
    }
    for (const one of [...this.flights.values()]) {
      const { by } = one, person = game.people.get(by);
      if (!person || fight.down.has(by) || person.holds !== 'harvest_sickle' || now - one.since > 4000) { this.drop(by); continue; }
      if (one.gone > 0 || now > one.since) { if (one.since < now - ms) this.goes(one, ms); }
      const placed = this.place(one, now, ms), wait = fight.awaited.get(by)!;
      if (!placed) { this.flights.delete(by); flying.delete(by); wait.caughtAt = now; wait.near = 1; fight.note({ t: 'caught', by, x: person.shown.x, z: person.shown.z }); continue; }
      flying.set(by, matrixOf(placed, flying.get(by))); const way = this.wayOf(by), last = way.all.at(-1); if (last) way.came += last.p.distanceTo(placed.p); way.all.push(placed);
      const dx = placed.p.x - person.shown.x, dz = placed.p.z - person.shown.z, far = Math.hypot(dx, dz); if (far > 0.5) wait.way = Math.atan2(dx, dz);
      wait.near = one.flies.home === null ? 0 : smooth(clamp(1 - (far - 0.9) / 2.6));
    }
    for (const [id, { caughtAt }] of fight.awaited) if (caughtAt !== null && now - caughtAt > GIVES) fight.awaited.delete(id);
    this.due = this.due.filter(({ at, by, sweep }) => { if (now < at) return true; airOf(game).sweep({ ...sweep, tint: tintOf('harvest_sickle', elementsOf(game).edges.get(by) ?? null) }, now); return false; });
    this.trails(now);
  }
  private wayOf(id: number) { return this.ways.get(id) ?? this.ways.set(id, { all: [], keys: new Map(), came: 0, left: 0 }).get(id)!; }
  /** What both of its ends draw behind them is where they really were. */
  private trails(now: number) {
    const air = airOf(this.game), elements = elementsOf(this.game);
    for (const [id, way] of this.ways) {
      const { all } = way, lasts = FLIES.trail / 360 / Math.max(0.5, this.turns(id)) * 1000, made = (elements.made.get(id) ?? []).filter(e => e !== 'frost' || !air.slashes), stays = made.length && FLIES.coils > 0 ? Math.max(lasts, FLIES.coils, FLIES.smoke) : lasts;
      while (all.length && now - all[0]!.at > stays + 40) all.shift();
      if (!all.length) { this.ways.delete(id); continue; }
      if (all.length < 2) continue;
      const fine: Placed[] = [];
      for (let i = 1; i < all.length; i++) {
        const a = all[i - 1]!, b = all[i]!, turned = a.yaw !== undefined && b.yaw !== undefined ? b.yaw - a.yaw : 0, parts = Math.max(3, Math.ceil(Math.abs(turned) / 0.2));
        for (let k = 0; k < parts; k++) { const t = k / parts; fine.push({ at: mix(a.at, b.at, t), p: a.p.clone().lerp(b.p, t), q: spun(a.q, turned * t).slerp(spun(b.q, turned * (t - 1)), t), s: mix(a.s, b.s, t) }); }
      }
      fine.push(all.at(-1)!);
      const m = new THREE.Matrix4(), shown = fine.filter(f => now - f.at <= lasts);
      if (shown.length >= 3 && FLIES.strong > 0) for (const [end, wide, strong] of ENDS) {
        let gone = 0, had: THREE.Vector3 | null = null;
        // Where an end nearly stands still for a moment, between the turning and the flying, it draws nothing.
        const points = shown.map((f, i): RibbonPoint => { const p = end.clone().applyMatrix4(matrixOf(f, m)), k = 1 - (now - f.at) / lasts, step = had ? p.distanceTo(had) : 0, took = i ? f.at - shown[i - 1]!.at : 0, fast = took > 0 ? clamp(step / took * 1000 / 22) : 1; gone += step; had = p; return { p, gone, age: (1 - k) * 0.45, wide: wide * (0.25 + 0.75 * k) * fast }; });
        air.ribbon(points, FLIES.strong * strong * smooth(clamp(gone / 0.5)), 0.3, tintOf('harvest_sickle', elements.edges.get(id) ?? null));
      }
      for (const e of made) this.smoke(way, e, now);
      if (made.length) this.coils(way, fine.filter(f => now - f.at <= FLIES.coils), made, now);
    }
  }
  /** What an element tears off as wisps (`wears` in client/makings/matter.ts) winds around its way, the way that it spins, and spreads and rises behind it. */
  private smoke({ all, came }: Way, e: Element, now: number) {
    const of = POWERS[e].wears?.wisps, own = all.filter(f => f.yaw !== undefined && now - f.at <= FLIES.smoke); if (!of || own.length < 3 || came <= 0) return;
    const tint: Tint = of.air ? tinted(of.air) : tintOf('harvest_sickle', e), many = Math.min(4, of.many);
    for (let k = 0; k < many; k++) {
      let gone = 0, had: THREE.Vector3 | null = null;
      const points = own.map((f, i): RibbonPoint => {
        const old = (now - f.at) / FLIES.smoke, a = own[Math.max(0, i - 1)]!.p, b = own[Math.min(own.length - 1, i + 1)]!.p, long = Math.hypot(b.x - a.x, b.z - a.z) || 1, round = f.yaw! * 0.35 + k / many * ROUND, off = Math.cos(round) * (0.28 + 0.25 * old);
        const p = new THREE.Vector3(f.p.x + (b.z - a.z) / long * off, f.p.y - 0.1 + 0.5 * old * old + 0.12 * Math.sin(round), f.p.z - (b.x - a.x) / long * off); if (had) gone += p.distanceTo(had); had = p;
        return { p, gone, age: 0.1 + 0.75 * old, wide: of.wide * 1.1 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * old)) ** 0.7 };
      });
      airOf(this.game).ribbon(points, of.strong * 0.85, 0.2 + k * 0.17, tint);
    }
  }
  /** Its element, drawn as on a slash that flies (pack/flying-slash.ts), but along the loops of its blade. So all of it runs the way that it spins and flies, and what it loses flies off ahead of the blade. */
  private coils(way: Way, shown: readonly Placed[], made: readonly Element[], now: number) {
    const { slashes } = airOf(this.game), m = new THREE.Matrix4(), rows: FlyingRow[] = []; if (!slashes || shown.length < 4 || way.came <= 0) return;
    let gone = 0;
    for (const f of shown) {
      matrixOf(f, m); const edge = ENDS[0][0].clone().applyMatrix4(m), inner = edge.clone().lerp(f.p, 0.8), had = rows.at(-1);
      if (had) gone += had.edge.distanceTo(edge); rows.push({ edge, inner, gone });
    }
    const lost: { edge: THREE.Vector3; dir: number }[] = [], { edge, inner } = rows.at(-1)!, dir = Math.atan2(edge.x - inner.x, edge.z - inner.z);
    if (FLIES.sheds > 0) for (; way.left < way.came; way.left += 0.7 / FLIES.sheds) lost.push({ edge, dir });
    for (const e of made) {
      // Wind is air, so it is the paint of the trail itself, only much more of it. As thin lines side by side these loops would look like a map.
      if (e === 'wind') {
        for (const [deep, wide, strong] of GUSTS) airOf(this.game).ribbon(shown.map((f, i): RibbonPoint => { const old = clamp((now - f.at) / FLIES.coils), row = rows[i]!; return { p: row.edge.clone().lerp(row.inner, deep), gone: row.gone, age: 0.1 + 0.6 * old, wide: wide * (1 - old) ** 0.6 }; }), strong, 0.3 + deep, tintOf('harvest_sickle', e));
        for (const l of lost) slashes.leaves?.(e, l.edge, l.dir);
        continue;
      }
<<<<<<< HEAD
      let key = way.keys.get(e); if (!key) way.keys.set(e, key = {}); slashes.show(key, e, rows, way.came, 0, null, now, [], FLIES.sheds * (POWERS[e].wears?.wisps ? 0.35 : 1)); // Smoke is most of what those lose, so that enemies can still be seen.
=======
      let key = way.keys.get(e); if (!key) way.keys.set(e, key = {}); slashes.show(key, e, rows, way.came, 0, null, now, [], FLIES.sheds * (POWERS[e].wears?.wisps ? 0.35 : 1) / Math.max(0.01, RINGS.loses)); // Smoke is most of what those lose, so that enemies can still be seen.
>>>>>>> c6f9e9421
      // Light doesn't lose anything there, so its stars are lost here.
      if (e === 'radiance') for (const l of lost) elementsOf(this.game).drawn.push({ element: e, ms: 600, draw: fx => fx.drift(e, l.edge.x, l.edge.z, l.dir, 0.9, 1, 600, 0.5, 0.15) });
    }
  }
}

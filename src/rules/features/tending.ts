// How the three supporters help the enemies beside them, and hold people up: the Drizzlepot's pool, the Sipcap's threads and the Coddlehen's egg of ice.
// Every healing can be seen coming and be stopped, and nobody is mended by more than its own whole health in one fight, so no fight goes on forever.
// How each of them behaves is in kinds/drizzlepot.ts, kinds/sipcap.ts and kinds/coddlehen.ts. None of this is saved.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { addFoe, drainPlayer, hurtPlayer, impsIn, isDown, removeFoe, stun, type Foe } from './combat';
import type { Feature } from './feature';
import type { Imp, ImpState } from './imps';
import { fullHealth, kindOf, type ImpKind } from './kinds';

/** Distances are in tiles, times in milliseconds. `mends` is always a part of the whole health of whoever is mended. They can change while people play, in the combat lab. */
export const TEND = {
  /** How often anything mends or drains. */
  beat: 500,
  /** The Drizzlepot's pool. It splashes down, grows while the pot pours, and stays for `stays` after that. */
  pool: { splash: 0.95, damage: 6, wide: 2.3, stays: 4500, mends: 0.04, pace: 0.68, power: 1.25, quick: 1.2 },
  /** The Sipcap's thread. wide: how far around the mark it catches. */
  thread: { wide: 0.9, damage: 3, lasts: 6000, long: 8.5, cuts: 3, every: 130, drains: 2, mends: 0.035, own: 0.02, feeds: 9, power: 1.2, quick: 1.1, stuns: 1500, pulls: 1300, warns: 550, pull: 3.4, bites: 5 },
  /** The Coddlehen's egg. shell: its health as a part of that of whoever sits in it, and at least `least`. */
  egg: { sits: 4500, shell: 0.22, least: 14, mends: 0.45, stuns: 2500, strong: 6000, power: 1.3, quick: 1.2 },
  /** The cold ground that hatching and her snowballs leave. */
  frost: { wide: 2.4, pace: 0.55, stays: 2500, ball: 0.85, damage: 7, flies: 620, left: 1.1 },
};
export type Patch = 'pool' | 'frost';

/** What the browser hears. Times are in milliseconds, `by`, `imp` and `to` are enemies, `who` is a person. */
export type TendNews =
  /** Something comes down here in `ms`. */
  | { t: 'aim'; id: number; by: number; what: 'pour' | 'creep' | 'ball'; x: number; z: number; wide: number; ms: number }
  | { t: 'landed'; id: number; hit?: boolean }
  /** Sent again while it grows. */
  | { t: 'patch'; id: number; by: number; what: Patch; x: number; z: number; wide: number; pace: number; left: number }
  | { t: 'gone'; id: number }
  /** A thread holds someone, and feeds these. Sent again with every beat. cuts: how many more it takes. */
  | { t: 'thread'; by: number; who: number; to: number[]; cuts: number; hit?: boolean; pulls?: boolean }
  | { t: 'snap'; by: number; cut: boolean }
  | { t: 'egg'; imp: number; hp: number; full: number; left: number; of: number }
  | { t: 'hatch'; imp: number; good: boolean }
  | { t: 'mend'; to: number[] }
  | { t: 'strong'; imp: number; ms: number };

interface Spot { x: number; z: number }
interface Ground extends Spot { id: number; by: Imp; what: Patch; wide: number; ends: number; pace: number }
interface Ball { id: number; by: Imp; to: Spot; at: number; wide: number; damage: number }
interface Thread { by: Imp; who: Player; since: number; cuts: number; cutAt: number; beat: number; to: Imp[]; foe: Foe; reach: number; drains: number; bites: number; feeds: number; warned: boolean; pulled: boolean }
interface Egg { by: Imp; ends: number; of: number; hp: number; reach: number }
interface Tended { next: number; beat: number; grounds: Map<number, Ground>; balls: Ball[]; threads: Map<Imp, Thread>; eggs: Map<Imp, Egg> }
const worlds = new WeakMap<Adventure, Tended>();
/** The numbers of its patches begin here, so that they never meet those of the nets, which slow people in the same way. */
export const OURS = 1_000_000;
const tendedIn = (adventure: Adventure) => worlds.get(adventure) ?? worlds.set(adventure, { next: OURS, beat: 0, grounds: new Map(), balls: [], threads: new Map(), eggs: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: TendNews, to?: Player) => adventure.news('tending', news as unknown as Note, to);

export const SUPPORTERS: ReadonlySet<ImpKind> = new Set<ImpKind>(['drizzlepot', 'sipcap', 'coddlehen', 'mender']);
const isThere = (adventure: Adventure, imp: Imp) => impsIn(adventure).get(imp.id) === imp && imp.state !== 'dead';
const fullOf = (adventure: Adventure, imp: Imp) => fullHealth(kindOf(imp), imp, adventure.gear);
/** How much of its health it has left, from 0 to 1. */
export const healthLeft = (adventure: Adventure, imp: Imp) => imp.hp / fullOf(adventure, imp);
/** Everyone that one of them helps from here: whoever fights, but none of the supporters, or two of them would keep each other up. */
export const friendsOf = (adventure: Adventure, imp: Imp, within: number): Imp[] =>
  [...impsIn(adventure).values()].filter(o => o !== imp && !SUPPORTERS.has(o.kind) && o.state !== 'dead' && o.state !== 'sprout' && o.target !== null && far(o, imp) < within).sort((a, b) => far(a, imp) - far(b, imp));

/** Mends it by a part of its whole health, but in one fight never by more than all of it, or `most` times that. Returns how much that was. */
export function mend(adventure: Adventure, imp: Imp, part: number, most = 1): number {
  const full = fullOf(adventure, imp), given = Math.min(full * part, full - imp.hp, full * (most - (imp.mended ?? 0)));
  if (given <= 0 || kindOf(imp).covered?.(imp)) return 0;
  imp.mended = (imp.mended ?? 0) + given / full; imp.hp = Math.round((imp.hp + given) * 10) / 10;
  return given;
}
/** It hits harder and runs faster for a while. */
export function strengthen(adventure: Adventure, imp: Imp, { power, quick }: { power: number; quick: number }, ms: number) {
  const { now } = adventure, was = imp.vigor && now < imp.vigor.until ? imp.vigor : null;
  if (!was || was.until - now < 250 || ms > 1500) tell(adventure, { t: 'strong', imp: imp.id, ms });
  imp.vigor = { power: Math.max(power, was?.power ?? 1), pace: Math.max(quick, was?.pace ?? 1), until: Math.max(now + ms, was?.until ?? 0) };
}

// Pools and frost.
const share = (adventure: Adventure, g: Ground, to?: Player) => tell(adventure, { t: 'patch', id: g.id, by: g.by.id, what: g.what, x: g.x, z: g.z, wide: g.wide, pace: g.pace, left: Math.round(g.ends - adventure.now) }, to);
/** Lays it, or changes one that is there. Returns its number. */
export function spread(adventure: Adventure, by: Imp, what: Patch, at: Spot, wide: number, stays: number, id = tendedIn(adventure).next++): number {
  const pace = what === 'pool' ? TEND.pool.pace : TEND.frost.pace, g: Ground = { id, by, what, x: round(at.x), z: round(at.z), wide: round(wide), ends: adventure.now + stays, pace };
  tendedIn(adventure).grounds.set(id, g);
  adventure.land.snags.set(id, { x: g.x, z: g.z, radius: g.wide, pace });
  share(adventure, g);
  return id;
}
/** Shows where something will come down. Returns its number, for landed(). */
export function aim(adventure: Adventure, by: Imp, what: 'pour' | 'creep' | 'ball', at: Spot, wide: number, ms: number): number {
  const id = tendedIn(adventure).next++;
  tell(adventure, { t: 'aim', id, by: by.id, what, x: round(at.x), z: round(at.z), wide: round(wide), ms: Math.round(ms) });
  return id;
}
/** Leaves rise around everyone who was mended. */
export const showMended = (adventure: Adventure, to: readonly Imp[]) => { if (to.length) tell(adventure, { t: 'mend', to: to.map(o => o.id) }); };
export const landed = (adventure: Adventure, id: number, hit = false) => tell(adventure, { t: 'landed', id, ...(hit && { hit }) });
/** Hurts whoever stands there. Returns whom. */
export const splash = (adventure: Adventure, by: Imp, at: Spot, wide: number, damage: number, push = 0): Player[] =>
  [...adventure.players.values()].filter(p => far(p, at) < wide && hurtPlayer(adventure, p, damage, Math.atan2(p.x - at.x, p.z - at.z), push, by.id));
export function throwBall(adventure: Adventure, by: Imp, at: Spot, damage: number, reach: number) {
  const to = { x: round(at.x), z: round(at.z) }, wide = TEND.frost.ball * reach, id = aim(adventure, by, 'ball', to, wide, TEND.frost.flies);
  tendedIn(adventure).balls.push({ id, by, to, at: adventure.now + TEND.frost.flies, wide, damage });
}

// Threads.
export const threadOf = (adventure: Adventure, imp: Imp): boolean => tendedIn(adventure).threads.has(imp);
/** Only one holds each person at a time. */
export const mayTie = (adventure: Adventure, player: Player) => !isDown(adventure, player) && ![...tendedIn(adventure).threads.values()].some(t => t.who === player);
export function tie(adventure: Adventure, by: Imp, who: Player, { reach, drains, bites, feeds }: { reach: number; drains: number; bites: number; feeds: number }) {
  const { now } = adventure;
  // It is cut close to whoever it holds, on the side of the Sipcap.
  const at = () => { const gap = Math.max(0.01, far(by, who)), on = Math.min(0.75, gap / 2); return { x: who.x + (by.x - who.x) / gap * on, z: who.z + (by.z - who.z) / gap * on }; };
  const foe: Foe = { aside: true, get x() { return at().x; }, get z() { return at().z; }, radius: 0.5, harm: () => {}, hit: () => {
    if (adventure.now - thread.cutAt < TEND.thread.every) return;
    thread.cutAt = adventure.now; thread.cuts--;
    if (thread.cuts > 0) say(adventure, thread, true); else untie(adventure, thread, true);
  } };
  const thread: Thread = { by, who, since: now, cuts: TEND.thread.cuts, cutAt: -Infinity, beat: now + TEND.beat, to: [], foe, reach, drains, bites, feeds, warned: false, pulled: false };
  tendedIn(adventure).threads.set(by, thread);
  addFoe(adventure, foe);
  thread.to = fed(adventure, thread);
  say(adventure, thread);
}
const fed = (adventure: Adventure, { by, feeds, reach }: Thread) => friendsOf(adventure, by, TEND.thread.feeds * reach).filter(o => !o.shell).slice(0, feeds);
const say = (adventure: Adventure, t: Thread, hit = false, to?: Player) => tell(adventure, { t: 'thread', by: t.by.id, who: t.who.id, to: t.to.map(o => o.id), cuts: t.cuts, ...(hit && { hit }), ...(t.warned && !t.pulled && { pulls: true }) }, to);
/** cut: somebody cut it, or tore it by walking off, and that leaves the Sipcap dazed. */
function untie(adventure: Adventure, t: Thread, cut: boolean) {
  tendedIn(adventure).threads.delete(t.by); removeFoe(adventure, t.foe);
  tell(adventure, { t: 'snap', by: t.by.id, cut });
  if (cut && isThere(adventure, t.by)) stun(adventure, t.by, TEND.thread.stuns, 0);
}
function pullOn(adventure: Adventure, t: Thread) {
  const { now } = adventure, { by, who } = t, K = TEND.thread;
  if (!isThere(adventure, by) || by.state !== 'toot' || isDown(adventure, who) || !adventure.players.has(who.id) || now >= t.since + K.lasts) { untie(adventure, t, false); return; }
  if (far(by, who) > K.long * t.reach) { untie(adventure, t, true); return; }
  if (t.bites && !t.warned && now >= t.since + K.pulls - K.warns) { t.warned = true; say(adventure, t); }
  if (t.warned && !t.pulled && now >= t.since + K.pulls) {
    t.pulled = true;
    hurtPlayer(adventure, who, t.bites, Math.atan2(by.x - who.x, by.z - who.z), Math.max(0, Math.min(K.pull, far(by, who) - 1.4)));
  }
  if (now < t.beat) return;
  t.beat += TEND.beat;
  const part = TEND.beat / 1000;
  drainPlayer(adventure, who, t.drains * part);
  t.to = fed(adventure, t);
  const mended = t.to.filter(o => mend(adventure, o, K.mends * part));
  for (const o of t.to) strengthen(adventure, o, K, TEND.beat * 1.6);
  // Alone it drinks for itself.
  if (!t.to.length && mend(adventure, by, K.own * part)) mended.push(by);
  if (mended.length) tell(adventure, { t: 'mend', to: mended.map(o => o.id) });
  say(adventure, t);
}

// Eggs.
/** In these it is under the ground, in the air or in pieces. */
const NOT_NOW: ReadonlySet<ImpState> = new Set(['sprout', 'dead', 'tumble', 'topple', 'emerge', 'gather', 'dive', 'plug', 'peel', 'spring', 'pounce']);
export const mayCoddle = (imp: Imp) => !imp.shell && !NOT_NOW.has(imp.state) && !kindOf(imp).covered?.(imp);
const crack = (adventure: Adventure, imp: Imp, e: Egg, to?: Player) => tell(adventure, { t: 'egg', imp: imp.id, hp: Math.max(0, round(imp.shell!.hp)), full: imp.shell!.full, left: Math.max(0, Math.round(e.ends - adventure.now)), of: e.of }, to);
export const eggsOf = (adventure: Adventure, by: Imp): number => [...tendedIn(adventure).eggs.values()].filter(e => e.by === by).length;
export function coddle(adventure: Adventure, by: Imp, imp: Imp, reach: number) {
  const K = TEND.egg, full = Math.round(Math.max(K.least, fullOf(adventure, imp) * K.shell));
  imp.shell = { hp: full, full }; imp.vx = imp.vz = 0; imp.barrier = null; imp.row = 0; imp.mad = false;
  imp.state = 'idle'; imp.since = adventure.now;
  const egg: Egg = { by, ends: adventure.now + K.sits, of: K.sits, hp: full, reach };
  tendedIn(adventure).eggs.set(imp, egg);
  crack(adventure, imp, egg);
}
function brood(adventure: Adventure, imp: Imp, e: Egg) {
  const { eggs } = tendedIn(adventure), { now } = adventure, K = TEND.egg;
  if (!isThere(adventure, imp) || !imp.shell) { eggs.delete(imp); delete imp.shell; tell(adventure, { t: 'hatch', imp: imp.id, good: false }); return; }
  const broken = imp.shell.hp <= 0;
  if (!broken && now < e.ends) { if (imp.shell.hp !== e.hp) { e.hp = imp.shell.hp; crack(adventure, imp, e); } return; }
  eggs.delete(imp); delete imp.shell;
  imp.state = 'chase'; imp.since = now;
  tell(adventure, { t: 'hatch', imp: imp.id, good: !broken });
  if (broken) { stun(adventure, imp, K.stuns, 0); return; }
  if (mend(adventure, imp, K.mends)) tell(adventure, { t: 'mend', to: [imp.id] });
  strengthen(adventure, imp, K, K.strong);
  spread(adventure, e.by, 'frost', imp, TEND.frost.wide * e.reach, TEND.frost.stays);
}

export const tending: Feature = {
  joined(adventure, player) {
    const mine = tendedIn(adventure);
    for (const g of mine.grounds.values()) share(adventure, g, player);
    for (const t of mine.threads.values()) say(adventure, t, false, player);
    for (const [imp, e] of mine.eggs) if (imp.shell) crack(adventure, imp, e, player);
  },
  left(adventure, player) { for (const t of [...tendedIn(adventure).threads.values()]) if (t.who === player) untie(adventure, t, false); },
  step(adventure) {
    const mine = tendedIn(adventure), { now } = adventure;
    if (!mine.grounds.size && !mine.balls.length && !mine.threads.size && !mine.eggs.size) return;
    for (const g of [...mine.grounds.values()]) if (now >= g.ends) { mine.grounds.delete(g.id); adventure.land.snags.delete(g.id); tell(adventure, { t: 'gone', id: g.id }); }
    for (const b of mine.balls.filter(b => now >= b.at)) {
      const hit = splash(adventure, b.by, b.to, b.wide, b.damage, 0.3);
      landed(adventure, b.id, hit.length > 0);
      spread(adventure, b.by, 'frost', b.to, TEND.frost.left * b.wide / TEND.frost.ball, TEND.frost.stays);
    }
    mine.balls = mine.balls.filter(b => now < b.at);
    for (const t of [...mine.threads.values()]) pullOn(adventure, t);
    for (const [imp, e] of [...mine.eggs]) brood(adventure, imp, e);
    if (now < mine.beat) return;
    mine.beat = now + TEND.beat;
    const pools = [...mine.grounds.values()].filter(g => g.what === 'pool'), mended: number[] = [];
    if (!pools.length) return;
    // Two pools on top of each other mend no more than one.
    for (const o of impsIn(adventure).values()) {
      if (SUPPORTERS.has(o.kind) || o.state === 'dead' || o.state === 'sprout' || o.shell || !pools.some(g => far(g, o) < g.wide + kindOf(o).radius)) continue;
      if (mend(adventure, o, TEND.pool.mends * TEND.beat / 1000)) mended.push(o.id);
      strengthen(adventure, o, TEND.pool, TEND.beat * 1.6);
    }
    if (mended.length) tell(adventure, { t: 'mend', to: mended });
  },
};

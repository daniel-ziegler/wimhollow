// Drafts of the off-hand of the first tier, to choose one from. Each needs both hands to be good. See offhands.ts for the one of the second tier.
import type { Adventure, Note } from '../adventure';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type SlotBuild } from './build';
import { borrow, LENDS } from './buckle';
import { alongLine, enemiesNear, isDown, STRUCK, SWUNG, zap } from './combat';
import type { Feature } from './feature';
import { wrap } from './imps';
import { alive, deal, might, tenth, wideOf, type Enemy } from './offhands';

/** Distances in tiles, times in milliseconds, speeds in tiles a second. */
/** near: how close it has to be for a swing to send it off again. more: how much more it does after each. */
export const BOOMERANG = { damage: 4, far: 5, out: 11, home: 6.5, wide: 0.55, near: 3.2, caught: 0.6, more: 0.5, bats: 3, wait: 6000 } as const;
/** tile: what the next hit does more for each tile that the enemy was away. */
export const WHIP = { damage: 4, reach: 6, wide: 1, most: 3, tile: 4, lasts: 2000, to: 1.25, fast: 16, /** From the press until it hits: it goes back over the shoulder first. */ back: 110, lash: 130, wait: 4000 } as const;
/** near: how close you have to be to hit it. part: of a swing's damage, for each thorn. fan: between two thorns. */
export const POT = { ahead: 1.1, near: 2.2, arc: 1.5, thorns: 3, fan: 0.3, reach: 6, wide: 0.3, part: 0.15, fast: 20, lasts: 8000, wait: 12000 } as const;
/** each: what it does more for each hit that your main hand landed on that enemy before, up to `most`. */
export const GLOVE = { damage: 6, each: 3, most: 5, lasts: 4000, reach: 2, arc: 0.8, fast: 15, flies: 5, wide: 0.45, wait: 4000 } as const;

export type ThistleNews =
  /** It leaves from here, this way. */
  | { t: 'out'; id: number; by: number; x: number; z: number; dir: number; bats: number; lent?: true }
  | { t: 'home'; id: number; x: number; z: number }
  | { t: 'caught'; id: number }
  | { t: 'whip'; by: number; x: number; z: number; dir: number; far: number; who: readonly number[] }
  | { t: 'ripe'; by: number; x: number; z: number }
  | { t: 'pot'; id: number; by: number; x: number; z: number; ms: number }
  | { t: 'thorns'; id: number; dir: number; far: readonly number[] }
  | { t: 'gone'; id: number }
  | { t: 'glove'; by: number; dir: number; count: number; x: number; z: number }
  | { t: 'crash'; x: number; z: number };

interface Boom { id: number; by: Player; piece: SlotBuild; x: number; z: number; dir: number; left: number; home: boolean; bats: number; /** Thrown by a Buckle: it comes back once and can't be hit. */ lent?: true; hit: Set<Enemy> }
/** An enemy that is thrown or pulled. */
interface Moved { who: Enemy; by: Player; dir: number; fast: number; left: number; /** What it does to others on its way. */ crash: { damage: number; piece: SlotBuild; hit: Set<Enemy> } | null }
interface Pot { id: number; by: Player; piece: SlotBuild; x: number; z: number; until: number }
interface State {
  booms: Boom[]; pots: Pot[]; moved: Moved[];
  /** Whom the whip pulled, and how much more the next hit does. */
  pulled: { by: Player; who: Enemy; more: number; until: number }[];
  /** The hits that someone's main hand landed on an enemy. */
  hits: { by: Player; who: Enemy; count: number; until: number }[];
  later: { at: number; run: () => void }[]; next: number;
}
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { booms: [], pots: [], moved: [], pulled: [], hits: [], later: [], next: 1 }).get(adventure)!;
const tell = (adventure: Adventure, news: ThistleNews) => adventure.news('thistleOffhands', news as unknown as Note);
const towards = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);
const idOf = (who: Enemy) => ('kind' in who ? who.id : who.mind?.id ?? 0);
const STEP = 0.05;
/** Hits it so that it can fly, and says whether it does. Bosses, and what is too heavy or too angry to be stopped, stay where they are. */
const lifts = (adventure: Adventure, player: Player, who: Enemy, dir: number, damage: number) => {
  zap(adventure, player, who, dir, { damage: tenth(damage), stagger: 6, push: 1 });
  return 'kind' in who && (who.state === 'hurt' || who.state === 'dead');
};

// ---- Boomerang: hit it when it comes back, and it flies out again, stronger ----

const throwIt: Ability = {
  wait: BOOMERANG.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure);
    if (state.booms.some(b => b.by === player && !b.lent)) return false;
    launch(adventure, { id: state.next++, by: player, piece, x: player.x, z: player.z, dir, left: 0, home: false, bats: 0, hit: new Set() }, dir);
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
function launch(adventure: Adventure, boom: Boom, dir: number) {
  const { booms } = stateOf(adventure);
  if (!booms.includes(boom)) booms.push(boom);
  Object.assign(boom, { dir, left: BOOMERANG.far * boom.piece.bigger, home: false });
  boom.hit.clear();
  tell(adventure, { t: 'out', id: boom.id, by: boom.by.id, x: round(boom.x), z: round(boom.z), dir: round(dir), bats: boom.bats, ...(boom.lent && { lent: true as const }) });
}
function flyOn(adventure: Adventure, boom: Boom) {
  const { by, piece } = boom, state = stateOf(adventure), end = () => { state.booms.splice(state.booms.indexOf(boom), 1); tell(adventure, { t: 'caught', id: boom.id }); };
  if (isDown(adventure, by) || gap(boom, by) > 20) { end(); return; }
  const far = (boom.home ? BOOMERANG.home : BOOMERANG.out) * STEP, dir = boom.home ? towards(boom, by) : boom.dir, next = { x: boom.x + Math.sin(dir) * far, z: boom.z + Math.cos(dir) * far };
  // On its way back it passes over everything, so that it always comes home.
  if (boom.home || !adventure.land.stopsShot(next.x, next.z, 0.05)) Object.assign(boom, next); else boom.left = 0;
  boom.left -= far;
  for (const who of enemiesNear(adventure, boom, BOOMERANG.wide * piece.bigger + 1.5)) {
    if (boom.hit.has(who) || gap(boom, who) - wideOf(who) > BOOMERANG.wide * piece.bigger) continue;
    boom.hit.add(who);
    deal(adventure, by, who, BOOMERANG.damage * (1 + boom.bats * BOOMERANG.more) * might(adventure, by, piece), piece);
  }
  if (!boom.home && boom.left <= 0) { boom.home = true; boom.hit.clear(); tell(adventure, { t: 'home', id: boom.id, x: round(boom.x), z: round(boom.z) }); }
  else if (boom.home && gap(boom, by) <= BOOMERANG.caught) end();
}

// ---- Whip: pulls enemies to you, and the next hit on each does more the further away it was ----

function lash(adventure: Adventure, player: Player, piece: SlotBuild, dir: number, most: number) {
  const state = stateOf(adventure), reach = WHIP.reach * piece.bigger;
  const all = enemiesNear(adventure, player, reach + 1.5).filter(o => { const { on, off } = alongLine(o.x - player.x, o.z - player.z, dir); return on > 0 && on - wideOf(o) <= reach && off <= WHIP.wide + wideOf(o) && adventure.land.canShoot(player, o, 0.05); }).sort((a, b) => gap(a, player) - gap(b, player)).slice(0, most);
  tell(adventure, { t: 'whip', by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), far: round(all.length ? Math.max(...all.map(o => gap(o, player))) : reach), who: all.map(idOf) });
  state.later.push({ at: adventure.now + WHIP.back + WHIP.lash, run: () => { for (const who of all) {
    if (!alive(adventure, who)) continue;
    const far = Math.max(0, gap(who, player) - wideOf(who)), back = towards(who, player);
    if (lifts(adventure, player, who, back, WHIP.damage * might(adventure, player, piece))) state.moved.push({ who, by: player, dir: back, fast: WHIP.fast, left: gap(who, player) - WHIP.to, crash: null });
    state.pulled = [...state.pulled.filter(p => p.by !== player || p.who !== who), { by: player, who, more: far * WHIP.tile * might(adventure, player, piece), until: adventure.now + WHIP.lasts }];
  } } });
}
const crack: Ability = {
  wait: WHIP.wait,
  use(adventure, player, { dir }, piece) {
    lash(adventure, player, piece, dir, WHIP.most);
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Potted Thistle: put it down, and it shoots thorns whenever you hit it ----

const putDown: Ability = {
  wait: POT.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), ahead = { x: player.x + Math.sin(dir) * POT.ahead, z: player.z + Math.cos(dir) * POT.ahead }, spot = adventure.land.canShoot(player, ahead, 0.1) ? ahead : { x: player.x, z: player.z };
    for (const pot of state.pots.filter(p => p.by === player)) lift(adventure, pot);
    const pot: Pot = { id: state.next++, by: player, piece, ...spot, until: adventure.now + POT.lasts };
    state.pots.push(pot);
    tell(adventure, { t: 'pot', id: pot.id, by: player.id, x: round(pot.x), z: round(pot.z), ms: POT.lasts });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
function lift(adventure: Adventure, pot: Pot) { const { pots } = stateOf(adventure); pots.splice(pots.indexOf(pot), 1); tell(adventure, { t: 'gone', id: pot.id }); }
function shoot(adventure: Adventure, pot: Pot, dir: number, damage: number) {
  const reach = POT.reach * pot.piece.bigger, all = enemiesNear(adventure, pot, reach + 1.5), strength = pot.piece.stronger * (pot.piece.twice ? 1.5 : 1);
  const far = Array.from({ length: POT.thorns }, (_, i) => {
    const way = dir + (i - (POT.thorns - 1) / 2) * POT.fan;
    let long = 0;
    while (long < reach && !adventure.land.stopsShot(pot.x + Math.sin(way) * (long + 0.2), pot.z + Math.cos(way) * (long + 0.2), 0.05)) long += 0.2;
    for (const o of all.map(who => ({ who, ...alongLine(who.x - pot.x, who.z - pot.z, way) }))) {
      if (o.on > 0 && o.on - wideOf(o.who) <= long && o.off <= POT.wide + wideOf(o.who)) stateOf(adventure).later.push({ at: adventure.now + o.on / POT.fast * 1000, run: () => deal(adventure, pot.by, o.who, damage * POT.part * strength, pot.piece) });
    }
    return round(long);
  });
  tell(adventure, { t: 'thorns', id: pot.id, dir: round(dir), far });
}

// ---- Glove: hit an enemy a few times, then punch it into the others ----

const punch: Ability = {
  wait: GLOVE.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), reach = GLOVE.reach * piece.bigger;
    const counts = (o: Enemy) => state.hits.find(h => h.by === player && h.who === o)?.count ?? 0;
    // Of those in front, the one with the most hits.
    const who = enemiesNear(adventure, player, reach + 1.5).filter(o => gap(o, player) - wideOf(o) <= reach && (gap(o, player) < 0.6 || Math.abs(wrap(towards(player, o) - dir)) <= GLOVE.arc)).sort((a, b) => counts(b) - counts(a))[0];
    if (!who) return false;
    const count = counts(who), damage = (GLOVE.damage + GLOVE.each * count) * might(adventure, player, piece);
    state.hits = state.hits.filter(h => h.by !== player || h.who !== who);
    tell(adventure, { t: 'glove', by: player.id, dir: round(dir), count, x: round(who.x), z: round(who.z) });
    if (lifts(adventure, player, who, dir, damage)) state.moved.push({ who, by: player, dir, fast: GLOVE.fast, left: GLOVE.flies, crash: { damage, piece, hit: new Set([who]) } });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
function move(adventure: Adventure, o: Moved): boolean {
  const { who, crash } = o, far = o.fast * STEP;
  if (!('kind' in who) || o.left <= 0) return false;
  const stops = adventure.land.stopsShot(who.x + Math.sin(o.dir) * (far + 0.3), who.z + Math.cos(o.dir) * (far + 0.3), 0.05);
  if (crash) {
    for (const other of enemiesNear(adventure, who, GLOVE.wide + 1.5)) {
      if (crash.hit.has(other) || gap(other, who) - wideOf(other) > GLOVE.wide) continue;
      crash.hit.add(other);
      tell(adventure, { t: 'crash', x: round(other.x), z: round(other.z) });
      deal(adventure, o.by, other, crash.damage, crash.piece);
    }
    if (stops) { tell(adventure, { t: 'crash', x: round(who.x), z: round(who.z) }); deal(adventure, o.by, who, crash.damage, crash.piece); }
  }
  const speed = stops ? 0 : Math.min(o.fast, o.left / STEP);
  who.vx = Math.sin(o.dir) * speed; who.vz = Math.cos(o.dir) * speed;
  o.left -= far;
  return !stops;
}

// ---- What the main hand sets off ----

SWUNG.push((adventure, { player, dir, damage }) => {
  const { booms, pots } = stateOf(adventure), item = buildOf(adventure, player).slots.offhand?.item;
  const boom = booms.find(b => b.by === player && !b.lent);
  if (item === 'thistle_boomerang' && boom?.home && boom.bats < BOOMERANG.bats && gap(boom, player) <= BOOMERANG.near) { boom.bats++; launch(adventure, boom, dir); }
  const pot = pots.find(p => p.by === player);
  if (item === 'thistle_pot' && pot && gap(pot, player) <= POT.near && (gap(pot, player) < 0.7 || Math.abs(wrap(towards(player, pot) - dir)) <= POT.arc)) shoot(adventure, pot, dir, damage);
});
STRUCK.push((adventure, { player, who }) => {
  const state = stateOf(adventure), piece = buildOf(adventure, player).slots.offhand, { now } = adventure;
  if (piece?.item === 'thistle_whip') {
    const pulled = state.pulled.find(p => p.by === player && p.who === who && now < p.until);
    if (!pulled) return;
    state.pulled.splice(state.pulled.indexOf(pulled), 1);
    tell(adventure, { t: 'ripe', by: player.id, x: round(who.x), z: round(who.z) });
    deal(adventure, player, who, pulled.more, piece);
  } else if (piece?.item === 'thistle_glove') {
    const had = state.hits.find(h => h.by === player && h.who === who);
    if (had) { had.count = Math.min(GLOVE.most, had.count + 1); had.until = now + GLOVE.lasts; } else state.hits.push({ by: player, who, count: 1, until: now + GLOVE.lasts });
  }
});

Object.assign(ABILITIES, { thistle_boomerang: throwIt, thistle_whip: crack, thistle_pot: putDown, thistle_glove: punch });
// What a Buckle adds to the end of a Combo: a throw for nothing, and one enemy pulled over.
LENDS.thistle_boomerang = (adventure, player, piece, dir) => launch(adventure, { id: stateOf(adventure).next++, by: player, piece, x: player.x, z: player.z, dir, left: 0, home: false, bats: 0, lent: true, hit: new Set() }, dir);
LENDS.thistle_whip = (adventure, player, piece, dir) => lash(adventure, player, piece, dir, 1);

export const thistleOffhands: Feature = {
  gear: true,
  left(adventure, player) {
    const state = stateOf(adventure), stays = (o: { by: Player }) => o.by !== player;
    state.booms = state.booms.filter(stays); state.pots = state.pots.filter(stays); state.moved = state.moved.filter(stays); state.pulled = state.pulled.filter(stays); state.hits = state.hits.filter(stays);
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure, due = state.later.filter(o => o.at <= now), lasts = (o: { until: number; who: Enemy }) => now < o.until && alive(adventure, o.who);
    state.later = state.later.filter(o => o.at > now);
    for (const o of due) o.run();
    for (const boom of [...state.booms]) flyOn(adventure, boom);
    for (const pot of [...state.pots]) if (now >= pot.until) lift(adventure, pot);
    state.moved = state.moved.filter(o => move(adventure, o));
    state.pulled = state.pulled.filter(lasts); state.hits = state.hits.filter(lasts);
  },
};

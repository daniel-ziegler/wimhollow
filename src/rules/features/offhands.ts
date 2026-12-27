// The off-hands for doing damage. All of them make the hits of any main hand count for more, and none does much alone. Their recipes are in gear-items.ts.
// Nothing here can run away: what an off-hand adds is no blow, so it never sets off another, and what depends on a hit happens once for each swing.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { borrow } from './buckle';
import { alongLine, enemiesNear, foesIn, harm, impsIn, isDown, STRUCK, SWUNG, touched, type Foe } from './combat';
import { add } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { wrap, type Imp } from './imps';
import { kindOf } from './kinds';
import { far as gap, round } from '../numbers';

/** Distances in tiles, times in milliseconds. more, part: of the damage of the main hand. */
export const CUT = { damage: 6, reach: 2, arc: 0.9, more: 0.3, lasts: 4000, wait: 5000 } as const;
export const BURRS = { reach: 5, arc: 0.55, most: 5, each: 3, damage: 2, part: 1, lasts: 8000, wait: 7000 } as const;
export const BOMB = { ahead: 1.1, near: 2.6, arc: 1.3, flies: 5, fast: 0.6, wide: 1.8, damage: 10, part: 0.6, lasts: 4000, wait: 6000 } as const;
/** refill: how much damage of the main hand brings one back. */
export const KNIVES = { most: 4, damage: 8, reach: 7, wide: 0.35, refill: 25, fast: 18, wait: 300 } as const;
export const FLYING = { part: 0.5, lasts: 6000, wait: 12000 } as const;
export const CHAIN = { reach: 6, near: 3.5, most: 4, part: 0.5, alone: 0.2, lasts: 5000, wait: 9000 } as const;

type Enemy = Imp | Foe;
/** An enemy as the browser finds it again: its id, or the number of a boss, which is 0 or less. */
export type At = readonly [id: number, x: number, z: number];
export type OffhandNews =
  | { t: 'cut'; by: number; dir: number; hit: readonly number[] }
  | { t: 'extra'; by: number; at: At }
  | { t: 'throw'; by: number; to: readonly At[]; dir: number }
  /** How many burrs each enemy has. */
  | { t: 'burrs'; in: readonly (readonly [id: number, count: number])[] }
  | { t: 'pop'; by: number; at: At }
  | { t: 'bomb'; id: number; x: number; z: number }
  | { t: 'launch'; id: number; dir: number }
  | { t: 'burst'; id: number; x: number; z: number; wide: number }
  | { t: 'knife'; by: number; dir: number; far: number; ms: number }
  /** Only for whoever has them. */
  | { t: 'knives'; left: number }
  | { t: 'flying'; by: number; ms: number }
  | { t: 'echo'; by: number; at: At }
  | { t: 'chain'; id: number; who: readonly number[]; ms: number }
  | { t: 'tug'; id: number };

interface Bomb { id: number; by: Player; piece: SlotBuild; x: number; z: number; until: number; fly: { dir: number; left: number; power: number } | null }
interface State {
  cuts: { by: Player; who: Enemy; until: number }[];
  burrs: { by: Player; who: Enemy; count: number; until: number; popped: number }[]; told: string;
  bombs: Bomb[]; chains: { id: number; by: Player; who: Enemy[]; until: number }[];
  knives: Map<string, { left: number; filled: number }>;
  flying: Map<Player, number>;
  /** When each person's last swing that counted was, so that one swing counts once. */
  swings: Map<Player, number>;
  later: { at: number; run: () => void }[]; next: number;
}
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { cuts: [], burrs: [], told: '', bombs: [], chains: [], knives: new Map(), flying: new Map(), swings: new Map(), later: [], next: 1 }).get(adventure)!;
const tell = (adventure: Adventure, news: OffhandNews, to?: Player) => adventure.news('offhands', news as unknown as Note, to);
const tenth = (n: number) => Math.round(n * 10) / 10;
const idOf = (who: Enemy) => ('kind' in who ? who.id : who.mind?.id ?? 0);
const at = (who: Enemy): At => [idOf(who), round(who.x), round(who.z)];
const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
/** A Twin Cherry makes it half as strong again, as with a main hand. */
const strength = (piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1);
/** For its own damage. What is a part of a blow has the glow in it already. */
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => strength(piece) * glowOf(adventure, player);
const held = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.offhand;
const towards = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);

/** Harm by an off-hand, with what its pendant does on top. */
function deal(adventure: Adventure, player: Player, all: readonly Enemy[], damage: number, piece: SlotBuild) {
  const hit = all.filter(who => alive(adventure, who)), element: Element | null = piece.element;
  for (const who of hit) harm(adventure, player, who, tenth(damage), piece);
  const left = element === 'life' ? hit : hit.filter(who => alive(adventure, who));
  if (element && left.length) add(adventure, player, element, left, damage);
}

// ---- Thistle Dagger: a stab, after which the main hand does more ----

const stab: Ability = {
  wait: CUT.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), reach = CUT.reach * piece.bigger;
    const hit = enemiesNear(adventure, player, reach + 1.5).filter(o => gap(o, player) - wideOf(o) <= reach && (gap(o, player) < 0.6 || Math.abs(wrap(towards(player, o) - dir)) <= CUT.arc));
    tell(adventure, { t: 'cut', by: player.id, dir: round(dir), hit: hit.map(idOf) });
    deal(adventure, player, hit, CUT.damage * might(adventure, player, piece), piece);
    state.cuts = [...state.cuts.filter(c => c.by !== player || !hit.includes(c.who)), ...hit.filter(o => alive(adventure, o)).map(who => ({ by: player, who, until: adventure.now + CUT.lasts }))];
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Thistle Burrs: they stick to enemies, and each hit of the main hand pops one ----

const scatter: Ability = {
  wait: BURRS.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), reach = BURRS.reach * piece.bigger;
    const to = enemiesNear(adventure, player, reach + 1.5).filter(o => gap(o, player) - wideOf(o) <= reach && (gap(o, player) < 1 || Math.abs(wrap(towards(player, o) - dir)) <= BURRS.arc) && adventure.land.canShoot(player, o, 0.05)).slice(0, BURRS.most);
    tell(adventure, { t: 'throw', by: player.id, to: to.map(at), dir: round(dir) });
    state.later.push({ at: adventure.now + 200, run: () => {
      deal(adventure, player, to, BURRS.damage * might(adventure, player, piece), piece);
      state.burrs = [...state.burrs.filter(b => b.by !== player || !to.includes(b.who)), ...to.filter(o => alive(adventure, o)).map(who => ({ by: player, who, count: BURRS.each, until: adventure.now + BURRS.lasts, popped: 0 }))];
    } });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Thistle Bomb: it lies there until someone hits it away, or until it bursts by itself ----

const drop: Ability = {
  wait: BOMB.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), ahead = { x: player.x + Math.sin(dir) * BOMB.ahead, z: player.z + Math.cos(dir) * BOMB.ahead }, spot = adventure.land.canShoot(player, ahead, 0.1) ? ahead : { x: player.x, z: player.z };
    const bomb: Bomb = { id: state.next++, by: player, piece, ...spot, until: adventure.now + BOMB.lasts, fly: null };
    state.bombs.push(bomb);
    tell(adventure, { t: 'bomb', id: bomb.id, x: round(bomb.x), z: round(bomb.z) });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
function burst(adventure: Adventure, bomb: Bomb) {
  const wide = BOMB.wide * bomb.piece.bigger;
  tell(adventure, { t: 'burst', id: bomb.id, x: round(bomb.x), z: round(bomb.z), wide: round(wide) });
  deal(adventure, bomb.by, enemiesNear(adventure, bomb, wide + 1.5).filter(o => gap(o, bomb) - wideOf(o) <= wide), BOMB.damage * might(adventure, bomb.by, bomb.piece) + (bomb.fly?.power ?? 0) * strength(bomb.piece), bomb.piece);
}
SWUNG.push((adventure, { player, dir, damage }) => {
  for (const bomb of stateOf(adventure).bombs) {
    if (bomb.fly || gap(bomb, player) > BOMB.near || (gap(bomb, player) > 0.5 && Math.abs(wrap(towards(player, bomb) - dir)) > BOMB.arc)) continue;
    bomb.fly = { dir, left: BOMB.flies, power: damage * BOMB.part };
    tell(adventure, { t: 'launch', id: bomb.id, dir: round(dir) });
  }
});

// ---- Silver Throwing Knives: quick to throw, and the main hand's hits bring them back ----

const knivesOf = (adventure: Adventure, player: Player) => { const { knives } = stateOf(adventure), key = adventure.key(player); return knives.get(key) ?? knives.set(key, { left: KNIVES.most, filled: 0 }).get(key)!; };
const fling: Ability = {
  wait: KNIVES.wait,
  use(adventure, player, { dir }, piece) {
    const mine = knivesOf(adventure, player), reach = KNIVES.reach * piece.bigger;
    if (!mine.left) return false;
    mine.left--;
    let long = 0;
    while (long < reach && !adventure.land.stopsShot(player.x + Math.sin(dir) * (long + 0.2), player.z + Math.cos(dir) * (long + 0.2), 0.05)) long += 0.2;
    const first = enemiesNear(adventure, player, reach + 1.5).map(who => ({ who, ...alongLine(who.x - player.x, who.z - player.z, dir) })).filter(o => o.on > 0 && o.on - wideOf(o.who) <= long && o.off <= KNIVES.wide + wideOf(o.who)).sort((a, b) => a.on - b.on)[0];
    const far = first ? Math.max(0.3, first.on - wideOf(first.who) * 0.5) : long, ms = far / KNIVES.fast * 1000;
    tell(adventure, { t: 'knife', by: player.id, dir: round(dir), far: round(far), ms: Math.round(ms) });
    tell(adventure, { t: 'knives', left: mine.left }, player);
    if (first) stateOf(adventure).later.push({ at: adventure.now + ms, run: () => deal(adventure, player, [first.who], KNIVES.damage * might(adventure, player, piece), piece) });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Silver Flying Dagger: it flies beside you, and strikes with each swing that hits ----

const release: Ability = {
  wait: FLYING.wait,
  use(adventure, player, { dir }) {
    stateOf(adventure).flying.set(player, adventure.now + FLYING.lasts);
    tell(adventure, { t: 'flying', by: player.id, ms: FLYING.lasts });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Silver Chain: what happens to one of them happens to all ----

const bind: Ability = {
  wait: CHAIN.wait,
  use(adventure, player, { dir, at: spot }, piece) {
    const state = stateOf(adventure), reach = CHAIN.reach * piece.bigger, near = enemiesNear(adventure, player, reach + 1.5).filter(o => gap(o, player) - wideOf(o) <= reach && adventure.land.canShoot(player, o, 0.05));
    const pointed = spot && touched(adventure, spot, 0.9), first = pointed && near.includes(pointed) ? pointed : near.filter(o => Math.abs(wrap(towards(player, o) - dir)) < 1.1)[0];
    if (!first) return false;
    const who = [first, ...enemiesNear(adventure, first, CHAIN.near * piece.bigger).filter(o => o !== first)].slice(0, CHAIN.most), id = state.next++;
    state.chains = [...state.chains.filter(c => c.by !== player), { id, by: player, who, until: adventure.now + CHAIN.lasts }];
    tell(adventure, { t: 'chain', id, who: who.map(idOf), ms: CHAIN.lasts });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- What the hits of the main hand set off ----

STRUCK.push((adventure, { player, who, damage }) => {
  const piece = held(adventure, player), state = stateOf(adventure), { now } = adventure;
  if (!piece) return;
  const part = damage * strength(piece);
  if (piece.item === 'thistle_dagger' && state.cuts.some(c => c.by === player && c.who === who)) { tell(adventure, { t: 'extra', by: player.id, at: at(who) }); deal(adventure, player, [who], part * CUT.more, piece); }
  const stuck = state.burrs.find(b => b.by === player && b.who === who && b.popped !== now);
  if (piece.item === 'thistle_burrs' && stuck) { stuck.count--; stuck.popped = now; tell(adventure, { t: 'pop', by: player.id, at: at(who) }); deal(adventure, player, [who], part * BURRS.part, piece); }
  // From here on only the first enemy that a swing hits counts, or a sweep through a crowd would count many times.
  if (state.swings.get(player) === now) return;
  state.swings.set(player, now);
  if (piece.item === 'silver_knives') {
    const mine = knivesOf(adventure, player);
    if (mine.left >= KNIVES.most) return;
    mine.filled += damage;
    const back = Math.min(KNIVES.most - mine.left, Math.floor(mine.filled / KNIVES.refill));
    if (back) { mine.left += back; mine.filled = mine.left >= KNIVES.most ? 0 : mine.filled - back * KNIVES.refill; tell(adventure, { t: 'knives', left: mine.left }, player); }
  } else if (piece.item === 'silver_flying_dagger' && (state.flying.get(player) ?? 0) > now) {
    // A moment later, so that you see it as a strike of its own. If the first blow beat that enemy, it takes the next.
    state.later.push({ at: now + 120, run: () => {
      const to = alive(adventure, who) ? who : enemiesNear(adventure, player, 4)[0];
      if (!to) return;
      tell(adventure, { t: 'echo', by: player.id, at: at(to) });
      deal(adventure, player, [to], part * FLYING.part, piece);
    } });
  } else if (piece.item === 'silver_chain') {
    const chain = state.chains.find(c => c.by === player && c.who.includes(who)), others = chain?.who.filter(o => o !== who && alive(adventure, o)) ?? [];
    if (!chain) return;
    tell(adventure, { t: 'tug', id: chain.id });
    if (others.length) deal(adventure, player, others, part * CHAIN.part, piece); else deal(adventure, player, [who], part * CHAIN.alone, piece);
  }
});

Object.assign(ABILITIES, { thistle_dagger: stab, thistle_burrs: scatter, thistle_bomb: drop, silver_knives: fling, silver_flying_dagger: release, silver_chain: bind });

export const offhands: Feature = {
  gear: true,
  joined(adventure, player) { stateOf(adventure).told = ''; tell(adventure, { t: 'knives', left: knivesOf(adventure, player).left }, player); },
  left(adventure, player) {
    const state = stateOf(adventure);
    state.cuts = state.cuts.filter(c => c.by !== player); state.burrs = state.burrs.filter(b => b.by !== player); state.chains = state.chains.filter(c => c.by !== player); state.bombs = state.bombs.filter(b => b.by !== player);
    state.flying.delete(player); state.swings.delete(player);
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure, due = state.later.filter(o => o.at <= now);
    state.later = state.later.filter(o => o.at > now);
    for (const o of due) o.run();
    const lasts = (o: { by: Player; until: number }) => now < o.until && !isDown(adventure, o.by);
    state.cuts = state.cuts.filter(c => lasts(c) && alive(adventure, c.who));
    state.burrs = state.burrs.filter(b => lasts(b) && b.count > 0 && alive(adventure, b.who));
    state.chains = state.chains.filter(lasts);
    for (const bomb of [...state.bombs]) {
      const { fly } = bomb;
      let over = !fly && now >= bomb.until;
      if (fly) {
        const next = { x: bomb.x + Math.sin(fly.dir) * BOMB.fast, z: bomb.z + Math.cos(fly.dir) * BOMB.fast };
        if (adventure.land.stopsShot(next.x, next.z, 0.05)) over = true; else { Object.assign(bomb, next); fly.left -= BOMB.fast; over = fly.left <= 0 || !!touched(adventure, bomb, 0.3); }
      }
      if (over) { state.bombs.splice(state.bombs.indexOf(bomb), 1); burst(adventure, bomb); }
    }
    // Only when something changed.
    const burrs = state.burrs.map(b => [idOf(b.who), b.count] as const), told = JSON.stringify(burrs);
    if (told !== state.told) { state.told = told; tell(adventure, { t: 'burrs', in: burrs }); }
  },
};

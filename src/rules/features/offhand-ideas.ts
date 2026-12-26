// Three ideas for an off-hand that is for damage. This is a draft to try out: nobody can craft them, and the ones that aren't picked go away.
// - Pincushion: hits leave pins, and right click pulls them all out at once. The question is when.
// - Swallowtail: right click leaps past an enemy and cuts from behind. It is strong against one that attacks, or is after somebody else.
// - Fiddlehead: right click unrolls along a line and pulls in everything on it, for one strong hit. The question is where to stand.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { ABILITIES, readyAgain, type Ability, type Aim } from './abilities';
import { bossesOf } from './bosses';
import { buildOf, type Element, type SlotBuild } from './build';
import { borrow } from './buckle';
import { CASTS, enemiesNear, foesIn, harm, healthOf, impsIn, isDown, keepSafe, STRUCK, stun, touched, WEAPONS, weaponOf, type Foe } from './combat';
import { add, burnAlong } from './elements';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { heal, neediest } from './healing';
import { wrap, type Imp, type ImpState } from './imps';
import { kindOf } from './kinds';
import { toadOf } from './toad';
import { far as gap, round } from '../numbers';

/** Distances in tiles, times in milliseconds. */
export const PINS = {
  /** The most in one enemy, and how many a heavy blow leaves. */
  most: 8, heavy: 2,
  /** They fall out this long after the last one went in. */
  falls: 6000,
  /** What each does when it is pulled, what a full set of `most` does on top, and how long that stuns. */
  damage: 1.5, full: 8, stun: 1200,
  /** From how far they can be pulled. Whoever is `near` one that loses its pins gets this part of it. */
  reach: 9, near: 1.6, part: 0.35, wait: 2000,
  /** Fire: each pin burns for so much, every so often. Lightning: between enemies this far apart, for each pin of the other. Life: health for each pin. */
  burn: 0.25, every: 1000, arcs: 5, arc: 0.5, heals: 1.5,
} as const;
export const LEAP = {
  reach: 5, beyond: 0.8, damage: 10, open: 28, wait: 5000, safe: 450,
  /** For each step of the game. */
  stride: 1.7,
  /** Lightning: how many more, and how far each is from the last. Life: the part of the damage that comes back. */
  more: 2, next: 4, part: 0.6, steals: 0.35,
} as const;
export const VINE = {
  reach: 6.5, wide: 0.65, damage: 5, wait: 6000, daze: 1000, pulls: 4, before: 1.15,
  /** The next blow: how much harder for each enemy, for how many at most, and how long it waits. */
  harder: 0.3, most: 4, lasts: 3000,
  /** Fire: where they land. Lightning: how long they are tied, and what the others feel. Life: a friend, or you for each enemy. */
  blast: 8, blastNear: 1.7, tied: 4000, shares: 0.4, friend: 10, each: 3,
} as const;

type Enemy = Imp | Foe;
/** An enemy as the browser finds it again: its id, or the number of a boss, which is 0 or less. */
export type At = readonly [id: number, x: number, z: number];
export type IdeaNews =
  /** All the pins that are in enemies. */
  | { t: 'pins'; in: readonly (readonly [id: number, count: number, element: number])[] }
  /** Someone pulls theirs out. */
  | { t: 'pull'; by: number; from: readonly (readonly [...At, count: number])[]; element: Element | null }
  | { t: 'leap'; by: number; path: readonly (readonly [x: number, z: number])[]; at: At; open: boolean; element: Element | null }
  | { t: 'vine'; by: number; x: number; z: number; dir: number; far: number; got: readonly At[]; friend: number | null; element: Element | null }
  /** Someone's next blow is this much harder, and when it has landed, 0. */
  | { t: 'ready'; by: number; much: number }
  /** The harder blow landed. */
  | { t: 'smack'; by: number; at: At }
  | { t: 'tied'; who: readonly number[]; ms: number }
  /** Only for whoever wears the Swallowtail: whether the boss doesn't look out for them. The browser sees that of small enemies by itself. */
  | { t: 'open'; is: boolean };
export const ELEMENT_LIST = ['fire', 'lightning', 'life'] as const;

interface Pinned { by: Player; who: Enemy; count: number; until: number; burns: number }
interface State {
  pins: Pinned[]; told: string;
  leaps: { by: Player; path: { x: number; z: number }[]; done: () => void }[];
  pulled: { who: Imp; to: { x: number; z: number }; left: number }[];
  ready: Map<Player, { much: number; until: number; hit: number }>;
  ties: { who: Enemy[]; until: number }[];
  later: { at: number; run: () => void }[];
  open: Set<Player>;
}
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { pins: [], told: '', leaps: [], pulled: [], ready: new Map(), ties: [], later: [], open: new Set() }).get(adventure)!;
const tell = (adventure: Adventure, news: IdeaNews, to?: Player) => adventure.news('offhandIdeas', news as unknown as Note, to);
const tenth = (n: number) => Math.round(n * 10) / 10;
const idOf = (who: Enemy) => ('kind' in who ? who.id : who.mind?.id ?? 0);
const at = (who: Enemy): At => [idOf(who), round(who.x), round(who.z)];
const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
const bodyOf = (who: Enemy) => ('kind' in who ? kindOf(who).radius : who.radius);
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * glowOf(adventure, player);

// ---- Pincushion ----

STRUCK.push((adventure, { player, who, move }) => {
  if (buildOf(adventure, player).slots.offhand?.item !== 'pincushion' || !alive(adventure, who)) return;
  const { pins } = stateOf(adventure), weapon = weaponOf(wornBy(adventure, player)), blow = WEAPONS[weapon].moves[move], heavy = !CASTS[weapon] && !!blow && 'charges' in blow;
  let mine = pins.find(p => p.by === player && p.who === who);
  if (!mine) pins.push(mine = { by: player, who, count: 0, until: 0, burns: adventure.now + PINS.every });
  mine.count = Math.min(PINS.most, mine.count + (heavy ? PINS.heavy : 1)); mine.until = adventure.now + PINS.falls;
});

const pull: Ability = {
  wait: PINS.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), mine = state.pins.filter(p => p.by === player && alive(adventure, p.who) && gap(p.who, player) - wideOf(p.who) <= PINS.reach * piece.bigger);
    if (!mine.length) return false;
    state.pins = state.pins.filter(p => !mine.includes(p));
    tell(adventure, { t: 'pull', by: player.id, from: mine.map(p => [...at(p.who), p.count] as const), element: piece.element });
    const power = might(adventure, player, piece), all = mine.reduce((sum, p) => sum + p.count, 0);
    const burst = (part: number) => {
      for (const { who, count } of mine) {
        const full = count >= PINS.most, damage = (count * PINS.damage + (full ? PINS.full : 0)) * power * part;
        // Before the harm, which could beat it.
        if (full && part === 1) stun(adventure, who, PINS.stun);
        for (const other of enemiesNear(adventure, who, PINS.near * piece.bigger)) if (other !== who) harm(adventure, player, other, tenth(damage * PINS.part), piece);
        if (alive(adventure, who)) harm(adventure, player, who, tenth(damage), piece);
      }
    };
    // Lightning goes between all who had pins, and each feels the pins of the others.
    if (piece.element === 'lightning') for (const p of mine) {
      const others = mine.filter(o => o !== p && gap(o.who, p.who) <= PINS.arcs * piece.bigger).reduce((sum, o) => sum + o.count, 0);
      if (others) harm(adventure, player, p.who, tenth(others * PINS.arc * power), piece);
    }
    if (piece.element === 'life') {
      // The pins bring it back to whoever needs it more.
      const health = (p: Player) => { const { health: has, most } = healthOf(adventure, p); return has / most; }, friend = neediest(adventure, player, PINS.reach, [player]);
      heal(adventure, player, friend && health(friend) < health(player) ? friend : player, all * PINS.heals * piece.stronger, 'lent', piece);
    }
    burst(1);
    if (piece.twice) state.later.push({ at: adventure.now + 350, run: () => burst(0.5) });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};

// ---- Swallowtail ----

/** What an enemy does when nothing stops it from turning around. In anything else it is busy with an attack. */
const CALM: ReadonlySet<ImpState> = new Set(['sprout', 'idle', 'chase', 'hurt', 'dead', 'lurk', 'flee', 'bounce', 'tumble', 'stunned', 'dizzy', 'dress', 'emerge', 'peel', 'plug', 'topple', 'tired']);
const TOAD_BUSY = new Set(['smash', 'slash', 'fire', 'double', 'rain', 'dash']), BOSS_CALM = new Set(['walk', 'wait', 'home', 'rise', 'beaten', 'dizzy', 'rest', 'stand', 'idle']);
/** Whether it doesn't look out for this person: it is busy with an attack, or goes for somebody else. */
export const isOpen = (state: ImpState, target: number | null, who: number) => !CALM.has(state) || target !== who;
function openTo(adventure: Adventure, who: Enemy, player: Player): boolean {
  if ('kind' in who) return isOpen(who.state, who.target, player.id);
  if (who.mind?.target !== undefined && who.mind.target !== player.id) return true;
  const toad = toadOf(adventure);
  if (toad && gap(toad, who) < 0.01) return TOAD_BUSY.has(toad.act);
  const boss = bossesOf(adventure).find(b => gap(b, who) < 0.01);
  return !!boss && !BOSS_CALM.has(boss.act);
}
/** Whom a leap goes to: whoever the mouse points at, or else the closest one that way. */
function aimed(adventure: Adventure, from: { x: number; z: number }, { dir, at: spot }: Aim, reach: number): Enemy | null {
  const near = enemiesNear(adventure, from, reach + 1).filter(o => gap(o, from) - wideOf(o) <= reach && adventure.land.canShoot(from, o, 0.05)), pointed = spot && touched(adventure, spot, 0.9);
  if (pointed && near.includes(pointed)) return pointed;
  return near.map(who => ({ who, cost: Math.abs(wrap(Math.atan2(who.x - from.x, who.z - from.z) - dir)) * 2 + gap(who, from) / 3, off: Math.abs(wrap(Math.atan2(who.x - from.x, who.z - from.z) - dir)) }))
    .filter(o => o.off < 1.1).sort((a, b) => a.cost - b.cost)[0]?.who ?? null;
}
/** The free ground behind an enemy, seen from here. */
function behind(adventure: Adventure, from: { x: number; z: number }, who: Enemy): { x: number; z: number } | null {
  const way = Math.atan2(who.x - from.x, who.z - from.z), long = bodyOf(who) + LEAP.beyond;
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
    const spot = { x: who.x + Math.sin(way + turn) * long, z: who.z + Math.cos(way + turn) * long };
    if (adventure.land.isFree(spot.x, spot.z)) return spot;
  }
  return null;
}
const leap: Ability = {
  wait: LEAP.wait,
  use(adventure, player, aim, piece) {
    const first = aimed(adventure, player, aim, LEAP.reach * piece.bigger), state = stateOf(adventure);
    if (!first || state.leaps.some(l => l.by === player)) return false;
    const power = might(adventure, player, piece), met: Enemy[] = [], from = { x: player.x, z: player.z };
    let beat = false;
    /** One leap, and the next one after it. */
    const go = (start: { x: number; z: number }, who: Enemy, part: number): boolean => {
      const end = behind(adventure, start, who);
      if (!end) return false;
      met.push(who);
      const open = openTo(adventure, who, player), long = gap(start, end), parts = Math.max(1, Math.ceil(long / LEAP.stride));
      const path = Array.from({ length: parts }, (_, i) => ({ x: start.x + (end.x - start.x) * (i + 1) / parts, z: start.z + (end.z - start.z) * (i + 1) / parts }));
      keepSafe(adventure, player, LEAP.safe);
      tell(adventure, { t: 'leap', by: player.id, path: [[round(start.x), round(start.z)], [round(end.x), round(end.z)]], at: at(who), open, element: piece.element });
      if (piece.element === 'fire') burnAlong(adventure, player, start, Math.atan2(end.x - start.x, end.z - start.z), long, (open ? LEAP.open : LEAP.damage) * power * part);
      const cut = (much: number) => {
        if (!alive(adventure, who)) return;
        const damage = tenth((open ? LEAP.open : LEAP.damage) * power * much);
        harm(adventure, player, who, damage, piece);
        if (piece.element === 'life') heal(adventure, player, player, damage * LEAP.steals, 'lent', piece);
        if (!alive(adventure, who)) beat = true;
      };
      state.leaps.push({ by: player, path, done: () => {
        cut(part);
        if (piece.twice) state.later.push({ at: adventure.now + 180, run: () => cut(part * 0.5) });
        const next = piece.element === 'lightning' && met.length <= LEAP.more ? enemiesNear(adventure, end, LEAP.next * piece.bigger).find(o => !met.includes(o) && adventure.land.canShoot(end, o, 0.05)) : undefined;
        if (next && go(end, next, LEAP.part)) return;
        // Whoever beats one can leap again at once.
        if (beat) state.later.push({ at: 0, run: () => readyAgain(adventure, player, 'offhand') });
        borrow(adventure, player, 'offhand', player, Math.atan2(who.x - end.x, who.z - end.z));
      } });
      return true;
    };
    return go(from, first, 1);
  },
};

// ---- Fiddlehead ----

const vine: Ability = {
  wait: VINE.wait,
  use(adventure, player, { dir }, piece) {
    const { land, now } = adventure, state = stateOf(adventure), reach = VINE.reach * piece.bigger, wide = VINE.wide * piece.bigger, sin = Math.sin(dir), cos = Math.cos(dir), power = might(adventure, player, piece);
    let long = 0;
    while (long < reach && !land.stopsShot(player.x + sin * (long + 0.2), player.z + cos * (long + 0.2), 0.05)) long += 0.2;
    const on = (o: { x: number; z: number }, more: number) => { const x = o.x - player.x, z = o.z - player.z, along = x * sin + z * cos; return along > 0 && along - more <= long && Math.abs(x * cos - z * sin) <= wide + more; };
    const got = enemiesNear(adventure, player, reach + 2).filter(o => on(o, wideOf(o) * 0.7)), friend = piece.element === 'life' ? [...adventure.players.values()].find(p => p !== player && !isDown(adventure, p) && on(p, 0.3)) ?? null : null;
    tell(adventure, { t: 'vine', by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), far: round(long), got: got.map(at), friend: friend?.id ?? null, element: piece.element });
    // It lands a moment later, when the vine is out.
    state.later.push({ at: now + 130, run: () => {
      const caught = got.filter(o => alive(adventure, o)), before = { x: player.x + sin * VINE.before, z: player.z + cos * VINE.before };
      for (const who of caught) {
        const small = 'kind' in who && !kindOf(who).room;
        if (small) { stun(adventure, who, VINE.daze); state.pulled.push({ who, to: before, left: VINE.pulls }); }
        else if (caught.length === 1) {
          // Something big stays, and pulls you to it.
          const far = gap(who, player) - bodyOf(who) - 0.7, parts = Math.ceil(Math.max(0, far) / LEAP.stride);
          if (far > 0.3) state.leaps.push({ by: player, path: Array.from({ length: parts }, (_, i) => ({ x: player.x + sin * far * (i + 1) / parts, z: player.z + cos * far * (i + 1) / parts })), done: () => {} });
        }
        harm(adventure, player, who, tenth(VINE.damage * power * (piece.twice ? 1.5 : 1)), piece);
      }
      if (friend) { adventure.moveTo(friend, before.x, before.z); heal(adventure, player, friend, VINE.friend * piece.stronger, 'lent', piece); }
      else if (piece.element === 'life' && caught.length) heal(adventure, player, player, VINE.each * caught.length * piece.stronger, 'lent', piece);
      if (!caught.length) return;
      const much = Math.min(VINE.most, caught.length) * VINE.harder * piece.stronger;
      state.ready.set(player, { much, until: adventure.now + VINE.lasts, hit: 0 });
      tell(adventure, { t: 'ready', by: player.id, much: round(much) });
      if (piece.element === 'lightning' && caught.length > 1) { state.ties.push({ who: caught, until: adventure.now + VINE.tied }); tell(adventure, { t: 'tied', who: caught.map(idOf), ms: VINE.tied }); }
      if (piece.element === 'fire') state.later.push({ at: adventure.now + VINE.pulls * 50 + 60, run: () => {
        const middle = caught.find(o => alive(adventure, o)), hit = middle ? enemiesNear(adventure, middle, VINE.blastNear * piece.bigger) : [];
        for (const who of hit) harm(adventure, player, who, tenth(VINE.blast * power), piece);
        const left = hit.filter(o => alive(adventure, o));
        if (left.length) add(adventure, player, 'fire', left, VINE.blast * power);
      } });
    } });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};


STRUCK.push((adventure, { player, who, damage }) => {
  const state = stateOf(adventure), ready = state.ready.get(player), piece = buildOf(adventure, player).slots.offhand;
  // All that one swing hits feel it.
  if (ready && adventure.now < ready.until && (!ready.hit || ready.hit === adventure.now)) {
    if (!ready.hit) { ready.hit = adventure.now; tell(adventure, { t: 'ready', by: player.id, much: 0 }); }
    tell(adventure, { t: 'smack', by: player.id, at: at(who) });
    if (alive(adventure, who)) harm(adventure, player, who, tenth(damage * ready.much), piece);
  }
  for (const tie of state.ties) if (tie.who.includes(who)) for (const other of tie.who) if (other !== who && alive(adventure, other)) harm(adventure, player, other, tenth(damage * VINE.shares), piece);
});

Object.assign(ABILITIES, { pincushion: pull, swallowtail: leap, fiddlehead: vine });

export const offhandIdeas: Feature = {
  gear: true,
  joined(adventure) { stateOf(adventure).told = ''; },
  left(adventure, player) {
    const state = stateOf(adventure);
    state.pins = state.pins.filter(p => p.by !== player); state.leaps = state.leaps.filter(l => l.by !== player); state.ready.delete(player); state.open.delete(player);
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    const due = state.later.filter(o => o.at <= now);
    state.later = state.later.filter(o => o.at > now);
    for (const o of due) o.run();
    for (const l of [...state.leaps]) {
      const next = isDown(adventure, l.by) ? undefined : l.path.shift();
      if (next && (!l.path.length || adventure.land.isFree(next.x, next.z))) adventure.moveTo(l.by, next.x, next.z);
      if (l.path.length) continue;
      state.leaps.splice(state.leaps.indexOf(l), 1);
      if (next) l.done();
    }
    state.pulled = state.pulled.filter(p => {
      if (!alive(adventure, p.who)) return false;
      const part = 1 / p.left, x = p.who.x + (p.to.x - p.who.x) * part, z = p.who.z + (p.to.z - p.who.z) * part;
      if (adventure.land.isFree(x, z)) { p.who.x = x; p.who.z = z; }
      return --p.left > 0;
    });
    state.pins = state.pins.filter(p => alive(adventure, p.who) && now < p.until && adventure.players.has(p.by.id) && buildOf(adventure, p.by).slots.offhand?.item === 'pincushion');
    for (const p of state.pins) {
      const piece = buildOf(adventure, p.by).slots.offhand!;
      if (now < p.burns) continue;
      p.burns = now + PINS.every;
      if (piece.element === 'fire') harm(adventure, p.by, p.who, tenth(p.count * PINS.burn * might(adventure, p.by, piece)), piece);
    }
    for (const [player, r] of state.ready) if (now >= r.until || (r.hit && now > r.hit)) { state.ready.delete(player); if (!r.hit) tell(adventure, { t: 'ready', by: player.id, much: 0 }); }
    state.ties = state.ties.filter(t => now < t.until && t.who.filter(o => alive(adventure, o)).length > 1);
    for (const player of adventure.players.values()) {
      const is = buildOf(adventure, player).slots.offhand?.item === 'swallowtail' && [...foesIn(adventure)].some(foe => gap(foe, player) < 12 && openTo(adventure, foe, player));
      if (is === state.open.has(player)) continue;
      if (is) state.open.add(player); else state.open.delete(player);
      tell(adventure, { t: 'open', is }, player);
    }
    // Only when something changed.
    const pins = state.pins.map(p => { const e = buildOf(adventure, p.by).slots.offhand?.element; return [idOf(p.who), p.count, e ? ELEMENT_LIST.indexOf(e) : -1] as const; }), told = JSON.stringify(pins);
    if (told !== state.told) { state.told = told; tell(adventure, { t: 'pins', in: pins }); }
  },
};

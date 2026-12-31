// What the right mouse button does with weapons that had nothing there before every main hand got both (SPIRIT in rules/spirit.ts). Only that switch lets anyone reach them.
// The Wooden Sickle is thrown and comes back to the hand by itself, in a slight curve. The Silver Hammer jumps forward and comes down with a slam, right away or whenever the button is let go. The Wooden Bow is drawn for one heavy arrow through everybody.
// Their blows are `special` in WEAPONS (combat.ts), and the arrow itself is in bow.ts. None has an element of its own: whatever is on the weapon works here as on its other hits, because all of it goes through wield() and STRUCK.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { clamp, far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { shootHeavy } from './bow';
import { buildOf, type Element, type SlotBuild } from './build';
import { cutShort, EMPTY_HANDED, enemiesNear, isDown, special, STRUCK, stun, SWUNG, WEAPONS, weaponOf, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, times in milliseconds, speeds in tiles for each second.
 * bow: how far to the side it curves at the most, out on the side of the hand that throws and back on the other. hits: so many small hits everyone gets that it passes, and again on its way back, one after the other so that each can be seen. more: so many come on top with twice the attack speed, see cutsOf. They are for whatever works with each hit, such as stacks, and do little by themselves. caught: this close it is back in the hand. lost: this far away it is back at once. */
export const THROW = { wait: 500, far: 6, out: 26, home: 21, bow: 0.6, wide: 0.6, hits: 2, more: 4, caught: 0.6, lost: 20 };
/** How many hits everyone gets in one pass. Every 25% of attack speed is one more. */
export const cutsOf = (quick: number) => Math.max(1, Math.min(8, Math.round(THROW.hits + THROW.more * (quick - 1))));
/** How fast it goes now, in tiles for each second: slower and slower toward the far end, and faster again on its way home, so that it turns around softly. left: how far it still goes out. home: for how many milliseconds it has been on its way back, or null. */
export const throwPace = (left: number, home: number | null) => (home === null ? THROW.out * (0.16 + 0.84 * clamp(left / 2.6) ** 0.7) : THROW.home * (0.12 + 0.88 * clamp(home / 180)));
/** Where a thrown sickle is. x, z: on the straight way out and home, and at: where it really is, in a slight curve beside that. far: how long the way is that it is on. home: for how many milliseconds it has been on its way back, or null. way: which way it goes. */
export interface Hurled { x: number; z: number; at: { x: number; z: number }; dir: number; way: number; left: number; far: number; home: number | null }
export const hurled = (x: number, z: number, dir: number, far: number): Hurled => ({ x, z, at: { x, z }, dir, way: dir, left: far, far, home: null });
/** How far beside the straight way it is, for a part of that way: nothing at the hand and at the far end, where it comes around. A short way curves less. */
const bowAt = (part: number, far: number) => THROW.bow * Math.min(1, far / 4) * part * Math.sqrt(1 - part) / 0.385;
/** It turns around where it is. */
export function turnHome(one: Hurled, to: { x: number; z: number }) { Object.assign(one, { x: one.at.x, z: one.at.z, home: 0, left: 0, far: Math.max(0.01, gap(one.at, to)) }); }
/** Goes on for so many milliseconds, for the rules and for the drawing alike. to: who gets it back. Returns whether it turned around. */
export function flyOn(one: Hurled, to: { x: number; z: number }, ms: number, blocked: (x: number, z: number) => boolean): boolean {
  let turned = false;
  for (let rest = ms; rest > 0.01; rest -= 10) {
    const part = Math.min(rest, 10), { at } = one, was = { ...at }, pace = throwPace(one.left, one.home) * part / 1000;
    if (one.home === null) {
      const step = Math.min(one.left, pace), x = one.x + Math.sin(one.dir) * step, z = one.z + Math.cos(one.dir) * step, beside = bowAt(clamp(1 - (one.left - step) / one.far), one.far), next = { x: x - Math.cos(one.dir) * beside, z: z + Math.sin(one.dir) * beside };
      const stops = blocked(next.x, next.z); if (!stops) { Object.assign(one, { x, z, left: one.left - step }); Object.assign(at, next); }
      if (stops || one.left <= 0.001) { turnHome(one, to); turned = true; }
    } else {
      // On its way back it passes over everything, so that it always comes home.
      const all = gap(one, to), step = Math.min(all, pace); if (all < 1e-6) break;
      const sin = (to.x - one.x) / all, cos = (to.z - one.z) / all, beside = bowAt(clamp((all - step) / one.far), one.far); one.home += part;
      one.x += sin * step; one.z += cos * step; Object.assign(at, { x: one.x - cos * beside, z: one.z + sin * beside });
    }
    if (gap(at, was) > 1e-5) one.way = Math.atan2(at.x - was.x, at.z - was.z);
  }
  return turned;
}
/** The Silver Hammer's jump forward, over everyone in the way. near, far: how far at least and at most. ahead: how far in front of them the hammer comes down. wide: how far around that it hits with all its weight.
 * ring: how far the ring goes, which stuns for so long and does this part of the damage. steps: which part of the way each step of the jump goes. It is over just before the blow lands.
 * full: how long until it is charged all the way. Holding it is for the right moment, so a full charge brings only a little: `more` times the damage and the ring, and `further` tiles to jump. */
export const SLAM = { wait: 700, near: 0.8, far: 4.5, ahead: 1.4, wide: 2.3, ring: 5, stuns: 1300, part: 0.5, full: 800, more: { damage: 1.3, ring: 1.15 }, further: 1, steps: [0, 0, 0.03, 0.12, 0.2, 0.22, 0.2, 0.15, 0.08] };
/** How far they jump so that the hammer comes down on a spot that is this many tiles away. much: how far it was charged, from 0 to 1. */
export const jumpTo = (away: number, much: number) => Math.round(Math.min(SLAM.far + SLAM.further * much, Math.max(SLAM.near, away - SLAM.ahead)) * 100) / 100;
/** full: how long until the Wooden Bow is drawn all the way. From a tap to a full draw: damage as a part of the blow's own, and how far it throws whoever it goes through. */
export const HEAVY = { wait: 500, full: 900, damage: [0.45, 1.5], push: [2, 8], reach: [8, 17] } as { wait: number; full: number; damage: [number, number]; push: [number, number]; /** In tiles. */ reach: [number, number] };
/** How far it flies when it was drawn this far, from 0 to 1. */
export const heavyReach = (much: number) => between(HEAVY.reach, much);
export type Held = 'bellringer' | 'willow_bow';
/** How far one of them is charged after so many milliseconds, from 0 to 1. */
export const heldFor = (weapon: Held, ms: number) => clamp(ms / (weapon === 'bellringer' ? SLAM : HEAVY).full);
export const isHeld = (weapon: string | null): weapon is Held => weapon === 'bellringer' || weapon === 'willow_bow';
const between = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;

export type RightNews =
  /** It leaves the hand here. */
  | { t: 'out'; by: number; x: number; z: number; dir: number; element: Element | null }
  | { t: 'home'; by: number; x: number; z: number }
  | { t: 'caught'; by: number }
  /** One of its hits, the `nth` of `of` in this pass, on an enemy that stands here. The browser shows those that it sees coming by itself. */
  | { t: 'cut'; by: number; /** 0 for a boss. */ id: number; x: number; z: number; dir: number; nth: number; of: number }
  | { t: 'charge'; by: number; on: boolean };
const tell = (adventure: Adventure, news: RightNews) => adventure.news('rightClicks', news as unknown as Note);

/** Tiny hits that somebody still gets from a sickle that is passing. */
interface Cuts { by: Player; who: Imp | Foe; piece: SlotBuild; dir: number; left: number; of: number; /** Not one of this pass yet. */ fresh: boolean; /** Its first hit counts as the end of a combo. */ last: boolean; push: number }
interface Thrown { by: Player; piece: SlotBuild; flies: Hurled; hit: Set<Imp | Foe>; struck: boolean }
interface State { thrown: Map<Player, Thrown>; cuts: Cuts[]; holding: Map<Player, number>; /** How far someone's browser says that they jump. */ jumps: Map<Player, number> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { thrown: new Map(), cuts: [], holding: new Map(), jumps: new Map() }).get(adventure)!;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);
const wideOf = (who: Imp | Foe) => ('radius' in who ? who.radius : 0.3);
/** A right click counts as the last blow of the combo, once for each press. */
const lastOf = (weapon: 'harvest_sickle' | 'bellringer') => WEAPONS[weapon].moves.length - 1;
const tenth = (n: number) => Math.round(n * 10) / 10;

// ---- The Wooden Sickle ----

const throwIt: Ability = {
  wait: THROW.wait,
  use(adventure, player, { dir }, piece) {
    const { thrown } = stateOf(adventure);
    if (thrown.has(player)) return false;
    return special(adventure, player, dir, () => {
      thrown.set(player, { by: player, piece, flies: hurled(player.x, player.z, dir, THROW.far * piece.bigger), hit: new Set(), struck: false }); EMPTY_HANDED.add(player);
      tell(adventure, { t: 'out', by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), element: piece.element });
    });
  },
};
function back(adventure: Adventure, one: Thrown) {
  if (stateOf(adventure).thrown.delete(one.by)) tell(adventure, { t: 'caught', by: one.by.id });
  EMPTY_HANDED.delete(one.by);
}
const cutOf = (adventure: Adventure, by: Player, piece: SlotBuild) => round(WEAPONS.harvest_sickle.special.damage * might(adventure, by, piece));
/** Its hits land one after another while it goes through somebody. Only the first of a pass pushes and staggers, or nobody could do anything while it hits them. */
function cut(adventure: Adventure, one: Cuts) {
  const { by, who, piece, dir } = one, { stagger } = WEAPONS.harvest_sickle.special;
  for (let i = Math.ceil(one.of / 3); i > 0 && one.left > 0; i--) {
    if (!enemiesNear(adventure, who, 0.1).includes(who)) { one.left = 0; return; }
    const damage = cutOf(adventure, by, piece); one.left--;
    tell(adventure, { t: 'cut', by: by.id, id: 'row' in who ? who.id : 0, x: round(who.x), z: round(who.z), dir: round(dir), nth: one.of - one.left - 1, of: one.of });
    wield(adventure, by, who, dir, { damage, stagger: one.fresh ? stagger : 0, push: one.fresh ? one.push : 0, still: true, ...(!one.fresh && { light: 'light' as const }) });
    // Nobody loses patience over the tiny ones: a pass counts as one hit for that.
    if (!one.fresh && 'row' in who && who.row > 0) who.row--;
    one.fresh = false;
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: one.last ? lastOf('harvest_sickle') : 0, apart: true }); one.last = false;
  }
}
/** What it touches where it is now. */
function meets(adventure: Adventure, one: Thrown, out: boolean) {
  const { by, piece, flies } = one, dir = out ? flies.dir : flies.way, wide = THROW.wide * piece.bigger;
  for (const who of enemiesNear(adventure, flies.at, wide + 2)) {
    if (one.hit.has(who) || gap(flies.at, who) - wideOf(who) > wide) continue;
    one.hit.add(who);
    const first = !one.struck, of = cutsOf(piece.quicker); one.struck = true;
    stateOf(adventure).cuts.push({ by, who, piece, dir, left: of, of, fresh: true, last: first, push: out ? WEAPONS.harvest_sickle.special.push : 0 });
    if (first) for (const heard of SWUNG) heard(adventure, { player: by, damage: cutOf(adventure, by, piece), dir, move: lastOf('harvest_sickle') });
  }
}
function fly(adventure: Adventure, one: Thrown) {
  const { by, piece, flies } = one;
  if (isDown(adventure, by) || gap(flies.at, by) > THROW.lost || weaponOf(wornBy(adventure, by)) !== 'harvest_sickle') { back(adventure, one); return; }
  // It goes more than a tile in one step of the world, so it looks around a few times on the way.
  for (let i = 0; i < 5; i++) {
    const turned = flyOn(flies, by, 10, (x, z) => adventure.land.stopsShot(x, z, 0.05));
    meets(adventure, one, flies.home === null || turned);
    if (turned) {
      // It turns without having met anyone, which counts as a swing all the same, as for every other right click.
      if (!one.struck) for (const heard of SWUNG) heard(adventure, { player: by, damage: cutOf(adventure, by, piece), dir: flies.dir, move: lastOf('harvest_sickle') });
      one.hit.clear(); one.struck = true; tell(adventure, { t: 'home', by: by.id, x: round(flies.at.x), z: round(flies.at.z) });
    } else if (flies.home !== null && gap(flies, by) <= THROW.caught) { back(adventure, one); return; }
  }
}

// ---- What is held to charge it ----

function letGo(adventure: Adventure, player: Player) {
  if (stateOf(adventure).holding.delete(player)) tell(adventure, { t: 'charge', by: player.id, on: false });
}
/** How far they had it charged, and ends that. */
function release(adventure: Adventure, player: Player, weapon: Held) {
  const since = stateOf(adventure).holding.get(player);
  letGo(adventure, player);
  return since === undefined ? 0 : heldFor(weapon, adventure.now - since);
}
const holds = (adventure: Adventure, player: Player) => !isDown(adventure, player) && isHeld(weaponOf(wornBy(adventure, player)));

/** The steps come from the browser, and the server lends that many tiles for them. The two may not agree to the millisecond on how long it was held, so it allows a little more. */
const slam: Ability = {
  wait: SLAM.wait,
  use(adventure, player, { dir }, piece) {
    const { jumps } = stateOf(adventure), much = release(adventure, player, 'bellringer'), most = jumpTo(Infinity, clamp(much + 0.2)), far = Math.min(most, jumps.get(player) ?? most);
    jumps.delete(player);
    if (!special(adventure, player, dir, () => {
      const at = { x: player.x + Math.sin(dir) * SLAM.ahead, z: player.z + Math.cos(dir) * SLAM.ahead }, { damage: own, stagger, push } = WEAPONS.bellringer.special;
      const damage = tenth(own * between([1, SLAM.more.damage], much) * might(adventure, player, piece)), wide = SLAM.wide * piece.bigger, ring = Math.max(wide, SLAM.ring * between([1, SLAM.more.ring], much) * piece.bigger), stuns = SLAM.stuns * piece.efficacy;
      tellTier(adventure, { t: 'toll', by: player.id, element: piece.element, x: round(at.x), z: round(at.z), far: round(ring) });
      let first = true;
      // The ring is there at once for the rules. It is seen running out.
      for (const who of enemiesNear(adventure, at, ring + 1)) {
        const off = gap(who, at) - wideOf(who), close = off <= wide, way = Math.atan2(who.x - at.x, who.z - at.z), does = close ? damage : tenth(damage * SLAM.part);
        if (off > ring) continue;
        stun(adventure, who, stuns);
        wield(adventure, player, who, way, { damage: does, stagger: close ? stagger : 6, push: close ? push : 0, still: true });
        for (const heard of STRUCK) heard(adventure, { player, who, damage: does, dir: way, move: first ? lastOf('bellringer') : 0 });
        first = false;
      }
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: lastOf('bellringer'), rang: true });
    })) return false;
    adventure.lunge(player, far + 0.1, 20);
    return true;
  },
};
const drawn: Ability = {
  wait: HEAVY.wait,
  use(adventure, player, { dir }, piece) {
    const much = release(adventure, player, 'willow_bow');
    return special(adventure, player, dir, () => {
      shootHeavy(adventure, player, dir, { damage: tenth(WEAPONS.willow_bow.special.damage * between(HEAVY.damage, much) * might(adventure, player, piece)), push: between(HEAVY.push, much), reach: heavyReach(much) * piece.bigger, element: piece.element });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { harvest_sickle: throwIt, bellringer: slam, willow_bow: drawn });

// Nobody swings and goes on charging. A blow that was on its way already may still land.
SWUNG.push((adventure, { player }) => { if (adventure.now - (stateOf(adventure).holding.get(player) ?? Infinity) > 400) letGo(adventure, player); });

export const rightClicks: Feature = {
  gear: true,
  left(adventure, player) { const state = stateOf(adventure), { thrown, holding, jumps } = state; state.cuts = state.cuts.filter(c => c.by !== player); thrown.delete(player); holding.delete(player); jumps.delete(player); EMPTY_HANDED.delete(player); },
  /** They began to hold the button, or gave it up. cut: that ended a swing. far: how far they are about to jump. The press itself comes right after this. */
  ask(adventure, player, { hold, cut, far }) {
    const { holding, jumps } = stateOf(adventure);
    if (typeof far === 'number' && far >= 0 && weaponOf(wornBy(adventure, player)) === 'bellringer') jumps.set(player, far);
    if (hold === false) letGo(adventure, player);
    // Without the switch no main hand but the few for both hands has a right click, so there is nothing to charge.
    if (hold !== true || holding.has(player) || !holds(adventure, player) || buildOf(adventure, player).slots.weapon === null) return;
    if (cut === true) cutShort(adventure, player);
    holding.set(player, adventure.now);
    tell(adventure, { t: 'charge', by: player.id, on: true });
  },
  step(adventure) {
    const state = stateOf(adventure), { thrown, holding } = state;
    for (const one of [...thrown.values()]) fly(adventure, one);
    for (const one of state.cuts) cut(adventure, one);
    state.cuts = state.cuts.filter(c => c.left > 0);
    for (const player of [...holding.keys()]) if (!holds(adventure, player)) letGo(adventure, player);
  },
};

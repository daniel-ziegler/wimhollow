// What the right mouse button does with weapons that had nothing there before every main hand got both (SPIRIT in rules/spirit.ts). Only that switch lets anyone reach them.
// The Wooden Sickle is thrown and comes back to the hand by itself. The Silver Hammer is held up for a slam that gets wider. The Wooden Bow is drawn for one heavy arrow through everybody.
// Their blows are `special` in WEAPONS (combat.ts), and the arrow itself is in bow.ts. None has an element of its own: whatever is on the weapon works here as on its other hits, because all of it goes through zap() and STRUCK.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { clamp, far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { shootHeavy } from './bow';
import { buildOf, type Element, type SlotBuild } from './build';
import { cutShort, EMPTY_HANDED, enemiesNear, isDown, special, STRUCK, stun, SWUNG, WEAPONS, weaponOf, zap, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { tellTier } from './tier-news';

/** Distances in tiles, times in milliseconds, speeds in tiles for each second.
 * caught: this close it is back in the hand. lost: this far away it is back at once. */
export const THROW = { wait: 500, far: 6, out: 17, home: 13, wide: 0.6, caught: 0.6, lost: 20 };
/** How fast it goes now, in tiles for each second: slower and slower toward the far end, and faster again on its way home, so that it turns around softly. left: how far it still goes out. home: for how many milliseconds it has been on its way back, or null. */
export const throwPace = (left: number, home: number | null) => (home === null ? THROW.out * (0.16 + 0.84 * clamp(left / 2.6) ** 0.7) : THROW.home * (0.12 + 0.88 * clamp(home / 260)));
/** full: how long until it is charged all the way. From a tap to a full charge: damage as a part of the blow's own, how far around the spot it hits, how far the ring goes, and how long it stuns. ahead: where it comes down. */
export const SLAM = { wait: 700, full: 1100, damage: [0.5, 1.5], wide: [1.6, 2.6], ring: [2.6, 6.4], stuns: [400, 1800], ring_part: 0.5, ahead: 1.4 } as { wait: number; full: number; damage: [number, number]; wide: [number, number]; ring: [number, number]; stuns: [number, number]; ring_part: number; ahead: number };
/** The same for the arrow: damage as a part of the blow's own, and how far it throws whoever it goes through. */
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
  | { t: 'charge'; by: number; on: boolean };
const tell = (adventure: Adventure, news: RightNews) => adventure.news('rightClicks', news as unknown as Note);

interface Thrown { by: Player; piece: SlotBuild; x: number; z: number; dir: number; left: number; /** When it turned around, or null. */ home: number | null; hit: Set<Imp | Foe>; struck: boolean }
interface State { thrown: Map<Player, Thrown>; holding: Map<Player, number> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { thrown: new Map(), holding: new Map() }).get(adventure)!;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);
const wideOf = (who: Imp | Foe) => ('radius' in who ? who.radius : 0.3);
/** A right click counts as the last blow of the combo, once for each press. */
const lastOf = (weapon: 'harvest_sickle' | Held) => WEAPONS[weapon].moves.length - 1;
const tenth = (n: number) => Math.round(n * 10) / 10;

// ---- The Wooden Sickle ----

const throwIt: Ability = {
  wait: THROW.wait,
  use(adventure, player, { dir }, piece) {
    const { thrown } = stateOf(adventure);
    if (thrown.has(player)) return false;
    return special(adventure, player, dir, () => {
      thrown.set(player, { by: player, piece, x: player.x, z: player.z, dir, left: THROW.far * piece.bigger, home: null, hit: new Set(), struck: false }); EMPTY_HANDED.add(player);
      tell(adventure, { t: 'out', by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), element: piece.element });
    });
  },
};
function back(adventure: Adventure, one: Thrown) {
  if (stateOf(adventure).thrown.delete(one.by)) tell(adventure, { t: 'caught', by: one.by.id });
  EMPTY_HANDED.delete(one.by);
}
function fly(adventure: Adventure, one: Thrown) {
  const { by, piece } = one;
  if (isDown(adventure, by) || gap(one, by) > THROW.lost || weaponOf(wornBy(adventure, by)) !== 'harvest_sickle') { back(adventure, one); return; }
  const far = Math.min(throwPace(one.left, one.home === null ? null : adventure.now - one.home) / 20, one.home ? gap(one, by) : one.left), dir = one.home ? Math.atan2(by.x - one.x, by.z - one.z) : one.dir, next = { x: one.x + Math.sin(dir) * far, z: one.z + Math.cos(dir) * far };
  // On its way back it passes over everything, so that it always comes home.
  if (one.home || !adventure.land.stopsShot(next.x, next.z, 0.05)) Object.assign(one, next); else one.left = 0;
  one.left -= far;
  const damage = tenth(WEAPONS.harvest_sickle.special.damage * might(adventure, by, piece)), wide = THROW.wide * piece.bigger;
  for (const who of enemiesNear(adventure, one, wide + 2)) {
    if (one.hit.has(who) || gap(one, who) - wideOf(who) > wide) continue;
    one.hit.add(who);
    const first = !one.struck, { stagger, push } = WEAPONS.harvest_sickle.special; one.struck = true;
    zap(adventure, by, who, dir, { damage, stagger, push: one.home ? 0 : push, still: true });
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: first ? lastOf('harvest_sickle') : 0 });
    if (first) for (const heard of SWUNG) heard(adventure, { player: by, damage, dir, move: lastOf('harvest_sickle') });
  }
  if (!one.home && one.left <= 0.001) { one.home = adventure.now; one.hit.clear(); one.struck = true; tell(adventure, { t: 'home', by: by.id, x: round(one.x), z: round(one.z) }); }
  else if (one.home && gap(one, by) <= THROW.caught) back(adventure, one);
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

const slam: Ability = {
  wait: SLAM.wait,
  use(adventure, player, { dir }, piece) {
    const much = release(adventure, player, 'bellringer');
    return special(adventure, player, dir, () => {
      const at = { x: player.x + Math.sin(dir) * SLAM.ahead, z: player.z + Math.cos(dir) * SLAM.ahead }, { damage: own, stagger, push } = WEAPONS.bellringer.special;
      const damage = tenth(own * between(SLAM.damage, much) * might(adventure, player, piece)), wide = between(SLAM.wide, much) * piece.bigger, ring = between(SLAM.ring, much) * piece.bigger, stuns = between(SLAM.stuns, much) * piece.efficacy;
      tellTier(adventure, { t: 'toll', by: player.id, element: piece.element, x: round(at.x), z: round(at.z), far: round(ring) });
      let first = true;
      // The ring is there at once for the rules. It is seen running out.
      for (const who of enemiesNear(adventure, at, ring + 1)) {
        const off = gap(who, at) - wideOf(who), close = off <= wide, way = Math.atan2(who.x - at.x, who.z - at.z), does = close ? damage : tenth(damage * SLAM.ring_part);
        if (off > ring) continue;
        stun(adventure, who, stuns);
        zap(adventure, player, who, way, { damage: does, stagger: close ? stagger * (0.5 + much) : 6, push: close ? push * much : 0, still: true });
        for (const heard of STRUCK) heard(adventure, { player, who, damage: does, dir: way, move: first ? lastOf('bellringer') : 0 });
        first = false;
      }
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: lastOf('bellringer'), rang: true });
    });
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
  left(adventure, player) { const { thrown, holding } = stateOf(adventure); thrown.delete(player); holding.delete(player); EMPTY_HANDED.delete(player); },
  /** They began to hold the button, or gave it up. cut: that ended a swing. */
  ask(adventure, player, { hold, cut }) {
    const { holding } = stateOf(adventure);
    if (hold === false) letGo(adventure, player);
    // Without the switch no main hand but the few for both hands has a right click, so there is nothing to charge.
    if (hold !== true || holding.has(player) || !holds(adventure, player) || buildOf(adventure, player).slots.weapon === null) return;
    if (cut === true) cutShort(adventure, player);
    holding.set(player, adventure.now);
    tell(adventure, { t: 'charge', by: player.id, on: true });
  },
  step(adventure) {
    const { thrown, holding } = stateOf(adventure);
    for (const one of [...thrown.values()]) fly(adventure, one);
    for (const player of [...holding.keys()]) if (!holds(adventure, player)) letGo(adventure, player);
  },
};

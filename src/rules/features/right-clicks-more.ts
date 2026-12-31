// The right clicks of the other six weapons that had none, beside those in right-clicks.ts. Only the switch of the newer kind of gear lets anyone reach them (SPIRIT in rules/spirit.ts).
// The Wooden Sword leaps ahead with a stab. The Silver Sword sends out an arc of wind. The Thistle Hammer hooks into the ground and drags everyone together. The Birch Bow makes arrows rain. The Wooden Staff blows everyone away and puts petals around people that stop a hit. The Silver Wand pushes everyone away with light.
// Their blows are `special` in WEAPONS (combat.ts). None has an element of its own: whatever is on the weapon works here too, because all of it goes through wield() and STRUCK.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import type { Element, SlotBuild } from './build';
import { enemiesNear, flurry, isDown, special, STRUCK, SWUNG, WARDS, WEAPONS, weaponOf, wield, type Blow, type Foe, type WeaponName } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { heal, HEALED, livens, mendsWith } from './healing';
import { DRAG, Imps, type Imp } from './imps';
import { kindOf } from './kinds';
import { TWICE } from './way-numbers';

/** Distances in tiles, times in milliseconds. stops: how much room the leap leaves to the enemy it stops at. homes: how far it bends to one, in radians. steps: which part of the way each step of it goes. */
export const LEAP = { far: 3, stops: 1.1, homes: 0.35, steps: [0, 0.1, 0.4, 0.35, 0.15] };
/** The arc of wind that leaves the Silver Sword, as wide all the way and through everyone. How far it flies is `reach` of the blow. past: so many tiles further it still hits, because its light glides on after that and is plain to see until there (`flown` in view/wind/wind.ts). from: where it leaves the blade, in tiles. speed: in tiles for each second. wide: to the left, and right: to the right, where the swing begins and is drawn further out. behind: it also meets whoever stands in whoever swings, but nobody behind them. */
export const ARC = { from: 0.7, speed: 30, past: 1.8, wide: 1.25, right: 1.65, behind: 0.3 };
/** wide: around the spot it hooks into. to: how far in front of whoever swings they end up. */
export const HOOK = { wide: 4, to: 1.35, tile: DRAG.tile };
/** falls: from the shot until the first arrows come down. hits: how often each enemy in it is hit, and every: how long between two. */
export const RAIN = { wide: 1.9, falls: 450, hits: 5, every: 400 };
/** near: friends this close get them too. throws: how far its blast throws whoever is closest, in tiles. */
export const PETALS = { lasts: 8000, near: 4, throws: 4 };
/** heals: with Life on the wand, for each friend in the light, and `self` for whoever holds it. */
export const BURST = { heals: 7.8, self: 3.9 };

type Enemy = Imp | Foe;
export type MoreRightNews =
  /** who: the numbers of the small enemies it drags. x, z: where it hooks into the ground, and to: where they end up. */
  | { t: 'hook'; by: number; x: number; z: number; to: readonly [x: number, z: number]; wide: number; who: readonly number[]; element: Element | null }
  | { t: 'rain'; by: number; x: number; z: number; wide: number; ms: number; element: Element | null }
  /** ms: how long they stay, and 0 if they just fall off. */
  | { t: 'petals'; who: number; ms: number; element: Element | null }
  /** The blast of the staff itself. */
  | { t: 'blast'; by: number; x: number; z: number; far: number; element: Element | null }
  /** They stopped a hit. */
  | { t: 'spent'; who: number; x: number; z: number; far: number; element: Element | null }
  | { t: 'light'; by: number; x: number; z: number; far: number; element: Element | null };
const tell = (adventure: Adventure, news: MoreRightNews, to?: Player) => adventure.news('moreRightClicks', news as unknown as Note, to);

interface Cloud { by: Player; piece: SlotBuild; x: number; z: number; next: number; left: number; wide: number; struck: boolean }
/** at: how far it has come. */
interface Arc { by: Player; piece: SlotBuild; x: number; z: number; dir: number; at: number; far: number; /** How many times as wide as usual. */ big: number; /** So many milliseconds ago is what they see. */ behind: number; damage: number; met: Set<Enemy> }
interface State { arcs: Arc[];  /** How far someone's browser says that they leap. */ leaps: Map<Player, number>; rains: Cloud[]; petals: Map<Player, { by: Player; piece: SlotBuild; until: number }> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { arcs: [], leaps: new Map(), rains: [], petals: new Map() }).get(adventure)!;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1 + TWICE.part : 1) * glowOf(adventure, player);
const wideOf = (who: Enemy) => ('radius' in who ? who.radius : 0.3);
const tenth = (n: number) => Math.round(n * 10) / 10;
const lastOf = (weapon: WeaponName) => WEAPONS[weapon].moves.length - 1;

/** Hits everyone within so many tiles of a spot, each its own way. counts: whether this is what counts as the end of a combo, which happens once for each press. swings: whether it is also what counts as the swing, which happens once too, even if it meets nobody. */
export function around(adventure: Adventure, player: Player, piece: SlotBuild, at: { x: number; z: number }, wide: number, counts: boolean, swings: boolean, how: (who: Enemy) => { dir: number; push: number; drag?: boolean }): Enemy[] {
  const weapon = piece.item as WeaponName, own = WEAPONS[weapon] as { special?: Blow }, damage = tenth(own.special!.damage * might(adventure, player, piece)), hit = enemiesNear(adventure, at, wide + 2).filter(who => gap(who, at) - wideOf(who) <= wide);
  hit.forEach((who, i) => {
    const { dir, push, drag } = how(who), move = counts && !i ? lastOf(weapon) : 0;
    wield(adventure, player, who, dir, { damage, stagger: own.special!.stagger, push, ...(!push && { still: true }), ...(drag && { drag }) });
    for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move });
  });
  if (swings) for (const heard of SWUNG) heard(adventure, { player, damage, dir: player.facing, move: lastOf(weapon) });
  return hit;
}
const wayTo = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);

/** The steps come from the browser, which stops in front of an enemy, and the server lends that many tiles for them. */
const leap: Ability = {
  wait: 500,
  use(adventure, player, { dir, power }) {
    const { leaps } = stateOf(adventure), far = Math.min(LEAP.far, leaps.get(player) ?? LEAP.far);
    leaps.delete(player);
    if (!flurry(adventure, player, dir, [lastOf('thorn_sword') + 1], () => 0, () => 1, power)) return false;
    adventure.lunge(player, far + 0.1, 20);
    return true;
  },
};
/** How far an arc gets from here. Trunks and walls stop it. */
export function arcFar(land: Adventure['land'], x: number, z: number, dir: number, most: number): number {
  let far = ARC.from;
  while (far < most && !land.stopsShot(x + Math.sin(dir) * (far + 0.1), z + Math.cos(dir) * (far + 0.1), 0.1)) far += 0.1;
  return far;
}
const arc: Ability = {
  wait: 300,
  use: (adventure, player, { dir, behind = 0 }, piece) => special(adventure, player, dir, () => {
    const { damage, reach } = WEAPONS.moonsliver.special, { x, z } = player, far = arcFar(adventure.land, x, z, dir, reach * piece.bigger + ARC.past), does = tenth(damage * might(adventure, player, piece));
    stateOf(adventure).arcs.push({ by: player, piece, x, z, dir, at: 0, far, big: piece.bigger, behind, damage: does, met: new Set() });
    for (const heard of SWUNG) heard(adventure, { player, damage: does, dir, move: lastOf('moonsliver'), rang: true });
  }),
};
/** Whoever it passes in this step is hit once, where the player saw them and as wide as they are for any swing. The blade itself begins it, so it also meets those right in front. */
function flyOn(adventure: Adventure, arc: Arc) {
  const { by, x, z, dir, big, behind, damage, met } = arc, to = Math.min(arc.far, Math.max(arc.at, ARC.from) + ARC.speed / 20), sin = Math.sin(dir), cos = Math.cos(dir);
  arc.at = to;
  if (isDown(adventure, by)) return;
  for (const who of enemiesNear(adventure, { x, z }, arc.far + 3)) {
    const small = 'kind' in who, at = small ? Imps.seenBy(who, by.id, adventure.now - behind) : who, body = small ? kindOf(who).target : who.radius;
    const dx = at.x - x, dz = at.z - z, on = dx * sin + dz * cos, left = dx * cos - dz * sin;
    if (met.has(who) || on + (small ? ARC.behind : body) < 0 || on - body > to || left > ARC.wide * big + body || -left > ARC.right * big + body) continue;
    // The first counts as the end of a combo.
    const move = met.size ? 0 : lastOf('moonsliver');
    met.add(who);
    wield(adventure, by, who, dir, { damage, stagger: WEAPONS.moonsliver.special.stagger, push: WEAPONS.moonsliver.special.push });
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move });
  }
}
const hook: Ability = {
  wait: 700,
  use: (adventure, player, { dir }, piece) => special(adventure, player, dir, () => {
    const { ahead } = WEAPONS.acorn_maul.special, spot = (far: number) => ({ x: player.x + Math.sin(dir) * far, z: player.z + Math.cos(dir) * far }), at = spot(ahead), to = spot(HOOK.to), wide = HOOK.wide * piece.bigger;
    const hit = around(adventure, player, piece, at, wide, true, true, who => ({ dir: wayTo(who, to), push: gap(who, to) * HOOK.tile, drag: true }));
    tell(adventure, { t: 'hook', by: player.id, x: round(at.x), z: round(at.z), to: [round(to.x), round(to.z)], wide: round(wide), who: hit.flatMap(who => ('kind' in who ? [who.id] : [])), element: piece.element });
  }),
};
const rain: Ability = {
  wait: 700,
  use(adventure, player, { dir, at }, piece) {
    const reach = WEAPONS.ramhorn_bow.special.reach * piece.bigger, far = Math.min(reach, at ? gap(at, player) : reach * 0.6), x = player.x + Math.sin(dir) * far, z = player.z + Math.cos(dir) * far;
    return special(adventure, player, dir, () => {
      const wide = RAIN.wide * piece.bigger;
      stateOf(adventure).rains.push({ by: player, piece, x, z, next: adventure.now + RAIN.falls, left: RAIN.hits, wide, struck: false });
      tell(adventure, { t: 'rain', by: player.id, x: round(x), z: round(z), wide: round(wide), ms: RAIN.falls + RAIN.hits * RAIN.every, element: piece.element });
    });
  },
};
/** Everyone flies, heavy and angry ones too, and whoever is closest the furthest. */
export const blownFrom = (from: Player, who: Enemy, wide: number) => ({ dir: wayTo(from, who), push: PETALS.throws * HOOK.tile * (1 - 0.35 * Math.min(1, gap(who, from) / wide)), drag: true });
const petals: Ability = {
  wait: 600,
  use: (adventure, player, { dir }, piece) => special(adventure, player, dir, () => {
    const ms = PETALS.lasts * piece.efficacy, wide = WEAPONS.bloom_staff.special.reach * piece.bigger;
    tell(adventure, { t: 'blast', by: player.id, x: round(player.x), z: round(player.z), far: round(wide), element: piece.element });
    around(adventure, player, piece, player, wide, true, true, who => blownFrom(player, who, wide));
    for (const who of adventure.players.values()) {
      if (who !== player && (isDown(adventure, who) || gap(who, player) > PETALS.near * piece.bigger)) continue;
      stateOf(adventure).petals.set(who, { by: player, piece, until: adventure.now + ms });
      tell(adventure, { t: 'petals', who: who.id, ms: Math.round(ms), element: piece.element });
    }
  }),
};
WARDS.push((adventure, player, foe) => {
  // Not against what a shield couldn't stop either, such as a falling rock.
  if (foe === undefined) return false;
  const all = stateOf(adventure).petals, mine = all.get(player);
  if (!mine || adventure.now > mine.until) return false;
  all.delete(player);
  const wide = WEAPONS.bloom_staff.special.reach * mine.piece.bigger;
  tell(adventure, { t: 'spent', who: player.id, x: round(player.x), z: round(player.z), far: round(wide), element: mine.piece.element });
  // Whoever gave them may have left since.
  around(adventure, adventure.players.has(mine.by.id) ? mine.by : player, mine.piece, player, wide, false, false, who => blownFrom(player, who, wide));
  return true;
});
const light: Ability = {
  wait: 700,
  use: (adventure, player, { dir }, piece) => special(adventure, player, dir, () => {
    const { reach, push } = WEAPONS.cloud_staff.special, wide = reach * piece.bigger;
    tell(adventure, { t: 'light', by: player.id, x: round(player.x), z: round(player.z), far: round(wide), element: piece.element });
    // Whoever is closest flies furthest, so that all of them end up at the edge.
    around(adventure, player, piece, player, wide, true, true, who => ({ dir: wayTo(player, who), push: push * (1.25 - 0.5 * Math.min(1, gap(who, player) / wide)) }));
    if (!mendsWith(piece)) return;
    for (const friend of adventure.players.values()) {
      if (isDown(adventure, friend) || gap(friend, player) > wide || (friend === player && !livens(piece))) continue;
      const much = heal(adventure, player, friend, (friend === player ? BURST.self : BURST.heals) * might(adventure, player, piece), 'staff', piece);
      if (friend !== player) for (const heard of HEALED) heard(adventure, { player, friend, much, pulse: lastOf('cloud_staff') });
    }
  }),
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { thorn_sword: leap, moonsliver: arc, acorn_maul: hook, ramhorn_bow: rain, bloom_staff: petals, cloud_staff: light });

export const moreRightClicks: Feature = {
  gear: true,
  joined(adventure, player) { for (const [who, { until, piece }] of stateOf(adventure).petals) tell(adventure, { t: 'petals', who: who.id, ms: Math.max(0, Math.round(until - adventure.now)), element: piece.element }, player); },
  left(adventure, player) { const s = stateOf(adventure); s.leaps.delete(player); s.petals.delete(player); s.rains = s.rains.filter(r => r.by !== player); s.arcs = s.arcs.filter(a => a.by !== player); },
  /** How far they are about to leap. The press itself comes right after this. */
  ask(adventure, player, { far }) { if (typeof far === 'number' && far >= 0 && weaponOf(wornBy(adventure, player)) === 'thorn_sword') stateOf(adventure).leaps.set(player, far); },
  step(adventure) {
    const s = stateOf(adventure), { now } = adventure;
    for (const arc of s.arcs) flyOn(adventure, arc);
    s.arcs = s.arcs.filter(a => a.at < a.far);
    for (const cloud of s.rains) {
      if (now < cloud.next) continue;
      cloud.next += RAIN.every; cloud.left--;
      const hit = around(adventure, cloud.by, cloud.piece, cloud, cloud.wide, !cloud.struck, cloud.left === RAIN.hits - 1, () => ({ dir: cloud.by.facing, push: 0 }));
      if (hit.length || !cloud.left) cloud.struck = true;
    }
    s.rains = s.rains.filter(r => r.left > 0);
    for (const [who, { until }] of [...s.petals]) if (now > until || isDown(adventure, who)) { s.petals.delete(who); tell(adventure, { t: 'petals', who: who.id, ms: 0, element: null }); }
  },
};

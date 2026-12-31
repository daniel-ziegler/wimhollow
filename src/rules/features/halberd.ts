// The right click of the Nightglass Halberd: its hook catches an enemy, and whoever holds it swings around once with it. Everyone whom blade and enemy meet is dragged to the front, where the one on the hook lands on top of them, dizzy, for the chop.
// How its sweeps bring enemies together is in gather.ts, and its blows are in WEAPONS in combat.ts.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { clamp, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import type { Element, SlotBuild } from './build';
import { twiceOf } from './way-numbers';
import { cleave, enemiesNear, isDown, special, STRUCK, SWUNG, toss, weaponOf, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { pullOf } from './gather';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { wrap, type Imp } from './imps';
import { comesAlong, kindOf } from './kinds';
import { endOf } from './kinds/thrown';
import { passes } from './twirl';

/** Distances in tiles, times in milliseconds. wait: the cooldown. reach: how far away the hook catches somebody, and aside: how far beside the way they look, in radians. swings: how long the turn takes, and heavy: how fast it sets off, where 1 is as fast as on average. holds: how far away the one on the hook is meanwhile. ahead: where it ends in front of them. lands: how many times the damage of the turn the one on the hook takes as it lands, and catches: the same as it is caught. dizzy: how long it lies there. */
export const HOOK_IN = { wait: 8000, reach: 3.7, aside: 0.8, swings: 430, heavy: 0.3, holds: 2.2, ahead: 1.75, catches: 0.25, lands: 0.6, dizzy: 1000 };
export type HalberdNews =
  /** The hook goes in, and the turn begins. who: the one on it, or null. x, z: where it lands. off: where it stood beside the way they look, in radians, and gap: how far away. */
  | { t: 'hook'; by: number; dir: number; ms: number; ends: number; who: number | null; x: number; z: number; off: number; gap: number; element: Element | null }
  | { t: 'land'; by: number; x: number; z: number; dir: number; held: boolean; element: Element | null };

const TURN = Math.PI * 2;
/** The turn begins a little beside the way they look, so that whoever stands in front is met at once. */
const BEGINS = -0.7;
/** Which way the hook points so many milliseconds into the turn, from the way they looked. It sets off heavily and is fastest near its end. */
export const hookWay = (ms: number, from = BEGINS): number => { const q = clamp(ms / HOOK_IN.swings); return from + (TURN - from) * (HOOK_IN.heavy * q + (1 - HOOK_IN.heavy) * q * q); };

interface Turn { at: number; dir: number; dashes: number; was: number; who: Imp | null; to: { x: number; z: number }; way: number; damage: number; power: number; met: Set<Imp | Foe>; element: Element | null }
const turns = new WeakMap<Adventure, Map<Player, Turn>>();
const turnsIn = (adventure: Adventure) => turns.get(adventure) ?? turns.set(adventure, new Map()).get(adventure)!;
const tell = (adventure: Adventure, news: HalberdNews) => adventure.news('halberd', news as unknown as Note);
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * twiceOf(piece.twice) * glowOf(adventure, player);
const LAST = WEAPONS.nightglass_halberd.moves.length - 1;

const hook: Ability = {
  get wait() { return HOOK_IN.wait; },
  use(adventure, player, { dir, power }, piece) {
    return special(adventure, player, dir, () => {
      const { x, z } = player, { now, land } = adventure, { damage: usual, stagger } = WEAPONS.nightglass_halberd.special, damage = round(usual * might(adventure, player, piece)); // The piece is already as strong as a Surge makes it. What cleave hits with is not.
      const spot = endOf(land, player, dir, HOOK_IN.ahead), body = (who: Imp | Foe) => ('kind' in who ? kindOf(who).target : who.radius);
      const placed = enemiesNear(adventure, player, HOOK_IN.reach * piece.bigger + 1).map(who => ({ who, gap: Math.hypot(who.x - x, who.z - z), off: wrap(Math.atan2(who.x - x, who.z - z) - dir) }));
      // Whoever is most in front of them, and of two as far aside the closer one. Nobody is hooked through a wall.
      const caught = placed.filter(({ who, gap, off }) => gap - body(who) <= HOOK_IN.reach * piece.bigger && Math.abs(off) <= HOOK_IN.aside && !endOf(land, player, dir + off, Math.max(0, gap - body(who) - 0.4)).short).sort((a, b) => Math.abs(a.off) * 2 + a.gap - Math.abs(b.off) * 2 - b.gap)[0];
      const flies = !!caught && 'kind' in caught.who && toss(adventure, caught.who, spot, HOOK_IN.swings, HOOK_IN.dizzy * (piece.efficacy ?? 1));
      const turn: Turn = { at: now, dir, dashes: player.dashes, was: BEGINS, who: flies ? caught.who as Imp : null, to: spot, way: dir, damage, power, met: new Set(), element: piece.element };
      turnsIn(adventure).set(player, turn);
      tell(adventure, { t: 'hook', by: player.id, dir: round(dir), ms: HOOK_IN.swings, ends: now + HOOK_IN.swings, who: turn.who?.id ?? null, x: round(spot.x), z: round(spot.z), off: round(caught?.off ?? 0), gap: round(caught?.gap ?? HOOK_IN.ahead), element: piece.element });
      if (!caught) return;
      // Whoever is too big or too well dug in stays, and takes all of it at once.
      const did = round(damage * (HOOK_IN.catches + (flies ? 0 : HOOK_IN.lands)));
      wield(adventure, player, caught.who, dir, { damage: did, stagger, push: 0, still: true });
      for (const heard of STRUCK) heard(adventure, { player, who: caught.who, damage: did, dir, move: 0 });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { nightglass_halberd: hook });

/** The turn is over, and the one on the hook comes down. */
function lands(adventure: Adventure, player: Player, { who, to, dir, damage, element }: Turn) {
  const did = round(damage * HOOK_IN.lands);
  if (who && who.state !== 'dead' && adventure.players.has(player.id)) {
    wield(adventure, player, who, dir, { damage: did, stagger: 0, push: 0, still: true });
    for (const heard of STRUCK) heard(adventure, { player, who, damage: did, dir, move: LAST });
  }
  tell(adventure, { t: 'land', by: player.id, x: round(to.x), z: round(to.z), dir: round(dir), held: !!who, element });
  for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: LAST });
}

export const halberd: Feature = {
  gear: true,
  left(adventure, player) { turnsIn(adventure).delete(player); },
  step(adventure) {
    for (const [player, turn] of turnsIn(adventure)) {
      const { at, dir, was, who, to, met, power } = turn, ms = adventure.now - at, is = hookWay(ms), { damage, stagger, push, reach } = WEAPONS.nightglass_halberd.special, { most } = WEAPONS.nightglass_halberd;
      // Whoever is on the hook lands where they were going in any case.
      if (isDown(adventure, player) || player.dashes !== turn.dashes || weaponOf(wornBy(adventure, player)) !== 'nightglass_halberd') { turnsIn(adventure).delete(player); continue; }
      const all = cleave(adventure, player, reach, (other, way) => {
        if (other === who || met.has(other) || met.size >= most || !passes(way - dir, was, is)) return null;
        met.add(other);
        const pulls = 'kind' in other ? pullOf(player, dir, Math.hypot(to.x - player.x, to.z - player.z), other, comesAlong(other)) : null;
        return { damage: damage * power, stagger, push, ...(pulls && { pulls }) };
      });
      for (const struck of all) for (const heard of STRUCK) heard(adventure, { ...struck, move: 0 });
      turn.was = is;
      if (ms >= HOOK_IN.swings) { turnsIn(adventure).delete(player); lands(adventure, player, turn); }
    }
  },
};

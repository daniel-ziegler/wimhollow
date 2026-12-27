// The off-hands for doing damage. They work with any main hand. Their recipes are in gear-items.ts.
// Nothing here can run away: what an off-hand does is no blow of the main hand, so it never sets off another, and a swing counts once however many it hits.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type SlotBuild } from './build';
import { borrow } from './buckle';
import { alongLine, enemiesNear, foesIn, harm, impsIn, STRUCK, type Foe } from './combat';
import { add } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { kindOf } from './kinds';

/** Distances in tiles, times in milliseconds. refill: how much damage of the main hand brings one back. fast: in tiles a second. */
export const KNIVES = { most: 4, damage: 8, reach: 7, wide: 0.35, refill: 25, fast: 18, wait: 300 } as const;

export type Enemy = Imp | Foe;
export type OffhandNews =
  | { t: 'knife'; by: number; dir: number; far: number; ms: number }
  /** They fly back from the enemy at this place. */
  | { t: 'back'; by: number; x: number; z: number; count: number }
  /** Only for whoever has them. */
  | { t: 'knives'; left: number };

interface State {
  /** By the key of each person, so that nobody gets new ones by leaving and coming back. */
  knives: Map<string, { left: number; filled: number }>;
  /** When each person's last swing that counted was. */
  swings: Map<Player, number>;
  /** Knives on their way. */
  later: { at: number; run: () => void }[];
}
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { knives: new Map(), swings: new Map(), later: [] }).get(adventure)!;
const tell = (adventure: Adventure, news: OffhandNews, to?: Player) => adventure.news('offhands', news as unknown as Note, to);
export const tenth = (n: number) => Math.round(n * 10) / 10;
export const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
export const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
/** How much stronger its own damage is. A Twin Cherry makes it half as strong again, as with a main hand. */
export const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);

/** Harm by an off-hand, with what its pendant does on top. */
export function deal(adventure: Adventure, player: Player, who: Enemy, damage: number, piece: SlotBuild) {
  if (!alive(adventure, who)) return;
  harm(adventure, player, who, tenth(damage), piece);
  if (piece.element && (piece.element === 'life' || alive(adventure, who))) add(adventure, player, piece.element, [who], damage);
}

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
    if (first) stateOf(adventure).later.push({ at: adventure.now + ms, run: () => deal(adventure, player, first.who, KNIVES.damage * might(adventure, player, piece), piece) });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
STRUCK.push((adventure, { player, who, damage }) => {
  if (buildOf(adventure, player).slots.offhand?.item !== 'silver_knives') return;
  // Only the first enemy that a swing hits counts, or one sweep through a crowd would bring all of them back.
  const { swings } = stateOf(adventure), mine = knivesOf(adventure, player);
  if (swings.get(player) === adventure.now || mine.left >= KNIVES.most) return;
  swings.set(player, adventure.now);
  mine.filled += damage;
  const count = Math.min(KNIVES.most - mine.left, Math.floor(mine.filled / KNIVES.refill));
  if (!count) return;
  mine.left += count;
  mine.filled = mine.left >= KNIVES.most ? 0 : mine.filled - count * KNIVES.refill;
  tell(adventure, { t: 'back', by: player.id, x: round(who.x), z: round(who.z), count });
  tell(adventure, { t: 'knives', left: mine.left }, player);
});

Object.assign(ABILITIES, { silver_knives: fling });

export const offhands: Feature = {
  gear: true,
  joined(adventure, player) { tell(adventure, { t: 'knives', left: knivesOf(adventure, player).left }, player); },
  left(adventure, player) { stateOf(adventure).swings.delete(player); },
  step(adventure) {
    const state = stateOf(adventure), due = state.later.filter(o => o.at <= adventure.now);
    state.later = state.later.filter(o => o.at > adventure.now);
    for (const o of due) o.run();
  },
};

// The off-hands for doing damage. They work with any main hand. Their recipes are in gear-items.ts.
// Nothing here can run away: what an off-hand does is no blow of the main hand, so it never sets off another, and a swing counts once however many it hits.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type SlotBuild } from './build';
import { borrow, LENDS } from './buckle';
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

/** How much damage brings one back. Speed makes it less, because they have no wait worth making shorter. */
export const refillOf = ({ quicker }: { quicker: number }) => Math.round(KNIVES.refill / quicker * 10) / 10;

// ---- Silver Throwing Knives: quick to throw, and the main hand's hits bring them back ----

const knivesOf = (adventure: Adventure, player: Player) => { const { knives } = stateOf(adventure), key = adventure.key(player); return knives.get(key) ?? knives.set(key, { left: KNIVES.most, filled: 0 }).get(key)!; };
function toss(adventure: Adventure, player: Player, piece: SlotBuild, dir: number) {
  const reach = KNIVES.reach * piece.bigger;
  let long = 0;
  while (long < reach && !adventure.land.stopsShot(player.x + Math.sin(dir) * (long + 0.2), player.z + Math.cos(dir) * (long + 0.2), 0.05)) long += 0.2;
  const first = enemiesNear(adventure, player, reach + 1.5).map(who => ({ who, ...alongLine(who.x - player.x, who.z - player.z, dir) })).filter(o => o.on > 0 && o.on - wideOf(o.who) <= long && o.off <= KNIVES.wide + wideOf(o.who)).sort((a, b) => a.on - b.on)[0];
  const far = first ? Math.max(0.3, first.on - wideOf(first.who) * 0.5) : long, ms = far / KNIVES.fast * 1000;
  tell(adventure, { t: 'knife', by: player.id, dir: round(dir), far: round(far), ms: Math.round(ms) });
  if (first) stateOf(adventure).later.push({ at: adventure.now + ms, run: () => deal(adventure, player, first.who, KNIVES.damage * might(adventure, player, piece), piece) });
}
/** Some of them fly back from this place. */
function comeBack(adventure: Adventure, player: Player, count: number, { x, z }: { x: number; z: number }) {
  const mine = knivesOf(adventure, player), back = Math.min(count, KNIVES.most - mine.left);
  if (!back) return;
  mine.left += back;
  tell(adventure, { t: 'back', by: player.id, x: round(x), z: round(z), count: back });
  tell(adventure, { t: 'knives', left: mine.left }, player);
}
/** What makes other pieces ready sooner brings back one of these. */
export function knifeBack(adventure: Adventure, player: Player) { comeBack(adventure, player, 1, enemiesNear(adventure, player, KNIVES.reach)[0] ?? player); }
const fling: Ability = {
  wait: KNIVES.wait,
  use(adventure, player, { dir }, piece) {
    const mine = knivesOf(adventure, player);
    if (!mine.left) return false;
    mine.left--;
    toss(adventure, player, piece, dir);
    tell(adventure, { t: 'knives', left: mine.left }, player);
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
STRUCK.push((adventure, { player, who, damage }) => {
  const piece = buildOf(adventure, player).slots.offhand;
  if (piece?.item !== 'silver_knives') return;
  // Only the first enemy that a swing hits counts, or one sweep through a crowd would bring all of them back.
  const { swings } = stateOf(adventure), mine = knivesOf(adventure, player);
  if (swings.get(player) === adventure.now || mine.left >= KNIVES.most) return;
  swings.set(player, adventure.now);
  mine.filled += damage;
  const each = refillOf(piece), count = Math.floor(mine.filled / each);
  if (!count) return;
  mine.filled -= count * each;
  comeBack(adventure, player, count, who);
  if (mine.left >= KNIVES.most) mine.filled = 0;
});

Object.assign(ABILITIES, { silver_knives: fling });
// One for nothing.
LENDS.silver_knives = (adventure, player, piece, dir) => toss(adventure, player, piece, dir);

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

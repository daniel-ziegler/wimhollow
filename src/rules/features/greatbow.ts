// The Emberwood Greatbow, for lining enemies up: every arrow goes through everybody, to just before the edge of the picture, and hits harder with each one it has gone through. Trees and rocks don't stop it, only walls, shut doors and cliffs.
// Its right click looses a straight arrow, and a moment later roots shoot up along its way, drag everyone beside it onto that line, and hold their feet for a second, for the arrows after it. Large ones stay where they are and are held there, and bosses are only hurt.
// Its arrows are in bow.ts, and what each of its shots does is in WEAPONS (combat.ts).
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { round } from '../numbers';
import { ABILITIES, type Ability } from './abilities';
import { aimedBy, aimsAnew, besideWay, drag, loose, might, type Arrow, type Enemy } from './bow';
import { isDown, root, rootedFor, special, WEAPONS } from './combat';
import type { Feature } from './feature';
import { DRAG } from './imps';
import { isLarge } from './kinds';

/** wide: how far to each side of the arrow's way the roots reach, in tiles. after: how long after the arrow leaves they get hold of everyone, and drags: how much later they pull, in milliseconds. holds: how long they hold on to whoever they have, in milliseconds. */
export const ROOTS = { wide: 3, after: 260, drags: 100, holds: 1000 };
/** way: an arrow left whose roots come in so many milliseconds. grabs: they have these, by their numbers. pulls: whether they drag it along first. until: when they let go of it, by the server's clock. */
export type GreatbowNews =
  | { t: 'way'; id: number; by: number; x: number; z: number; dir: number; far: number; wide: number; comes: number }
  | { t: 'grabs'; id: number; imps: readonly (readonly [id: number, pulls: 0 | 1, until: number])[]; drags: number };

interface Way { arrow: Arrow; from: { x: number; z: number; dir: number; far: number }; wide: number; at: number; /** Whom they have, once they do. */ has: { who: Enemy; /** It comes along, and isn't on the way already. */ pulls: boolean; until: number }[] | null }
const states = new WeakMap<Adventure, Way[]>(), tell = (adventure: Adventure, news: GreatbowNews) => adventure.news('greatbow', news as unknown as Note);

const draws: Ability = {
  wait: 6000,
  use(adventure, player, { dir }, piece) {
    const { damage, stagger } = WEAPONS.emberwood_greatbow.special, { reach, moves: { length } } = WEAPONS.emberwood_greatbow;
    if (!special(adventure, player, dir, () => {
      const way = aimedBy(adventure, player) ?? dir, [arrow] = loose(adventure, player, [way], { damage: damage * might(adventure, player, piece), again: 1, reach: reach * piece.bigger, move: length - 1, kind: 'ray', element: piece.element, through: 99, heavy: true, stagger, right: true, great: true });
      const from = { x: arrow!.x, z: arrow!.z, dir: way, far: arrow!.left }, wide = ROOTS.wide * piece.bigger;
      states.set(adventure, [...states.get(adventure) ?? [], { arrow: arrow!, from, wide, at: adventure.now + ROOTS.after, has: null }]);
      tell(adventure, { t: 'way', id: arrow!.id, by: player.id, x: round(from.x), z: round(from.z), dir: round(way), far: round(from.far), wide: round(wide), comes: ROOTS.after });
    })) return false;
    aimsAnew(adventure, player);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { emberwood_greatbow: draws });

export const greatbow: Feature = {
  gear: true,
  left(adventure, player) { states.set(adventure, (states.get(adventure) ?? []).filter(w => w.arrow.by !== player)); },
  step(adventure) {
    const ways = states.get(adventure), { now } = adventure; if (!ways?.length) return;
    states.set(adventure, ways.filter(w => !(w.has && now >= w.at) && !isDown(adventure, w.arrow.by)));
    for (const w of ways) {
      if (now < w.at || isDown(adventure, w.arrow.by)) continue;
      const { x, z, dir } = w.from, { id } = w.arrow;
      if (!w.has) {
        w.has = besideWay(adventure, w.from, w.wide).map(who => { const pulls = !w.arrow.hit.has(who) && !('kind' in who && isLarge(who)); return { who, pulls, until: 'kind' in who ? Math.round(now + ROOTS.drags + DRAG.ms + rootedFor(who, ROOTS.holds)) : 0 }; });
        w.at = now + ROOTS.drags;
        tell(adventure, { t: 'grabs', id, imps: w.has.flatMap(({ who, pulls, until }) => ('kind' in who ? [[who.id, pulls ? 1 : 0, until] as const] : [])), drags: ROOTS.drags });
        continue;
      }
      for (const { who, pulls, until } of w.has) {
        const off = (who.x - x) * Math.cos(dir) - (who.z - z) * Math.sin(dir);
        drag(adventure, w.arrow, who, { way: dir - Math.sign(off) * Math.PI / 2, tiles: pulls ? Math.abs(off) : 0 });
        if ('kind' in who) { const after = pulls ? DRAG.ms : 0; root(adventure, who, after, until - now - after); }
      }
    }
  },
};

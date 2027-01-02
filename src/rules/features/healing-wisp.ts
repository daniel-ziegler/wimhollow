// The Healing Wisp, on trial with the rule that patches help all they touch (rules/patch-touch.ts): a small light that flies to whoever near you needs it most, you included, and heals them bit by bit. A new one on the same person only keeps it going, so more of them help more people and not one.
import type { Adventure } from '../adventure';
import { WISP } from '../patch-touch';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { heal } from './healing';

/** by, to: who sends it, and to whom. ms: how long it stays there. */
export interface WispNews { by: number; to: number; ms: number; /** Only flies over and is gone. */ bead?: true }
/** Called each time one heals. much: what they really got. first: the first time of this wisp. */
export const TICKED: ((adventure: Adventure, by: Player, to: Player, much: number, first: boolean) => void)[] = [];
export const sendBead = (adventure: Adventure, from: Player, to: Player) => adventure.news('healingWisp', { by: from.id, to: to.id, ms: WISP.flies, bead: true } satisfies WispNews);
interface On { by: Player; left: number; next: number; much: number }
const all = new WeakMap<Adventure, Map<Player, On>>();
const of = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;
export function sendWisp(adventure: Adventure, by: Player, to: Player, much: number) {
  const wisps = of(adventure), had = wisps.get(to);
  wisps.set(to, { by, left: WISP.times, next: had ? Math.min(had.next, adventure.now + WISP.every) : adventure.now + WISP.flies, much: Math.max(much, had?.much ?? 0) });
  adventure.news('healingWisp', { by: by.id, to: to.id, ms: WISP.flies + WISP.times * WISP.every } satisfies WispNews);
}
export const healingWisp: Feature = {
  gear: true,
  left(adventure, player) { const wisps = of(adventure); wisps.delete(player); for (const [to, w] of wisps) if (w.by === player) wisps.delete(to); },
  step(adventure) {
    const wisps = of(adventure);
    for (const [to, w] of wisps) {
      if (isDown(adventure, to)) { wisps.delete(to); continue; }
      if (adventure.now < w.next) continue;
      w.next += WISP.every;
      const got = heal(adventure, w.by, to, WISP.heals * w.much, 'balm', null);
      for (const heard of TICKED) heard(adventure, w.by, to, got, w.left === WISP.times);
      if (--w.left <= 0) wisps.delete(to);
    }
  },
};

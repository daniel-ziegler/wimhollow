// The Healing Wisp, on trial with the rule that patches help all they touch (rules/patch-touch.ts): a small light that flies to whoever near you needs it most, you included, and heals them bit by bit. A new one on the same person only keeps it going, so more of them help more people and not one.
import type { Adventure } from '../adventure';
import { round } from '../numbers';
import { WISP } from '../patch-touch';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { heal } from './healing';

/** by, to: who sends it, and to whom. ms: how long it stays there. */
export interface WispNews { by: number; to: number; ms: number; /** A smaller, fainter one that jumped on from another. It leaves from whoever `by` is. */ small?: true }
/** What else this file draws. cuts: a hit jumped from here to there. candles: how long each candle on somebody still burns, in milliseconds. */
export type MoreNews = { cuts: number; x: number; z: number; tx: number; tz: number } | { candles: number; left: number[] };
/** Called each time one heals. much: what they really got. first: the first time of this wisp. */
export const TICKED: ((adventure: Adventure, by: Player, to: Player, much: number, first: boolean) => void)[] = [];
export const wispOn = (adventure: Adventure, from: Player, to: Player) => adventure.news('healingWisp', { by: from.id, to: to.id, ms: WISP.every + 300, small: true } satisfies WispNews);
export const tellJump = (adventure: Adventure, by: Player, from: { x: number; z: number }, to: { x: number; z: number }) => adventure.news('healingWisp', { cuts: by.id, x: round(from.x), z: round(from.z), tx: round(to.x), tz: round(to.z) } satisfies MoreNews);
export const showCandles = (adventure: Adventure, who: Player, left: number[]) => adventure.news('healingWisp', { candles: who.id, left: left.map(Math.round) } satisfies MoreNews);
/** What jumps on by a Honey Drop comes a moment after the blow, as the blow itself still has to land on their screen. */
const due = new WeakMap<Adventure, { at: number; by: Player; act: () => void }[]>();
export const soonAfter = (adventure: Adventure, by: Player, ms: number, act: () => void) => { (due.get(adventure) ?? due.set(adventure, []).get(adventure)!).push({ at: adventure.now + ms, by, act }); };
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
  left(adventure, player) { due.set(adventure, (due.get(adventure) ?? []).filter(d => d.by !== player)); const wisps = of(adventure); wisps.delete(player); for (const [to, w] of wisps) if (w.by === player) wisps.delete(to); },
  step(adventure) {
    const ripe = due.get(adventure)?.filter(d => adventure.now >= d.at) ?? [];
    if (ripe.length) { due.set(adventure, due.get(adventure)!.filter(d => !ripe.includes(d))); for (const { act } of ripe) act(); }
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

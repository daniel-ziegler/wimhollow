// What shows that you were hit yourself, and nobody else: your figure lights up and turns red, the ring at your feet with it, and the edge of the screen is red on the side that the blow came from (ui/features/own-edge.ts).
// All of it goes by the share of your health that was lost, so a scratch stays a scratch. The whole screen turns a little red with it. `&hurts=before` shows it as it was, `&hurts=edge` without that red screen, and so does the switch at /?test=own-hit.
import { clamp } from '../rules/numbers';

/** quiet: how much of everything else is still heard for a moment, so that the blow on you stands out without being louder. */
export const OWN_HIT = { on: true, /** The whole screen turns a little red too. */ tint: true, quiet: 0.35, color: 0xf2452f };
/** A blow this soon after the last one, in milliseconds, goes on with what shows already and doesn't light up again: more than three flashes a second can harm people. */
const SOON = 450;
export interface OwnHurt { at: number; dir: number; /** How hard it was for you, from 0 to 1. */ much: number; /** The share of your full health that it really took, from 0 to 1. */ share: number; /** It came right after another one. */ again: boolean; /** It came from all around, like a cloud. */ around: boolean }

/** How hard it feels to lose this share of your health, from 0 to 1. A twentieth is about 0.3, and a third or more is everything. */
export const hardOf = (share: number): number => clamp(0.17 + share * 2.5);
/** How red the whole screen turns when this share of your full health is gone: next to nothing below a tenth, clear from two fifths on, and never so much that the red warnings of enemies are hard to see. */
const TINTS = [[0, 0], [0.1, 0.03], [0.25, 0.08], [0.4, 0.17], [0.5, 0.25], [0.8, 0.34]] as const;
export function tintOf(share: number): number {
  const i = TINTS.findIndex(([at]) => share < at); if (i === 0) return 0; if (i < 0) return TINTS.at(-1)![1];
  const [from, low] = TINTS[i - 1]!, [to, high] = TINTS[i]!;
  return low + (high - low) * (share - from) / (to - from);
}
export const isAgain = (last: { at: number } | undefined, now: number): boolean => !!last && now - last.at < SOON;

/** How strongly your figure is lit, and how red that light is, this long after a blow: bright for three pictures, then red and gone. */
export function litBy({ much, again }: Pick<OwnHurt, 'much' | 'again'>, since: number): { lit: number; red: number } {
  const lasts = 260 + 220 * much, left = clamp(1 - since / lasts);
  return { lit: (again ? 0.55 : 0.95) * left ** 0.7, red: again ? 1 : clamp((since - 50) / 60) };
}
/** How red the ring at your feet is. It lasts a little longer. */
export const ringBy = ({ much }: Pick<OwnHurt, 'much'>, since: number): number => clamp(1.5 - 1.5 * since / (420 + 320 * much));

/** From the address, by main.ts. */
export const ownHitOf = (query: URLSearchParams) => { if (query.has('hurts')) { OWN_HIT.on = query.get('hurts') !== 'before'; OWN_HIT.tint = query.get('hurts') !== 'edge'; } };

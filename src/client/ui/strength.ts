// How strong a whole patchwork is, in three numbers, so that people see at once whether a move was worth it: what the main hand does to one enemy in a second, how much its owner can take, and what it heals in a second.
// An estimate for somebody who keeps hitting one enemy. `npm run balance:strength` compares it with real fights. Right clicks, pendants and chains aren't in it, because those go by how somebody plays.
import { mixed, rulesFor } from '../../rules/elementals';
import { buildFrom, type Build } from '../../rules/features/build';
import { SHELTER } from '../../rules/features/combat';
import { KEEN } from '../../rules/features/keen';
import { givenBy, lessBy } from '../../rules/features/shield';
import type { Element } from '../../rules/patchwork';
import { wornOn, type Board } from '../../rules/patchwork';
import { numbersOf } from './numbers';

export interface Strength { damage: number; takes: number; heals: number }
/** How full of Shadow an enemy is on average, because it fades between hits. */
const SHADED = 0.95;
const sum = (all: readonly number[] = []) => all.reduce((a, b) => a + b, 0);
function strengthOf({ slots, health, guards, bends }: Build, worn: ReturnType<typeof wornOn>): Strength {
  const gives = givenBy(worn), takes = (100 + health + gives.health) / (1 - Math.min(SHELTER.most, guards)) / (1 - lessBy(gives.armor)), piece = slots.weapon;
  if (!piece) return { damage: 0, takes, heals: 0 };
  const { deals, heals: each, time = 1000 } = numbersOf(piece), { crits = 0, finishes = 0, steals = 0, elements, embers = [], simmers = 0 } = piece, each_ = 1000 / time;
  const hits = sum(deals) * each_ * (1 + simmers) * (1 + Math.min(KEEN.most, crits) * KEEN.crit + finishes * KEEN.low), has = (e: Element) => elements.includes(e) || embers.includes(e), winds = has('wind') ? rulesFor('wind', bends) : null;
  let damage = hits, heals = sum(each) * each_ + hits * steals;
  // Those of a lesser patch are on the Finisher alone, see embers.ts.
  const last = deals?.length ? deals.at(-1)! / sum(deals) : 1;
  for (const [element, share] of [...elements.map(e => [e, 1] as const), ...embers.filter(e => !elements.includes(e)).map(e => [e, last] as const)]) {
    const { hold, most } = rulesFor(element, bends), { burns, bursts, heals: mends, shines, marks } = hold, on = hits * (1 + share) / 2;
    // Stacks stay on between two Finishers, so the other hits get something out of them too. Measured: about half of it.
    if (burns) damage += burns.rate * most * (1 + (winds ? 1.2 * mixed(most, winds.most) * winds.mixes : 0));
    if (bursts) damage += on * bursts.part * most;
    if (shines) damage += hits * shines.part * most;
    if (marks) damage += hits * (marks.part * most * SHADED + marks.copies);
    if (mends) heals += on * mends.part * most;
  }
  return { damage, takes, heals };
}
export const strengthFrom = (board: Board): Strength => { const worn = wornOn(board); return strengthOf(buildFrom(board, worn), worn); };

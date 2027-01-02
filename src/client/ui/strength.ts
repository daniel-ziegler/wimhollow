// How strong a whole patchwork is, in three numbers, so that people see at once whether a move was worth it: what the main hand does to one enemy in a second, how much its owner can take, and what it heals in a second.
// An estimate for somebody who keeps hitting one enemy. `npm run balance:strength` compares it with real fights. Right clicks, pendants and chains aren't in it, because those go by how somebody plays.
import { mixed, rulesFor } from '../../rules/elementals';
import { buildFrom, type Build } from '../../rules/features/build';
import { SHELTER } from '../../rules/features/combat';
import { KEEN } from '../../rules/features/keen';
import { givenBy, lessBy } from '../../rules/features/shield';
import type { Element } from '../../rules/patchwork';
import { CHAIN, levelPower, wornOn, type Board } from '../../rules/patchwork';
import { TOUCH, WISP } from '../../rules/patch-touch';
import { COSTS, ENERGIES, RELEASES, SPIRIT } from '../../rules/spirit';
import { energyIn, itemInfo } from '../../rules/items';
import { chainEffects } from './effects';
import { lentHits, MOMENT } from '../../rules/features/between';
import { BALM } from '../../rules/features/healing';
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
/** How long a dash keeps somebody from hitting, in seconds. */
const DASHING = 0.4;
/** On trial with the rule that patches help all they touch (rules/patch-touch.ts): the same with dashes, Shift and everything that those and Finishers set off, because patches there are for boots and pendants too. Whoever gets more from dashing all the time does that, and others dash now and then. `npm run balance:touch` with CHECK=1 compares it with fights. */
function played(build: Build, still: Strength): Strength {
  const { slots, chains, moments, tends } = build, weapon = slots.weapon;
  if (!weapon) return still;
  const { deals, time = 1000 } = numbersOf(weapon), combos = 1000 / time, kind = slots.pendant && energyIn(slots.pendant.item), lively = slots.pendant?.quicker ?? 1, boots = slots.boots, back = boots ? (itemInfo(boots.item).dash?.recharge ?? 4000) / 1000 / boots.quicker : Infinity;
  const shifts = kind && SPIRIT.on ? 1 / Math.max(RELEASES[kind].wait / 1000, RELEASES[kind].costs / (ENERGIES[kind].fights * lively)) : 0, energy = kind ? ENERGIES[kind].fights * lively - shifts * RELEASES[kind].costs : 0;
  const ways = [back + 0.2, Math.max(4, back)].map((every): Strength => {
    const dashes = boots ? 1 / every : 0, hitting = 1 - dashes * DASHING, often = { weapon: combos * hitting, boots: dashes, pendant: shifts } as Partial<Record<string, number>>;
    // What dashes and Shift give the next hits. Two at once for the same hits don't add up.
    const lent = combos * hitting * (deals?.length ?? 1) / lentHits(weapon.item);
    let stronger = 0, mends = 0;
    for (const back of ['boots', 'pendant']) for (const gives of ['stronger', 'mends'] as const) {
      const much = moments.filter(m => m.back === back && m.gives === gives).reduce((n, m) => n + m.much, 0);
      if (gives === 'stronger') stronger += (MOMENT.stronger - 1) * much * Math.min(1, (often[back] ?? 0) / lent); else mends += BALM.heals * much * (often[back] ?? 0);
    }
    if (kind === 'blue') stronger += shifts * (RELEASES.blue.stronger - 1) / (combos * hitting);
    let deal = 0, heal = 0, price = 0, wisps = 0;
    const starts = (l: Build['chains'][number]) => (l.back ? often[l.back] ?? 0 : l.starts === 'hits' ? combos * hitting * (deals?.length ?? 1) / CHAIN.hits : l.starts ? 0.3 : 0);
    const once = new Map<string, Set<number>>();
    for (const first of chains) {
      const rate = starts(first), by = first.back ?? first.starts ?? '', met = once.get(by) ?? once.set(by, new Set()).get(by)!;
      for (let now = rate ? [first.from] : []; now.length;) now = now.flatMap(id => {
        const link = chains.find(l => l.from === id);
        if (!link || met.has(id)) return [];
        met.add(id);
        for (const { does } of chainEffects(link, link.much * levelPower(link.might))) if (does.k === 'damage') deal += (does.much ?? 0) * rate; else if (TOUCH.on && link.spell === 'heals') { if (does.k === 'heal') wisps += rate; } else if (does.k === 'heal') heal += (does.much ?? 0) * rate;
        if (link.does && link.does in COSTS) price += COSTS[link.does as keyof typeof COSTS] * rate;
        return [...link.next];
      });
    }
    // A second wisp on the same person only keeps the first one going.
    heal += WISP.heals * 1000 / WISP.every * Math.min(1, wisps * WISP.times * WISP.every / 1000) * (1 + (tends.wisp.jumps ?? 0));
    const paid = price && !TOUCH.on ? Math.min(1, energy / price) : 1;
    return { damage: still.damage * hitting * (1 + stronger) + deal * paid, takes: still.takes, heals: still.heals * hitting * (1 + stronger) * (1 + (tends.weapon.jumps ?? 0)) + heal * paid + mends };
  });
  return ways.reduce((a, b) => (b.damage + b.heals > a.damage + a.heals ? b : a));
}
export const strengthFrom = (board: Board): Strength => { const worn = wornOn(board); const build = buildFrom(board, worn), still = strengthOf(build, worn); return TOUCH.on ? played(build, still) : still; };

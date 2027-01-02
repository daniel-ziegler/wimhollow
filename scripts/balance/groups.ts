// "npm run balance:groups -- 6": camps of each area level against one, three and four people with the gear they have by then, as camps are and with what could make them last for a group (WAYS).
// Levels are those of the areas (rules/hard-places.ts). Compare how long it takes and how much health it costs each person with what somebody alone gets.
import '../../src/rules/features/combat';
import { LASTING, lastsAt } from '../../src/rules/features/kinds/lasting';
import { CAMPS, campSize, crewFor, evenOut } from '../../src/rules/features/camps';
import { IMP_KIND_IDS, type ImpKind } from '../../src/rules/features/kinds';
import { dangerAt, ranksAt, SPREAD } from '../../src/rules/features/tier-spread';
import { TIER_IDS } from '../../src/rules/features/kinds/ranks';
import { MOST_FOR } from '../../src/rules/features/kinds/for-few';
import { fight, GEAR, mean, random } from './camp-fight';

// LASTS=off fights them without the health of kinds/lasting.ts, to compare.
const lasting = process.env.LASTS !== 'off';
const [, , times = '6', skill = '0.6'] = process.argv;
/** What a camp could do for more people: so many more enemies for each further person, and everyone in it so many steps higher on the ladder with a whole group. health: so much more of it for each further person, as bosses have. */
const ALL: [name: string, more: number, up: number, health?: number][] = [['as it is', 0, 0], ['1 more each', 1, 0], ['+40% health each', 0, 0, 0.4], ['+60% health each', 0, 0, 0.6], ['+80% health each', 0, 0, 0.8]];
const WAYS = process.env.PLAIN ? ALL.slice(0, 1) : ALL;
const KINDS: readonly ImpKind[] = ['imp', 'cub', 'thistlurk', 'hive', 'totter', 'whirl'];
const STEPS: [level: number, gear: string][] = ([[1, 'starter'], [3, 'level 4'], [5, 'level 7'], [7, 'level 10']] as [number, string][]).filter(([level]) => !process.env.ONLY || process.env.ONLY.includes(`${level}`));
// EACH=1: one Veteran of each kind at a time, to see which of them last long already.
if (process.env.EACH) for (const [level, gear] of STEPS.slice(1)) for (const kind of IMP_KIND_IDS) {
  const { pieces, late } = GEAR[gear]!, danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late), lasts = lasting ? lastsAt(kind, danger, 2) : 1;
  const row = [1, 4].map(people => { const all = Array.from({ length: +times }, (_, n) => fight([{ kind, rank: 2, lasts }], people, pieces, n + 1, +skill)); return `${people}: ${mean(all.map(r => r.seconds)).toFixed(1).padStart(5)} s ${(mean(all.map(r => r.hurt)) * 100).toFixed(0).padStart(3)}%`; });
  console.log(`level ${level} ${kind.padEnd(10)} ${row.join('   ')}   x${lasts}`);
} else for (const [level, gear] of STEPS) {
  const { pieces, late } = GEAR[gear]!, danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late);
  for (const [people, [name, extra, up, health = 0]] of [[1, WAYS[0]!], [2, WAYS[0]!], ...[3, 4].flatMap(p => WAYS.map(w => [p, w] as const))] as [number, (typeof WAYS)[number]][]) {
    const met: number[] = [], all = KINDS.flatMap((kind, k) => Array.from({ length: +times }, (_, n) => {
      // The same camp for everyone, so that only the people and the extra ones differ.
      const luck = random(level * 1009 + k * 97 + n * 31 + 5), crew = crewFor({ kind, inHollow: false }, CAMPS.from, 99, () => luck() * CAMPS.share) ?? [kind], many = campSize(danger, luck), rolled = ranksAt(danger, people === 1 ? Math.min(MOST_FOR.home, many) : many, luck), ranks = people === 1 ? rolled : evenOut(crew[0]!, rolled);
      const add = Math.round(extra * (people - 1)), then = add ? ranksAt(danger, add + 1, luck).slice(1) : [];
      met.push(...ranks);
      return fight([...ranks, ...then].map((rank, i) => ({ kind: crew[i % crew.length]!, rank: rank + up, lasts: (lasting ? lastsAt(crew[i % crew.length]!, danger, rank) : 1) * (1 + health * (people - 1) * (LASTING.share[crew[i % crew.length]!] ?? 1)) })), people, pieces, n + 1, +skill, 'home');
    }));
    const who = new Map<string, number>(); if (people === 1) for (const r of met) who.set(TIER_IDS[Math.min(5, r)]!, (who.get(TIER_IDS[Math.min(5, r)]!) ?? 0) + 1);
    console.log(`level ${level} ${gear.padEnd(8)} ${people} people, ${name.padEnd(18)} ${mean(all.map(r => r.seconds)).toFixed(1).padStart(5)} s   health lost each ${(mean(all.map(r => r.hurt)) * 100).toFixed(0).padStart(4)}%   ${[...who].map(([t, n]) => `${t} ${Math.round(n / met.length * 100)}%`).join(' ')}`);
  }
}

// "npm run balance:powers": the abilities of pendants that are on trial (rules/powers.ts). What each adds to two minutes of fighting, compared with the same people and the same pendant that nobody uses.
// A fast, a slow and a healing weapon, alone and as four of whom one has the ability (or all, with WHO=all), against one enemy and a group, neither of which ever falls. Then fights that end: how much sooner they are over.
// It prints the damage and the health lost by everyone, in percent of what it is without, and how much of the time a Rush lasts.
// POWER=rush,banner chooses, WEAPONS and PEOPLE=1,4 the rest. SET='rush.wait=20000,RUSHING.keeps=0.5' tries other numbers. The first number is how many fights of each.
import { arena, type Fight, type Habit, type Outcome } from './arena';
import type { Row } from '../../src/rules/features/build';
import { usePowers } from '../../src/rules/features/powers';
import type { ItemId } from '../../src/rules/items';
import * as rules from '../../src/rules/powers';
import { useTank } from '../../src/rules/tank-trial';

const { env } = process, list = (name: string, all: string) => (env[name] ?? all).split(','), runs = Number(process.argv[2] ?? 6), who = env.WHO === 'all' ? 'all' as const : 'first' as const;
useTank(); usePowers();
for (const part of (env.SET ?? '').split(',').filter(Boolean)) { const [path, value] = part.split('='), [whose, key] = path!.split('.') as [string, string], of = (rules as unknown as Record<string, Record<string, number>>)[whose] ?? (rules.POWER_INFO as unknown as Record<string, Record<string, number>>)[whose]!; if (!(key in of)) throw new Error(`No ${path}`); of[key] = Number(value); }
const many = (n: number, foe: Fight['foes'][number]): Fight['foes'][number][] => Array.from({ length: n }, () => foe), crowd = [...many(5, ['imp', 'veteran']), ...many(2, ['cub', 'veteran'])];
const FIGHTS: Record<string, (people: number) => Fight> = {
  one: n => ({ foes: [['cub', 'elite']], tough: 1000, team: n }), group: n => ({ foes: crowd, tough: 1000, team: n }),
  'one, ends': n => ({ foes: [['cub', 'elite']], tough: 4 * n, team: n }), 'group, ends': n => ({ foes: crowd, tough: 1.5 * n, team: n }),
};
const rowsOf = (weapon: ItemId): Row[] => [[weapon, 2, 2, weapon === 'bellringer' ? 3 : 0], ['leather_boots', 0, 6, 0], ['blue_pendant', 6, 0, 0]];
const mean = (all: readonly Outcome[], get: (o: Outcome) => number) => all.reduce((a, o) => a + get(o), 0) / all.length;
for (const [name, foe] of Object.entries(FIGHTS)) for (const people of list('PEOPLE', '1,4').map(Number)) for (const weapon of list('WEAPONS', 'moonsliver,bellringer,bloom_staff') as ItemId[]) {
  if (env.ONLY && !env.ONLY.split('|').includes(name)) continue;
  const go = (powers: Habit['powers']) => Array.from({ length: runs }, (_, i) => arena(rowsOf(weapon), foe(people), { right: 'often', dash: 'away', charge: true, powers }, i + 1)), ends = name.endsWith('ends');
  const bare = go('nobody'), much = (all: readonly Outcome[]) => (ends ? 1 / mean(all, o => o.seconds) : mean(all, o => o.dealt)), net = (all: readonly Outcome[]) => mean(all, o => o.each.reduce((a, e) => a + e.lost, 0)) / (ends ? 1 : 2), back = (all: readonly Outcome[]) => mean(all, o => o.each.reduce((a, e) => a + e.healed, 0)) / (ends ? 1 : 2);
  const cells = list('POWER', rules.POWER_IDS.join()).map(power => { rules.POWERS.now = power as rules.Power; const all = go(who); return `${power} ${Math.round((much(all) / much(bare) - 1) * 100)}% (lost ${Math.round((net(all) / Math.max(0.01, net(bare)) - 1) * 100)}%, back ${back(all).toFixed(1)}, ${mean(all, o => o.shifts).toFixed(0)}x${power === 'rush' ? `, on ${Math.round(mean(all, o => o.rushed) * 100)}%` : ''})`; });
  console.log(`${name.padEnd(12)}${people} ${weapon.padEnd(11)} ${ends ? `${mean(bare, o => o.seconds).toFixed(0)} s` : `${(much(bare) / 120).toFixed(1)}/s`}, lost ${net(bare).toFixed(1)} back ${back(bare).toFixed(1)}: ${cells.join(' | ')}`);
}
process.exit(0);

// "npm run balance:mantis": one to four computer players with what people have when they first meet the Seamantis, a Wooden Sword (or HAS=acorn_shield, HAS=bloom_staff) and boots, against her as she is in the game and with her large attacks (LARGE in seamantis.ts).
// They leave a red mark by the shortest way, however it is shaped. "-- 40 0.35" does 40 fights each, with players who see 35% of what comes. SET=burst.times=3,large.every=2 tries other numbers.
import { BURST, HEM, LARGE, WEAVE } from '../../src/rules/features/bosses/seamantis';
import { fight, type Pieces } from './fight';
import { SPIRIT } from '../../src/rules/spirit';

// As in the game, where a shield is a weapon. Without it, whoever has one fights with bare fists.
SPIRIT.on = true;
const [, , times = '40', ...skills] = process.argv, GEAR: Pieces = [[process.env.HAS ?? 'thorn_sword', 2, 1, 3], ['leather_boots', 0, 0, 1]];
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length, middle = (all: number[], at: number) => [...all].sort((a, b) => a - b)[Math.floor((all.length - 1) * at)]!;
LARGE.first = true;
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [whose, key, value] = part.split(/[.=]/, 3) as [string, string, string]; Object.assign({ large: LARGE, burst: BURST, hem: HEM, weave: WEAVE }[whose]!, { [key]: Number(part.split('=')[1] ?? value) }); }
for (const skill of skills.length ? skills : ['0.35', '0.6']) for (const count of [1, 2, 3, 4]) for (const on of [false, true]) {
  LARGE.on = on;
  const runs = Array.from({ length: Number(times) }, (_, i) => fight(Array(count).fill(GEAR), { boss: 'seamantis', seed: i + 1, skill: Number(skill), sidesteps: true })), large = (r: (typeof runs)[number]) => (r.acts.burst ?? 0) + (r.acts.hem ?? 0) + (r.acts.weave ?? 0);
  console.log(`sees ${skill}  ${count} ${count > 1 ? 'players' : 'player '}  ${on ? 'large ' : 'as now'}  won ${runs.filter(r => r.won).length}/${runs.length}  ${Math.round(middle(runs.map(r => r.seconds), 0.5))} s (${Math.round(middle(runs.map(r => r.seconds), 0.1))} to ${Math.round(middle(runs.map(r => r.seconds), 0.9))})  falls ${mean(runs.map(r => r.downs)).toFixed(2)} in all, none in ${Math.round(mean(runs.map(r => Number(!r.downs))) * 100)}%  hurt ${Math.round(mean(runs.map(r => mean(r.taken))))} each  large attacks ${mean(runs.map(large)).toFixed(1)}`);
}

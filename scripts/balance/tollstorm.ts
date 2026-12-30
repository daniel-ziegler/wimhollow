// "npm run balance:tollstorm": one to four computer players against the Tollstorm as it is in the game and with its harder fight (FIERCE in bellwether.ts), on the boards people have about when they reach it.
// Whoever falls is gone for 25 seconds, and once everybody is gone the fight is lost, as in the game.
// "-- 40 0.6" does 40 fights each, with players who see 60% of what comes. SET=fierce.pace=1.1,squall.lands=0.9 tries other numbers. ONLY=now or ONLY=new does one of both.
import * as ram from '../../src/rules/features/bosses/bellwether';
import boards from './boards.mjs';
import { fight, type Pieces } from './fight';

const [, , times = '20', ...skills] = process.argv, mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length, { damage7: hits, healer7: heals, alone7: alone } = boards as unknown as Record<string, Pieces>;
const PARTIES: [string, Pieces[]][] = [['1 alone', [alone!]], ['2 swords', [hits!, hits!]], ['sword, staff', [hits!, heals!]], ['2 swords, staff', [hits!, hits!, heals!]], ['3 swords, staff', [hits!, hits!, hits!, heals!]]];
const parts = ram as unknown as Record<string, Record<string, unknown>> & { useFierce?: (on: boolean) => void };
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [name, value] = part.split('='), [whose, key] = name!.split('.'); parts[whose!.toUpperCase()]![key!] = Number(value); }
for (const skill of skills.length ? skills : ['0.6', '0.8']) for (const [name, roles] of PARTIES) for (const on of [false, true]) {
  if ((process.env.ONLY === 'now' && on) || (process.env.ONLY === 'new' && !on) || (on && !parts.useFierce)) continue;
  parts.useFierce?.(on);
  const runs = Array.from({ length: +times }, (_, i) => fight(roles, { boss: 'bellwether', seed: i + 1, skill: +skill, walks: 25, sidesteps: true })), acts = (a: string) => mean(runs.map(r => r.acts[a] ?? 0)).toFixed(1);
  const harm: Record<string, number> = {}; for (const r of runs) for (const [k, b] of Object.entries(r.blame)) harm[k] = (harm[k] ?? 0) + b.hits / runs.length;
  console.log(`sees ${skill}  ${name.padEnd(16)} ${on ? 'new' : 'now'}  won ${String(runs.filter(r => r.won).length).padStart(2)}/${runs.length}  ${String(Math.round(mean(runs.map(r => r.seconds)))).padStart(3)} s  falls ${mean(runs.map(r => r.downs)).toFixed(1)}  hurt ${roles.map((_, k) => Math.round(mean(runs.map(r => r.taken[k]!)))).join('/').padEnd(16)} stuns ${mean(runs.map(r => r.stuns)).toFixed(1)}${on ? `  squall ${acts('squall')} gather ${acts('gather')} jab ${acts('jab')}` : ''}  ${Object.entries(harm).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' ')}`);
}

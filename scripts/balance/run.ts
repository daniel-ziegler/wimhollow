import boards from './boards.mjs';
import { fight, type Pieces } from './fight';

const all = boards as unknown as Record<string, Pieces>, [, , only = '', times = '6', skill = '0.4'] = process.argv;
const PARTIES: Record<string, string[]> = { 'on your own': ['alone'], 'damage alone': ['damage'], 'three damage': ['damage', 'damage', 'damage'], 'tank, healer, damage': ['tank', 'healer', 'damage'], 'tank, two damage': ['tank', 'damage', 'damage'], 'healer, two damage': ['healer', 'damage', 'damage'] };
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length;
for (const level of [1, 4, 7, 10]) for (const [name, roles] of Object.entries(PARTIES)) {
  if (only && !name.includes(only) && only !== String(level)) continue;
  const runs = Array.from({ length: Number(times) }, (_, i) => fight(roles.map(r => all[`${r}${level}`]!), { seed: i + 1, skill: Number(skill) })), row = (get: (r: (typeof runs)[number]) => number[]) => roles.map((_, k) => Math.round(mean(runs.map(r => get(r)[k]!)))).join('/');
  console.log(`level ${String(level).padStart(2)}  ${name.padEnd(22)} won ${runs.filter(r => r.won).length}/${runs.length}  ${String(Math.round(mean(runs.map(r => r.seconds)))).padStart(3)} s  knocked out ${mean(runs.map(r => r.downs)).toFixed(1)}  hurt ${row(r => r.taken).padEnd(12)} healed ${row(r => r.healed).padEnd(12)} aimed at ${row(r => r.aimed).padEnd(9)} blocks ${mean(runs.map(r => r.blocks)).toFixed(1)}  stuns ${mean(runs.map(r => r.stuns)).toFixed(1)}`);
}

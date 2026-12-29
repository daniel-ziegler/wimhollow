import boards from './boards.mjs';
import type { ItemId } from '../../src/rules/items';
import { wornIn } from '../../src/rules/patchwork';
import { fight, type BossName, type Pieces } from './fight';

const all = boards as unknown as Record<string, Pieces>, [, , only = '', times = '4', skill = '0.4'] = process.argv;
const PARTIES: Record<string, string[]> = { 'on your own': ['alone'], 'damage alone': ['damage'], 'three damage': ['damage', 'damage', 'damage'], 'tank, healer, damage': ['tank', 'healer', 'damage'], 'tank, two damage': ['tank', 'damage', 'damage'], 'healer, two damage': ['healer', 'damage', 'damage'], 'four, one of each': ['tank', 'healer', 'damage', 'damage'], 'four damage': ['damage', 'damage', 'damage', 'damage'] };
/** Which bosses people meet at which level. At level 1 nobody has a pendant or a needle yet, so only what they wear. */
const MEETS: [boss: BossName, level: number][] = [['seamantis', 1], ['wartlock', 4], ['bellwether', 7], ['bellwether', 10]];
/** Not attacks. */
const CALM = ['home', 'shell', 'rise', 'wait', 'walk', 'dizzy', 'stunned', 'jammed', 'stuck', 'hop', 'beaten'];
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length;
for (const [boss, level] of MEETS) for (const [name, roles] of Object.entries(PARTIES)) {
  if (process.env.PARTY && !process.env.PARTY.split('|').includes(name)) continue;
  if (only && only !== boss && only !== String(level)) continue;
  const pieces = roles.map(r => all[`${r}${level}`]!.filter(([item]) => level > 1 || (wornIn(item as ItemId) && !/pendant/.test(String(item)))));
  const runs = Array.from({ length: Number(times) }, (_, i) => fight(pieces, { boss, seed: i + 1, skill: Number(skill) })), row = (get: (r: (typeof runs)[number]) => number[]) => roles.map((_, k) => Math.round(mean(runs.map(r => get(r)[k]!)))).join('/');
  const acts = [...new Set(runs.flatMap(r => Object.keys(r.acts)))].filter(a => !CALM.includes(a)).map(a => `${a} ${mean(runs.map(r => r.acts[a] ?? 0)).toFixed(1)}`).join(', ');
  console.log(`${boss.padEnd(10)} level ${String(level).padStart(2)}  ${name.padEnd(20)} won ${runs.filter(r => r.won).length}/${runs.length}  ${String(Math.round(mean(runs.map(r => r.seconds)))).padStart(3)} s  knocked out ${mean(runs.map(r => r.downs)).toFixed(1)}  hurt ${row(r => r.taken).padEnd(12)} healed ${row(r => r.healed).padEnd(9)} aimed at ${row(r => r.aimed).padEnd(9)} blocks ${mean(runs.map(r => r.blocks)).toFixed(1)}  stuns ${mean(runs.map(r => r.stuns)).toFixed(1)}  did ${acts}`);
  if (process.env.BLAME) { const all = new Map<string, { hits: number; downs: number; together: number[] }>(); for (const r of runs) for (const [k, b] of Object.entries(r.blame)) { const to = all.get(k) ?? { hits: 0, downs: 0, together: [] }; to.hits += b.hits; to.downs += b.downs; for (const at of new Set(b.at.map(t => Math.round(t / 100)))) to.together.push(b.at.filter(t => Math.round(t / 100) === at).length); all.set(k, to); } console.log([...all].sort((a, b) => b[1].hits - a[1].hits).map(([k, b]) => `    ${k.padEnd(9)} ${(b.hits / runs.length).toFixed(1).padStart(5)} hits a fight, ${mean(b.together).toFixed(2)} people at once, ${(b.downs / runs.length).toFixed(1)} knocked out`).join('\n')); }
}

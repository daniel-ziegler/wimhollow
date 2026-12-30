// "npm run balance:small-read -- lines.jsonl": how people alone and in smaller groups do against usual homes, by stage, how many they are and how hard enemies are, and who hurts them. See small.ts.
import { readFileSync } from 'node:fs';
import type { SmallLine } from './small';
const lines = process.argv.slice(2).flatMap(f => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l) as SmallLine)), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length), sum = (l: number[]) => l.reduce((a, b) => a + b, 0), pc = (n: number) => `${Math.round(n * 100)}%`.padStart(4);
const TIERS = ['Grunt', 'Scrapper', 'Veteran', 'Elite', 'Master'], tier = (rank: number) => TIERS[rank] ?? 'Champion', group = <T>(l: T[], by: (t: T) => string) => { const m = new Map<string, T[]>(); for (const t of l) m.set(by(t), [...m.get(by(t)) ?? [], t]); return m; };
const report = (l: SmallLine[]) => `${String(l.length).padStart(4)} fights, won ${pc(mean(l.map(x => Number(x.end === 'won'))))}, without a fall ${pc(mean(l.map(x => Number(x.end === 'won' && !sum(x.falls)))))}, each loses ${mean(l.map(x => sum(x.lost) / x.size)).toFixed(2)} lives, ${mean(l.map(x => x.seconds)).toFixed(0)} s`;
for (const [name, all] of group(lines, l => `${l.stage}, ${l.size} together`)) for (const much of [0, 1]) { const mine = all.filter(l => l.much === much); if (mine.length) console.log(`${name.padEnd(20)} ${much ? 'harder' : 'today '} ${report(mine)}`); }
console.log('\nBy the highest rank in the home');
for (const size of [1, 2, 3, 4]) for (const much of [0, 1]) for (let r = 0; r <= 5; r++) { const mine = lines.filter(l => l.size === size && l.much === much && Math.min(5, Math.max(...l.foes.map(f => Number(f.split(' ')[1])))) === r); if (mine.length > 4) console.log(`${size} ${much ? 'harder' : 'today '} ${tier(r).padEnd(9)} ${report(mine)}`); }
console.log('\nBy role, alone');
for (const [name, l] of group(lines.filter(l => l.size === 1), l => `${l.stage} ${l.much ? 'harder' : 'today '} ${l.who[0]!.split('.')[1]}`)) console.log(`${name.padEnd(24)} ${report(l)}`);
console.log('\nWho hurts people alone and in pairs, in lives for each time that one of them is in a fight');
for (const much of [0, 1]) {
  const did = new Map<string, { harm: number; met: number }>();
  for (const l of lines) if (l.much === much && l.size <= 2) { for (const f of l.foes) { const [k, r] = f.split(' '), key = `${k} ${tier(Number(r))}`; (did.get(key) ?? did.set(key, { harm: 0, met: 0 }).get(key)!).met++; } for (const [f, harm] of Object.entries(l.by)) { const [k, r] = f.split(' '), key = r === undefined ? k! : `${k} ${tier(Number(r))}`; (did.get(key) ?? did.set(key, { harm: 0, met: 0 }).get(key)!).harm += harm; } }
  console.log(much ? 'harder' : 'today', [...did].filter(([, d]) => d.met > 5 || !d.met).sort((a, b) => b[1].harm / Math.max(1, b[1].met) - a[1].harm / Math.max(1, a[1].met)).slice(0, 18).map(([k, d]) => `${k} ${d.met ? (d.harm / d.met).toFixed(2) : `all ${d.harm.toFixed(0)}`} (${d.met})`).join(', '));
}
if (lines.some(l => l.trying)) { console.log('\nOn trial'); for (const [name, l] of group(lines, l => `${l.stage} ${l.size} ${l.trying}`)) console.log(`${name.padEnd(24)} ${report(l)}`); }

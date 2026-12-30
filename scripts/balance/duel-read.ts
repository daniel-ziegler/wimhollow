// "npm run balance:duel-read -- lines.jsonl": how each build of duel.ts did against the first one in the same fights.
import { readFileSync } from 'node:fs';
type Told = { end: string; seconds: number; falls: number[]; healed: number; lost: number[]; left: number };
const lines = process.argv.slice(2).flatMap(f => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l) as { tried: string[]; told: Told[] })), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0), close = (t: Told) => (t.end === 'won' ? 1 - Math.min(16, sum(t.falls)) / 16 : -t.left);
console.log(`${lines.length} fights`);
lines[0]?.tried.forEach((key, i) => {
  const mine = lines.map(l => l.told[i]!), less = lines.map(l => close(l.told[i]!) - close(l.told[0]!)), d = mean(less), se = Math.sqrt(mean(less.map(x => (x - d) ** 2)) / lines.length);
  console.log(`${key.padEnd(24)} won ${String(Math.round(mean(mine.map(t => Number(t.end === 'won'))) * 100)).padStart(3)}%, closeness ${mean(mine.map(close)).toFixed(2)} (against the first ${d.toFixed(2)} ± ${(1.96 * se).toFixed(2)}), falls itself ${mean(mine.map(t => t.falls[0]!)).toFixed(2)}, all ${mean(mine.map(t => sum(t.falls))).toFixed(1)}, heals ${(mean(mine.map(t => t.healed / t.seconds)) * 10).toFixed(0)} each 10 s, loses ${mean(mine.map(t => t.lost[0]! / t.seconds)).toFixed(3)} a second, wins take ${mean(mine.filter(t => t.end === 'won').map(t => t.seconds)).toFixed(0)} s`);
});

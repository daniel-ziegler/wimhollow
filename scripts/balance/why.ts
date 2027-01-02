// temporary
import { readFileSync } from 'node:fs';
import type { Build } from './roster';
import { trial } from './trial';
import { BOARDS_OF, ROLE_OF } from '../../src/client/allies/builds';
import { CAMPS } from '../../src/rules/features/camp-grounds';
const R: any = { 1: ['damage'], 2: ['damage','damage'], '2t': ['tank','damage'], 3: ['tank','healer','damage'], 4: ['tank','healer','damage','damage'], 5: ['tank','healer','damage','damage','damage'], '3b': ['damage','damage','damage'], '4b': ['damage','damage','damage','damage'], '5b': ['damage','damage','damage','damage','damage'] };
const { ONLY, PEOPLE = '1,2,3,4,5,3b,4b,5b', RUNS = '8', FROM = '0', SAY } = process.env, camp = ONLY as any, lv = (CAMPS as any)[camp].level, at = lv < 6 ? 5 : lv < 8 ? 7 : 10, proto = (JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as Build[])[0]!;
const all = (Object.keys(BOARDS_OF) as any[]).map(n => ({ ...proto, key: n, role: (ROLE_OF as any)[n], rows: [...(BOARDS_OF as any)[n][at]] })) as any[];
for (const many of PEOPLE.split(',')) {
  const ends: Record<string, number> = {}, by: Record<string, number> = {}, lost: number[][] = []; let won = 0, secs = 0, left = 0;
  for (let i = 0; i < Number(RUNS); i++) { const n = i + Number(FROM); const m = R[many].map((r: string, k: number) => { const of = all.filter(b => b.role === r); return of[(n + k) % of.length]; }); const t = trial({ camp, members: m, skill: 'average' as never, seed: n * 17 + 3, say: !!SAY }); ends[t.end] = (ends[t.end] ?? 0) + 1; if (t.end === 'won') { won++; secs += t.seconds; } left += t.left; for (const k in t.by) by[k] = (by[k] ?? 0) + t.by[k]!; lost.push(t.falls); }
  const sum = Object.values(by).reduce((a, b) => a + b, 0), N = Number(RUNS);
  console.log(`${camp} ${many}: won ${won}/${N} ${(secs / Math.max(1, won)).toFixed(0)}s ${JSON.stringify(ends)} left ${(left / N * 100).toFixed(0)}% falls ${R[many].map((_: any, k: number) => (lost.reduce((a, f) => a + f[k]!, 0) / N).toFixed(1)).join('/')} harm each fight ${(sum / N).toFixed(1)}: ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(', ')}`);
}

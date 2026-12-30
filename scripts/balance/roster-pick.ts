// "npm run balance:pick -- result.json candidates.json": of the boards that were tried for each idea, the one that did best in a group goes into roster-boards.json. result.json is what league-read.ts wrote with OUT= about a race between them.
// How each did alone (another computer player, arena.ts) has a small say, so that luck in a few fights decides less.
// Beside them come checks whose answer is known, to test the league itself: "bare" has the same gear without a single patch and must come out weak, and "twin" is the very same as another and must come out the same.
import { readFileSync, writeFileSync } from 'node:fs';
import { gearIn } from './builds';
import { IDEAS, STAGE_IDS, type Build } from './roster';

const [result, ...files] = process.argv.slice(2), tried = files.flatMap(f => JSON.parse(readFileSync(f, 'utf8')) as Build[]);
interface Seen { key: string; much: number; from: number; to: number; fights: number }
const seen = new Map((JSON.parse(readFileSync(result!, 'utf8')) as { stages: { builds: Seen[] }[] }).stages.flatMap(s => s.builds).map(b => [b.key, b])), out: Build[] = [];
for (const stage of STAGE_IDS) for (const { id, role, name } of IDEAS[stage]) {
  const mine = tried.filter(b => b.stage === stage && b.role === role && b.of === id), top = Math.max(...mine.map(b => b.alone)), worth = (b: Build) => Math.log(1 + (seen.get(b.key)?.much ?? -0.3)) + 0.3 * Math.log(b.alone / top);
  const [best] = mine.sort((a, b) => worth(b) - worth(a)); if (!best) { console.error(`nothing for ${stage} ${role} ${id}`); continue; }
  console.log(`${best.key} ${mine.map(b => `${b.key.split('.').pop()}: ${Math.round((seen.get(b.key)?.much ?? NaN) * 100)}% alone ${b.alone.toFixed(1)}`).join(', ')}  ${best.rows.map(r => r[0]).join(' ')}`);
  out.push({ ...best, key: `${stage}.${role}.${id}`, kind: 'proto', name, alone: Math.round(best.alone * 100) / 100 });
}
for (const stage of STAGE_IDS) {
  for (const role of ['tank', 'healer', 'damage'] as const) { const [, b] = out.filter(o => o.stage === stage && o.role === role && o.kind === 'proto'); if (b) out.push({ ...b, key: `${stage}.${role}.bare`, of: 'bare', kind: 'check', name: 'No patches at all', rows: b.rows.slice(0, gearIn(b.rows)), alone: 0 }); }
  const [b] = out.filter(o => o.stage === stage && o.role === 'damage'); if (b) out.push({ ...b, key: `${stage}.damage.twin`, of: 'twin', kind: 'check', name: `The same as ${b.name}` });
}
writeFileSync('scripts/balance/roster-boards.json', `[\n${out.map(b => JSON.stringify(b)).join(',\n')}\n]\n`);

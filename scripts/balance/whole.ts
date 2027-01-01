// "npm run balance:whole": what whole boards of level 10 do to one enemy and to five that stand still, and how much their owner heals themselves, a second. Run it before and after a change to patches or elements.
// It takes the boards that groups wear against the late bosses (feel-try.ts) and the league's (roster-boards.json). Healing of friends isn't counted.
import { readFileSync } from 'node:fs';
import { measure } from './patchwork';
import type { Row } from '../../src/rules/features/build';
import { sewnRows } from '../../src/rules/features/feel-try';

const league = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as { key: string; stage: string; kind: string; rows: readonly Row[] }[];
const boards: (readonly [string, readonly Row[]])[] = [...(['best_sword', 'best_tank', 'best_healer', 'best_archer'] as const).map(id => [id, sewnRows(id)] as const), ...league.filter(b => b.stage === 'late' && b.kind === 'proto').map(b => [b.key, b.rows] as const)];
const SEEDS = [1, 2, 3, 4], mean = (all: readonly number[]) => (all.reduce((a, b) => a + b, 0) / all.length).toFixed(1).padStart(9);
console.log(`${''.padEnd(20)}${['one', 'heals', 'five', 'heals'].map(t => t.padStart(9)).join('')}`);
for (const [name, rows] of boards) console.log(name.padEnd(20) + [1, 5].map(foes => { const all = SEEDS.map(seed => measure(rows, { foes, seed })); return mean(all.map(o => o.damage)) + mean(all.map(o => o.heals)); }).join(''));

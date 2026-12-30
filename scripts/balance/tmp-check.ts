import { readFileSync } from 'node:fs';
import { trial } from './trial';
import { FROM_LEVEL } from '../../src/rules/patch-order';
import { ITEMS } from '../../src/rules/items';
import { patchesAt, type Build, type StageId } from './roster';
import { boardWith } from '../../src/rules/features/build';
const pool = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as Build[]; void trial; void FROM_LEVEL;
const bad = new Set<string>();
for (const b of pool) { const may = new Set(patchesAt(b.stage as StageId)); for (const [i] of b.rows.slice(1)) { if (!(i in ITEMS)) bad.add(`gone ${i}`); else if (/patch|heart|feather|cherry|thorn/.test(String(i)) && !may.has(i as never)) bad.add(`${b.stage} not yet ${i}`); } const placed = (boardWith(b.rows) as any).pieces?.length; if (placed !== b.rows.length) bad.add(`${b.key} places ${placed} of ${b.rows.length}`); }
console.log([...bad]);

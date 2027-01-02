// "npm run marks": warns about enemy camps whose fights changed since their tally marks were measured (rules/features/camp-grounds/hardness.ts). "npm run check" does it too, and never fails because of it.
// "npm run marks -- band,flock" says that the numbers of these are right again. Measure them first, see docs/guide/wide.md.
// It looks at who stands where and the camp's own rules, not at texts, rewards or scenery, and can't see that an enemy itself got stronger everywhere.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const FOLDER = new URL('../src/rules/features/camp-grounds/', import.meta.url), SEEN = new URL('./marks-measured.json', import.meta.url);
const CAMP = /^export const (\w+): Camp = \{$[^]*?^\};$/gm;
/** Without what makes no fight harder: notes, texts, rewards and scenery. */
const bare = code => code.replace(/\/\*[^]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace(/^\s*(idea|name|people|line|gives|bonus): .*$/gm, '').replace(/s\.put\((?:[^()]|\([^()]*\))*\);/g, '').replace(/s\.says = (?:'[^']*'|`[^`]*`|"[^"]*");/g, '').replace(/\s+/g, '');

export function campsNow() {
  const now = {};
  for (const file of readdirSync(FOLDER).filter(name => name.endsWith('.ts') && !['index.ts', 'hardness.ts', 'stage.ts'].includes(name))) {
    const code = readFileSync(new URL(file, FOLDER), 'utf8').replace(/\r/g, ''), shared = bare(code.replace(CAMP, '').replace(/^import .*$/gm, ''));
    for (const [whole, id] of code.matchAll(CAMP)) now[id] = createHash('sha256').update(shared + bare(whole)).digest('hex').slice(0, 10);
  }
  return now;
}

export function changedCamps() {
  const now = campsNow(), seen = JSON.parse(readFileSync(SEEN, 'utf8'));
  return Object.keys(now).filter(id => now[id] !== seen[id]);
}

export function warnOfMarks() {
  const camps = changedCamps();
  if (!camps.length) return;
  const many = camps.join(','), text = `Changed since their tally marks were measured: ${many}. Measure them (ONLY=${many} SAME=1 PLAY=1 SKILL=average PEOPLE=4 AT=7 npm run balance:crowds, also with AT=5 and 10), set the number in hardness.ts, then run "npm run marks -- ${many}".`;
  console.log(process.env.GITHUB_ACTIONS ? `::warning title=Camps without new marks::${text}` : `\nWarning: ${text}\n`);
}

if (process.argv[1]?.endsWith('marks.mjs')) {
  const right = process.argv[2]?.split(',');
  if (right) {
    const now = campsNow(), seen = JSON.parse(readFileSync(SEEN, 'utf8')), unknown = right.filter(id => !now[id]);
    if (unknown.length) { console.error(`No such camp: ${unknown.join(', ')}. There are ${Object.keys(now).join(', ')}.`); process.exit(1); }
    for (const id of right) seen[id] = now[id];
    writeFileSync(SEEN, `${JSON.stringify(seen, null, 2)}\n`);
  }
  warnOfMarks();
  if (!changedCamps().length) console.log('The marks of all camps belong to how they are now.');
}

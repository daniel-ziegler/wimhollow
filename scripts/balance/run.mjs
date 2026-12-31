// "npm run balance": computer players fight each boss with the boards for the level where people meet it.
// "npm run balance -- wartlock 10 0.4" does only that one, ten fights each, with players who are awake 40% of the time.
import { build } from 'rolldown';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const what = process.argv.includes('--farm') ? 'farm.ts' : process.argv.includes('--groups') ? 'groups.ts' : process.argv.includes('--isles') ? 'isles.ts' : process.argv.includes('--strongholds') ? 'strongholds.ts' : process.argv.includes('--camps') ? 'camps.ts' : process.argv.includes('--tiers') ? 'tiers.ts' : process.argv.includes('--patchwork') ? 'boards.ts' : process.argv.includes('--professions') ? 'professions.ts' : 'run.ts'; process.argv = process.argv.filter(a => a !== '--farm' && a !== '--groups' && a !== '--isles' && a !== '--strongholds' && a !== '--camps' && a !== '--tiers' && a !== '--patchwork' && a !== '--professions');
const folder = mkdtempSync(join(tmpdir(), 'balance-')), file = join(folder, 'run.mjs');
try {
  await build({ input: fileURLToPath(new URL(what, import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } });
  await import(pathToFileURL(file).href);
} finally { rmSync(folder, { recursive: true, force: true }); }

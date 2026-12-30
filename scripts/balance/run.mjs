// "npm run balance": computer players fight each boss with the boards for the level where people meet it.
// "npm run balance -- wartlock 10 0.4" does only that one, ten fights each, with players who are awake 40% of the time.
import { build } from 'rolldown';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KINDS = { league: 'league', tmpway: 'tmp-way', tmpcheck: 'tmp-check', small: 'small', 'small-read': 'small-read', duel: 'duel', 'duel-read': 'duel-read', read: 'league-read', roster: 'roster-make', pick: 'roster-pick', tmpalone: 'tmp-alone', tmpbare: 'tmp-bare', tmphp: 'tmp-hp', allies: 'allies', gains: 'gains', farm: 'farm', strongholds: 'strongholds', isles: 'isles', builds: 'builds-run', elements: 'elements', combos: 'combos', groups: 'groups', mantis: 'mantis', wartlock: 'wartlock', camps: 'camps', tiers: 'tiers', elites: 'elites', patchwork: 'boards' };
const asked = Object.keys(KINDS).find(kind => process.argv.includes(`--${kind}`)), what = `${asked ? KINDS[asked] : 'run'}.ts`; process.argv = process.argv.filter(a => a !== `--${asked}`);
const folder = mkdtempSync(join(tmpdir(), 'balance-')), file = join(folder, 'run.mjs');
try {
  await build({ input: fileURLToPath(new URL(what, import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } });
  await import(pathToFileURL(file).href);
} finally { rmSync(folder, { recursive: true, force: true }); }

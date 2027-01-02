// "npm run balance": computer players fight each boss with the boards for the level where people meet it.
// "npm run balance -- wartlock 10 0.4" does only that one, ten fights each, with players who are awake 40% of the time.
import { build } from 'rolldown';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const KINDS = { powers: 'powers', climb: 'climb', 'new-board': 'new-board', tricks: 'tricks', likes: 'likes', touch: 'touch', hearts: 'hearts', whole: 'whole', strength: 'strength', spots: 'spots', solo: 'solo', story: 'story', homelands: 'homelands', loops: 'loops', league: 'league', read: 'league-read', roster: 'roster-make', pick: 'roster-pick', allies: 'allies', grind: 'grind', gains: 'gains', xp: 'xp', farm: 'farm', professions: 'professions', strongholds: 'strongholds', isles: 'isles', places: 'places', lone: 'lone', 'late-camps': 'late-camps', guards: 'guards', crowds: 'crowds', open: 'open', builds: 'builds-run', elements: 'elements', combos: 'combos', groups: 'groups', mantis: 'mantis', wartlock: 'wartlock', camps: 'camps', tiers: 'tiers', elites: 'elites', stuns: 'stuns', patchwork: 'boards', finishers: 'finishers-run', 'finisher-patches': 'finisher-patches' };
const asked = Object.keys(KINDS).find(kind => process.argv.includes(`--${kind}`)), what = `${asked ? KINDS[asked] : 'run'}.ts`; process.argv = process.argv.filter(a => a !== `--${asked}`);
const folder = mkdtempSync(join(tmpdir(), 'balance-')), file = join(folder, 'run.mjs');
try {
  await build({ input: fileURLToPath(new URL(what, import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } });
  await import(pathToFileURL(file).href);
} finally { rmSync(folder, { recursive: true, force: true }); }

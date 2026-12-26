// "npm run balance": computer players fight the Wartlock with the boards for levels 1, 4, 7 and 10.
// "npm run balance -- 4 10 0.4" does only level 4, ten fights each, with players who are awake 40% of the time.
import { build } from 'rolldown';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const folder = mkdtempSync(join(tmpdir(), 'balance-')), file = join(folder, 'run.mjs');
try {
  await build({ input: fileURLToPath(new URL('run.ts', import.meta.url)), platform: 'node', logLevel: 'silent', output: { file, format: 'esm' } });
  await import(pathToFileURL(file).href);
} finally { rmSync(folder, { recursive: true, force: true }); }

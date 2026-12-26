// "npm run test:saves": the tests of saved worlds. The longest file is split in two, and all three parts run side by side.
import { spawn } from 'node:child_process';

const FILES = ['old-save', 'room', 'move-land', 'start-over', 'attempts'].map(name => `tests/${name}.test.ts`), LONGEST = 'tests/adventure.test.ts';
// The two patterns are each other's opposite, so every test there runs in exactly one part, whatever is added.
const parts = [FILES, [LONGEST, '-t', '^features'], [LONGEST, '-t', '^(?!features)']];
const run = part => new Promise(done => {
  let said = '';
  const child = spawn(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', ...part]);
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { said += data; });
  child.on('close', status => { console.log(said.trim()); done(status ?? 1); });
});
process.exit(Math.max(...await Promise.all(parts.map(run))));

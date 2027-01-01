// "node scripts/lab/given.mjs answers.json" writes src/client/given.ts: which rounds of the list were answered, from a file with [{ entry, round, answer }], without anybody's words. Only lines that are still in a list are kept, each with its newest answer.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const at = path => fileURLToPath(new URL(`../../src/client/${path}`, import.meta.url)), { module: { ONE_LIST } } = await runnerImport(at('one-list.ts')), last = new Map();
for (const { entry, round, answer } of JSON.parse(readFileSync(process.argv[2], 'utf8'))) if (ONE_LIST.some(f => f.id === entry && !f.old) && /^[\w-]+$/.test(entry) && round >= (last.get(entry)?.round ?? 0)) last.set(entry, { round, good: answer === 'Feels good' });
const lines = [...last].map(([id, { round, good }]) => `  ['${id}', ${round}, ${good}],`);
writeFileSync(at('given.ts'), `// Which rounds of the list were answered, at whatever address, up to when this was made: the line, its round, and whether it felt good. Made by scripts/lab/given.mjs, not by hand.\nexport const GIVEN: readonly (readonly [id: string, round: number, good: boolean])[] = [\n${lines.join('\n')}\n];\n`);
console.log(`${lines.length} answers`);

// "npm run notes" reads what people wrote with N while they played (docs/notes.md). It needs the key, in the file that NOTES_KEY names, and the address in NOTES_AT.
// --tests lists what the game shows to try. --test '{"id":"mining","title":"…","line":"…","checked":false,"who":""}' puts one there or changes it, and '{"id":"mining","gone":true}' takes it away.
// Prints the notes after --after 12, or all of them, and saves their pictures in /tmp/notes.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const { NOTES_KEY, NOTES_AT } = process.env, at = process.argv.indexOf('--after'), out = '/tmp/notes';
if (!NOTES_KEY || !NOTES_AT) { console.log('Set NOTES_KEY to the file with the key, and NOTES_AT to the address of the prototype.'); process.exit(2); }
const key = readFileSync(NOTES_KEY, 'utf8').trim();
/** With curl, because Node's own fetch doesn't go through a cloud session's proxy. The key goes in by the back door, so that no list of programs shows it. */
function ask(query, file, path = '', body = '') {
  const { stdout, status } = spawnSync('curl', ['-sS', '-m', '30', '-K', '-', ...(file ? ['-o', file] : []), ...(body ? ['--data-raw', body] : []), '-w', '\n%{http_code}', `${NOTES_AT.replace(/\/$/, '')}/api/notes${path}?${query}`], { input: `header = "Authorization: Bearer ${key}"\n`, encoding: 'utf8', maxBuffer: 1e8 });
  const lines = stdout.split('\n'), code = lines.pop();
  if (status || code !== '200') { console.log(`The server answered ${code || 'nothing'}`); process.exit(1); }
  return lines.join('\n');
}
const test = process.argv.indexOf('--test');
if (test > 0) { console.log(ask('', '', '/tests', process.argv[test + 1])); process.exit(); }
if (process.argv.includes('--tests')) { for (const t of JSON.parse(ask('', '', '/tests'))) console.log(JSON.stringify(t)); process.exit(); }
mkdirSync(out, { recursive: true });
let after = at < 0 ? 0 : Number(process.argv[at + 1]) || 0, found = 0;
for (;;) {
  const notes = JSON.parse(ask(`after=${after}`));
  if (!notes.length) break;
  for (const { id, came, name, text, about, picture } of notes) {
    after = id; found++;
    if (picture) ask(`picture=${id}`, `${out}/${id}.jpg`);
    console.log(`\n--- Note ${id} from ${name}, ${new Date(came).toISOString()}${picture ? `, picture ${out}/${id}.jpg` : ''}\n${text}\n${JSON.stringify(about)}`);
  }
}
console.log(`\n${found} notes. The last number is ${after}.`);

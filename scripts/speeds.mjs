// "npm run speeds" fetches how smoothly the game ran for everyone (docs/speeds.md). It needs a key, in the file that SPEEDS_KEY names (NOTES_KEY works too), and the address in SPEEDS_AT (or NOTES_AT).
// --after 2026-12-28T06:11Z and --before … pick a time. Saves the reports in /tmp/speeds, or prints the summary with --words.
// --new-key <file> makes a key there and prints the fingerprint for SPEED_READERS in rules/speeds.ts.
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const stop = (why, code = 2) => { console.log(why); process.exit(code); };
/** What follows a word on the command line. */
const said = name => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1] || stop(`${name} needs something after it.`); };

const fresh = said('--new-key');
if (fresh) {
  const key = randomBytes(32).toString('hex');
  try { writeFileSync(fresh, `${key}\n`, { mode: 0o600, flag: 'wx' }); } catch (error) { stop(`Made no key: ${error.message}`); }
  stop(`Fingerprint for SPEED_READERS: ${createHash('sha256').update(key).digest('hex')}`, 0);
}

const { NOTES_KEY, NOTES_AT, SPEEDS_KEY = NOTES_KEY, SPEEDS_AT = NOTES_AT } = process.env;
if (!SPEEDS_KEY || !SPEEDS_AT) stop('Set SPEEDS_KEY to the file with the key, and SPEEDS_AT to the address of the prototype.');
const key = readFileSync(SPEEDS_KEY, 'utf8').trim(), words = process.argv.includes('--words'), out = '/tmp/speeds';
const asked = new URLSearchParams(words ? {} : { all: '' });
for (const name of ['after', 'before']) { const time = said(`--${name}`); if (time) asked.set(name, time); }
mkdirSync(out, { recursive: true });
const file = `${out}/${new Date().toISOString().slice(0, 23).replaceAll(':', '')}.${words ? 'txt' : 'jsonl'}`;
/** With curl, because Node's own fetch doesn't go through a cloud session's proxy. The key goes in by the back door, so that no list of programs shows it. */
const { stdout, status } = spawnSync('curl', ['-sS', '-m', '120', '-K', '-', '-o', file, '-w', '%{http_code}', `${SPEEDS_AT.replace(/\/$/, '')}/api/speed?${asked}`], { input: `header = "Authorization: Bearer ${key}"\n`, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
if (status || stdout !== '200') {
  const why = stdout === '400' ? `: ${readFileSync(file, 'utf8')}` : stdout === '401' ? '. It doesn’t know this key.' : '';
  rmSync(file, { force: true });
  stop(`The server answered ${stdout || 'nothing'}${why}`, 1);
}
const got = readFileSync(file, 'utf8');
if (words) stop(got, 0);
const lines = got.split('\n').filter(Boolean), came = line => JSON.parse(line).came;
console.log(lines.length ? `${lines.length} reports, from ${came(lines[0])} to ${came(lines.at(-1))}: ${file}` : 'No reports from that time.');

// "npm run notes" reads what people wrote with N while they played (docs/notes.md). It needs the key, in the file that NOTES_KEY names, and the address in NOTES_AT.
// --tests lists what the game shows to try. --test '{"id":"mining","title":"…","line":"…","checked":false,"who":""}' puts one there or changes it, and '{"id":"mining","gone":true}' takes it away.
// --said spear "Feels good" marks a thing on the test pages as answered, for what somebody said elsewhere. --round 1 for one that has a round.
// --answer 12 --state working --title "Spear: faster dash" --say "…" tells whoever wrote note 12 what becomes of it: seen, working, ready or answered. ready needs --commit too, and waits until that is online on the test pages, or with --game in the prototype's normal game.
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
/** What follows a word on the command line. */
const said = name => { const i = process.argv.indexOf(name); return i < 0 ? '' : process.argv[i + 1] ?? ''; };
if (said('--said')) { const id = said('--said'), words = process.argv[process.argv.indexOf('--said') + 2] ?? ''; console.log(ask('', '', '/tests', JSON.stringify({ id: `said-${id}`, title: said('--round') || '0', line: words, checked: true, who: '' }))); process.exit(); }
const settle = (id, state, answer = '', made = 0, title = '', entry = '') => ask('', '', '/answers', JSON.stringify({ id, state, answer, made, title, entry }));
/** The name of an entry on the test pages, so that one thing has one title everywhere. */
const named = entry => ['fresh', 'fresh-craft', 'fresh-rest', 'fresh-camps'].map(f => new RegExp(`id: '${entry}',[^\n]*? name: '((?:[^'\\\\]|\\\\.)+)'`).exec(readFileSync(new URL(`../src/client/${f}.ts`, import.meta.url), 'utf8'))?.[1]).find(Boolean);
/** The branch that the test pages show (rules/lab.ts). */
const LAB = /LAB = '([^']+)'/.exec(readFileSync(new URL('../src/rules/lab.ts', import.meta.url), 'utf8'))[1], game = process.argv.includes('--game');
/** The version that is online, once it has this commit in it. */
async function live(commit) {
  for (let tries = 0; tries < 20; tries++) {
    const version = JSON.parse(spawnSync('curl', ['-sS', '-m', '20', `${NOTES_AT.replace(/\/$/, '')}/version.json${game ? '' : '?test'}`], { encoding: 'utf8' }).stdout || '{}');
    if (version.build && version.made) {
      spawnSync('git', ['fetch', '-q', 'origin', 'prototype', LAB]);
      if (spawnSync('git', ['merge-base', '--is-ancestor', commit, version.build]).status === 0) return version;
    }
    if (!tries) console.log(`${commit} isn’t in the version of ${game ? 'the game' : 'the test pages'} yet. Waiting up to three minutes.`);
    await new Promise(done => setTimeout(done, 9000));
  }
  console.log('Still not online, so nothing was changed.'); process.exit(1);
}
if (said('--answer')) {
  const state = said('--state'), commit = said('--commit');
  if (state === 'ready' && !commit) { console.log('--state ready needs --commit, the merge that has the change.'); process.exit(2); }
  const entry = said('--entry'), title = (entry && named(entry)) || said('--title');
  if (!title || title.length > 80) { console.log('Say what it is about, in up to 80 letters: --title "Spear: faster dash", or --entry spear for one that stands in fresh.ts here.'); process.exit(2); }
  const version = commit ? await live(commit) : null;
  console.log(settle(Number(said('--answer')), state, said('--say'), version?.made ?? 0, title, entry)); process.exit();
}
mkdirSync(out, { recursive: true });
let after = at < 0 ? 0 : Number(process.argv[at + 1]) || 0, found = 0;
for (;;) {
  const notes = JSON.parse(ask(`after=${after}`));
  if (!notes.length) break;
  for (const { id, came, name, text, about, picture, device, state } of notes) {
    after = id; found++;
    // The rest of a long one, from before the server took it whole.
    const { more = '', ...moment } = about;
    if (picture) ask(`picture=${id}`, `${out}/${id}.jpg`);
    console.log(`\n--- Note ${id} (${state}) from ${name}${device ? `, browser ${device}` : ''}, ${new Date(came).toISOString()}${picture ? `, picture ${out}/${id}.jpg` : ''}\n${text}${more}\n${JSON.stringify(moment)}`);
    if (state === 'sent') settle(id, about.quick ? 'answered' : 'seen');
  }
}
console.log(`\n${found} notes. The last number is ${after}.`);
const { testing, notes: open } = JSON.parse(ask('', '', '/answers')), ago = at => `${Math.round((Date.now() - at) / 1000)} s ago`;
console.log(testing ? `Somebody last had a test page open ${ago(testing.at)}: ${testing.what}.` : 'Nobody had a test page open yet.');
for (const { id, state, text } of open) console.log(`Open: ${id}, ${state}: ${text.replace(/\s+/g, ' ').slice(0, 80)}`);

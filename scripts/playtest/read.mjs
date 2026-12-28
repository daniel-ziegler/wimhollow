// Turns a recorded playtest and its audio into something to read. docs/playtests.md says how to use it.
//   npm run playtest -- recording.txt [--audio talk.m4a] [--words words.json] [--at 12.5=15:04:10] [--out folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { findChirps, lineUp, readAudio } from './audio.mjs';
import { tellIntro } from './intro.mjs';
import { Follow, readRecording } from './recording.mjs';
import { readWords } from './words.mjs';

const { values: { audio, words, at, out, zone }, positionals: [file] } = parseArgs({ allowPositionals: true, options: { audio: { type: 'string' }, words: { type: 'string' }, at: { type: 'string' }, out: { type: 'string', default: 'test-output/playtest' }, zone: { type: 'string', default: 'UTC' } } });
if (!file) { console.error('Name the recording’s file. See docs/playtests.md.'); process.exit(1); }
const BEFORE = 12_000, AFTER = 4000;

// The game's own lists, so that names and places are always those of the version checked out here.
const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
// Some of the lists load each other, which only works in the game's own order. So the whole game first, as the server loads it.
await vite.ssrLoadModule('/src/server/room.ts');
const [{ CHIRP }, lands, things, kinds, hollow, { INTRO_STEPS }] = await Promise.all(['playtest', 'lands', 'things', 'features/kinds/index', 'hollow', 'features/guide-steps'].map(name => vite.ssrLoadModule(`/src/rules/${name}.ts`)));
await vite.close();
const maps = new Map(), LANDS = Object.fromEntries(Object.entries(lands.LANDS).map(([name, make]) => [name, () => { if (!maps.has(name)) maps.set(name, make()); return maps.get(name); }]));
const rules = { LANDS, ...things, ...kinds, ODD: hollow.ODD, seenFrom: hollow.seenFrom };

const { playtest, players, marks, warnings } = readRecording(file);
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit' }), say = text => console.log(text);
const ofAudio = s => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ''}${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

say(`Playtest ${playtest.id}, ${new Date(playtest.started).toISOString()}, clock times in ${zone}`);
for (const p of players) say(`  ${p.label}: ${p.events.length} events, ${p.events.length ? `${clock.format(p.events[0][0])} to ${clock.format(p.events.at(-1)[0])}` : 'none'}${p.alone ? ', alone' : ', shared world'}${p.touch ? ', touch' : ''}`);
for (const warning of warnings) say(`  Careful: ${warning}`);

let fit = null;
if (at) {
  // Someone said the time aloud, or the sound can't be found: this second of the audio was this time.
  const [second, time] = at.split('='), spoken = time.split(':').map(Number), begun = clock.format(playtest.started).split(':').map(Number);
  let late = (spoken[0] - begun[0]) * 3600 + (spoken[1] - begun[1]) * 60 + ((spoken[2] ?? 0) - begun[2]);
  if (late < -12 * 3600) late += 24 * 3600;
  fit = { begins: Math.floor(playtest.started / 1000) * 1000 + late * 1000 - Number(second) * 1000, pace: 1, pairs: 0, off: 1000 };
} else if (audio) {
  const found = findChirps(await readAudio(audio), CHIRP);
  say(`Lining-up sounds in the audio: ${found.map(f => `${f.at.toFixed(2)} s (${f.sure})`).join(', ') || 'none'}. Played: ${marks.map(m => clock.format(m)).join(', ') || 'never'}.`);
  fit = lineUp(found, marks);
  if (!fit) say('They don’t match, so give a time that is said in the audio, such as --at 12.5=15:04:10');
}
if (fit) say(`The audio begins at ${clock.format(fit.begins)}. ${fit.pairs ? `${fit.pairs} of the sounds agree, within ${Math.round(fit.off)} ms.` : ''}${fit.unsure ? ' Careful: the sounds fit another moment just as well, so check this against something said aloud, and give --at if it is wrong.' : ''}`);
const second = time => (fit ? (time - fit.begins) / 1000 / fit.pace : null), stamp = time => { const s = second(time); return `${s === null ? '' : `${s < 0 ? '  before' : ofAudio(s)} | `}${clock.format(time)}`; };

mkdirSync(out, { recursive: true });
const all = players.flatMap(player => new Follow(player, rules).until(Infinity).log.map(entry => ({ ...entry, player })));
const spoken = fit && words ? readWords(words).map(w => ({ ...w, at: fit.begins + w.start * 1000 * fit.pace, until: fit.begins + w.end * 1000 * fit.pace })) : [];
const line = ({ at, player, words, x, z }) => `${stamp(at)}  ${player.label}${x === undefined ? '' : ` @${x.toFixed(0)},${z.toFixed(0)}`}: ${words}`;
writeFileSync(join(out, 'timeline.txt'), [...all.map(e => ({ at: e.at, text: line(e) })), ...spoken.map(s => ({ at: s.at, text: `${stamp(s.at)}  >>> ${s.who ? `${s.who}: ` : ''}“${s.text}”` }))].sort((a, b) => a.at - b.at).map(e => e.text).join('\n') + '\n');
writeFileSync(join(out, 'intro.md'), `${tellIntro(players, INTRO_STEPS, stamp)}\n`);
say(`Wrote ${join(out, 'timeline.txt')} and ${join(out, 'intro.md')}`);

if (words && !fit) say('Without knowing when the audio began, the words can’t be placed.');
if (spoken.length) {
  const follows = players.map(player => new Follow(player, rules)), text = ['# What was said, and what was going on\n'];
  for (const s of spoken.sort((a, b) => a.at - b.at)) {
    text.push(`## ${stamp(s.at)} ${s.who ? `${s.who}: ` : ''}“${s.text}”\n`);
    for (const follow of follows) {
      const { player } = follow;
      if (!player.events.length || s.at < player.events[0][0] - 2000 || s.at > player.events.at(-1)[0] + 15_000) continue;
      // What someone talks about is usually on the screen just before they say it.
      const scene = follow.until(s.at).scene(s.at), happened = all.filter(e => e.player === player && e.at >= s.at - BEFORE && e.at <= s.until + AFTER);
      text.push(`**${player.label}** ${scene.map(l => `\n- ${l}`).join('')}${happened.length ? `\n- happened around then:${happened.slice(-25).map(e => `\n  - ${((e.at - s.at) / 1000).toFixed(1)} s: ${e.words}`).join('')}` : ''}\n`);
    }
  }
  writeFileSync(join(out, 'comments.md'), text.join('\n'));
  say(`Wrote ${join(out, 'comments.md')}, with ${spoken.length} things that were said`);
}

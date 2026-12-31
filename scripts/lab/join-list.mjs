// Joins two versions of a list of what is new (client/fresh.ts, client/fresh-craft.ts) entry by entry, so that two Claudes who each add or change a line never conflict.
// Git calls it by itself for the files in .gitattributes, once a clone knows it (`npm run lab` sets that up, and so does .github/workflows/lab.yml): join-list.mjs <before> <ours> <theirs>. It writes the result over <ours>. Anything but entries is joined as usual, and a conflict there is left for a person.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY = /^ {2}\{ id: '([^']+)'/, roundOf = line => Number(/[{,] round: (\d+)/.exec(line)?.[1] ?? 0), HERE = '//@entries@', isAnswered = line => /, old: true\b/.test(line);
/** The entries by their id, the first of each, and the rest of the file with one mark where they were. A remark above an entry belongs to it. */
function read(text) {
  const entries = new Map(), rest = [];
  let remarks = [];
  for (const line of text.split('\n')) {
    const id = ENTRY.exec(line)?.[1];
    if (!id) { if (/^ {2}\/\//.test(line)) remarks.push(line); else { rest.push(...remarks, line); remarks = []; } continue; }
    if (!entries.has(id)) entries.set(id, [...remarks, line].join('\n'));
    remarks = [];
    if (!rest.includes(HERE)) rest.push(HERE);
  }
  return { entries, rest: [...rest, ...remarks].join('\n') };
}
export function joinLists(before, ours, theirs) {
  const was = read(before), a = read(ours), b = read(theirs), order = [...a.entries.keys()], all = new Map(a.entries), there = [...b.entries.keys()];
  /** Behind whatever it stands behind there. */
  const place = id => { const above = there.slice(0, there.indexOf(id)).reverse().find(one => order.includes(one)); order.splice(above ? order.indexOf(above) + 1 : 0, 0, id); };
  for (const [id, line] of b.entries) {
    const mine = a.entries.get(id), old = was.entries.get(id);
    if (mine === undefined) {
      // Taken out here and unchanged there: it stays out.
      if (old === line) continue;
      place(id); all.set(id, line);
    } else if (isAnswered(mine) && !isAnswered(line) && roundOf(line) <= roundOf(mine)) {
      // Answered here already, which the other side doesn't know: only a new round asks again.
      continue;
    } else if (mine !== line && line !== old && (mine === old || roundOf(line) >= roundOf(mine))) {
      all.set(id, line);
      // Asked about again there, so it was put among the newest.
      if (roundOf(line) > roundOf(mine)) { order.splice(order.indexOf(id), 1); place(id); }
    }
  }
  // Taken out there and unchanged here.
  const left = order.filter(id => !(was.entries.has(id) && !b.entries.has(id) && all.get(id) === was.entries.get(id)));
  const dir = mkdtempSync(join(tmpdir(), 'join-')), put = (name, text) => { const path = join(dir, name); writeFileSync(path, text); return path; };
  const made = spawnSync('git', ['merge-file', '-p', put('ours', a.rest), put('before', was.rest), put('theirs', b.rest)], { encoding: 'utf8' });
  return { text: made.stdout.replace(HERE, () => left.map(id => all.get(id)).join('\n')), clean: made.status === 0 };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [before, ours, theirs] = process.argv.slice(2), { text, clean } = joinLists(...[before, ours, theirs].map(path => readFileSync(path, 'utf8')));
  writeFileSync(ours, text);
  process.exit(clean ? 0 : 1);
}

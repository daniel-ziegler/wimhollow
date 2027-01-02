// The lands that the build makes ahead for the server (src/server/land-file.ts, new-world.ts), and what the page looks up for drawing them (src/client/view/forest/land-maps.ts). They were nearly all of its time, one after the other.
// So every processor makes some of them, and they are kept in node_modules/.cache/lands until a file that they are made with changes.
// Cloudflare begins every build with an empty folder. It gets there what GitHub made after an earlier merge (.github/workflows/lands.yml), and makes only what doesn't fit its own files.
import { execFile, fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { availableParallelism } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';

export interface Ahead { kind: 'land' | 'maps' | 'new'; name: string }
/** What a kept file was made with: every source file with the hash it had, and the hash of the file itself. */
interface Kept { with: string; sources: Record<string, string>; file: string }

/** Where GitHub puts them, one archive for each of these branches. Nobody needs a key to read there. */
const KEPT_AT = 'https://github.com/daniel-ziegler/wimhollow/releases/download/lands', KEPT_FOR = ['prototype', 'dev'];

/** Fills the folder with what GitHub kept for a branch. Without it, or if it takes too long, everything is made here as always. */
async function fetchKept(branch: string, folder: string): Promise<boolean> {
  try {
    const answer = await fetch(`${KEPT_AT}/lands-${branch}.tar`, { signal: AbortSignal.timeout(20_000) });
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
    mkdirSync(folder, { recursive: true });
    const archive = join(folder, `${branch}.tar`);
    writeFileSync(archive, new Uint8Array(await answer.arrayBuffer()));
    await promisify(execFile)('tar', ['-xf', archive, '-C', folder]);
    return true;
  } catch (error) { console.log(`No kept lands for ${branch}: ${String(error)}`); return false; }
}

const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');

export async function landsAhead<A extends Ahead>(root: string, define: Record<string, string>, wanted: readonly A[]): Promise<Map<A, Uint8Array>> {
  const folder = join(root, 'node_modules/.cache/lands'), online = !!process.env.WORKERS_CI, began = Date.now(), made = new Map<A, Uint8Array>(), known = new Map<string, string>();
  const hashOf = (path: string) => { let is = known.get(path); if (is === undefined) { try { is = hash(readFileSync(resolve(root, path))); } catch { is = 'gone'; } known.set(path, is); } return is; };
  // Another Node may round a number differently, and another Vite may read the files differently. Cloudflare and GitHub are seldom on the same small update of Node, which brings no other V8.
  const using = JSON.stringify([process.versions.v8.split('.').slice(0, 2).join('.'), process.arch, define, ...['package-lock.json', 'scripts/land-maker.mjs', 'scripts/lands-ahead.ts'].map(hashOf)]);
  const at = ({ kind, name }: Ahead) => join(folder, `${kind}-${name}`);
  const keptOf = (one: Ahead): Uint8Array | null => {
    try {
      const kept = JSON.parse(readFileSync(`${at(one)}.json`, 'utf8')) as Kept, file = readFileSync(`${at(one)}.gz`);
      return kept.with === using && Object.entries(kept.sources).every(([path, was]) => hashOf(path) === was) && hash(file) === kept.file ? file : null;
    } catch { return null; }
  };
  const keep = (one: Ahead, file: Uint8Array, dependencies: readonly string[]) => {
    const sources = Object.fromEntries(dependencies.map(path => (isAbsolute(path) ? relative(root, path) : path)).map(path => [path, hashOf(path)]));
    // One that can't be found again would never be seen to change.
    if (!Object.keys(sources).length || Object.values(sources).includes('gone')) return;
    try {
      mkdirSync(folder, { recursive: true });
      // Under another name first, because another build may be reading.
      for (const [end, data] of [['gz', file], ['json', JSON.stringify({ with: using, sources, file: hash(file) } satisfies Kept)]] as const) { const path = `${at(one)}.${end}`; writeFileSync(`${path}.${process.pid}`, data); renameSync(`${path}.${process.pid}`, path); }
    } catch { /* no room: made again next time */ }
  };
  let left: A[] = [...wanted];
  const takeKept = () => { left = left.filter(one => { const file = keptOf(one); if (file) made.set(one, file); return !file; }); };
  takeKept();
  // Its own branch first. The alpha's are others, and nobody keeps those. What is new on `prototype` was mostly on `dev` before.
  const mine = process.env.WORKERS_CI_BRANCH === 'prototype' ? KEPT_FOR : [...KEPT_FOR].reverse();
  if (online && define.__ALPHA__ !== 'true') for (const branch of mine) if (left.length && await fetchKept(branch, folder)) takeKept();
  if (online) console.log(`Lands: ${made.size} kept, ${left.length} to make (${left.map(one => `${one.kind} ${one.name}`).join(', ')}), after ${Date.now() - began} ms`);
  // The longest first, so that no processor is left alone with it at the end.
  left.sort((a, b) => Number(b.kind === 'new') - Number(a.kind === 'new'));
  await Promise.all(Array.from({ length: Math.min(left.length, availableParallelism()) }, async () => {
    const maker = fork(join(root, 'scripts/land-maker.mjs'), { cwd: root, serialization: 'advanced' });
    try {
      for (let one; (one = left.shift());) {
        const job = one, said = await new Promise<{ file: Uint8Array; dependencies: string[]; error?: string }>((done, failed) => {
          maker.once('message', done); maker.once('error', failed); maker.once('exit', code => failed(new Error(`Making ${job.name} stopped with ${code}`)));
          maker.send({ kind: job.kind, name: job.name, define });
        });
        maker.removeAllListeners();
        if (said.error) throw new Error(`Making ${job.name} failed: ${said.error}`);
        made.set(job, said.file);
        keep(job, said.file, said.dependencies);
      }
    } finally { maker.kill(); }
  }));
  return made;
}

// The lands that the build makes ahead for the server (src/server/land-file.ts, new-world.ts), and what the page looks up for drawing them (src/client/view/forest/land-maps.ts). They were nearly all of its time, one after the other.
// So every processor makes some of them, and on this computer they are kept in node_modules/.cache/lands until a file that they are made with changes.
// What Cloudflare puts online is always made fresh.
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';

export interface Ahead { kind: 'land' | 'maps' | 'new'; name: string }
/** What a kept file was made with: every source file with the hash it had, and the hash of the file itself. */
interface Kept { with: string; sources: Record<string, string>; file: string }

const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');

export async function landsAhead<A extends Ahead>(root: string, define: Record<string, string>, wanted: readonly A[]): Promise<Map<A, Uint8Array>> {
  const folder = join(root, 'node_modules/.cache/lands'), keeps = !process.env.WORKERS_CI, made = new Map<A, Uint8Array>(), known = new Map<string, string>();
  const hashOf = (path: string) => { let is = known.get(path); if (is === undefined) { try { is = hash(readFileSync(resolve(root, path))); } catch { is = 'gone'; } known.set(path, is); } return is; };
  // Another Node may round a number differently, and another Vite may read the files differently.
  const using = JSON.stringify([process.version, process.arch, define, ...['package-lock.json', 'scripts/land-maker.mjs', 'scripts/lands-ahead.ts'].map(hashOf)]);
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
  const left: A[] = [];
  for (const one of wanted) { const file = keeps ? keptOf(one) : null; if (file) made.set(one, file); else left.push(one); }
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
        if (keeps) keep(job, said.file, said.dependencies);
      }
    } finally { maker.kill(); }
  }));
  return made;
}

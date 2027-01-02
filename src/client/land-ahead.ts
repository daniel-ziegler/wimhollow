// The land everyone plays on takes about five seconds to make, and laying out a new world on it a few more. The build has done both already for the server (server/land-file.ts, new-world.ts),
// so the page takes its files too. Their names change with what is in them, so a browser fetches each only once. The page says where they are (landAhead in vite.config.ts).
// Without them, or when they take too long, everything is made here as always, with the same result: tests/lands-ahead.test.ts compares the two.
import { CHUNK } from '../rules/forest';
import { isLandName, WORLDS, type LandName, type WorldName } from '../rules/lands';
import type { Scenery, WorldMap } from '../rules/map';
import { readLand } from '../server/land-file';
import type { NewWorld } from '../server/new-world';
import { madeFor, readMaps } from './view/forest/land-maps';

export interface MadeAhead { /** Which land that is: the one that this browser played on last, or the one that new worlds begin on. */ readonly name: LandName; /** null: this land is made here. */ readonly map: WorldMap | null; /** What a new world begins with. null: that is worked out here. */ readonly begins: NewWorld | null }
/** How long nothing may arrive before the page stops waiting, in milliseconds. Making the land takes about as long. */
const PATIENCE_MS = 6000;
/** Somebody on a slow connection still has it sooner this way than by making it, as long as the rest doesn't take longer than this. What arrives whole is also kept for the next visit. */
const WORTH_MS = 30_000;

/** The same land as LANDS makes. The file doesn't say what stands in each chunk, but every tree and rock stands in the one that it is in. */
export function landOf(name: LandName, file: Uint8Array): WorldMap {
  const map = readLand(name, file), chunks = new Map<string, Scenery[]>();
  for (const s of map.scenery) {
    const key = `${Math.floor(s.x / CHUNK)} ${Math.floor(s.z / CHUNK)}`, here = chunks.get(key);
    if (here) here.push(s); else chunks.set(key, [s]);
  }
  return { ...map, wild: { ...map.wild!, scenery: (cx, cz) => chunks.get(`${cx} ${cz}`) ?? [] } };
}

/** Gives up when nothing arrives for a while, or when the rest would take too long at the pace so far. */
export async function unpacked(file: string): Promise<ArrayBuffer> {
  const stop = new AbortController(), began = performance.now(), wait = () => setTimeout(() => stop.abort(new Error('Nothing arrives any more')), PATIENCE_MS);
  let timer = wait();
  try {
    const answer = await fetch(file, { signal: stop.signal });
    if (!answer.ok || !answer.body) throw new Error(`Status ${answer.status}`);
    const all = Number(answer.headers.get('Content-Length'));
    let had = 0;
    const counted = answer.body.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(part, on) {
        clearTimeout(timer); timer = wait(); had += part.length; on.enqueue(part);
        const took = performance.now() - began;
        if (took > PATIENCE_MS && (all - had) * took / had > WORTH_MS) stop.abort(new Error('It arrives too slowly'));
      },
    }));
    return await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } finally { clearTimeout(timer); }
}

const LAST = 'last-land:';
/** Some worlds stay on older land. Whoever comes back to one gets its file right away. */
export function playedOn(world: WorldName, land: LandName) { try { localStorage.setItem(LAST + world, land); } catch { /* private browsing */ } }
/** Whether this browser was in this world before, as far as it knows. */
export function wasIn(world: WorldName): boolean { try { return localStorage.getItem(LAST + world) !== null; } catch { return false; } }
function lastLand(world: WorldName): LandName { try { const last = localStorage.getItem(LAST + world); if (isLandName(last) && document.querySelector(`meta[name="land-${last}"]`)) return last; } catch { /* private browsing */ } return WORLDS[world]; }

/** A browser asks for the script of a worker after everything else, so the trees only began to grow once the whole land was there. Asked for by the page first, it has them already when the worker wants them. */
function helpersAhead() { for (const file of document.querySelector<HTMLMetaElement>('meta[name="helpers"]')?.content.split(' ') ?? []) void fetch(file).then(answer => answer.arrayBuffer()).catch(() => { /* The worker asks for it again. */ }); }

/** Asks for the files of this world. Call it early, because they arrive while the page is busy with the rest. */
export async function madeAhead(world: WorldName, /** Whether a new world begins in this page. */ begins: boolean, /** Whether it may be one that this browser was in before. */ again = false): Promise<MadeAhead> {
  const name = again ? lastLand(world) : WORLDS[world], at = (what: string) => document.querySelector<HTMLMetaElement>(`meta[name="${what}"]`)?.content, land = at(`land-${name}`), fresh = begins ? at(`new-${world}`) : undefined;
  helpersAhead();
  const or = <T>(file: string | undefined, read: (bytes: ArrayBuffer) => T) => (file ? unpacked(file).then(read).catch((error: unknown) => { console.warn('What was made ahead was no use, so it is made here', error); return null; }) : null);
  const [map, maps, made] = await Promise.all([or(land, bytes => landOf(name, new Uint8Array(bytes))), or(at(`maps-${name}`), bytes => readMaps(name, new Uint8Array(bytes))), or(fresh, bytes => JSON.parse(new TextDecoder().decode(bytes)) as NewWorld)]);
  if (map && maps) madeFor(map, maps);
  return { name, map, begins: made?.land === WORLDS[world] ? made : null };
}

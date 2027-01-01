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
/** The longest that they are waited for, in milliseconds. Making the land takes about as long. */
const PATIENCE_MS = 6000;

/** The same land as LANDS makes. The file doesn't say what stands in each chunk, but every tree and rock stands in the one that it is in. */
export function landOf(name: LandName, file: Uint8Array): WorldMap {
  const map = readLand(name, file), chunks = new Map<string, Scenery[]>();
  for (const s of map.scenery) {
    const key = `${Math.floor(s.x / CHUNK)} ${Math.floor(s.z / CHUNK)}`, here = chunks.get(key);
    if (here) here.push(s); else chunks.set(key, [s]);
  }
  return { ...map, wild: { ...map.wild!, scenery: (cx, cz) => chunks.get(`${cx} ${cz}`) ?? [] } };
}

async function unpacked(file: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const answer = await fetch(file, { signal });
  if (!answer.ok || !answer.body) throw new Error(`Status ${answer.status}`);
  return new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const LAST = 'last-land:';
/** Some worlds stay on older land. Whoever comes back to one gets its file right away. */
export function playedOn(world: WorldName, land: LandName) { try { localStorage.setItem(LAST + world, land); } catch { /* private browsing */ } }
function lastLand(world: WorldName): LandName { try { const last = localStorage.getItem(LAST + world); if (isLandName(last) && document.querySelector(`meta[name="land-${last}"]`)) return last; } catch { /* private browsing */ } return WORLDS[world]; }

/** Asks for the files of this world. Call it early, because they arrive while the page is busy with the rest. */
export async function madeAhead(world: WorldName, /** Whether a new world begins in this page. */ begins: boolean, /** Whether it may be one that this browser was in before. */ again = false): Promise<MadeAhead> {
  const name = again ? lastLand(world) : WORLDS[world], at = (what: string) => document.querySelector<HTMLMetaElement>(`meta[name="${what}"]`)?.content, land = at(`land-${name}`), fresh = begins ? at(`new-${world}`) : undefined;
  const signal = AbortSignal.timeout(PATIENCE_MS), or = <T>(file: string | undefined, read: (bytes: ArrayBuffer) => T) => (file ? unpacked(file, signal).then(read).catch((error: unknown) => { console.warn('What was made ahead was no use, so it is made here', error); return null; }) : null);
  const [map, maps, made] = await Promise.all([or(land, bytes => landOf(name, new Uint8Array(bytes))), or(at(`maps-${name}`), bytes => readMaps(name, new Uint8Array(bytes))), or(fresh, bytes => JSON.parse(new TextDecoder().decode(bytes)) as NewWorld)]);
  if (map && maps) madeFor(map, maps);
  return { name, map, begins: made?.land === WORLDS[world] ? made : null };
}

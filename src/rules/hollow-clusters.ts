// The Hollow's strange plants stand in little clusters, because Becca asked for that: one or two big ones of a kind, with one or two small ones around them.
// Everything that was there keeps its place and number, and only plants of the same kinds come next to them.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same.
import { CHUNK } from './forest';
import { ODD_RADIUS, placesIn, spotAt } from './hollow';
import { seeded, type Scenery, type WorldMap } from './map';

/** Numbers from here on belong to them. */
export const CLUSTER_FIRST = 210_000;
export interface Clusters { readonly sizes: readonly (readonly number[])[]; /** Tiles left free between two plants, at least and at most. */ readonly gap: readonly [number, number]; /** What is left free at least to any other strange plant. */ readonly near: number }
/** How big each other plant of a cluster is, next to the first one. Now and then one stays alone. Old land keeps its own, because people live there. */
export const CLOSE: Clusters = { gap: [0.2, 0.2], near: 0.12, sizes: [[0.88, 0.42], [0.48, 0.36], [0.82, 0.5, 0.36], [0.45, 0.38, 0.32], [0.5], [0.9, 0.4], [0.52, 0.4], []] };
/** Further apart, and nearly all twos and threes, as Becca asked after seeing the close ones. */
export const LOOSE: Clusters = { gap: [0.75, 1.15], near: 0.7, sizes: [[0.88, 0.42], [0.5], [0.5, 0.38], [0.85], [0.9, 0.45], [0.55], [], [0.52, 0.4], [0.45], [0.82, 0.48], [0.6], [0.5, 0.36]] };
/** Where they may stand, as you see it. Large ones stand beside or behind, and small ones in front, so that none hides another. */
const BIG = [[1, 0.35], [-1, 0.35], [0.7, 0.8], [-0.7, 0.8], [1, -0.4], [-1, -0.4]] as const, SMALL = [[0.6, -0.9], [-0.7, -0.8], [1, -0.25], [-1, -0.25], [0, -1], [0.9, 0.5], [-0.9, 0.5]] as const;
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);

export function withClusters(land: WorldMap, { sizes, gap, near } = CLOSE): WorldMap {
  const wild = land.wild!, random = seeded(5150), added: Scenery[] = [], { chest, cairns } = placesIn(wild.hollowAt!);
  const room = (x: number, z: number, r: number) => wild.path(x, z) > 1.4 + r && wild.shore(x, z) > 0.5 + r && wild.hollow!(x, z) > 0.6 && (wild.bare?.(x, z) ?? 0) < 0.4
    && length(x - chest.x, z - chest.z) > 2 && length(x - cairns.x, z - cairns.z) > 5.5
    && [...land.scenery, ...added].every(s => length(s.x - x, s.z - z) > s.radius + r + (s.kind === 'odd' ? near : 0.35));
  land.scenery.filter(s => s.kind === 'odd').forEach((first, n) => {
    for (const share of sizes[n % sizes.length]!) {
      const size = first.size * share * (0.94 + 0.12 * random()), radius = ODD_RADIUS[first.look!]! * size, ways = share > 0.6 ? BIG : SMALL, start = Math.floor(random() * ways.length), between = gap[1] > gap[0] ? gap[0] + (gap[1] - gap[0]) * random() : gap[0];
      for (let i = 0; i < ways.length * 2; i++) {
        const [right, up] = ways[(start + i) % ways.length]!, far = (first.radius + radius + between + (i < ways.length ? 0 : 0.35)) / length(right, up), { x, z } = spotAt(first, right * far, up * far);
        if (!room(x, z, radius)) continue;
        added.push({ id: CLUSTER_FIRST + added.length, kind: 'odd', x, z, radius, size, look: first.look! });
        break;
      }
    }
  });
  const byChunk = new Map<string, Scenery[]>();
  for (const s of added) { const key = `${Math.floor(s.x / CHUNK)},${Math.floor(s.z / CHUNK)}`, list = byChunk.get(key); if (list) list.push(s); else byChunk.set(key, [s]); }
  return { ...land, scenery: [...land.scenery, ...added], wild: { ...wild, scenery: (cx, cz) => [...wild.scenery(cx, cz), ...(byChunk.get(`${cx},${cz}`) ?? [])] } };
}

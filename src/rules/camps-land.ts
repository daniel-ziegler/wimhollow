// Enemy camps as places of the world: a lake with piers, a hill in steps, a village in a ring of rock. The ground of each is the one from the page where camps are tried (isles-land.ts), laid into the divided land.
// Who lives there, and when they are back, is in features/camps-world.ts.
//
// Like forest.ts, this may only use + - * / and square roots, because every browser and the server must grow the same. Once people play there, never change it: a newer shape needs a new name in lands.ts.
import { listsKnown } from './ahead';
import type { Deck } from './decks';
import { stepDown, type Drop } from './divided-land';
import { CHUNK, noise, type Wild } from './forest';
import { GROUNDS, type At, type GameIsle, type Strip } from './isles-land';
import type { Scenery, Solid, Tile, WorldMap } from './map';
import { greatSolids } from './solid-rocks';

type Point = readonly [x: number, z: number];
export interface CampSite {
  readonly id: GameIsle; readonly x: number; readonly z: number;
  /** From its entrance to the closest way, on the land. */
  readonly joins: readonly Point[];
  /** The great horn that calls everyone here (features/rally.ts), beside the way in and out of sight of who lives there. */
  readonly horn: At;
  /** It lies in a lake of its own, which reaches this far around its ground. */
  readonly lake?: number;
  /** What stands in a ring around the part below its first step: boulders, or boulders and large mushrooms in turn. */
  readonly ring?: 'rocks' | 'caps';
}
/** Each lies up the screen from a way, so that people see into it as they come. */
export const CAMP_SITES: readonly CampSite[] = [
  { id: 'quiet', x: 450, z: 106, horn: [1.2, -28], joins: [[468.7, 126.8], [470, 131]], ring: 'rocks' },
  { id: 'harbour', x: 236, z: 564, horn: [-1.6, -27], joins: [[248.3, 585.2], [250.6, 588.4], [252, 590.5]], lake: 7.5 },
  { id: 'terraces', x: 635, z: 283, horn: [5.6, -28], joins: [[656.6, 302.5], [660, 306]] },
  { id: 'court', x: 379, z: 555, horn: [2.6, -28.5], joins: [[398.4, 576.5], [401.4, 580]], ring: 'caps' },
];
/** Where people come to it from the way that passes by. */
export const entranceOf = ({ joins }: Pick<CampSite, 'joins'>) => { const [x, z] = joins[joins.length - 1]!; return { x, z }; };
const FIRST = 2_000_000, EACH = 1_000, REACH = 46, STEP_HIGH = 1.9;
const COS = 0.743, SIN = 0.669;
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** A spot of a camp by how it looks on the screen: tiles to the right and up from its middle. */
export const onSite = (site: { readonly x: number; readonly z: number }, [right, up]: At) => ({ x: site.x + COS * right - SIN * up, z: site.z - SIN * right - COS * up });
export const localTo = (site: { readonly x: number; readonly z: number }, x: number, z: number): At => { const dx = x - site.x, dz = z - site.z; return [COS * dx - SIN * dz, -SIN * dx - COS * dz]; };
function away(r: number, u: number, a: number, b: number, c: number, d: number) {
  const dr = c - a, du = d - b, share = Math.max(0, Math.min(1, ((r - a) * dr + (u - b) * du) / (dr * dr + du * du || 1)));
  return length(r - a - dr * share, u - b - du * share);
}
/** How far inside of some strips a spot is, or below 0 how far outside. */
function inside(strips: readonly Strip[], r: number, u: number) { let most = -99; for (const [a, b, c, d, wide] of strips) { const far = wide - away(r, u, a, b, c, d); if (far > most) most = far; } return most; }
/** How far inside its ground a place is. */
export const inCamp = (site: CampSite, x: number, z: number): number => { const [r, u] = localTo(site, x, z); return r > REACH || r < -REACH || u > REACH || u < -REACH ? -99 : inside(GROUNDS[site.id].ground, r, u); };

/** The camp that a place is in, also on its boardwalks and a little around it. */
export function campAt(map: Pick<WorldMap, 'camps'>, x: number, z: number, around = 2): CampSite | null {
  for (const site of map.camps ?? []) {
    const [r, u] = localTo(site, x, z), { ground, boards = [] } = GROUNDS[site.id];
    if (r < REACH && r > -REACH && u < REACH && u > -REACH && (inside(ground, r, u) > -around || boards.some(b => away(r, u, ...b) < 1.2 + around))) return site;
  }
  return null;
}
/** Circles over the whole ground of all camps, for whatever is spread over the land. */
export const campCircles = (map: Pick<WorldMap, 'camps'>) => (map.camps ?? []).flatMap(site => GROUNDS[site.id].ground.flatMap(([a, b, c, d, wide]) => { const parts = Math.ceil(length(c - a, d - b) / 3); return Array.from({ length: parts + 1 }, (_, i) => ({ ...onSite(site, [a + (c - a) * i / (parts || 1), b + (d - b) * i / (parts || 1)]), radius: wide + 1.5 })); }));

/** How far up the screen a step runs at this spot. Past its ends it goes on level. */
function rimAt(rim: readonly At[], r: number) {
  const [first, last] = [rim[0]!, rim.at(-1)!];
  if (r >= first[0]) return first[1];
  if (r <= last[0]) return last[1];
  for (let i = 1; i < rim.length; i++) { const [a, b] = rim[i - 1]!, [c, d] = rim[i]!; if (r >= c) return d + (b - d) * (r - c) / (a - c); }
  return last[1];
}
/** Around all spots of a square grid that count, the way the hand of a clock goes on the screen, so that whatever is outside lies on the left. */
function outline(counts: (r: number, u: number) => boolean, from: At): At[] {
  const EACH = 0.5, at = (i: number, j: number) => counts(i * EACH, j * EACH), WAYS = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
  let i = Math.round(from[0] / EACH), j = Math.round(from[1] / EACH);
  while (at(i - 1, j)) i--;
  const begin = [i, j], found: At[] = [];
  let way = 6;
  for (let n = 0; n < 2000; n++) {
    found.push([i * EACH, j * EACH]);
    let k = 0;
    for (; k < 8; k++) { const [a, b] = WAYS[(way + 7 + k) % 8]!; if (at(i + a, j + b)) { way = (way + 7 + k) % 8; i += a; j += b; break; } }
    way = (way + 6) % 8;
    if (k === 8 || (n > 2 && i === begin[0] && j === begin[1])) break;
  }
  // Smooth, with a spot about every tile and a half.
  const smooth = found.map((_, n) => { let a = 0, b = 0; for (let k = -3; k <= 3; k++) { const p = found[(n + k + found.length) % found.length]!; a += p[0]; b += p[1]; } return [a / 7, b / 7] as const; });
  return smooth.filter((_, n) => n % 3 === 0);
}

interface Laid { readonly site: CampSite; readonly drops: readonly Drop[]; readonly faces: readonly Solid[]; readonly scenery: readonly Scenery[]; readonly caps: readonly At[]; readonly decks: readonly Deck[] }
/** The bare earth of its paths, and of the way to it. */
function trodden(site: CampSite, x: number, z: number) {
  const [r, u] = localTo(site, x, z), { paths, dust = [] } = GROUNDS[site.id];
  if (r > REACH || r < -REACH || u > REACH || u < -REACH) return 99;
  let far = 0.9 - inside(dust, r, u);
  for (const p of paths) for (let i = 1; i < p.length; i++) far = Math.min(far, away(r, u, ...p[i - 1]!, ...p[i]!));
  for (let i = 1; i < site.joins.length; i++) far = Math.min(far, away(x, z, ...site.joins[i - 1]!, ...site.joins[i]!));
  return far > 12 ? 99 : far + (noise(x * 0.7, z * 0.7, 613) - 0.5) * 0.8;
}
/** Where a site's lake is wet: above 0 on land. It never reaches the way in. */
function lakeAt(site: CampSite, x: number, z: number) {
  const [r, u] = localTo(site, x, z), { ground, ponds = [], begins } = GROUNDS[site.id];
  if (r > REACH || r < -REACH || u > REACH || u < -REACH) return 99;
  const rough = (noise(x * 0.5, z * 0.5, 611) - 0.5) * 1.2, here = inside(ground, r, u) + rough, dry = 99;
  const pond = ponds.length ? -inside(ponds, r, u) + rough : dry;
  if (!site.lake) return pond;
  const outer = Math.min(Math.max(here, inside((GROUNDS[site.id].boards ?? []).map(([a, b, c, d]) => [a, b, c, d, 0] as const), r, u) + rough) + site.lake, length(r - begins[0], u - begins[1] + 4) - 8.4);
  return Math.min(pond, Math.max(here, -outer));
}
const onBoards = (site: CampSite, x: number, z: number, around = 0) => { const { boards } = GROUNDS[site.id]; if (!boards) return false; const [r, u] = localTo(site, x, z); return boards.some(b => away(r, u, ...b) < 1.15 + around); };

/** From a spot of a camp to the way that leads there. */
function nearWay(site: CampSite, at: At) { const { x, z } = onSite(site, at); let far = 99; for (let i = 1; i < site.joins.length; i++) far = Math.min(far, away(x, z, ...site.joins[i - 1]!, ...site.joins[i]!)); return far; }
function lay(site: CampSite, n: number): Laid {
  const { ground, rims = [], highs, stands, greats = [], boards = [], begins, rocky } = GROUNDS[site.id], drops: Drop[] = [], faces: Solid[] = [];
  rims.forEach((rim, k) => {
    // A step goes all the way around whatever lies above it, each a little further in than the one before.
    const [r, u] = rim[Math.floor(rim.length / 2)]!, loop = outline((a, b) => inside(ground, a, b) > 0.3 + k * 1.6 && b > rimAt(rim, a), [r, u + 2]);
    const step = stepDown([...loop, ...loop.slice(0, 2)].map(at => { const { x, z } = onSite(site, at); return [x, z] as const; }), highs?.[k] ?? STEP_HIGH, [], (x, z) => trodden(site, x, z));
    drops.push({ ...step.drop, own: true }); faces.push(...step.faces);
  });
  const scenery: Scenery[] = [], put = (kind: Scenery['kind'], at: At, size: number, shape?: number) => { const { x, z } = onSite(site, at); scenery.push({ id: FIRST + n * EACH + scenery.length, kind, x, z, radius: shape !== undefined ? 0.5 : kind === 'rock' ? 0.55 * size : kind === 'bush' ? 0.45 : 0.35, size, ...(shape !== undefined && { shape }) }); };
  for (const [r, u, kind, size = 1] of stands) if (kind !== 'mushroom') put(kind, [r, u], size);
  for (const [r, u, shape, size] of greats) put('rock', [r, u], size, shape);
  const caps: At[] = [];
  if (site.ring && !rocky) {
    const around = outline((a, b) => inside(ground, a, b) > -1.7, [begins[0], begins[1] + 3]), above = rims[0];
    let last: At | null = null, many = 0;
    for (const at of around) {
      const [r, u] = at;
      if (length(r - begins[0], u - begins[1]) < 5.6 || nearWay(site, at) < 3 || (last && length(r - last[0], u - last[1]) < 2.5) || (above && u > rimAt(above, r) + 2)) continue;
      // Low ones in front, where taller ones would hide the ground behind them.
      const front = inside(ground, r, u + 2.5) > inside(ground, r, u - 2.5), size = (front ? 1.75 : 2.7) + 0.5 * noise(r, u, 631 + n);
      // No mushroom stands in front, because its cap would hide what is behind it.
      if (site.ring === 'caps' && !front && many % 2) { caps.push(at); many++; } else put('rock', at, size, [0, 2, 4, 5, 10, 11, 3][many++ % 7]!);
      last = at;
    }
  }
  /** So far from the ends of the planks, or the foam around these shows past them. */
  const DECK_IN = 1.3;
  const decks = boards.flatMap(([a, b, r, u]) => { const long = length(r - a, u - b), parts = Math.ceil((long - 2 * DECK_IN) / 0.9), at = (i: number) => (DECK_IN + (long - 2 * DECK_IN) * i / parts) / long; return Array.from({ length: parts + 1 }, (_, i): Deck => ({ ...onSite(site, [a + (r - a) * at(i), b + (u - b) * at(i)]), cos: 1, sin: 0, long: 0, wide: 1.9, high: 0.2 })); });
  return { site, drops, faces, scenery, caps, decks };
}

/** Where the large mushrooms of its ring stand. */
export const capsOf = (site: CampSite) => (site.ring === 'caps' ? lay(site, CAMP_SITES.indexOf(site)).caps : []);

export function withCamps(land: WorldMap): WorldMap {
  const old = land.wild!, { size } = land, all = CAMP_SITES.map(lay);
  const near = (x: number, z: number) => all.find(({ site }) => x > site.x - 66 && x < site.x + 66 && z > site.z - 66 && z < site.z + 66);
  const shore = (x: number, z: number) => { const one = near(x, z); return one ? (inCamp(one.site, x, z) > 0.6 ? lakeAt(one.site, x, z) : Math.min(old.shore(x, z), lakeAt(one.site, x, z))) : old.shore(x, z); };
  const way = (x: number, z: number) => { const one = near(x, z); return one ? trodden(one.site, x, z) : 99; };
  const stays = (s: Scenery) => {
    const one = near(s.x, s.z);
    if (!one) return true;
    const { site, drops } = one, tree = s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'pine', grand = s.kind === 'grand', room = grand ? 3.2 : tree ? 1.8 : 1.1, far = -inCamp(site, s.x, s.z);
    if (far < room + (site.ring ? 1.6 : 0) || way(s.x, s.z) < room + 0.6 || lakeAt(site, s.x, s.z) < room || onBoards(site, s.x, s.z, room) || (far < 12 && drops.some(({ rim }) => rim.some(([x, z]) => length(x - s.x, z - s.z) < room + 1.4)))) return false;
    // No treetop hides the ground of a camp or the way in.
    if (tree || grand) for (let up = 1; up <= (grand ? 11 : 6); up++) if (inCamp(site, s.x - SIN * up, s.z - COS * up) > 0 || way(s.x - SIN * up, s.z - COS * up) < 1.4) return false;
    return true;
  };
  const known = new Map<number, Scenery[]>(), found = all.flatMap(one => one.scenery), gone = new Set<number>();
  const scenery = listsKnown() ? [] : land.scenery.filter(s => stays(s) || (gone.add(s.id), false)).concat(found);
  const wild: Wild = {
    ...old, shore, path: (x, z) => Math.min(old.path(x, z), way(x, z)), earthen: (x, z) => Math.min((old.earthen ?? old.path)(x, z), way(x, z)),
    decks: [...old.decks ?? [], ...all.flatMap(one => one.decks)], drops: [...old.drops ?? [], ...all.flatMap(one => one.drops)],
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let list = known.get(key); if (!list) known.set(key, list = [...old.scenery(cx, cz).filter(stays), ...found.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)]); return list; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5, one = near(x, z);
    if (!one) return tile;
    if (lakeAt(one.site, x, z) < -0.1) return onBoards(one.site, x, z) ? 'grass' : 'water';
    // A pond that was here before ends where a camp begins.
    const dry = tile === 'water' && inCamp(one.site, x, z) > 0.6 ? 'grass' : tile;
    return dry === 'grass' && way(x, z) < 1 ? 'path' : dry;
  });
  const solids = [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...all.flatMap(one => one.faces), ...found.flatMap(s => (s.shape === undefined ? [] : greatSolids(s, s.shape)))];
  return { ...land, tiles, scenery, solids, wild, camps: CAMP_SITES };
}

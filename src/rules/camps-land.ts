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
  /** That water ends where the way in begins, and never lies below it. */
  readonly dryBelow?: true;
  /** Its ends beside the way in are round, and not long and sharp. */
  readonly roundEnds?: true;
  /** What stands in a ring around the part below its first step: boulders, or boulders and large mushrooms in turn. Around a camp between rocks it closes the gaps that its own boulders leave. */
  readonly ring?: 'rocks' | 'caps';
  /** Which of those mushrooms stand a little further in, because a path passes by. */
  readonly capsIn?: readonly number[];
  /** More boulders, where its own and the ring leave a gap: where, and how large. */
  readonly rocks?: readonly (readonly [right: number, up: number, size: number])[];
  /** Water in front of it that its boardwalks go over. Its own ground stays dry. */
  readonly bay?: readonly Strip[];
  /** Its steps run just as isles-land.ts has them, because they close by themselves or end at rocks. Otherwise each goes all the way around what lies above it. */
  readonly asDrawn?: true;
  /** Its ring leaves no gap at all, because there is a door in it. */
  readonly tight?: true;
  /** Its ring goes all the way around, also around what lies above its steps, which lie side by side and end at the ring. */
  readonly allAround?: true;
  /** It stands on the painted mountain, where nothing of the land changes for it. */
  readonly asIs?: true;
  /** It lies a quarter turned: people come in from the left of the screen, and what is up in isles-land.ts is to the right here. */
  readonly fromLeft?: true;
  /** Its way in runs dead straight between two even edges, as on the older lands. */
  readonly straight?: true;
  /** Smaller boulders lie in front of those of its ring, so that it looks like rocks that tumbled down and not like a fence. */
  readonly rough?: true;
  /** What stands around it lies beside the ways that pass by, and not on them. */
  readonly aside?: true;
  /** So far from its middle its ways go, in tiles, if that is further than REACH. */
  readonly reach?: number;
}
/** Those on 'camped-23' and before, spread evenly over the land. Each lies up the screen from a way, so that people see into it as they come. Never change one: a camp that goes elsewhere gets a list and a land of its own, as below. */
export const CAMPS_EVENLY: readonly CampSite[] = [
  { id: 'quiet', x: 508, z: 110, horn: [1.2, -28], joins: [[526.7, 130.8], [527.8, 135], [529.4, 137.8]], ring: 'rocks' },
  { id: 'harbour', x: 236, z: 564, horn: [-1.6, -27], joins: [[248.3, 585.2], [250.6, 588.4], [252, 590.5]], lake: 7.5 },
  { id: 'terraces', x: 635, z: 283, horn: [5.6, -28], joins: [[656.6, 302.5], [660, 306]] },
  { id: 'court', x: 379, z: 555, horn: [1.7, -28.5], joins: [[398.4, 576.5], [401.4, 580]], ring: 'caps' },
  // Small ones for one to three people, close to a way.
  { id: 'supper', x: 338, z: 154, horn: [3.4, -19], joins: [[352.7, 170.3], [353.4, 171.4]] },
  { id: 'pier', x: 286, z: 138, horn: [-8.6, -18.8], joins: [[297.1, 156.3], [297.6, 158]], lake: 8 },
  { id: 'ring', x: 374, z: 342, horn: [3, -19.4], joins: [[388, 357.6], [387.6, 361], [387, 363]] },
  { id: 'lair', x: 606, z: 190, horn: [2.6, -21.6], joins: [[622.1, 207.8], [625, 207.4]], ring: 'rocks' },
  { id: 'watch', x: 102, z: 538, horn: [6.6, -38], joins: [[132.4, 565.8], [137, 565], [142, 562.6]], ring: 'rocks', asDrawn: true },
  { id: 'den', x: 62, z: 412, horn: [3.4, -29], joins: [[82.7, 435], [86, 435.4], [89.4, 434.6]], ring: 'rocks', asDrawn: true },
  // The large one: a bay with a town around it.
  { id: 'town', x: 538, z: 622, horn: [-14, -51.6], joins: [[561.3, 676.3], [565, 677.6], [569.4, 677]], ring: 'rocks', bay: [[3, -40, 3, -20, 13.5], [-5, -21, 12, -21, 9], [18, -36, 18, -34, 8]] },
  // Each about one thing that a group has to do together. They come last, because the numbers of what stands in a camp go by its place in this list, and saved worlds know them.
  { id: 'beds', x: 448, z: 230, horn: [5.4, -28], joins: [[466.8, 248], [469, 251.4], [470, 252.6]] },
  { id: 'shields', x: 586, z: 434, horn: [3.4, -26.2], joins: [[606.1, 456.3], [604.6, 454.6]], ring: 'rocks', rocks: [[13.4, -6.1, 2.8], [-6, 18.4, 2.8]] },
  { id: 'well', x: 590, z: 514, horn: [2.6, -27.8], joins: [[609.3, 537], [615.4, 537.6], [621.6, 534]], lake: 7.5, dryBelow: true, roundEnds: true },
  { id: 'brothers', x: 482, z: 534, horn: [3.4, -28.8], joins: [[502.7, 557], [504.2, 559.6]], lake: 6.5, dryBelow: true, roundEnds: true, asDrawn: true },
  // Behind doors that open once somebody has beaten the Tollstorm, each with a hard boss at its end (features/late.ts), in two far corners of the land.
  { id: 'barracks', x: 198, z: 660, horn: [3.6, -50.4], joins: [[235.5, 701.5], [241, 694], [243, 672], [240, 640], [238, 606]], ring: 'rocks', asDrawn: true, tight: true, reach: 90 },
  { id: 'larder', x: 682, z: 584, horn: [3.6, -50.4], joins: [[719.5, 625.6], [712, 632], [697, 637], [683, 643], [664, 644], [646, 642], [632, 645]], ring: 'rocks', asDrawn: true, tight: true, reach: 90 },
  // On the second terrace of the High Peaks, up the stairs with the arch.
  { id: 'frozen', x: -278.1, z: -149.7, horn: [23.4, -17.8], joins: [[-253.2, -146]], asIs: true },
  // In front of the puzzles that teach weapons, for people who come together: three in the valley, four on the mountain, and one more in the Glowing Deeps.
  { id: 'puffball', x: 485, z: 423, horn: [3.4, -28.8], joins: [[507.6, 448.6], [510.4, 452.2]], ring: 'rocks' },
  { id: 'tower', x: 461, z: 669, horn: [3.4, -32.6], joins: [[485.8, 697], [494, 697], [504.8, 694.5]], ring: 'caps', capsIn: [9, 11] },
  { id: 'drill', x: 594, z: 567, horn: [-0.2, -30.8], joins: [[615.2, 595.6]], ring: 'rocks' },
  { id: 'band', x: -40.2, z: -75.3, horn: [-0.5, -21.5], joins: [[-51.2, -60.7]], asIs: true, fromLeft: true },
  { id: 'flock', x: -294, z: 4, horn: [17.4, -14], joins: [[-272, 6]], asIs: true },
  { id: 'pass', x: -98, z: -126, horn: [-22.5, -3.4], joins: [[-116, -107]], asIs: true },
  { id: 'quarry', x: 52, z: -284, horn: [-20, -8], joins: [[40.5, -267]], asIs: true },
  { id: 'lamps', x: 642, z: 668, horn: [3.4, -27.6], joins: [[660, 688], [666, 687], [671, 680], [672, 666], [668, 654], [663, 644.6]], ring: 'caps', rocks: [[-8.6, -6.3, 2.5], [8.6, -6.3, 2.5]], asDrawn: true, tight: true, allAround: true },
];
/** The small ones became loose groups without a horn (LOOSE in countries.ts), and the Two Brothers live with the other Grumpeaks on the mountain, as `twins`. */
const GONE: ReadonlySet<GameIsle> = new Set(['supper', 'pier', 'ring', 'lair', 'brothers']);
/** Whose boulders run out into the forest in smaller ones. Not those with a door, which would get gaps beside it. */
const ROUGH: ReadonlySet<GameIsle> = new Set(['den', 'shields', 'puffball', 'drill', 'town']);
/** More boulders around the Bramble Den, smaller the further out, so that its rocks run out into the forest. */
const DEN_ROCKS: NonNullable<CampSite['rocks']> = [[-17.5, -17, 2.2], [-20.5, -13, 1.6], [-21, -19.5, 1.2], [-25, -16, 0.9], [17.5, -18, 2.1], [20.6, -14.5, 1.5], [22, -20, 1.1], [15, -23.5, 1.2], [25.5, -17, 0.8], [-13, -24, 1.5], [-16.5, -27, 0.9], [20.5, 2, 1.8], [23.5, -2, 1.1], [-22, 3, 1.7], [-25.5, 0, 1]];
/** On the mountain the firs are painted ahead and can't be cleared, so two horns stand a step beside where they were, where no fir hides them or their board. */
const HORNS_IN_VIEW: { readonly [I in GameIsle]?: At } = { band: [-0.5, -20.4], pass: [-23.7, -3.4] };
/** Where the camps are now, most of them in the homeland of whoever lives there (countries.ts). */
export const CAMP_SITES: readonly CampSite[] = [
  ...CAMPS_EVENLY.filter(site => !GONE.has(site.id)).map((site): CampSite => ({
    ...site, aside: true, ...(ROUGH.has(site.id) && { rough: true }),
    ...(site.id === 'den' && { rocks: DEN_ROCKS }),
    horn: HORNS_IN_VIEW[site.id] ?? site.horn,
  })),
  { id: 'twins', x: 9, z: -259, horn: [9.4, -17.6], joins: [[27, -250]], asIs: true },
];
/** In front of the puzzles that teach weapons. */
const AT_PUZZLES: ReadonlySet<GameIsle> = new Set(['puffball', 'tower', 'drill', 'band', 'flock', 'pass', 'quarry', 'lamps']);
/** Those on 'camped-23', where the Too-Quiet Camp stood right below Burlwick's stump, where Becca doesn't want it. Never change it: a camp that goes elsewhere gets a list and a land of its own. */
export const CAMPS_BY_BURLWICK: readonly CampSite[] = CAMPS_EVENLY.map((site): CampSite => (site.id === 'quiet' ? { ...site, x: 482, z: 110, joins: [[500.7, 130.8], [500.4, 135], [498.4, 138]] } : site));
/** Those on 'camped-22', where the horn of the Frozen Five stood with one foot on the stairs. */
export const CAMPS_HORN_ON_STAIRS: readonly CampSite[] = CAMPS_BY_BURLWICK.map((site): CampSite => (site.id === 'frozen' ? { ...site, horn: [19.4, -19] } : site));
/** Those on 'camped-12' and 'camped-21', with straight ways in, and two horns that touched what stands beside them. */
export const CAMPS_STRAIGHT: readonly CampSite[] = CAMPS_HORN_ON_STAIRS.map((site): CampSite => ({ ...site, straight: true, ...(site.id === 'court' ? { horn: [2.6, -28.5] } : site.id === 'lair' ? { horn: [3.6, -21.6] } : {}) }));
/** Those on 'camped-11', where the Brass Band stood right behind the bridge up the mountain, and two lakes ended in spikes. */
export const CAMPS_BY_BRIDGE: readonly CampSite[] = CAMPS_STRAIGHT.map(({ roundEnds: _, ...site }): CampSite => (site.id === 'band' ? { id: 'band', x: -44, z: -38, horn: [4.6, -15], joins: [[-33.4, -29]], asIs: true, straight: true } : site));
/** Those on 'camped-10' and 'camped-20', where Three Glowing Stones stood on the Covered Pit, a small ruin. */
export const CAMPS_ON_PIT: readonly CampSite[] = CAMPS_BY_BRIDGE.map(site => (site.id === 'lamps' ? { ...site, x: 622, z: 664, joins: [[640, 684], [648, 684.4], [655, 677], [657.4, 662], [656, 644.6]] } : site));
/** Those on 'camped-9', before Three Glowing Stones had a place. */
export const CAMPS_WITHOUT_STONES = CAMPS_BY_BRIDGE.filter(site => site.id !== 'lamps');
/** Those on 'camped-7' and 'camped-8', before weapon puzzles had any. */
export const CAMPS_WITHOUT_PUZZLES = CAMPS_BY_BRIDGE.filter(site => !AT_PUZZLES.has(site.id));
/** Those on 'camped-6', before the mountain had one. */
export const CAMPS_WITHOUT_FROZEN = CAMPS_WITHOUT_PUZZLES.filter(site => site.id !== 'frozen');
/** Those on 'camped-5', before the two hard bosses had a place. */
export const CAMPS_WITHOUT_LATE = CAMPS_WITHOUT_FROZEN.filter(site => site.id !== 'barracks' && site.id !== 'larder');
/** Those on 'camped-2' and 'camped-3'. */
export const FIRST_CAMPS = CAMPS_BY_BRIDGE.slice(0, 11);
/** Those on 'camped-4', where the Watered Garden stood in the Near Woods, among people who came far too early for it. */
export const CAMPS_BEFORE: readonly CampSite[] = CAMPS_WITHOUT_LATE.map(site => (site.id === 'beds' ? { ...site, x: 519, z: 211, joins: [[540.6, 232], [542.4, 231.6]] } : site));
/** Where people come to it from the way that passes by. */
export const entranceOf = ({ joins }: Pick<CampSite, 'joins'>) => { const [x, z] = joins[joins.length - 1]!; return { x, z }; };
/** Numbers of what stands around camps begin here. */
export const CAMPS_FIRST = 2_000_000;
const EACH = 1_000, REACH = 62, STEP_HIGH = 1.9;
const COS = 0.743, SIN = 0.669;
/** So far from its middle a camp changes the land at most, for the large one. */
const SPAN: { readonly [I in GameIsle]?: number } = { town: 80, barracks: 92, larder: 92 };
const length = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** A spot of a camp by how it looks on the screen: tiles to the right and up from its middle. */
export const onSite = (site: Pick<CampSite, 'x' | 'z' | 'fromLeft'>, [r, u]: At) => { const right = site.fromLeft ? u : r, up = site.fromLeft ? -r : u; return { x: site.x + COS * right - SIN * up, z: site.z - SIN * right - COS * up }; };
export const localTo = (site: Pick<CampSite, 'x' | 'z' | 'fromLeft'>, x: number, z: number): At => { const dx = x - site.x, dz = z - site.z, right = COS * dx - SIN * dz, up = -SIN * dx - COS * dz; return site.fromLeft ? [-up, right] : [right, up]; };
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
    // Every camp asks this for every enemy several times a step, and nearly all are far away.
    const dx = x - site.x, dz = z - site.z; if (dx * dx + dz * dz > 2 * REACH * REACH) continue;
    const [r, u] = localTo(site, x, z), { ground, boards = [] } = GROUNDS[site.id];
    if (r < REACH && r > -REACH && u < REACH && u > -REACH && (inside(ground, r, u) > -around || boards.some(b => away(r, u, ...b) < 1.2 + around))) return site;
  }
  return null;
}
/** Whether `campAt` says this camp. Much faster for the many places that are far from it. */
export function isAtCamp(map: Pick<WorldMap, 'camps'>, site: CampSite, x: number, z: number): boolean { const dx = x - site.x, dz = z - site.z; return dx * dx + dz * dz <= 2 * REACH * REACH && campAt(map, x, z) === site; }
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
type Line = readonly [a: number, b: number, c: number, d: number];
/** What is bare earth: its paths, the way to it, and the places beside them. */
interface Worn { readonly paths: readonly Line[]; readonly joins: readonly Line[]; readonly dust: readonly Strip[] }
const linesOf = (points: readonly (readonly [number, number])[]): Line[] => points.slice(1).map((p, i) => [...points[i]!, ...p]);
/** How a way in swings to the left and back, away from the horn on its right: how far along, and how many tiles. */
const SWING: readonly At[] = [[0.14, -0.9], [0.28, -1.7], [0.42, -2], [0.56, -1.5], [0.7, -0.5], [0.84, 0.3]];
/** The same path with a soft bend in its first stretch, if that is long. It never bends at a step, where its stairs stand. */
function bent(path: readonly At[]): readonly At[] {
  const [[a, b], [c, d]] = path as [At, At], long = length(c - a, d - b);
  if (long < 8) return path;
  const far = Math.min(long, 18), much = Math.min(1, far / 14), x = (c - a) / long, y = (d - b) / long;
  return [path[0]!, ...SWING.map(([along, aside]): At => [a + x * far * along + y * aside * much, b + y * far * along - x * aside * much]), ...(far < long ? [[a + x * far, b + y * far] as const] : []), ...path.slice(1)];
}
const wornOf = (site: CampSite): Worn => { const { paths, dust = [] } = GROUNDS[site.id]; return { paths: paths.flatMap((path, i) => linesOf(i || site.straight ? path : bent(path))), joins: linesOf(site.joins), dust }; };
/** Further from it than this, nothing is worn. */
const WORN_TO = 12;
function wornBy(site: CampSite, { paths, joins, dust }: Worn, x: number, z: number) {
  const [r, u] = localTo(site, x, z), reach = site.reach ?? REACH;
  if (r > reach || r < -reach || u > reach || u < -reach) return 99;
  let far = Math.min(99, 0.9 - inside(dust, r, u));
  for (const [a, b, c, d] of paths) far = Math.min(far, away(r, u, a, b, c, d));
  for (const [a, b, c, d] of joins) far = Math.min(far, away(x, z, a, b, c, d));
  if (far > WORN_TO) return 99;
  const rough = (noise(x * 0.7, z * 0.7, 613) - 0.5) * 0.8;
  // In wider and narrower stretches, so that the two edges never run side by side.
  return far + (site.straight ? rough : rough - 0.15 + (noise(x * 0.27, z * 0.27, 617) - 0.5) * 1.1);
}

/** What of the camps can matter in a small square of the land. */
interface Square { readonly wet: readonly CampSite[]; readonly worn: readonly (Worn & { readonly site: CampSite })[] }
/** How wide one is, and how far its corners are from its middle at most, with some room. */
const SQUARE = 8, CORNER = 6.5;
function squareOf(sites: readonly CampSite[], x: number, z: number): Square {
  const wet: CampSite[] = [], worn: (Worn & { site: CampSite })[] = [];
  for (const site of sites) {
    const span = (SPAN[site.id] ?? 66) + SQUARE;
    if (Math.abs(x - site.x) > span || Math.abs(z - site.z) > span) continue;
    const [r, u] = localTo(site, x, z), { ground, ponds } = GROUNDS[site.id], all = wornOf(site), close = WORN_TO + CORNER;
    // One without any water only matters on its own ground, which it keeps dry.
    if (ponds?.length || site.bay || site.lake || inside(ground, r, u) > 0.6 - CORNER) wet.push(site);
    const here = { site, paths: all.paths.filter(l => away(r, u, ...l) < close), joins: all.joins.filter(l => away(x, z, ...l) < close), dust: all.dust.filter(s => 0.9 - inside([s], r, u) < close) };
    if (here.paths.length || here.joins.length || here.dust.length) worn.push(here);
  }
  return { wet, worn };
}
/** Over so many tiles the two edges of a lake blend into each other, see `roundEnds`. */
const ROUND = 9;
/** Where a site's lake is wet: above 0 on land. It never reaches the way in. */
function lakeAt(site: CampSite, x: number, z: number) {
  const [r, u] = localTo(site, x, z), { ground, ponds = [], begins } = GROUNDS[site.id];
  if (r > REACH || r < -REACH || u > REACH || u < -REACH) return 99;
  const rough = (noise(x * 0.5, z * 0.5, 611) - 0.5) * 1.2, here = inside(ground, r, u) + rough, dry = 99;
  const pond = Math.min(ponds.length ? -inside(ponds, r, u) + rough : dry, site.bay ? Math.max(here, -inside(site.bay, r, u) + rough) : dry);
  if (!site.lake) return pond;
  const edge = Math.max(here, inside((GROUNDS[site.id].boards ?? []).map(([a, b, c, d]) => [a, b, c, d, 0] as const), r, u) + rough) + site.lake, dryness = length(r - begins[0], site.dryBelow ? Math.max(0, u - begins[1] + 4) : u - begins[1] + 4) - 8.4;
  // Where the two edges meet at a narrow angle, the water would end in a spike.
  const meet = site.roundEnds ? Math.max(0, ROUND - Math.abs(edge - dryness)) : 0, outer = Math.min(edge, dryness) - meet * meet / (4 * ROUND);
  return Math.min(pond, Math.max(here, -outer));
}
const onBoards = (site: CampSite, x: number, z: number, around = 0) => { const { boards } = GROUNDS[site.id]; if (!boards) return false; const [r, u] = localTo(site, x, z); let beside = 0; for (const b of boards) { const far = away(r, u, ...b); if (far < 1.15 + around) return true; if (far < 1.5) beside++; } /* Rows that lie side by side are one floor. */ return beside > 1; };

/** From a spot of a camp to the way that leads there. */
function nearWay(site: CampSite, at: At) { const { x, z } = onSite(site, at); let far = 99; for (let i = 1; i < site.joins.length; i++) far = Math.min(far, away(x, z, ...site.joins[i - 1]!, ...site.joins[i]!)); return far; }
type PathFar = (x: number, z: number) => number;
/** So much of a path stays free to each side of its middle, and so far something goes for it at most. */
const PATH_FREE = 1, ASIDE = 3.5;
/** So much room stays around whoever blows the great horn. */
const BLOWS = 1;
/** So much further it goes to stay on the camp's side of the path. */
const INWARD = 1.5;
const WAYS_ASIDE: readonly Point[] = [[1, 0], [0.924, 0.383], [0.707, 0.707], [0.383, 0.924], [0, 1], [-0.383, 0.924], [-0.707, 0.707], [-0.924, 0.383], [-1, 0], [-0.924, -0.383], [-0.707, -0.707], [-0.383, -0.924], [0, -1], [0.383, -0.924], [0.707, -0.707], [0.924, -0.383]];
/** The same just beside a path that it would stand on: as close as it can, and inside of the camp if it can. */
function besidePath(site: CampSite, s: Scenery, path: PathFar, room = BLOWS): Scenery {
  const around = (at: Scenery) => (at.shape === undefined ? [{ x: at.x, z: at.z, radius: at.radius }] : greatSolids(at, at.shape));
  const horn = onSite(site, site.horn), blower = { x: horn.x + 0.67, z: horn.z + 0.74 };
  const free = (at: Scenery) => around(at).every(({ x, z, radius }) => length(x - blower.x, z - blower.z) - radius >= room && path(x, z) - radius >= PATH_FREE && nearWay(site, localTo(site, x, z)) - radius >= PATH_FREE);
  // Only what is too close to a path that passes by, not what was put close to the camp's own way.
  if (around(s).every(({ x, z, radius }) => path(x, z) - radius >= PATH_FREE)) return s;
  const was = inCamp(site, s.x, s.z);
  let outside: Scenery | null = null, upTo = ASIDE;
  for (let far = 0.25; far <= upTo; far += 0.25) {
    const found = WAYS_ASIDE.map(([a, b]) => ({ ...s, x: s.x + a * far, z: s.z + b * far })).filter(free);
    if (!found.length) continue;
    const best = found.reduce((most, at) => (inCamp(site, at.x, at.z) > inCamp(site, most.x, most.z) ? at : most));
    if (inCamp(site, best.x, best.z) >= was) return best;
    if (!outside) { outside = best; upTo = Math.min(ASIDE, far + INWARD); }
  }
  // A path counts for more than the room around the horn.
  return outside ?? (room ? besidePath(site, s, path, 0) : s);
}
function lay(site: CampSite, n: number, path?: PathFar): Laid {
  const { ground, rims = [], highs, stands, greats = [], boards = [], begins, rocky } = GROUNDS[site.id], drops: Drop[] = [], faces: Solid[] = [];
  const ways: Worn = { ...wornOf(site), dust: [] }, even: CampSite = { ...site, straight: true };
  rims.forEach((rim, k) => {
    // A step goes all the way around whatever lies above it, each a little further in than the one before.
    const [r, u] = rim[Math.floor(rim.length / 2)]!, loop = site.asDrawn ? rim : outline((a, b) => inside(ground, a, b) > 0.3 + k * 1.6 && b > rimAt(rim, a), [r, u + 2]);
    const step = stepDown((site.asDrawn ? loop : [...loop, ...loop.slice(0, 2)]).map(at => { const { x, z } = onSite(site, at); return [x, z] as const; }), highs?.[k] ?? STEP_HIGH, [], (x, z) => wornBy(even, ways, x, z));
    drops.push({ ...step.drop, own: true }); faces.push(...step.faces);
  });
  const scenery: Scenery[] = [], put = (kind: Scenery['kind'], at: At, size: number, shape?: number) => { const { x, z } = onSite(site, at); const s: Scenery = { id: CAMPS_FIRST + n * EACH + scenery.length, kind, x, z, radius: shape !== undefined ? 0.5 : kind === 'rock' ? 0.55 * size : kind === 'bush' ? 0.45 : 0.35, size, ...(shape !== undefined && { shape }) }; scenery.push(path ? besidePath(site, s, path) : s); };
  for (const [r, u, kind, size = 1] of stands) if (kind !== 'mushroom') put(kind, [r, u], size);
  for (const [r, u, shape, size] of greats) put('rock', [r, u], size, shape);
  (site.rocks ?? []).forEach(([r, u, size], i) => put('rock', [r, u], size, i % 2 ? 4 : 10));
  const caps: At[] = [];
  if (site.ring) {
    const around = outline((a, b) => inside(ground, a, b) > -1.7, [begins[0], begins[1] + 3]), above = rocky || site.allAround ? undefined : rims[0];
    let last: At | null = null, many = 0;
    for (const at of around) {
      const [r, u] = at;
      if (length(r - begins[0], u - begins[1]) < 5.6 || nearWay(site, at) < 3 || (last && length(r - last[0], u - last[1]) < (site.tight ? 1.4 : 2.5)) || (above && u > rimAt(above, r) + (site.bay ? 4 : 2))) continue;
      const { x, z } = onSite(site, at);
      if (lakeAt(site, x, z) < 1.6 || (rocky && greats.some(([a, b, , size]) => length(a - r, b - u) < size * 0.5 + 1.4))) continue;
      // Low ones in front, where taller ones would hide the ground behind them.
      const front = inside(ground, r, u + 2.5) > inside(ground, r, u - 2.5), size = (front ? (site.tight ? 2.05 : 1.75) : 2.7) + 0.5 * noise(r, u, 631 + n);
      // No mushroom stands in front, because its cap would hide what is behind it.
      if (site.ring === 'caps' && !front && many % 2) { caps.push(at); many++; } else put('rock', at, size, [0, 2, 4, 5, 10, 11, 3][many++ % 7]!);
      last = at;
      // So many tiles further out, and a little to the side.
      const a = inside(ground, r + 0.5, u) - inside(ground, r - 0.5, u), b = inside(ground, r, u + 0.5) - inside(ground, r, u - 0.5), steep = length(a, b);
      if (site.rough && steep > 0.1) for (const [salt, out, big] of [[633, 1.7, 1.5], [637, 3.1, 0.95], [639, 4.8, 0.6]] as const) {
        const roll = noise(r * 0.9, u * 0.9, salt), aside = (noise(r, u, salt + 1) - 0.5) * 3, spot: At = [r - a / steep * out + b / steep * aside, u - b / steep * out - a / steep * aside], { x, z } = onSite(site, spot);
        if (roll > 0.42 && wornBy(even, ways, x, z) > 2.2 + big && lakeAt(site, x, z) > 1.6) put('rock', spot, big * (0.8 + 0.5 * roll), [4, 10, 2, 5][many % 4]!);
      }
    }
  }
  /** So far from the ends of the planks, or the foam around these shows past them. */
  const DECK_IN = 1.3;
  const decks = boards.flatMap(([a, b, r, u]) => { const long = length(r - a, u - b), parts = Math.ceil((long - 2 * DECK_IN) / 0.9), at = (i: number) => (DECK_IN + (long - 2 * DECK_IN) * i / parts) / long; return Array.from({ length: parts + 1 }, (_, i): Deck => ({ ...onSite(site, [a + (r - a) * at(i), b + (u - b) * at(i)]), cos: 1, sin: 0, long: 0, wide: 1.9, high: 0.2 })); });
  return { site, drops, faces, scenery, caps, decks };
}

/** Where the large mushrooms of its ring stand. */
export const capsOf = (site: CampSite) => (site.ring === 'caps' ? lay(site, Math.max(0, CAMP_SITES.indexOf(site))).caps.map(([r, u], n): At => (site.capsIn?.includes(n) ? [r - 1.3, u] : [r, u])) : []);

/** With `free`, the boulders of a camp stand beside the paths that pass by it, and not on them. */
export function withCamps(land: WorldMap, sites: readonly CampSite[] = CAMPS_EVENLY, free = false): WorldMap {
  const old = land.wild!, { size } = land, all = sites.map((site, n) => lay(site, n, free ? old.path : undefined)).filter(one => !one.site.asIs);
  /** The camps whose ground, or what they change around it, may reach here. Two can lie close together. */
  const near = (x: number, z: number) => { let found: Laid[] | null = null; for (const one of all) { const { site } = one, wide = SPAN[site.id] ?? 66; if (x > site.x - wide && x < site.x + wide && z > site.z - wide && z < site.z + wide) (found ??= []).push(one); } return found; };
  // Ground is asked for thousands of times while someone walks, and up to four camps reach over one spot. So each small square of the land knows once what of them can matter there. It leaves out only what can't change the answer.
  const squares = new Map<number, Square>();
  const squareAt = (x: number, z: number): Square => {
    const a = Math.floor(x / SQUARE), b = Math.floor(z / SQUARE), key = (b + 500) * 10_000 + a + 500;
    let square = squares.get(key);
    if (!square) squares.set(key, square = squareOf(all.map(one => one.site), (a + 0.5) * SQUARE, (b + 0.5) * SQUARE));
    return square;
  };
  const reaches = (site: CampSite, x: number, z: number) => { const wide = SPAN[site.id] ?? 66; return x > site.x - wide && x < site.x + wide && z > site.z - wide && z < site.z + wide; };
  const shore = (x: number, z: number) => {
    let far = old.shore(x, z);
    for (const site of squareAt(x, z).wet) if (reaches(site, x, z)) { const wet = lakeAt(site, x, z); far = inCamp(site, x, z) > 0.6 ? wet : Math.min(far, wet); }
    return far;
  };
  // The path and its bare earth are nearly always asked for at the same spot, one after the other.
  let lastX = NaN, lastZ = NaN, lastWay = 99;
  const way = (x: number, z: number) => {
    if (x === lastX && z === lastZ) return lastWay;
    let far = 99;
    for (const worn of squareAt(x, z).worn) if (reaches(worn.site, x, z)) far = Math.min(far, wornBy(worn.site, worn, x, z));
    lastX = x; lastZ = z;
    return lastWay = far;
  };
  const stays = (s: Scenery) => {
    const ones = near(s.x, s.z);
    return !ones || ones.every(one => staysBy(one, s));
  };
  const staysBy = ({ site, drops }: Laid, s: Scenery) => {
    const tree = s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'pine', grand = s.kind === 'grand', room = grand ? 3.2 : tree ? 1.8 : 1.1, far = -inCamp(site, s.x, s.z);
    if (far < room + (site.ring ? 1.6 : 0) || way(s.x, s.z) < room + 0.6 || lakeAt(site, s.x, s.z) < room || onBoards(site, s.x, s.z, room) || (far < 12 && drops.some(({ rim }) => rim.some(([x, z]) => length(x - s.x, z - s.z) < room + 1.4)))) return false;
    // No treetop hides the ground of a camp or the way in.
    if (tree || grand) for (let up = 1; up <= (grand ? 11 : 6); up++) if (inCamp(site, s.x - SIN * up, s.z - COS * up) > 0 || way(s.x - SIN * up, s.z - COS * up) < 1.4) return false;
    return true;
  };
  /** The same rock a little further from the way that passes by, if it would lie on it. */
  const offWay = (s: Scenery): Scenery => {
    let { x, z } = s;
    for (let i = 0; i < 8 && old.path(x, z) < s.size * 0.55 + 1.5; i++) { const a = old.path(x + 0.5, z) - old.path(x - 0.5, z), b = old.path(x, z + 0.5) - old.path(x, z - 0.5), long = length(a, b) || 1; x += a / long * 0.5; z += b / long * 0.5; }
    return { ...s, x, z };
  };
  const known = new Map<number, Scenery[]>(), found = all.flatMap(one => (one.site.aside ? one.scenery.map(offWay) : one.scenery)), gone = new Set<number>();
  const scenery = listsKnown() ? [] : land.scenery.filter(s => stays(s) || (gone.add(s.id), false)).concat(found);
  const wild: Wild = {
    ...old, shore, path: (x, z) => Math.min(old.path(x, z), way(x, z)), earthen: (x, z) => Math.min((old.earthen ?? old.path)(x, z), way(x, z)),
    decks: [...old.decks ?? [], ...all.flatMap(one => one.decks)], drops: [...old.drops ?? [], ...all.flatMap(one => one.drops)],
    scenery: (cx, cz) => { const key = (cz + 50) * 1000 + cx; let list = known.get(key); if (!list) known.set(key, list = [...old.scenery(cx, cz).filter(stays), ...found.filter(s => Math.floor(s.x / CHUNK) === cx && Math.floor(s.z / CHUNK) === cz)]); return list; },
  };
  const tiles = land.tiles.map((tile, i): Tile => {
    const x = (i % size) + 0.5, z = Math.floor(i / size) + 0.5, ones = near(x, z);
    if (!ones) return tile;
    for (const { site } of ones) if (lakeAt(site, x, z) < -0.1) return onBoards(site, x, z) ? 'grass' : 'water';
    // A pond that was here before ends where a camp begins.
    const dry = tile === 'water' && ones.some(({ site }) => inCamp(site, x, z) > 0.6) ? 'grass' : tile;
    return dry === 'grass' && way(x, z) < 1 ? 'path' : dry;
  });
  const solids = [...(land.solids ?? []).filter(s => s.of === undefined || !gone.has(s.of)), ...all.flatMap(one => one.faces), ...found.flatMap(s => (s.shape === undefined ? [] : greatSolids(s, s.shape)))];
  return { ...land, tiles, scenery, solids, wild, camps: sites };
}

// Hiding places out in the wild, off the paths, in worlds with gear on land with areas: each kind of place has one, two or three looks of its own, on the beach and the mountain too.
// Whoever looks inside finds a crop of that place with a seed for the farm, and something else. They fill up again.
import type { Adventure } from '../adventure';
import { HIDEAWAY, type HideawayLook } from '../hideaways';
import { chance } from '../forest';
import { CROPS, type CropId } from '../crops';
import { isGathered, listItems, type ItemId } from '../items';
import type { Land } from '../land';
import { campAt } from '../camps-land';
import { CLIMB_FREE } from '../climb';
import { onClimbPath } from './off-paths';
import { fromMountain, mountainOf } from '../mountain';
import { far } from '../numbers';
import { ACORNS, FARM_ONLY, hasPlenty } from '../plenty';
import { FIND_TEACHES } from '../professions';
import { inCanoesWay } from '../ride';
import type { Player } from '../world';
import { ON_WIDE_MOUNTAIN, peakAt, placeOf, shareSlowly, type Place } from './area-mix';
import { findPage } from './cooking';
import { luckyFind } from './drops';
import type { Feature } from './feature';
import { found, haulOf, luckOf, manyOfFind } from './found';
import { behindGrand, closedWithGear, hidden } from './gathering';
import { isOut } from './gathering-wide';
import { inHollow, open, shuffled, spreadOut, type Spot } from './gathering-spots';
import { isIntro } from './guide-steps';
import { gainXp, XP } from './levels';

/** Raise it after a change to where they are: worlds that people play in then get them anew. Saved as a note. */
const ROUND = 2, NOTE = 'finds:round', roundOn = (land: Land) => (land.map.mountain === 'climb' ? `${ROUND} climb` : ROUND);
/** The places of area-mix.ts, the sand, and the areas of the mountain. */
type Where = Place | 'beach' | `peak-${string}`;
interface Holds { /** How many there are. Most are between the giant flowers, where people looked around and found little. */ readonly many: number; /** They take turns. */ readonly looks: readonly HideawayLook[]; /** What can be in one: a crop that grows there, and one of the other things. */ readonly crops: readonly CropId[]; readonly things: readonly { readonly [I in ItemId]?: number }[] }
const down: Holds = { many: 3, looks: ['downnest', 'burrow'], crops: ['dewberry', 'unicorn_carrot'], things: [{ soft_fur: 2 }, { golden_acorn: 1 }] };
const HOLDS: { readonly [W in Where]?: Holds } = {
  meadow: { many: 16, looks: ['log'], crops: ['dewberry', 'starberry', 'unicorn_carrot'], things: [{ golden_acorn: 1 }, { branch: 4 }, { soft_fur: 1 }] },
  flowers: { many: 16, looks: ['bud', 'bell', 'seedpod'], crops: ['bellsquash'], things: [{ beeswax: 2 }, { gem_seed: 2 }, { glow_gem: 3 }, { golden_acorn: 1 }] },
  giants: { many: 9, looks: ['root', 'giantacorn', 'log'], crops: ['acorn_squash'], things: [{ golden_acorn: 1 }, { soft_fur: 2 }] },
  birches: { many: 9, looks: ['birchstump', 'leafpile', 'log'], crops: ['unicorn_carrot'], things: [{ whirl_feather: 1 }, { golden_acorn: 1 }] },
  brook: { many: 7, looks: ['nook', 'log'], crops: ['dewberry'], things: [{ reed: 3 }, { wobble_stone: 1 }] },
  'region-honey': { many: 3, looks: ['comb', 'honeyjar'], crops: ['starberry', 'bellsquash'], things: [{ beeswax: 3 }, { glow_gem: 2 }] },
  'region-down': down, 'region-down2': down,
  beach: { many: 8, looks: ['barrel', 'spiralshell'], crops: ['starberry', 'dewberry'], things: [{ reed: 3 }, { glow_gem: 2 }, { amber: 1 }] },
  hollow: { many: 8, looks: ['cap'], crops: ['glowcap'], things: [{ glowcap: 3 }, { moon_moss: 1 }] },
  caps: { many: 8, looks: ['trumpet', 'cap'], crops: ['glowcap'], things: [{ wobble_stone: 1 }, { golden_acorn: 1 }] },
  glow: { many: 7, looks: ['lampod', 'glowstone'], crops: ['glowcap'], things: [{ glowcap: 4 }, { bell_petal: 1 }] },
  shelves: { many: 7, looks: ['shelfstump', 'fallenshelf'], crops: ['heartbeet'], things: [{ moon_moss: 2 }, { thistle_tuft: 2 }] },
  puffs: { many: 8, looks: ['crackedpuff', 'puffnest'], crops: ['bilberry'], things: [{ whirl_feather: 1 }, { glowcap: 3 }] },
  'peak-pillars': { many: 3, looks: ['cairnniche', 'cloudnest'], crops: ['cloudberry', 'edelweiss'], things: [{ cloud_wool: 1 }, { whirl_feather: 1 }] },
  'peak-larch': { many: 3, looks: ['needleheap', 'nest'], crops: ['cloudberry'], things: [{ golden_acorn: 1 }, { horn_chip: 1 }] },
  'peak-springs': { many: 3, looks: ['steamcone', 'warmbowl'], crops: ['cloudberry'], things: [{ glow_gem: 3 }, { reed: 3 }] },
  'peak-firs': { many: 3, looks: ['snowhole', 'bigcone'], crops: ['cloudberry', 'edelweiss'], things: [{ cloud_wool: 2 }, { horn_chip: 1 }] },
  'peak-crystal': { many: 3, looks: ['geode', 'crystalnook'], crops: ['edelweiss'], things: [{ cloud_wool: 1 }, { iron_nugget: 1 }] },
  'peak-lake': { many: 3, looks: ['iceblock', 'icehole'], crops: ['edelweiss', 'cloudberry'], things: [{ cloud_wool: 1 }, { reed: 3 }] },
  // Only on the larger mountain.
  'peak-foot': { many: 3, looks: ['nest', 'needleheap'], crops: ['cloudberry', 'edelweiss'], things: [{ cloud_wool: 1 }, { horn_chip: 1 }] },
  'peak-peaks': { many: 4, looks: ['snowhole', 'crystalnook'], crops: ['edelweiss'], things: [{ cloud_wool: 2 }, { horn_chip: 1 }] },
};
const whereIs = (land: Land, at: Spot): Where => { if (land.map.mountain && mountainOf(land.map).isBeyond(at.x, at.z)) return `peak-${peakAt(at)?.id ?? 'first'}`; return (land.map.wild?.coast?.sand(at.x, at.z) ?? 0) > 0 ? 'beach' : placeOf(land, at); };
/** In tiles: how finely spots are tried, how far off the paths and from the start they are, and how near people share what one holds. */
const WHERE = { fine: 4, path: 3.2, start: 45, shares: 8, /** From the water and the grass, on the beach. */ sand: 1.2, /** On the mountain, from what lies there on level ground, and from cliffs and trees. */ beside: [1.8, 2.5, 3.2], room: 0.65 } as const;
/** How often there is a page of a recipe in one too, or a lucky find that this person doesn't have. */
const PAGE = 0.2, LUCKY = 0.1;
const OLDEST: ReadonlySet<string> = new Set<HideawayLook>(['bud', 'log', 'cap']);
/** Kept once somebody jumped to a subbiome to look the world over, who then sees them before the first trail is through. */
const EARLY = 'finds:early';
export const layEarly = (adventure: Adventure) => { if (!adventure.recall(EARLY)) adventure.remember(EARLY, true); };
/** What each person finds on top in the first of each of the oldest three. */
const FIRST: { readonly [I in ItemId]?: number } = { golden_acorn: 1 };

/** Up there only the drawing knows where the ground is level, so they lie a few steps from what was put there by hand. If the mountain changes, they go along with that. */
function onPeaks(land: Land): Map<Where, Spot[]> {
  const known = Object.values(ON_WIDE_MOUNTAIN).flat(), found = new Map<Where, Spot[]>();
  if (!land.map.mountain) return found;
  if (land.map.mountain === 'climb') return new Map([...CLIMB_FREE].map(([area, spots]) => [`peak-${area === 'bridges' ? 'pillars' : area}`, spots.filter(s => !onClimbPath(land, s, WHERE.beside[0]))]));
  const roomIn = (u: number, v: number) => mountainOf(land.map).roomIn(u, v);
  for (const [u, v] of known) for (const out of WHERE.beside) for (let i = 0; i < 8; i++) {
    const a = u + out * TURNS[i]![0], b = v + out * TURNS[i]![1], spot = fromMountain(a, b), where = whereIs(land, spot), room = where === 'peak-pillars' ? 0 : WHERE.room; // hardly any room between the pillars
    // Not behind a tree, which would hide it from the camera.
    if (/larch|firs/.test(where) && [-0.8, 0, 0.8].some(x => [1.5, 2.5].some(y => roomIn(a + x, b + y) <= 0.05))) continue;
    if (!HOLDS[where] || TURNS.some(([x, y]) => roomIn(a + x * room, b + y * room) < 0.4) || known.some(([x, y]) => Math.hypot(x - a, y - b) < 1.7)) continue;
    const there = found.get(where);
    if (there) there.push(spot); else found.set(where, [spot]);
  }
  return found;
}
const TURNS = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]] as const;

/** Goes over the whole land, so it rests after a few rows and after each place, or everyone would notice. All of them come at once at the end, so a world that closes in between has either the old ones or the new ones. */
function* lay(adventure: Adventure): Generator<void, void> {
  const { land } = adventure, { size, wild, spawn } = land.map, spots = new Map<Place, Spot[]>(), sand: Spot[] = [], { coast } = land.map.wild!, { fine } = WHERE;
  for (let z = 0; z < size; z += fine) {
    if (z % (fine * 6) === 0) yield;
    for (let x = 0; x < size; x += fine) {
      const spot = { x: Math.round((x + chance(x, z, 971) * fine) * 100) / 100, z: Math.round((z + chance(x, z, 972) * fine) * 100) / 100 };
      if (coast && coast.sand(spot.x, spot.z) > WHERE.sand && coast.land(spot.x, spot.z) > WHERE.sand && far(spot, spawn) > WHERE.start) { sand.push(spot); continue; }
      if (land.beyond(spot.x, spot.z) || wild!.path(spot.x, spot.z) < WHERE.path || wild!.shore(spot.x, spot.z) < 1.5 || far(spot, spawn) < WHERE.start || !isOut(land, spot)) continue;
      const place = placeOf(land, spot), there = spots.get(place);
      if (there) there.push(spot); else if (HOLDS[place]) spots.set(place, [spot]);
    }
  }
  const free = open(land, closedWithGear(adventure), () => false), behind = behindGrand(land), chosen: (Spot & { look: HideawayLook })[] = [];
  const others = () => [...adventure.things.values()].filter(t => t.kind !== 'hideaway');
  const take = (where: Where, there: readonly Spot[]) => chosen.push(...there.map((s, i) => ({ ...s, look: HOLDS[where]!.looks[i % HOLDS[where]!.looks.length]! })));
  const apart = function* (where: Where, there: readonly Spot[], clear: (s: Spot) => boolean): Generator<void, void> {
    const order = shuffled(there, 975);
    let best: Spot[] = [];
    for (let gap = 45; gap > 4 && best.length < HOLDS[where]!.many; gap *= 0.8) { const next = yield* spreadOut(order, HOLDS[where]!.many, gap, clear); if (next.length > best.length) best = next; }
    take(where, best);
  };
  for (const [place, there] of spots) {
    yield;
    const all = others(), clear = (s: Spot) => land.isFree(s.x, s.z, 1) && !hidden(land, s.x, s.z) && free(s) && !behind(s) && all.every(t => Math.abs(t.x - s.x) > 2 || Math.abs(t.z - s.z) > 2);
    take(place, yield* shareSlowly(land, there, { [place]: HOLDS[place]!.many }, 973, clear, 60));
  }
  yield;
  // Not in the way of the canoe, nor of the trader.
  const all = others(), clear = (s: Spot) => land.isFree(s.x, s.z, 1) && all.every(t => far(t, s) > 2);
  yield* apart('beach', sand, s => clear(s) && !hidden(land, s.x, s.z) && all.every(t => (t.kind !== 'canoe' && t.kind !== 'trader') || far(t, s) > 6) && (wild!.river?.ride?.landing ?? []).every(([x, z]) => far(s, { x, z }) > 6) && !inCanoesWay(wild!.river, s.x, s.z, 3));
  for (const [where, there] of onPeaks(land)) { yield; yield* apart(where, there, s => clear(s) && !campAt(land.map, s.x, s.z)); }
  for (const old of [...adventure.thingsOf('hideaway')]) adventure.remove(old);
  for (const { x, z, look } of chosen) { adventure.clearGround(x, z); adventure.add('hideaway', x, z, { look }); }
  adventure.remember(NOTE, roundOn(land));
}
/** Worlds where they are being laid right now. */
const laying = new WeakMap<Adventure, Generator<void, void>>();

/** One of these, by chance. */
const oneOf = <T>(adventure: Adventure, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(adventure.random() * list.length))]!;
/** The other thing in one. Where that would be a golden acorn, it mostly is something else from there (ACORNS in plenty.ts). */
function thingIn(adventure: Adventure, { things }: Holds) {
  const thing = oneOf(adventure, things);
  return thing.golden_acorn && adventure.random() >= ACORNS.hiding ? oneOf(adventure, things.filter(t => !t.golden_acorn)) : thing;
}
function find(adventure: Adventure, player: Player, look: string, gives: { readonly [I in ItemId]?: number }) {
  const note = `finds:first:${look}:${adventure.key(player)}`, first = OLDEST.has(look) && !adventure.recall(note), lucky = adventure.random() < LUCKY * luckOf(adventure, player) ? luckyFind(adventure, player) : null, all: { [I in ItemId]?: number } = {};
  // Seeds are for the farm, so nobody's level changes how many there are.
  for (const [item, count] of listItems(gives)) all[item] = isGathered(item) ? haulOf(adventure, player, { [item]: count }, 'hidden', 'hideaway')[item] ?? 0 : count;
  for (const [item, count] of Object.entries({ ...(first && FIRST), ...(lucky && { [lucky]: manyOfFind(adventure, player) }) })) all[item as ItemId] = (all[item as ItemId] ?? 0) + count!;
  if (first) adventure.remember(note, true);
  adventure.give(player, all);
  found(adventure, player, 'hideaway', FIND_TEACHES.hideaway);
  gainXp(adventure, player, XP.gather, 'gather');
  adventure.news('bag', { got: lucky ?? (Object.keys(gives)[0] as ItemId) }, player);
}

export const finds: Feature = {
  gear: true,
  step(adventure) {
    for (const thing of adventure.things.values()) if (thing.kind === 'hideaway' && thing.state.open && adventure.now >= Number(thing.state.until)) adventure.change(thing, { open: false, until: 0 });
    // Nothing for later lies around on the longer first trail.
    if (!adventure.land.map.places || !adventure.land.map.wild?.area || adventure.recall(NOTE) === roundOn(adventure.land) || (isIntro(adventure) && !adventure.recall(EARLY))) return;
    const work = laying.get(adventure) ?? lay(adventure);
    laying.set(adventure, work);
    if (adventure.goOn(work).done) laying.delete(adventure);
  },
  use: {
    hideaway(adventure, player, thing) {
      if (thing.state.open) return;
      const purple = inHollow(adventure.land, thing) > 0.5, holds = HOLDS[whereIs(adventure.land, thing)] ?? HOLDS[purple ? 'hollow' : 'meadow']!, crop: CropId = oneOf(adventure, holds.crops), { fruit, seed } = CROPS[crop], bare = hasPlenty(adventure.land.map) && FARM_ONLY.includes(crop), gives = { [seed]: bare ? 2 : 1, ...(!bare && { [fruit]: 2 }), ...thingIn(adventure, holds) };
      adventure.change(thing, { open: true, until: adventure.now + HIDEAWAY.back });
      for (const one of adventure.players.values()) if (far(one, thing) < WHERE.shares) find(adventure, one, String(thing.state.look), gives);
      if (adventure.random() < PAGE) findPage(adventure, purple ? 'hollow' : 'forest', player);
    },
  },
};

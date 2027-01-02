// The areas of a wide land (REGIONS in rules/wide-map.ts), each with one kind of enemy: what stands in them, and the chests that the imps in the camps guard.
// Who lives there is in dens.ts.
import { onSite } from '../camps-land';
import { around, type Country } from '../countries';
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { far } from '../numbers';
import { beside } from './cairns';
import { staysShut } from './chest';
import { LANDMARK_RADIUS, type LandmarkLook, type Thing } from '../things';
import type { Player } from '../world';
import type { Region } from '../wide-map';
import { areDensPlanned, densOf, impsIn, rouse } from './combat';
import { luckyFind } from './drops';
import type { Feature } from './feature';
import { hides } from './gathering';
import { isHidden, scenerySeenFrom } from './views';
import { spotOf, standsOf, VILLAGE, VILLAGES, villageOf, type Village } from './villages';

/** One thing to stand in an area: its look, how far from the middle, which way in radians, and its quarter turns. */
type Mark = readonly [look: LandmarkLook, out: number, way: number, turn?: number];
const ring = (look: LandmarkLook, count: number, out: number, from = 0): Mark[] => Array.from({ length: count }, (_, i): Mark => [look, out + ((i * 7) % 3 - 1) * 0.7, from + (i / count) * Math.PI * 2, i % 4]);
/** Short stretches of palisade around a camp, with wide gaps between them. */
const palisade = (stretches: number, each: number, out: number, from: number): Mark[] => Array.from({ length: stretches * each }, (_, i): Mark => ['stakes', out, from + Math.floor(i / each) / stretches * Math.PI * 2 + (i % each) * 0.98 / out]);
const camp = (out: number, tents: number, from: number): Mark[] => [['fire', 0, 0], ...ring('tent', tents, out * 0.52, from + 0.5).map(([look, far, way, turn = 0]): Mark => [look, far, way, turn % 2]), ...palisade(5, 5, out, from), ['banner', out, from - 0.32], ['banner', out, from + 5 * 0.98 / out + 0.32]];
/** Spread over the whole area, as seeds sit in a sunflower. */
const strewn = (looks: readonly LandmarkLook[], count: number, out: number): Mark[] => Array.from({ length: count }, (_, i): Mark => [looks[i % looks.length]!, Math.sqrt((i + 0.6) / count) * out, i * 2.4, i % 4]);
const STANDS: { readonly [region: string]: readonly Mark[] } = {
  camp: camp(10.4, 4, -1.2), camp2: camp(9.6, 5, 2.2),
  down: strewn(['thistle', 'thistle', 'thistles'], 24, 14), down2: strewn(['thistle', 'thistles', 'thistle'], 22, 14),
  honey: strewn(['honeypot', 'skep', 'honeypot'], 15, 12), caps: strewn(['caps', 'caps', 'smallcaps'], 17, 14),
  spin: strewn(['whorl', 'whorl', 'pinwheel'], 18, 15), bells: strewn(['bellflower'], 18, 16),
};
/** What each camp's chest gives everyone near it, and where it stands, in tiles from the middle. */
const CHESTS: { readonly [region: string]: { readonly x: number; readonly z: number; readonly gives: { readonly [I in ItemId]?: number } } } = {
  camp: { x: 2.6, z: -3.2, gives: { golden_acorn: 1, gem_seed: 2, thistle_tuft: 2, stone: 4, branch: 6 } },
  camp2: { x: -2.4, z: -3, gives: { golden_acorn: 2, gem_seed: 3, thistle_tuft: 4, moon_moss: 2, soft_fur: 2 } },
};
/** Nobody opens it while an enemy is this close to it. `shares`: who stands this near gets as much as whoever opens it. */
export const CHEST = { guards: 11, shares: 14, back: 10 * 60_000 } as const;

/** Whether this enemy keeps a camp's chest shut. The browser asks too, for the lock over it. */
export const guardsIt = (imp: { kind: string; state: string; x: number; z: number }, chest: { x: number; z: number }, /** For a chest with others close by that don't mind it. */ within: number = CHEST.guards) => imp.state !== 'dead' && far(imp, chest) < within;

const areasOf = (adventure: Adventure): readonly Region[] => (adventure.gear ? adventure.land.map.places?.regions ?? [] : []);

function build(adventure: Adventure, region: Region, village: Village) {
  const { land } = adventure, chest = spotOf(region, village.chest), { x, z } = land.nearestFree(chest.x, chest.z), stood: { x: number; z: number; r: number }[] = [{ x, z, r: 1.2 }];
  adventure.clearGround(x, z);
  adventure.add('camp_chest', x, z, { region: region.id });
  // Where they live and fight nothing tall grows.
  for (const home of village.homes) { const at = spotOf(region, home); for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (dx * dx + dz * dz < 7) adventure.clearGround(at.x + dx, at.z + dz); }
  for (const { look, at, turn } of standsOf(village)) {
    const spot = spotOf(region, at), x = Math.round(spot.x * 100) / 100, z = Math.round(spot.z * 100) / 100, r = LANDMARK_RADIUS[look];
    // Nothing solid in a tree or in water, on the path, or against the chest.
    if (r && (!land.isFree(x, z, r * 0.8) || (land.map.wild?.path(x, z) ?? 9) < r + 0.7 || stood.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r))) continue;
    for (const [dx, dz] of r > 0.6 ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const : [[0, 0]] as const) adventure.clearGround(x + dx, z + dz);
    adventure.add('landmark', x, z, { look, turn });
  }
}
/** How far the ground is covered by what people walk over, which has no radius. */
const LIES: { readonly [L in LandmarkLook]?: number } = { warrug: 2.6, bedroll: 1 };
/** Bushes that grow over what the imps put up go, and so do flowers under a rug. Worlds that had their villages before get this once too. */
function tidy(adventure: Adventure, region: Region, village: Village) {
  const { land } = adventure, bushes = land.map.scenery.filter(s => s.kind === 'bush' && far(s, region) < region.radius + 9 && !land.felled.has(s.id));
  for (const { look, at } of standsOf(village)) {
    const spot = spotOf(region, at), lies = LIES[look] ?? 0;
    for (let dx = -lies; dx <= lies; dx++) for (let dz = -lies; dz <= lies; dz++) if (Math.hypot(dx, dz) <= lies) adventure.clearGround(spot.x + dx, spot.z + dz);
    if (look !== 'wall' && look !== 'wallface') for (const bush of bushes) if (Math.hypot(bush.x - spot.x, bush.z - spot.z) < LEAVES * bush.size + Math.max(lies, LANDMARK_RADIUS[look])) adventure.fell(bush.id);
  }
}
/** How far a bush's leaves reach, for its size. */
const LEAVES = 1.3;
function furnish(adventure: Adventure, region: Region) {
  const { land } = adventure, { scenery } = land.map, near = scenery.filter(s => far(s, region) < region.radius + 9), stood: { x: number; z: number; r: number }[] = [];
  const fits = (x: number, z: number, r: number, gap: number) => land.isFree(x, z, r + 0.15) && !land.inMarket(x, z) && !near.some(s => hides(s, x, z)) && stood.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r + gap) && (land.map.wild?.path(x, z) ?? 9) > r + 0.6 && (land.map.wild?.shore(x, z) ?? 9) > 1;
  const chest = CHESTS[region.id];
  if (chest) {
    const { x, z } = land.nearestFree(region.x + chest.x, region.z + chest.z);
    adventure.clearGround(x, z);
    adventure.add('camp_chest', x, z, { region: region.id });
    stood.push({ x, z, r: 0.5 });
  }
  for (const [look, out, way, turn = 0] of STANDS[region.id] ?? []) {
    const x = Math.round((region.x + Math.sin(way) * out) * 100) / 100, z = Math.round((region.z + Math.cos(way) * out) * 100) / 100, r = LANDMARK_RADIUS[look];
    // Stakes stand side by side. Between all others people can walk.
    if (!fits(x, z, r, look === 'stakes' ? -0.1 : 0.9)) continue;
    for (const [dx, dz] of r > 0.6 ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const : [[0, 0]] as const) adventure.clearGround(x + dx, z + dz);
    adventure.add('landmark', x, z, { look, turn });
    stood.push({ x, z, r });
  }
}

/** Around each home of a people's own country, by how it looks on the screen: tiles to the right and up. Its burrow is behind it. */
const AT_HOME: readonly (readonly [look: LandmarkLook, right: number, up: number, turn?: number])[] = [['burrow', 0, 3.4], ['drygrass', -2.6, 2.9], ['drygrass', 2.5, 3.1, 1], ['thistles', 3.9, 1], ['thistle', -3.7, 0.6], ['drygrass', -3.2, -2.4, 2], ['thistle', 3, -2.6]];
/** So far apart are the prints that lead along a trail, in tiles. */
const PRINTS = 2.6;
/** What shows who lives in a country (rules/countries.ts): scratched trunks beside the way, thistles and dry grass, a burrow at each home, and prints along the trails, also over the way. */
function inhabit(adventure: Adventure, country: Country) {
  const { land } = adventure, { wild } = land.map, stood: { x: number; z: number; r: number }[] = [], r2 = (n: number) => Math.round(n * 100) / 100;
  const put = (look: LandmarkLook, x: number, z: number, turn = 0) => {
    const r = LANDMARK_RADIUS[look], lies = look === 'pawprints';
    const spot = (lies ? [{ x, z }] : around(x, z)).find(o => land.isFree(o.x, o.z, r + 0.1) && !stood.some(s => Math.hypot(s.x - o.x, s.z - o.z) < s.r + r + (lies ? 0 : 0.5)) && (lies || (wild?.path(o.x, o.z) ?? 9) > r + 1.5));
    if (!spot) return;
    ({ x, z } = spot);
    if (!lies) for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(x + dx, z + dz);
    adventure.add('landmark', r2(x), r2(z), { look, turn }); stood.push({ x, z, r: lies ? 0.3 : r });
  };
  for (const [look, x, z, turn] of country.marks) put(look, x, z, turn);
  for (const [x, z] of country.region.homes) for (const [look, right, up, turn] of AT_HOME) { const at = onSite({ x, z }, [right, up]); put(look, at.x, at.z, turn); }
  for (const trail of country.trails) for (let i = 1, left = 0.6; i < trail.length; i++) {
    const [a, b] = trail[i - 1]!, [c, d] = trail[i]!, long = Math.hypot(c - a, d - b);
    // Prints look in one of four ways, whichever is closest to how the trail runs.
    for (; left < long; left += PRINTS) put('pawprints', a + (c - a) * left / long, b + (d - b) * left / long, ((Math.round(Math.atan2(c - a, d - b) / (Math.PI / 2)) % 4) + 4) % 4);
    left -= long;
  }
}

/** Where the signs of the strongholds stand (hunts.ts), so that people see from a distance what they walk into. They aren't things, because homes are somewhere else after each start. Nobody bumps into one. */
const signs = new WeakMap<Adventure, { at: { x: number; z: number }[]; next: number }>();
/** How often it looks whether the group has come far enough for them, in milliseconds. */
const SIGNS = 5000;
/** How far from the middle of its home a sign may stand, in tiles, and where on the screen it has to show: its foot and stakes, and the pennants on both sides of its pole. */
const ASIDE = [0, 1.5, 2.5, 3.5, 4.5, 5.5], SHOWS = [[0, 0], [0, 1.2], [-1.3, 2.4], [1.3, 2.4], [-1.3, 3.2], [1.3, 3.2]] as const;
/** How far up the screen behind its foot the ground is that its pennants cover, in tiles, and how far apart two signs are at least: a camp with two such homes needs one. */
const COVERS = 3.4, APART = 16;
/** Whether a sign there would stand on a large rug, or hide one or a chest. */
const isInTheWay = (land: Adventure['land'], o: { x: number; z: number }) => {
  const near = (t: Thing, reach: number) => [0, 0.5, 1].some(part => Math.hypot(t.x - o.x + 0.669 * COVERS * part, t.z - o.z + 0.743 * COVERS * part) < reach);
  return [...land.ofKind('landmark')].some(t => t.state.look === 'warrug' && near(t, 3.5)) || [...land.ofKind('camp_chest')].some(t => near(t, 1.9));
};
/** Whether its stakes would stand in something of the camp, such as a honey pot. */
const isInSomething = (land: Adventure['land'], o: { x: number; z: number }) => [...land.ofKind('landmark')].some(t => Math.hypot(t.x - o.x, t.z - o.z) < 2);
/** Where each sign stands, by its home. Looking through the trees takes a while, so it is done once. */
const stands = new WeakMap<object, { x: number; z: number }>();
/** The closest place to the middle of a home that no treetop hides from the camera, better one that leaves rugs and chests in view, and the middle itself where there is none. */
function signAt({ land }: Adventure, home: { readonly x: number; readonly z: number }) {
  let at = stands.get(home);
  if (!at) {
    const around = ASIDE.flatMap(r => Array.from({ length: r ? 12 : 1 }, (_, i) => ({ x: home.x + Math.sin(i * Math.PI / 6) * r, z: home.z + Math.cos(i * Math.PI / 6) * r }))), trees = scenerySeenFrom(land, home, 8);
    const shown = around.filter(o => (o.x === home.x && o.z === home.z || land.isFree(o.x, o.z, 0.7)) && SHOWS.every(([across, high]) => !isHidden(land, beside(o, across, 0), high, trees)));
    const clear = shown.filter(o => !isInTheWay(land, o)), { x, z } = clear.find(o => !isInSomething(land, o)) ?? clear[0] ?? shown[0] ?? home;
    stands.set(home, at = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
  }
  return at;
}
function sign(adventure: Adventure) {
  const had = signs.get(adventure);
  if ((had && adventure.now < had.next) || !areasOf(adventure).length || !areDensPlanned(adventure)) return;
  const at: { x: number; z: number }[] = [];
  for (const d of densOf(adventure).bigOnes()) { const one = signAt(adventure, d); if (at.every(o => Math.hypot(o.x - one.x, o.z - one.z) >= APART)) at.push(one); }
  signs.set(adventure, { at, next: adventure.now + SIGNS });
  if (at.length !== (had?.at.length ?? 0)) adventure.news('regions', { big: at });
}
/** Who opens the chests of the camps with land of their own (isles/). */
export const OPENERS = new WeakMap<Adventure, (player: Player, chest: Thing) => void>();
/** Who opens a chest first in a world that is only for trying (builds.ts, chest-try.ts). It returns false for one that it leaves to this file. */
export const TRIED = new WeakMap<Adventure, (player: Player, chest: Thing) => boolean>();

export const regions: Feature = {
  gear: true,
  open(adventure) {
    for (const region of areasOf(adventure)) {
      const isMoved = region.id === 'spin' && adventure.land.map.divided, note = `regions:${region.id}${isMoved ? ':south' : ''}`;
      if (adventure.recall(note)) continue;
      const village = VILLAGES[region.id];
      const { country } = adventure.land.map;
      if (country?.region === region) inhabit(adventure, country); else if (village) build(adventure, region, village); else furnish(adventure, region);
      adventure.remember(note, village ? VILLAGE : true);
    }
    for (const region of areasOf(adventure)) {
      const village = villageOf(adventure, region.id), note = `regions:tidy:${region.id}`;
      if (!village || adventure.recall(note)) continue;
      tidy(adventure, region, village);
      adventure.remember(note, true);
    }
  },
  joined(adventure, player) {
    const at = signs.get(adventure)?.at;
    if (at?.length) adventure.news('regions', { big: at }, player);
  },
  step(adventure) {
    sign(adventure);
    for (const thing of adventure.things.values()) if (thing.kind === 'camp_chest' && thing.state.open && adventure.now >= Number(thing.state.until)) adventure.change(thing, { open: false, until: 0 });
  },
  use: {
    camp_chest(adventure, player, chest) {
      if (chest.state.region === 'isle') { OPENERS.get(adventure)?.(player, chest); return; }
      if (TRIED.get(adventure)?.(player, chest)) return;
      const what = CHESTS[String(chest.state.region)];
      if (!what || chest.state.open) return;
      const guards = [...impsIn(adventure).values()].filter(imp => guardsIt(imp, chest));
      if (guards.length) {
        adventure.say(player, guards.length === 1 ? 'One enemy still guards this chest.' : `${guards.length} enemies still guard this chest.`);
        staysShut(adventure, chest);
        rouse(adventure, guards, player);
        return;
      }
      adventure.change(chest, { open: true, until: adventure.now + CHEST.back });
      for (const one of adventure.players.values()) if (far(one, chest) < CHEST.shares) share(adventure, one, String(chest.state.region), what.gives);
    },
  },
};
/** The first time there is something rare in it for each person, if there is any that they don't have. */
function share(adventure: Adventure, player: Player, region: string, gives: { readonly [I in ItemId]?: number }) {
  const note = `regions:opened:${region}:${adventure.key(player)}`, rare = adventure.recall(note) ? null : luckyFind(adventure, player);
  adventure.remember(note, true);
  adventure.give(player, { ...gives, ...(rare && { [rare]: 1 }) });
  adventure.news('bag', { got: rare ?? 'golden_acorn' }, player);
}

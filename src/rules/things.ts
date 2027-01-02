// Things in the prototype world that remember something: a chest that is open, a plant that has grown.
// (objects.ts is older and simpler: decorations that people place, with nothing to remember.)

import { nearestAlong, stepOf } from './station';
import { HIDEAWAY, type HideawayLook } from './hideaways';
import { ROCK_WIDE } from './mining';
import { RARE_FOOT } from './rare-tree';
import { nearestOnWall } from './wall-forms';
import { isFlight, nearestOnFlight, RAIL } from './flights';
import { nearestOnPiece, roundness } from './furniture';

/** Small and flat, because all of it is sent and saved each time it changes. */
export type ThingState = Record<string, string | number | boolean>;
/** x and z are anywhere on the land, not only whole tiles. The middle of a tile is at .5. */
export interface Thing { id: number; kind: ThingKind; x: number; z: number; state: ThingState }

export interface ThingInfo {
  name: string;
  /** How far from its middle it stops people, in tiles, at most 1. 0 lets them walk through. */
  radius: number | ((state: ThingState) => number);
  /**
   * Set this to keep it on the grid. A 'floor' fills a tile. An 'edge' is a wall or door on the line between two tiles,
   * one tile long: along x, or along z when its `turn` is 1. Its radius is half its thickness.
   * With a `form`, a wall slants or bends through a tile instead, see wall-forms.ts.
   */
  grid?: 'floor' | 'edge' | 'roof';
  /** What a new one starts with. Older saved things also get any field added here later. */
  state: ThingState;
  /** The word on the Use button, or null when it can't be used right now. Leave it out if it never can. */
  use?(state: ThingState): string | null;
}

/** How each landmark looks, and how far from its middle it stops people. Saved by name, so never rename one. */
export const LANDMARK_RADIUS = {
  tent: 0.95, fire: 0.5, stakes: 0.42, banner: 0.15, thistle: 0.3, thistles: 0.5, honeypot: 0.42, skep: 0.5, caps: 0.55, smallcaps: 0.35, whorl: 0, pinwheel: 0.2, bellflower: 0.25,
  /** Old stones at the edge of a hard area, see features/borders.ts. */
  watcher: 0.42, leaner: 0.42, stump: 0.4,
  /** Only in the camps that are tried in the lab, see features/isles/. */
  stakesdown: 0, callhorn: 0.5, capsign: 0.5, horn: 0.4, horndown: 0, lampred: 0.45, lampgold: 0.45, lampteal: 0.45, lampout: 0.45, stonered: 0.55, stonegold: 0.55, stoneteal: 0.55, stoneout: 0.55, hoardred: 0.7, hoardgold: 0.7, hoardgreen: 0.7, hoardout: 0, wall: 0.5, wallface: 0.5, gatearch: 0, lookout: 0.95, cookpot: 0.75, logseat: 0.5, bedroll: 0, bunting: 0, chieftent: 1.75, throne: 1.2, loot: 0.75, crates: 0.65, hut: 1.2, hutpatched: 1.25, hutthistle: 1, hutdown: 0, laundry: 0.2, stairhigh: 0, ramp: 0, restfire: 0.6, deadwood: 0.6, drygrass: 0, hoist: 0.95, cliffcloth: 0, roperail: 0, totem: 0.5, boards: 0, bigcap: 0.5, bigcapred: 0.5, ringcap: 0.5, ringcapred: 0.5, boat: 0, boatafloat: 0, netrack: 0.3, fishbarrel: 0.45, pierlamp: 0.2, fishstall: 0.95, smokehut: 1, shiphouse: 2, flowerbed: 0, flowerarch: 0, honeysign: 0.2, honeypress: 0.8, honeytree: 1.1, denmouth: 2, capgate: 0, caplamp: 0.25, dancering: 0, feasttable: 0.9, toadseat: 0.4, petalthrone: 1, stairlogs: 0, stairstones: 0, stairroots: 0, staircombs: 0, warrug: 0, drum: 0.6, rack: 0.6, roundbed: 0, bentbed: 0,
  /** The doors that wait for the end of the Tollstorm, see features/camp-grounds/late.ts. */
  stormpillar: 0.85, stormdoor: 0.6, stormdooropen: 0,
  /** What shows that thistle cubs live around here, see countries.ts. */
  clawtree: 0.45, burrow: 1.05, pawprints: 0,
  /** And the signs of every other people. */
  honeystump: 0.5, netline: 0.2, capcurl: 0, barkshield: 0.35, bootprints: 0, paving: 0, bamboo: 0.5, bamboobits: 0, woolpost: 0.25, molehill: 0.6,
  /** The Frozen Five in their blocks of ice, see features/camp-grounds/frozen.ts. */
  icewolf: 0.95, icemole: 0.95, icehorn: 0.95, icebark: 1, icelarge: 1.2, icebroken: 0,
  /** The winch of the Sunken Chest: a ring of rope on the ground, and the pool that the chest comes up from, in four steps. */
  windring: 0, pool0: 1.35, pool1: 1.35, pool2: 1.35, pool3: 1.35,
} as const;
export type LandmarkLook = keyof typeof LANDMARK_RADIUS;

/**
 * To add one: add it here, then give it a shape in its feature's file in src/client/view/features/.
 * A `turn` in the state turns it by that many quarter turns. Never rename a kind, because saves hold it.
 */
export const THINGS = {
  /** lock says what keeps it shut, such as 'garden'. With 'key' people can try it, and it opens for whoever has one. recipe is what it teaches, if anything. */
  chest: { name: 'Chest', radius: 0.45, state: { open: false, lock: '', recipe: '' }, use: s => (s.open || (s.lock && s.lock !== 'key') ? null : 'Open') },
  /** A fence puzzle, see features/puzzle.ts. board says which, and fence lists the corners it has reached. clues counts the hints given, see features/crow.ts. */
  garden: { name: 'Garden', radius: 0, state: { board: 'thicket', fence: '', solved: false, clues: 0, /** It has sunk into the ground for good, see features/cave.ts. */ gone: false, /** Everyone has solved it, so people can build here (`allDone` in features/own-puzzles.ts). */ free: false, /** Whether it has come out of the ground. */ up: true, /** Not even its sign is there yet. */ waits: false, /** How far its cave is, see CAVE in cave.ts, and who opened the crystal in it. */ cave: 0, by: 0 } },
  /** Part of the hedge along the path to the gardens in the forest. gate is the garden that opens it. shape only changes its looks. See features/grove.ts. */
  bramble: { name: 'Bramble', radius: s => (s.open ? 0 : 0.5), state: { gate: '', open: false, shape: 0, turn: 0 } },
  /** The cairn puzzle, see features/cairns.ts. moves lists the moves made in this step, and deal says which stones the last step had then. hint is the last move that the crow showed. place says which of them it is, see features/puzzle-places.ts. */
  cairns: { name: 'Cairns', radius: 0, state: { step: 0, moves: '', solved: false, deal: 0, hint: '', place: 'cairns1', /** As for gardens. */ gone: false, free: false, up: true, waits: false, cave: 0, by: 0 } },
  cairn_slab: { name: 'Slab', radius: 0.5, state: { small: false, place: 'cairns1' } },
  /** Any item lying in the world. While it is gone, until says when it comes back. See features/gathering.ts. */
  pickup: { name: 'Pick-up', radius: 0, state: { item: 'stone', gone: false, until: 0, /** An extra one that comes back only while this many play, and the id of the one it lies beside. */ group: 1, of: 0, /** Beside a pond, where it comes back sooner. */ pond: false }, use: s => (s.gone ? null : 'Take') },
  /** 0 is a planted seed, 1 a sprout, 2 has buds and 3 is ready to pick. until says when the next stage comes. See features/plants.ts. */
  gem_plant: { name: 'Gem plant', radius: 0, state: { stage: 0, until: 0 }, use: s => (Number(s.stage) >= 3 ? 'Pick' : null) },
  /** crop is what grows in it, by its name in crops.ts, with the same stages. wet says when the soil dries, and days on how many days it was watered. The four planters of a garden plot share a bed. home, arch, left and right are the frame, the arch and the trinkets on it (planters.ts), lit says that a starlit fruit hangs on the ripe plant, golden that it came from an heirloom seed, and bee when a bee helps there again (features/bee.ts). See features/farming.ts. */
  planter: { name: 'Planter', radius: 0.4, state: { crop: '', stage: 0, until: 0, wet: 0, days: 0, bed: 0, turn: 0, faster: 1, cover: 0, home: '', arch: 0, left: '', right: '', lit: 0, golden: 0, bee: 0 }, use: s => (s.crop ? (Number(s.stage) >= 3 ? 'Pick' : null) : 'Plant') },
  /** Stands over the garden plot whose `bed` it has. water: how many mornings it still waters. day: the last one it has dealt with, see features/rain-chain.ts. */
  rain_chain: { name: 'Rain Chain', radius: 0.09, state: { bed: 0, water: 0, day: 0 } },
  /** Crops that grow wild, back after a while. See features/wild-crops.ts. */
  wild_dewberry: { name: 'Dewberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_bellsquash: { name: 'Bellsquash', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_moonmorel: { name: 'Starry bilberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_cloudberry: { name: 'Cloudberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_starberry: { name: 'Star berries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  /** A rock to mine, see features/mining.ts. ore is what it is of, by its name in rules/mining.ts, and shape only changes its looks. While it is gone, until says when it comes back. */
  ore_rock: { name: 'Rock', radius: s => (s.gone ? 0 : ROCK_WIDE), state: { ore: 'stone', shape: 0, gone: false, until: 0, /** See features/boulders.ts. */ loose: false } },
  /** A rare tree to cut with an axe, see features/chopping.ts and rare-trees.ts. wood is which, by its name in rules/chopping.ts. It never comes back where it stood: the next one is a new thing somewhere else. fled: 1 if it got away from people and is here now, so that nothing shows them where it went. */
  rare_tree: { name: 'Rare tree', radius: RARE_FOOT, state: { wood: 'golden', fled: 0 } },
  /** Worlds from before every tree could be cut had these. features/chopping.ts takes them away. */
  wood_tree: { name: 'Tree', radius: 0, state: { wood: 'birch', gone: false, until: 0 } },
  /** Lies on the river, or on the sand once somebody rode it down. ridden: someone is in it, and then it is drawn where they are. See features/canoe.ts. */
  canoe: { name: 'Canoe', radius: 0, state: { turn: 0, afloat: true, ridden: false }, use: s => (s.ridden ? null : s.afloat ? 'Get in' : null) },
  /** The trader at the end of the river. It never leaves its place, see features/trader.ts. */
  trader: { name: 'Ondalo', radius: 0.68, state: {} },
  /** The old spirit on its stump, which sells the Spirit Mount and weapon maps, see features/stump-spirit.ts. */
  stump_spirit: { name: 'Burlwick', radius: 2.15, state: {} },
  /** The old spirit who sews, in the Glowing Deeps, and what is left of her statue in the ruined market, see features/mender.ts. */
  mender: { name: 'Old mender', radius: 1.9, state: {} },
  mender_statue: { name: 'Broken statue', radius: 1.7, state: {} },
  /** A yellow leaf on the ground, one of those that lead from the mushroom cook to the old spirit (rules/stump-spirit.ts). shape only changes its looks. */
  leaf_patch: { name: 'Yellow leaf', radius: 0, state: { shape: 0, turn: 0 } },
  /** A board that sells the maps that lead to weapons (features/weapon-maps.ts), only on their test page. In the game the old spirit does. */
  mapmaker: { name: 'Map board', radius: 0.5, state: {} },
  /** Stands in for the teacher of patches (features/patch-teacher.ts), only on test pages. */
  patch_board: { name: 'Patch teacher', radius: 0.5, state: {} },
  /** The cook in the Mushroom Hollow and its pot, see features/cook.ts. */
  mushroom_cook: { name: 'Mushroom cook', radius: 0.6, state: {} },
  cook_pot: { name: 'Pot of soup', radius: 0.66, state: {} },
  /** Whoever falls near one wakes up there. stone says which, by its name in waystones.ts, and powered, for whoever can travel to it, is different for everyone, see features/waystones.ts. */
  waystone: { name: 'Waystone', radius: 0.5, state: { stone: '', powered: false } },
  /** The door to the ruined market. Once somebody has put a moon piece into it, it stays open. See features/market.ts. */
  /** The lantern tower in the ruined market. Once lit it stays so, and the old people's spirits stand around it. See features/tower.ts. */
  lantern_tower: { name: 'Old lantern tower', radius: 0.95, state: { lit: false } },
  /** The ruined market, once Wim's power reaches it. began says when. With done half of it stands again, and land.ts has other walls there. See features/mending.ts. */
  old_city: { name: 'Old city', radius: 0, state: { began: 0, done: false } },
  /** One post of the gate at Ondalo's beach. All of them open together, for good. See features/beach-gate.ts. */
  beach_gate: { name: 'Driftwood gate', radius: s => (s.open ? 0 : 0.36), state: { open: false } },
  moon_door: { name: 'Moon door', radius: s => (s.open ? 0 : 1.35), state: { open: false } },
  /** No longer in the game: caves stood there as things of their own once, and are part of their puzzle's state now. A saved world may still have some until it opens, see features/cave-doors.ts. The door of the small cave that a puzzle opens. of: the puzzle's board. read: somebody has learned what is inside. See features/cave.ts. */
  spirit_cave: { name: 'Old cave', radius: s => (s.open ? 0 : 0.8), state: { of: 'even-2', open: false, read: false, given: false, by: 0 } },
  /** The round spots of that cave that nobody walks through. */
  cave_stone: { name: 'Old stone', radius: s => Number(s.wide), state: { wide: 0.4 } },
  wild_elderberry: { name: 'Unicorn carrots', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_lantern_gourd: { name: 'Acorn squash', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_acorn_squash: { name: 'Acorn squash', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_unicorn_carrot: { name: 'Unicorn carrots', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_bilberry: { name: 'Starry bilberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_buckwheat: { name: 'Starry bilberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_button_squash: { name: 'Bellsquash', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_heartbeet: { name: 'Heartbeets', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  wild_moon_truffle: { name: 'Starry bilberries', radius: 0, state: { gone: false, until: 0 }, use: s => (s.gone ? null : 'Pick') },
  workbench: { name: 'Workbench', radius: 0.65, state: { turn: 0 }, use: () => 'Craft' },
  /** A fire with a pot. While something cooks, mix lists what is in it, dish says what comes out, and until says when, and by is who cooks. step says how far it has grown, see station.ts. See features/cooking.ts. */
  cooking_fire: { name: 'Cooking fire', radius: 0.62, state: { mix: '', dish: '', until: 0, by: 0, step: 1 }, use: s => (s.mix ? null : 'Cook') },
  /** Lies beside the ruin for everyone, see recipe-book.ts. */
  recipe_book: { name: 'Recipe book', radius: 0, state: {}, use: () => 'Read' },
  /** No longer in the game: the cooking station has a board. A saved world may still have some, which turn into their wood and stone as it opens, see features/given-back.ts. */
  chopping_table: { name: 'Chopping table', radius: 1, state: {} },
  wall: { name: 'Wall', radius: 0.08, grid: 'edge', state: { turn: 0, form: 0, style: '', pane: false } },
  floor: { name: 'Floor', radius: 0, grid: 'floor', state: { style: '', up: false } },
  door: { name: 'Door', radius: s => (s.open ? 0 : 0.08), grid: 'edge', state: { turn: 0, open: false, style: '' }, use: s => (s.open ? 'Close' : 'Open') },
  /** From the ground up to a raised floor, in place of a floor. A roof is one tile of a larger one, which takes its shape from all its tiles. style, pane and up are in house.ts. */
  stairs: { name: 'Stairs', radius: s => (s.tall === true ? RAIL : 0), grid: 'floor', state: { turn: 0, style: '' } },
  roof: { name: 'Roof', radius: 0, grid: 'roof', state: { style: '' } },
  /** Low walls for around a yard, and the gate in them. shape only changes how the stones lie. With a lantern inside, nothing bothers people in there while nights are dangerous, see homes.ts. */
  stone_wall: { name: 'Stone wall', radius: 0.13, grid: 'edge', state: { turn: 0, shape: 0, form: 0 } },
  stone_gate: { name: 'Gate', radius: s => (s.open ? 0 : 0.1), grid: 'edge', state: { turn: 0, open: false }, use: s => (s.open ? 'Close' : 'Open') },
  lantern: { name: 'Lantern', radius: 0.3, state: {}, use: () => 'Pick up' },
  /** Its light keeps enemies from appearing, see spirit-lamp.ts. */
  spirit_lamp: { name: 'Spirit Lamp', radius: 0.34, state: {}, use: () => 'Pick up' },
  /** For keeping things in. Its state also holds how many there are of each item, see features/storage.ts. */
  storage_chest: { name: 'Storage chest', radius: 0.45, state: { turn: 0 }, use: () => 'Open' },
  /** What a thief dropped, which walking there picks up. With `placed`, someone dropped it out of their bar, and it waits for Use. See features/storage.ts. */
  loot: { name: 'Dropped things', radius: 0, state: { item: 'stone', count: 1, placed: false }, use: s => (s.placed ? 'Take' : null) },
  /** The old ruin with the tablet, all in one, and the round spots in it that nobody walks through. See features/ruin.ts. */
  ruin: { name: 'Ruin', radius: 0, state: {} },
  ruin_stone: { name: 'Old stone', radius: s => Number(s.wide), state: { wide: 0.4 } },
  /** Where people level up, each person once at each, in worlds with gear. name says which it is. Who has used it isn't in here, because that is different for everyone: see features/levels.ts. */
  shrine: { name: 'Shrine', radius: 0.62, state: { name: '' } },
  /** What gives an area of the wide land its character: tents, thistles and so on. See features/regions.ts. */
  landmark: { name: 'Landmark', radius: s => LANDMARK_RADIUS[s.look as LandmarkLook] ?? 0, state: { look: 'tent', turn: 0, worn: 0 } },
  /** The chest that a camp of imps guards. It fills up again: until says when. */
  /** wild: a hoard of shiny things between stones, where animals live. */
  camp_chest: { name: 'Camp chest', radius: 0.45, state: { region: '', open: false, until: 0, wild: false }, use: s => (s.open ? null : 'Open') },
  /** A huge bud, a hollow log or a toppled cap with something in it. It fills up again: until says when. See features/finds.ts. */
  hideaway: { name: 'Hiding place', radius: s => HIDEAWAY.looks[s.look as HideawayLook] ?? 0.6, state: { look: 'log', open: false, until: 0 }, use: s => (s.open ? null : 'Look inside') },
  /** Any piece of furniture. piece says which, by its name in furniture.ts, way how it is turned, in eighths, and on is the table that it stands on. See features/furnishing.ts. */
  furniture: { name: 'Furniture', radius: s => roundness(s), state: { piece: 'stone_seat', way: 0, on: 0 } },
  /** The example. See features/testing.ts. */
  test_lamp: { name: 'Test lamp', radius: 0.25, state: { lit: false, until: 0 }, use: s => (s.lit ? 'Put out' : 'Light') },
} as const satisfies Record<string, ThingInfo>;

export type ThingKind = keyof typeof THINGS;
export const isThingKind = (value: unknown): value is ThingKind => typeof value === 'string' && Object.hasOwn(THINGS, value);
export const thingInfo = (kind: ThingKind): ThingInfo => THINGS[kind];
export const solidRadius = ({ kind, state }: Thing) => { const { radius } = thingInfo(kind); return typeof radius === 'number' ? radius : radius(state); };
/** Landmarks that close a way or are as large as a building. Everything else of a camp is small enough to dash through. */
const SHUTS: ReadonlySet<string> = new Set(['stakes', 'wall', 'wallface', 'watcher', 'leaner', 'stormpillar', 'stormdoor', 'hoardred', 'hoardgold', 'hoardgreen'] satisfies LandmarkLook[]);
const LOOSE: ReadonlySet<string> = new Set(['ore_rock', 'rare_tree', 'planter', 'lantern', 'spirit_lamp', 'storage_chest', 'camp_chest', 'hideaway', 'shrine', 'waystone', 'workbench', 'cooking_fire', 'rain_chain', 'furniture', 'test_lamp'] satisfies ThingKind[]);
/** Whether a dash that goes through trees goes through this too: small things that stand around by themselves, and never a wall, a gate, a building or anything of a puzzle. */
export const goesThrough = (thing: Thing) => LOOSE.has(thing.kind) || (thing.kind === 'landmark' && !SHUTS.has(String(thing.state.look)) && solidRadius(thing) < 0.8);
/** How far the posts of a rain chain stand from its middle, along x and along z. */
export const CHAIN_POST = 0.94;
/** The point of a thing that is nearest to a spot: its middle, or anywhere along a wall, a door, a canoe or a cooking station. */
export function nearestOn(thing: Thing, to: { x: number; z: number }): { x: number; z: number } {
  const { kind, x, z, state } = thing;
  if (kind === 'canoe') {
    const way = Number(state.turn) * Math.PI / 2, dx = Math.sin(way), dz = Math.cos(way), on = Math.max(-1.3, Math.min(1.3, (to.x - x) * dx + (to.z - z) * dz));
    return { x: x + dx * on, z: z + dz * on };
  }
  if (kind === 'cooking_fire') return nearestAlong(thing, stepOf(thing), to);
  if (kind === 'furniture') return nearestOnPiece(thing, to);
  if (isFlight(thing)) return nearestOnFlight(thing, to);
  // Its two posts, on the corners of the plot that are left and right on the screen.
  if (kind === 'rain_chain') { const s = to.x - x > to.z - z ? 1 : -1; return { x: x + s * CHAIN_POST, z: z - s * CHAIN_POST }; }
  return thingInfo(kind).grid === 'edge' ? nearestOnWall(thing, to) : { x, z };
}
/** How far someone is from a thing, as far as reaching it goes. */
export const farFrom = (thing: Thing, from: { x: number; z: number }) => { const at = nearestOn(thing, from); return Math.hypot(at.x - from.x, at.z - from.z); };
/** A workbench is used from this much further away, on every side, because people stood beside theirs without seeing the button. It also comes before small things that lie around it. */
const EXTRA: { readonly [K in ThingKind]?: number } = { workbench: 1 };
/** From how much farther away than other things one can be used, in tiles. */
export const reachesMore = (kind: ThingKind): number => EXTRA[kind] ?? 0;
/** How far someone is from using a thing, to compare with USE_REACH. */
export const farToUse = (thing: Thing, from: { x: number; z: number }) => Math.max(0, farFrom(thing, from) - (EXTRA[thing.kind] ?? 0));
/** The word for using it now, or null. */
export const useWord = ({ kind, state }: Thing) => thingInfo(kind).use?.(state) ?? null;

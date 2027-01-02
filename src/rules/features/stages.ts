// The stages of the game, in the order people come to them, each with what someone would have by then. /?stages shows them in a menu at the side and starts any of them, for one person alone.
// To add one, add an entry to STAGES. docs/guide/stages.md says how. Only a world that runs in one page (client/alone.ts) uses this, never a server.
import { roleWith } from '../first-role';
import { endHome, middleOf, piecesOf, placeForRoom } from './first-room';
import type { Adventure } from '../adventure';
import { CAVE, FRONT, signOf, type Old } from '../cave';
import { oldPuzzles } from './cave-doors';
import { listItems, type ItemId, type Items, type RecipeId, type WearSlot } from '../items';
import { MOMENTS } from '../teaches';
import { INTRO_SPOTS } from '../intro-land';
import { entranceOf, onSite } from '../camps-land';
import type { GameIsle } from '../isles-land';
import type { Land } from '../land';
import type { Placed } from '../patchwork';
import { NEW_BOARD, type Cell } from '../patchwork';
import type { CropId } from '../crops';
import type { Thing, ThingKind, ThingState } from '../things';
import type { Player } from '../world';
import { ARRIVES, DOOR, fromMarket, TOWER } from '../market';
import { westBy } from '../moved';
import type { WorldMap } from '../map';
import { fromMountain, mountainOf } from '../mountain';
import { fillBar, hasLookedAt, hasPlaced } from './bag';
import { densOf, drainPlayer, healthOf, spawnFoe } from './combat';
import type { RareKind } from './rares';
import { backAt, type BossKind } from './bosses/boss';
import { cairnsIn } from './cairns';
import { after, movesText, solve as wayOut } from './cairn-stones';
import { lateHome, openLate, type LateKind } from './late';
import { stageHouse } from './house-stage';
import { besideRiver } from './canoe';
import { openBeachGate } from './beach-gate';
import { hasMender, MENDER_AT } from '../mender';
import { setMenderStage } from './mender';
import { hasCook } from '../cook';
import { thank } from './cook';
import { setSpiritStage } from './stump-spirit-stage';
import { SPIRIT_AT } from '../stump-spirit';
import type { BiomeId } from '../weapon-maps';
import { hasBeen } from './weapon-maps';
import { benchSpot, noFirstBench } from './crafting';
import { finish } from './ending';
import { firstPatchFor } from './first-role';
import { wearAll } from './gear';
import { giveGoals } from './goals';
import { startEarly } from './first-role';
import { openTrail } from './guide';
import { hasRemembered, type MarketStage } from './market';
import { INTRO_STEPS, type GuideStep } from './guide-steps';
import { MOST_LEVEL, solvedBefore, xpUpTo } from './levels';
import { hasMended } from './mending';
import { clearMist, giveLight } from './mist';
import { giveOutfits, outfits } from './outfits';
import { changeGarden, changeStones } from './own-puzzles';
import { hasFought } from './patch-steps';
import { markTaught, nearlyTaught } from './teaching';
import { lay } from './patchwork';
import { FIRST_OF_KIND } from '../professions';
import { beginWith } from './skills';
import { allFences, fenceText, holds } from './puzzle-board';
import { gardensOf, placeOfGarden, puzzlesAt, stepsAt, type CairnPlace } from './puzzle-places';
import { AT_TABLET, fromRuin, ruinOf } from './ruin';
import { hasWalked } from './map';
import { riddlePlaceAt, type RiddlePlace } from '../riddles';
import { giveSteed } from './steed';
import { STEED_PRICE } from '../steed';
import { nearlyBeaten } from './toad';
import { traderSpot } from './trader';
import { wim } from './wim';
import { hasWaystones, isWaystoneId, stoneFor } from '../waystones';
import { pass } from './waystones-passed';

type Spot = { x: number; z: number };
type Win = BossKind | 'wartlock';
/** Whatever an entry leaves out is as in the one before it. Only `bag`, `level` and so on replace what was there; the lists add to it. */
export interface Stage {
  /** Stands in the address, so better not renamed. */
  readonly id: string; readonly name: string; /** What there is to do, in a few words. */ readonly about: string;
  /** Begins a new heading in the menu. */
  readonly part?: string;
  /** How far on the first trail, see INTRO_STEPS. 'done' is everything after it. */
  readonly step?: GuideStep;
  /** Where it begins. Without it, where the game itself does. */
  readonly at?: (adventure: Adventure) => Spot;
  /** No room stands at their camp yet, only here. */
  readonly homeless?: true;
  /** They have the Spirit Mount, only here. */
  readonly rides?: true;
  /** They have walked all over these areas, only here. */
  readonly been?: readonly RiddlePlace[];
  /** They have been to these areas, as the weapon maps count them, only here. */
  readonly maps?: readonly BiomeId[];
  /** One more shrine, because the land's own only come after a while. Beside the first room, which stands at the camp by then. */
  readonly shrine?: () => Spot;
  /** Loose things in the bag, only here. */
  readonly bag?: Items;
  /** What people have from here on: gear, tools, patches, keys. */
  readonly gets?: Items;
  /** What they no longer have from here on, because it was made into something. */
  readonly gone?: readonly ItemId[];
  readonly wears?: { readonly [S in WearSlot]?: ItemId };
  /** Their patches, and the pockets besides the first two (at 3, 2 and 4, 2) that they lie in. The weapon lies at 2, 1 to 2, 3, the pendant at 3, 1 and the boots at 5, 2. */
  readonly sewn?: { readonly pockets: readonly Cell[]; readonly patches: readonly (readonly [item: ItemId, x: number, y: number, turn: number])[] };
  /** Recipes that puzzles taught. What comes with a step, a boss or a material needs no line. */
  readonly learns?: readonly RecipeId[];
  /** Fence gardens by their board, and cairns by their place (puzzle-places.ts). */
  /** An old garden, still asleep, whose fence only lacks its last piece, only here. */
  readonly nearly?: string;
  /** Stacked stones that are out of the ground already, at their last step, only here. */
  readonly stones?: CairnPlace;
  readonly solves?: readonly string[]; readonly stacks?: readonly CairnPlace[];
  /** `just`: right after it, so it isn't back yet. */
  readonly beats?: Win; readonly just?: true;
  /** It begins with the last blow, and the game does the rest as always: the fall, the prizes and what comes after. What it brings stands in `gets` for the later stages. */
  readonly falls?: true;
  /** The same for a late boss, whose stage has no `beats`. Each hit takes all that is left of it, also after it got up again. */
  readonly last?: 'knightshift' | 'snufferer';
  /** It begins on the way to this camp. Only on land that has it. */
  readonly camp?: GameIsle;
  /** It begins near this rare enemy. Only on land where that has homes. */
  readonly rare?: RareKind;
  /** After the story, just inside the inner gate of a late boss. `both`: with the two behind the doors beaten. Only on land that has them. */
  readonly late?: 'open' | 'both';
  /** Where Brightbeard wanders (bosses/roams.ts). Only on land that has his yard. */
  readonly roams?: true;
  /** How far on the way to the ruined market. Only on land that has it. */
  readonly market?: MarketStage;
  /** The city has been rebuilt already, so the story is over. */
  readonly mended?: true;
  /** The cook in the Mushroom Hollow has taught them. */
  readonly cooks?: true;
  /** Has the light from the temple there, which clears the mist on the mountain. */
  readonly light?: true;
  /** xp: on top of what the level takes. */
  readonly level?: number; readonly xp?: number;
}

/** So many tiles down the screen from somewhere, so that it shows. */
const below = ({ x, z }: Spot, tiles: number, right = 0): Spot => ({ x: x + 0.669 * tiles + 0.743 * right, z: z + 0.743 * tiles - 0.669 * right });
const CAMP = { x: INTRO_SPOTS.camp[0], z: INTRO_SPOTS.camp[1] }, atCamp = () => below(CAMP, 1.6);
/** Beside the old puzzle's sign, on its left. */
const besideSign = (old: Pick<Old, 'x' | 'z' | 'wide' | 'deep' | 'stones'>): Spot => { const { x, z } = signOf(old); return { x: x - 1.2 * Math.cos(FRONT), z: z + 1.2 * Math.sin(FRONT) }; };
const atSign = (board: string) => (a: Adventure): Spot => besideSign(gardensOf(a.land.map, true).find(g => g.id === board)!);
const { mantis, ram, boss } = { mantis: (a: Adventure) => a.land.map.mantis!, ram: (a: Adventure) => a.land.map.ram!, boss: (a: Adventure) => a.land.map.boss! };

/** The widest clearing near the camp, for a garden. */
const openGround = ({ land }: Adventure): Spot => {
  let best: Spot = CAMP, most = -1;
  for (let x = CAMP.x - 60; x <= CAMP.x + 60; x += 3) for (let z = CAMP.z - 60; z <= CAMP.z + 60; z += 3) { let free = 0; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) if (land.isFree(x + a, z + b)) free++; if (free > most) { most = free; best = { x, z }; } }
  return best;
};
/** Planters of every kind around somebody, with room to ride between them. */
function stageGarden(adventure: Adventure, { x, z }: Spot) {
  const X = Math.floor(x) + 0.5, Z = Math.floor(z) + 0.5, put = (a: number, b: number, crop: CropId, state: ThingState = {}) => { adventure.clearGround(X + a, Z + b); if (adventure.land.isFree(X + a, Z + b)) adventure.add('planter', X + a, Z + b, { crop, stage: 3, ...state }); };
  put(4, 0, 'starberry'); put(-4, 1, 'dewberry');
  for (const [turn, [a, b]] of ([[0, 0], [0, 1], [1, 1], [1, 0]] as const).entries()) { put(-1 + a, -6 + b, 'acorn_squash', { bed: 1, turn }); put(6 + a, -6 + b, 'bellsquash', { bed: 2, turn }); }
  for (let nth = 0; nth < 3; nth++) put(-7 + nth, 5, 'glowcap', { bed: 3, long: 3, nth, turn: 0 });
  for (let nth = 0; nth < 6; nth++) put(-1 + nth, 5, 'heartbeet', { bed: 4, long: 6, nth, turn: 0 });
}

/** Just inside the ring where it fights, or below the glade. */
const atLate = (kind: LateKind, up = 19) => (a: Adventure): Spot => { const { map } = a.land, site = map.camps?.find(c => c.id === (kind === 'knightshift' ? 'barracks' : 'larder')); return kind === 'midnight' ? below(mantis(a), 14) : site ? onSite(site, [0, up]) : CAMP; };
const atCampOf = (id: GameIsle) => (a: Adventure): Spot => { const site = a.land.map.camps?.find(c => c.id === id); return site ? entranceOf(site) : CAMP; };

/** Some way from where this rare enemy is now, so that people see it before it sees them. */
const atRare = (kind: RareKind) => (a: Adventure): Spot => { const home = densOf(a).finish().rareHome(kind); return home ? below(home, 11) : CAMP; };

/** Enough for the Spirit Mount, whatever it costs, with some left for a map and riddles. */
const FOR_MOUNT: Items = { reed: 9, ...Object.fromEntries(listItems(STEED_PRICE).map(([item, count]) => [item, count + 5])) };

export const STAGES: readonly Stage[] = [
  { id: 'waking', part: 'The first trail', name: 'Waking up', about: 'Wim calls you, and the first puzzle waits', step: 'puzzle' },
  { id: 'camp', name: 'First camp', about: 'Put down your workbench and make an axe', step: 'bench', at: atCamp, solves: ['dawn'], bag: { branch: 6, stone: 6 }, gets: { workbench: 1 } },
  { id: 'ruins', name: 'The old ruins', about: 'Make a pickaxe. The tablet has old words to read', step: 'pick', at: a => below(fromRuin(ruinOf(a.things.values())!, AT_TABLET.x, AT_TABLET.z), 5, -4), gone: ['workbench'], gets: { axe_stone: 1 }, bag: { birch_wood: 3, branch: 5, stone: 5 } },
  { id: 'forest-path', name: 'Forest path puzzle', about: 'The second fence puzzle', step: 'garden2', at: () => ({ x: 81.6, z: 49.8 }), gets: { pick_stone: 1 }, bag: { birch_wood: 3, branch: 8, stone: 8 } },
  { id: 'planting', name: 'Planting', about: 'A planter and your first gem seed', step: 'planter', at: atCamp, solves: ['pen'], bag: { birch_wood: 3, branch: 16, stone: 10, glow_gem: 3 } },
  { id: 'third-puzzle', name: 'Third puzzle', about: 'It teaches your first weapons', step: 'garden3', at: () => ({ x: 94.2, z: 35.4 }), bag: { birch_wood: 3, branch: 8, stone: 6, glow_gem: 3 } },
  { id: 'sword', name: 'Your first weapon', about: 'Craft a sword, a staff or a shield at your camp', step: 'sword', at: atCamp, solves: ['glen'], bag: { birch_wood: 3, branch: 8, stone: 6, glow_gem: 3, thistle_tuft: 1 } },
  { id: 'imps', name: 'First imps', about: 'Your first fight, for the boots', step: 'imps', at: () => ({ x: 112, z: 43.5 }), gets: { thorn_sword: 1, needle: 1, ladybird: 1 }, wears: { weapon: 'thorn_sword' }, sewn: { pockets: [], patches: [['ladybird', 3, 2, 0]] }, bag: { birch_wood: 3, branch: 8, stone: 6, reed: 2 } },
  { id: 'seamantis', name: 'The Seamantis', about: 'The first boss', step: 'mantis', at: () => ({ x: 154, z: 108 }), gets: { leather_boots: 1, golden_thimble: 1 }, wears: { boots: 'leather_boots' }, bag: { birch_wood: 4, branch: 10, stone: 8, reed: 2, thistle_tuft: 2 } },
  { id: 'first-patch', name: 'Your next patch', about: 'Right after the Seamantis, who lets you pick one', step: 'sew', at: a => below(mantis(a), 4), beats: 'seamantis', just: true, gets: { living_thread: 1 }, bag: { birch_wood: 4, branch: 10, stone: 8, reed: 2, thistle_tuft: 3, amber: 2 } },

  { id: 'onward', part: 'The wide forest', name: 'After the first trail', about: 'What to do next: a Cloth Heart, another patch and your first level', step: 'done', homeless: true, at: a => below(mantis(a), 4), beats: 'seamantis', just: true, level: 1, xp: 0, sewn: { pockets: [], patches: [['ladybird', 3, 2, 0]] }, bag: { birch_wood: 4, branch: 10, stone: 8, reed: 2, thistle_tuft: 1, glow_gem: 2, amber: 2, pale_silk: 1 } },
  { id: 'first-room', name: 'Your first room', about: 'Fill in the outline with your wand', at: atCamp, homeless: true, gets: { builders_wand: 1 }, level: 1, xp: 0, sewn: { pockets: [], patches: [['ladybird', 3, 2, 0]] }, bag: { birch_wood: 3, branch: 27, stone: 6, glow_gem: 3, reed: 2, thistle_tuft: 1 } },
  { id: 'shrine', name: 'First shrine', about: 'Level up for the first time, and choose what to try', gets: { cloth_heart: 1, ladybird: 1 }, at: () => below(CAMP, 5.6, 5), shrine: () => below(CAMP, 4, 5), level: 1, xp: 70, sewn: { pockets: [], patches: [['ladybird', 3, 2, 0], ['cloth_heart', 4, 2, 0]] }, bag: { birch_wood: 6, branch: 14, stone: 10, reed: 5, thistle_tuft: 5, glow_gem: 5, amber: 3 } },
  { id: 'cave', name: 'The cave of the old spirits', about: 'Wake the puzzle at its sign and finish the fence', at: atSign('even-2'), nearly: 'even-2', learns: ['pick_amber', 'axe_amber'] },
  { id: 'stone-hints', name: 'The crow at the stacked stones', about: 'Ask it for hints, also after a wrong move', at: a => below(cairnsIn(a.things.values(), 'cairns6')!, 3.4), stones: 'cairns6', bag: { golden_acorn: 6 } },
  {
    id: 'hollow', name: 'The Mushroom Hollow', about: 'The stacked stones puzzle', at: a => below(cairnsIn(a.things.values())!, 7), level: 3, xp: 70,
    solves: ['even-1', 'mole-first'], learns: ['lightning_patch', 'wind_patch', 'willow_bow', 'sun_button', 'honey_drop'],
    gets: { acorn_shield: 1, fire_patch: 1, pick_amber: 1 }, gone: ['pick_stone'],
    sewn: { pockets: [[3, 3], [4, 3]], patches: [['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['cloth_heart', 4, 3, 0]] },
    bag: { birch_wood: 8, branch: 16, stone: 12, reed: 6, thistle_tuft: 6, glow_gem: 6, amber: 4, glowcap: 4, beeswax: 2, bark_curl: 2, starberry: 4 },
  },
  {
    id: 'cook', name: 'The mushroom cook', about: 'Wim smells soup: answer the riddle for your first cooking things', at: () => ({ x: 281.5, z: 264 }), level: 4, xp: 40, stacks: ['cairns1'], learns: ['greatsword', 'acorn_maul', 'grasshopper'],
    gets: { waking_coal: 1, wind_patch: 1 }, sewn: { pockets: [[3, 3], [4, 3], [1, 2]], patches: [['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]] },
    bag: { birch_wood: 8, branch: 20, stone: 20, reed: 6, thistle_tuft: 6, glow_gem: 6, amber: 4, glowcap: 8, beeswax: 2, bark_curl: 2, starberry: 4 },
  },
  { id: 'stump-spirit', name: 'Burlwick on the stump', about: 'Wake it, give it the cook’s soup and see what it sells', at: () => ({ x: SPIRIT_AT.x + 4.5, z: SPIRIT_AT.z + 2 }), cooks: true, homeless: true, level: 4, xp: 50,
    // Enough for the Homeward Button and a map.
    bag: { ...FOR_MOUNT, thistle_tuft: 9, branch: 20, stone: 20, beeswax: 5 } },
  // It has just noticed the soup and drinks it (client/ui/features/stump-spirit.ts).
  { id: 'burlwick-soup', name: 'Burlwick drinks the soup', about: 'He is awake, takes the cook’s soup, drinks it and asks you to build a home', at: () => ({ x: SPIRIT_AT.x + 2.8, z: SPIRIT_AT.z + 2.8 }), cooks: true, homeless: true, bag: FOR_MOUNT },
  // The old spirit is awake and has heard of the home at once (client/ui/features/stump-spirit.ts).
  { id: 'homeward-button', name: 'Buying the Homeward Button', about: 'You have built a home, so Burlwick sells you the button: buy it and choose your home on the map', at: () => ({ x: SPIRIT_AT.x + 2.8, z: SPIRIT_AT.z + 2.8 }), cooks: true, bag: FOR_MOUNT },
  // Its page of riddles opens at once (client/ui/features/stump-spirit.ts).
  { id: 'riddles', name: 'What Burlwick knows', about: 'Trade Gem fruits for riddles about where things are found. You have been to some regions and not to others', at: () => ({ x: SPIRIT_AT.x + 2.8, z: SPIRIT_AT.z + 2.8 }), cooks: true, been: ['start', 'woods', 'giants', 'birches', 'hollow', 'foot'] },
  { id: 'mount-bridge', xp: 50, name: 'Riding over a bridge', about: 'The Spirit Mount is yours: call it with R and ride across the river', at: a => { const d = a.land.map.wild?.decks?.find(d => d.long > 0 && Math.hypot(d.x - 57.6, d.z - 274.9) < 1); return d ? { x: d.x - d.cos * 10, z: d.z + d.sin * 10 } : atCamp(); }, cooks: true, rides: true },
  { id: 'hot-springs', xp: 50, name: 'Wading in the Hot Springs', about: 'Walk up to the rim of a low pool and on: you climb in, and out again the same way on any side', at: () => fromMountain(223.4, -31.8), cooks: true, rides: true },
  { id: 'mount-path', xp: 50, name: 'Riding along a path', about: 'Call the Spirit Mount with R and hold W: it follows the winding path until you steer another way', at: () => ({ x: 264.4, z: 226.2 }), cooks: true, rides: true },
  { id: 'mount-garden', xp: 50, name: 'Leaping over planters', about: 'Call the Spirit Mount with R and ride at the planters: it leaps over them by itself', at: openGround, cooks: true, rides: true },
  { id: 'farming', name: 'Farming and cooking', about: 'The goals from your first dish to a better kitchen', at: atCamp, cooks: true, gets: { recipe_book: 1 }, bag: { birch_wood: 6, branch: 20, stone: 20, reed: 5, thistle_tuft: 5, glow_gem: 5, amber: 3, cooking_fire: 1 } },
  { id: 'first-dish', name: 'Your first dish', about: 'You are hurt: eat a Dewberry Bowl and watch your health come back, or cook one from three dewberries', at: () => below(CAMP, 5.6, 5), cooks: true, bag: { dewberry_compote: 2, dewberry: 6, starberry: 2, cooking_fire: 1 } },
  { id: 'house', name: 'A house to decorate', about: 'Nearly level 2: put a window or furniture in, pick a buff, rest inside for 10 seconds and walk out', at: atCamp, cooks: true, bag: { branch: 60, stone: 40, reed: 20, thistle_tuft: 5, glow_gem: 5 } },
  { id: 'large-house', name: 'A large house', about: 'Two floors and nearly level 6, with every buff to pick', at: atCamp, cooks: true, bag: { branch: 60, stone: 40, reed: 20, thistle_tuft: 5, glow_gem: 5 } },
  {
    id: 'wartlock', name: 'The Wartlock', about: 'The boss of the Hollow', at: a => below(boss(a), 12), level: 4, xp: 60, learns: (Object.keys(MOMENTS) as RecipeId[]).filter(id => id !== 'golden_thread'),
    bag: { birch_wood: 8, branch: 16, stone: 12, reed: 6, thistle_tuft: 6, glow_gem: 6, amber: 4, glowcap: 8, beeswax: 2, bark_curl: 2, starberry: 4 },
  },
  { id: 'after-wartlock', name: 'After the Wartlock', about: 'See it fall, then choose an outfit', at: a => below(boss(a), 4.5), beats: 'wartlock', falls: true, xp: 160, gets: { ember: 1, blue_pendant: 1 }, wears: { pendant: 'blue_pendant' } },

  { id: 'old-puzzle', name: 'The old puzzle', about: 'Wake it at its sign, and see what comes up', at: atSign('more-2'), nearly: 'more-2', level: 6, xp: 60, sewn: { pockets: [[3, 3], [4, 3], [1, 2]], patches: [['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]] } },

  { id: 'camp-quiet', part: 'Enemy camps', name: 'The Too-Quiet Camp', about: 'An imp village where nobody seems to be home', camp: 'quiet', at: atCampOf('quiet') },
  { id: 'camp-harbour', name: 'The Netmakers’ Harbour', about: 'Imps on piers in a lake of their own', camp: 'harbour', at: atCampOf('harbour') },
  { id: 'camp-terraces', name: 'The Honey Terraces', about: 'Up the hives’ hill to the honey tree', camp: 'terraces', at: atCampOf('terraces') },
  { id: 'camp-court', name: 'The Mushroom Court', about: 'A feast with a dance. Meant for three or four', camp: 'court', at: atCampOf('court') },
  { id: 'camp-watch', name: 'The Sleeping Watch', about: 'An imp village on a cliff, and most of it sleeps', camp: 'watch', at: atCampOf('watch') },
  { id: 'camp-den', name: 'The Bramble Den', about: 'A family of thistle cubs between the rocks', camp: 'den', at: atCampOf('den') },
  { id: 'camp-beds', name: 'The Watered Garden', about: 'Flowers that grow back until the one with the water is gone. For three or four', camp: 'beds', at: atCampOf('beds') },
  { id: 'camp-shields', name: 'The Shield Wall', about: 'One holds the shields in front, the others go around. For three or four', camp: 'shields', at: atCampOf('shields') },
  { id: 'camp-well', name: 'The Sunken Chest', about: 'Wind it up while they come over the bridges. For three or four', camp: 'well', at: atCampOf('well') },
  { id: 'camp-twins', name: 'The Two Brothers', about: 'Both have to fall together. For four', camp: 'twins', at: atCampOf('twins'), level: 15 },
  { id: 'camp-frozen', name: 'The Frozen Five', about: 'Five fierce ones in ice on the mountain, and you choose whom to free. For four, or one with patience', camp: 'frozen', at: atCampOf('frozen'), level: 13 },
  { id: 'camp-puffball', name: 'The Rolling Puffball', about: 'Push it up to the gate while they come. For three or four, before the Silver Shield', camp: 'puffball', at: atCampOf('puffball'), level: 10 },
  { id: 'camp-tower', name: 'The Totterstacks', about: 'Towers of mushrooms in every group. For three or four, before the Storm Staff', camp: 'tower', at: atCampOf('tower'), level: 10 },
  { id: 'camp-drill', name: 'The Boot Camp', about: 'Imps train in three yards. For three or four, before the Clover Boots', camp: 'drill', at: atCampOf('drill'), level: 10 },
  { id: 'camp-lamps', name: 'Three Glowing Stones', about: 'Break the stones that help their leader. For three or four, before the Ember Clogs and the Emberwood Greatbow', camp: 'lamps', at: atCampOf('lamps'), level: 10 },
  { id: 'camp-band', name: 'The Brass Band', about: 'Blarebells who play together. For three or four, before the Frostfang', camp: 'band', at: atCampOf('band'), level: 10 },
  { id: 'camp-flock', name: 'The Big Flock', about: 'Woolgathers in twos and threes. For three or four, before the Cloud Staff', camp: 'flock', at: atCampOf('flock'), level: 10 },
  { id: 'camp-pass', name: 'The Narrow Pass', about: 'Three groups on the only way up. For three or four, before the Edelweiss Spear', camp: 'pass', at: atCampOf('pass'), level: 10 },
  { id: 'camp-quarry', name: 'The Grumbling Quarry', about: 'Two strong Grumpeaks at the same time. For four, before the Rose Quartz Binding', camp: 'quarry', at: atCampOf('quarry'), level: 13 },
  { id: 'camp-town', name: 'Kettle Cliff', about: 'The town of the imps. The largest camp, for three or four', camp: 'town', at: atCampOf('town') },
  { id: 'home-cubs', part: 'Homelands', name: 'The Bramble Country', about: 'Follow the path up and see when you notice', at: () => ({ x: 108, z: 470 }) },
  { id: 'home-bees', name: 'The Honey Meadows', about: 'Hives, honey and flowers all along the path', at: () => ({ x: 405, z: 200 }), level: 6 },
  { id: 'home-nets', name: 'The Netmakers’ Shore', about: 'Nets and floats between the reeds', at: () => ({ x: 295, z: 560 }), level: 6 },
  { id: 'home-dancers', name: 'The Dancing Caps', about: 'Curls of small mushrooms, and rings where they dance', at: () => ({ x: 435, z: 564 }), level: 6 },
  { id: 'home-shields', name: 'The Shield Hills', about: 'Each bark shield marks a border', at: () => ({ x: 628, z: 408 }), level: 6 },
  { id: 'home-imps', name: 'Kettle Country', about: 'Flags, drums and boot prints, as far as Kettle Cliff', at: () => ({ x: 503, z: 684 }), level: 7 },
  { id: 'home-watch', name: 'The Old Watch', about: 'Old paving, and guards around their fires', at: () => ({ x: 179, z: 604 }), level: 9 },
  { id: 'home-pandas', name: 'The Bamboo Country', about: 'Bamboo everywhere, and a lot of it chewed', at: () => ({ x: 643, z: 638 }), level: 10 },
  { id: 'home-band', name: 'The Echo Slopes', about: 'The Blarebells on the slopes by the first bridge', at: () => ({ x: -30, z: -70 }), level: 9 },
  { id: 'home-flock', name: 'The Woolly Heights', about: 'Wool on every post', at: () => ({ x: -262, z: 8 }), level: 9 },
  { id: 'home-moles', name: 'Grumpeak Ridge', about: 'Heaps of stones, the Grumbling Quarry and the Two Brothers', at: () => ({ x: 28, z: -272 }), level: 10 },
  { id: 'rare-barkguard', part: 'Rare enemies', name: 'The Barkguard', about: 'Its shield takes nearly everything from the front', rare: 'barkguard', at: atRare('barkguard') },
  { id: 'rare-huffball', name: 'The Huffball', about: 'Dash as its tentacles arrive, or it drinks from you', rare: 'huffball', at: atRare('huffball') },

  {
    id: 'canoe', part: 'Down the river', name: 'The canoe', about: 'Put it on the river and ride to the beach', at: a => besideRiver(a.land.map), level: 6, xp: 90,
    solves: ['hogs-small', 'hogs-mid', 'more-2'], learns: ['mosquito', 'bramble_thorn', 'stag_beetle', 'quick_feather', 'lucky_penny'],
    gets: { canoe: 1, fireball_patch: 1, mosquito: 1 }, gone: ['ember'],
    sewn: { pockets: [[3, 3], [4, 3], [1, 2], [1, 3]], patches: [['fireball_patch', 3, 2, 0], ['ladybird', 3, 3, 0], ['fire_patch', 1, 2, 0], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]] },
    bag: { birch_wood: 10, branch: 18, stone: 14, reed: 10, thistle_tuft: 8, glow_gem: 9, amber: 5, glowcap: 8, beeswax: 3, bark_curl: 2, starberry: 5 },
  },
  { id: 'trader', name: 'The trader', about: 'Ondalo on the beach, with enough to trade', at: a => { const spot = traderSpot(a.land.map)!; return { x: spot.x + 1.7, z: spot.z - 1.1 }; },
    // Enough for everything that it has, all three backpacks too.
    bag: { birch_wood: 10, branch: 60, stone: 14, reed: 30, thistle_tuft: 8, glow_gem: 28, amber: 20, glowcap: 15, beeswax: 12, bell_petal: 6, golden_mane: 5, pale_silk: 3, brook_flax: 50, golden_wood: 6, whirl_eye: 5, mountain_heart: 3 } },
  { id: 'spirit-mount', name: 'Buying the Spirit Mount', about: 'Ondalo sells it: buy it, get the whistle and name it', at: a => { const spot = traderSpot(a.land.map)!; return { x: spot.x + 1.7, z: spot.z - 1.1 }; }, cooks: true, bag: FOR_MOUNT },

  {
    id: 'moon-door', name: 'The moon door', about: 'Place the moon piece that the trader gave you', at: a => fromMarket(DOOR.r, DOOR.u + 6, westBy(a.land.map)), market: 'go', gets: { homeward_button: 1, flax_backpack: 1, moon_piece: 1 },
    bag: { birch_wood: 10, branch: 6, stone: 14, reed: 2, thistle_tuft: 8, glow_gem: 3, amber: 5, glowcap: 4, beeswax: 3, bark_curl: 2, starberry: 5 },
  },
  { id: 'market', name: 'The ruined market', about: 'What is left of it, behind the door', at: a => fromMarket(ARRIVES.r, ARRIVES.u + 5, westBy(a.land.map)), market: 'seen', gone: ['moon_piece'] },
  { id: 'memory', name: 'Wim’s memory', about: 'Walk up to Wim in front of the round temple', at: a => fromMarket(1.6, -1.4, westBy(a.land.map)), market: 'seen', rides: true },

  { id: 'brightbeard-weak', name: 'Brightbeard in the woods', about: 'He wanders the Giant Trees. Stand still until he finds you', at: () => ({ x: 102, z: 450 }), roams: true, market: 'seen' },
  { id: 'brightbeard-fight', name: 'Brightbeard steps in', about: 'The same woods, but you are in the middle of a fight. Hold out until he comes', at: () => ({ x: 102, z: 450 }), roams: true, market: 'seen' },
  { id: 'statue', name: 'The broken statue', about: 'Wim looks around in the market and recognizes somebody', at: a => fromMarket(1.6, -1.4, westBy(a.land.map)), market: 'seen', rides: true },
  { id: 'mender', name: 'The Mender', about: 'Talk to her in the Glowing Deeps, and gather what she asks for', at: () => ({ x: MENDER_AT.x + 2.4, z: MENDER_AT.z + 2.7 }), market: 'seen', level: 7, xp: 40 },
  {
    id: 'mountain', part: 'The mountain', name: 'Up the mountain', about: 'Over the bridge to the puzzle up there', at: a => (a.land.map.mountain === 'climb' ? mountainOf(a.land.map).beforeVeil : { x: 25.4, z: 32 }), light: true, level: 7, xp: 120, learns: ['quilted_heart', 'crow_feather', 'domino'],
    gets: { axe_amber: 1 }, gone: ['axe_stone'],
    bag: { birch_wood: 10, branch: 14, stone: 14, reed: 6, thistle_tuft: 8, glow_gem: 8, amber: 6, glowcap: 6, beeswax: 3, bark_curl: 2, starberry: 6 },
  },
  { id: 'rare-prismhorn', name: 'The Prismhorn', about: 'A rare enemy. Break a half of its shell, or there will be another', rare: 'prismhorn', at: atRare('prismhorn'), level: 9, xp: 60 },
  {
    id: 'bellwether', name: 'The Tollstorm', about: 'The boss on the mountain', at: a => below(ram(a), 13), level: 9, xp: 120, solves: ['mole-1'], learns: ['edelweiss_spear', 'clover_boots'],
    gets: { sky_bell: 1, moonsliver: 1, pick_silver: 1 }, gone: ['thorn_sword', 'pick_amber'], wears: { weapon: 'moonsliver' },
    bag: { birch_wood: 10, branch: 14, stone: 16, reed: 6, thistle_tuft: 8, glow_gem: 10, amber: 6, glowcap: 6, soft_fur: 4, cloud_wool: 3, dawnsilver: 8, whirl_feather: 3, starberry: 6 },
  },
  { id: 'tollstorm-falls', name: 'The Tollstorm falls', about: 'One hit beats it. See what it leaves behind', at: a => below(ram(a), 4), beats: 'bellwether', falls: true, xp: 220, gets: { storm_pearl: 1, yellow_pendant: 1 } },
  { id: 'after-bellwether', name: 'All bosses beaten', about: 'Explore, craft and solve the puzzles left', at: a => below(ram(a), 10), beats: 'bellwether', just: true },
  { id: 'ending', name: 'The end of the alpha', about: 'Go to the round gate in the market with Wim', at: a => (a.land.map.market === 'large' ? fromMarket(7.7, 19, westBy(a.land.map)) : fromMarket(TOWER.r - 1.6, TOWER.u + 2.6, westBy(a.land.map))), market: 'seen' },
  { id: 'later', part: 'After the story', name: 'After the end', about: 'The goals for whoever plays on. The Tollstorm is away for five minutes', at: a => below(ram(a), 18), beats: 'bellwether', just: true, market: 'seen', mended: true, level: 11, xp: 900, learns: ['gem_heart'], bag: { violet_silk: 5 } },
  { id: 'high-mountain', name: 'The high mountain, after the storm', about: 'Harder enemies there, for levels 11 to 15. Best with friends', at: () => fromMountain(162.2, -147.4) },
  { id: 'golden-tree', name: 'A Golden Tree', about: 'Hold it back with perfect blows, before its spirit gets away', at: a => { const tree = [...a.thingsOf('rare_tree')].filter(t => t.state.wood === 'golden').at(-1); return tree ? below(tree, 0.5, -1.9) : CAMP; }, bag: { axe_silver: 1 } },
  { id: 'last-maps', name: 'Burlwick’s last maps', about: 'He sells the way to the last weapons, also to those that the late bosses teach', at: () => ({ x: SPIRIT_AT.x + 2.8, z: SPIRIT_AT.z + 2.8 }), maps: ['flowers', 'glow', 'crystal', 'puffs', 'westdoor', 'southdoor'], level: 16, xp: 0, bag: { reed: 25, golden_mane: 3, whirl_eye: 5, mountain_heart: 3, bellsquash: 2, ember_wood: 3, ember_feather: 1, red_resin: 2, soft_fur: 2 } },
  { id: 'top-level', name: 'The highest level', about: 'Level up at the shrine beside you, and every outfit is yours', at: () => below(CAMP, 5.6, 5), shrine: () => below(CAMP, 4, 5), level: 15, xp: 5750 },
  { id: 'golden-thread', name: 'The Golden Thread', about: 'What golden silk is for at the highest level: a little stronger for good, level after level', at: a => below(ram(a), 18), beats: 'bellwether', just: true, market: 'seen', mended: true, level: 16, xp: 0, learns: ['golden_thread', 'gem_heart'], bag: { golden_thread: 1, golden_thread_2: 1, golden_silk: 30, gem_heart: 1 } },
  { id: 'brightbeard-ready', name: 'Brightbeard dares you', about: 'You are level 16 now, and the Tollstorm is beaten. Stand still until he finds you', at: () => ({ x: 102, z: 450 }), roams: true, level: 16, xp: 0, late: 'open' },
  // At level 16 with what the way there gives, which is less than these ask for: the camps and rare finds bring the rest.
  { id: 'camp-barracks', name: 'Brightbeard’s Barracks', about: 'The way to Brightbeard, in the far west. For four at level 16', camp: 'barracks', at: atCampOf('barracks'), level: 16, xp: 0, late: 'open' },
  { id: 'knightshift', name: 'Brightbeard', about: 'He waits behind Brightbeard’s Barracks in the far west. For four at level 16', at: atLate('knightshift'), late: 'open' },
  { id: 'brightbeard-falls', name: 'Brightbeard falls', about: 'One hit beats him, each time he gets up. See what he leaves behind', at: atLate('knightshift', 30), late: 'open', last: 'knightshift' },
  { id: 'camp-larder', name: 'The Pandragon’s Pantry', about: 'The way to the Pandragon, in the far south. For four at level 16', camp: 'larder', at: atCampOf('larder'), late: 'open' },
  { id: 'snufferer', name: 'The Pandragon', about: 'Half dragon, half red panda, in the far south. For four at level 16', at: atLate('snufferer'), late: 'open' },
  { id: 'pandragon-falls', name: 'The Pandragon falls', about: 'One hit beats it, in each of its stages. See what it leaves behind', at: atLate('snufferer', 28), late: 'open', last: 'snufferer' },
  { id: 'midnight', name: 'The Midnight Seamantis', about: 'Back in the first glade, once both are beaten. For four at level 16', at: atLate('midnight'), late: 'both' },
];
export const FIRST_STAGE = STAGES[0]!.id;
/** The stages that a land has a place for. */
export const stagesOn = (map: WorldMap): readonly Stage[] => STAGES.filter(s => (!s.market || map.market) && (!['statue', 'mender'].includes(s.id) || hasMender(map)) && (!s.camp || !!map.camps?.some(c => c.id === s.camp)) && ((!s.late && !s.roams) || !!lateHome(map, 'knightshift')) && (!s.nearly || map.divided) && ((!s.rare && s.id !== 'hot-springs') || map.mountain === 'climb') && (!['cook', 'stump-spirit', 'burlwick-soup', 'homeward-button', 'spirit-mount', 'riddles', 'mount-bridge', 'mount-path', 'last-maps'].includes(s.id) || hasCook(map)) && (s.id !== 'memory' || map.market === 'large'));
export const isStage = (id: unknown): id is string => STAGES.some(s => s.id === id);

const at = (step: GuideStep) => INTRO_STEPS.indexOf(step as (typeof INTRO_STEPS)[number]);
/** Everything someone has at a stage, from it and all before it. */
export function upTo(id: string) {
  const all = { step: 'puzzle' as GuideStep, bag: {} as Items, own: {} as Items, wears: {} as NonNullable<Stage['wears']>, sewn: null as Stage['sewn'] | null, learns: [] as RecipeId[], solves: [] as string[], stacks: [] as CairnPlace[], beaten: [] as Win[], market: null as MarketStage | null, mended: false, light: false, cooks: false, level: 1, xp: 0 };
  for (const stage of STAGES.slice(0, STAGES.findIndex(s => s.id === id) + 1)) {
    all.step = stage.step ?? all.step; all.bag = stage.bag ?? all.bag; all.level = stage.level ?? all.level; all.xp = stage.xp ?? all.xp; all.sewn = stage.sewn ?? all.sewn; all.market = stage.market ?? all.market; all.mended ||= stage.mended ?? false; all.light ||= stage.light ?? false; all.cooks ||= stage.cooks ?? false;
    Object.assign(all.own, stage.gets); Object.assign(all.wears, stage.wears);
    for (const item of stage.gone ?? []) delete all.own[item];
    all.learns.push(...(stage.learns ?? [])); all.solves.push(...(stage.solves ?? [])); all.stacks.push(...(stage.stacks ?? []));
    if (stage.beats) all.beaten.push(stage.beats);
  }
  return all;
}

/** Stacked stones with only the last move left, still asleep. */
function nearlyDone(adventure: Adventure, player: Player, stones: Thing, place: CairnPlace) {
  const step = stepsAt(place).length - 1, now = stepsAt(place)[step]!, way = wayOut(now, after(now, []));
  changeStones(adventure, player, stones, { step, moves: movesText(way?.slice(0, -1) ?? []), solved: false, up: false });
}
/** A small base at the camp beside the ruin, as far as people have got with it. */
function buildCamp(adventure: Adventure, step: GuideStep, homeless = false) {
  const land: Land = adventure.land, put = (kind: ThingKind, x: number, z: number, state: ThingState = {}) => {
    const spot = kind === 'workbench' ? benchSpot(land, [], x, z) : adventure.spotFor(kind, x, z);
    if (!spot) return;
    adventure.clearGround(spot.x, spot.z);
    adventure.add(kind, spot.x, spot.z, 'turn' in spot && typeof spot.turn === 'number' ? { turn: spot.turn, ...state } : state);
  };
  if (at(step) > at('bench')) put('workbench', CAMP.x, CAMP.z);
  if (at(step) > at('seed')) put('planter', CAMP.x + 2.4, CAMP.z - 0.4, { crop: 'gem', stage: 3 });
  if (step !== 'done' || homeless) return;
  const place = placeForRoom(land, CAMP);
  if (!place) return;
  for (const { kind, x, z, turn } of piecesOf(place)) put(kind, x, z, { turn });
  const { x, z } = middleOf(place);
  adventure.add('storage_chest', x, z);
}

/**
 * Makes a new world as it is at this stage. Call it before anybody is told anything, so that nothing of it is announced.
 * puzzle: beside the sign of this one instead, a garden's board or the place of stacked stones, with only its last move left (`/?stage=cave&puzzle=hogs-small`).
 * wait: lets the rules run on for so many milliseconds, which teach recipes and put up shrines by themselves.
 */
export function beginStage(adventure: Adventure, player: Player, id: string, wait: (ms: number) => void, puzzle: string | null = null) {
  const stage = STAGES.find(s => s.id === id);
  // The very beginning is the game as it is.
  if (!stage || stage === STAGES[0]) return;
  // Before the last blow they have what they came with.
  const all = upTo(stage.falls ? STAGES[STAGES.indexOf(stage) - 1]!.id : id), { land } = adventure, key = adventure.key(player), won = (boss: Win) => all.beaten.includes(boss), shrines = ['forest1', 'forest2', 'hollow1', 'forest3', 'hollow2', 'mountain3', 'hollow3', 'mountain1', 'mountain2', 'spare1', 'spare2', 'spare3', 'spare4', /* All of them work again then. */ 'forest1#2', 'forest2#2'];
  adventure.remember(`levels:xp:${key}`, xpUpTo(all.level) + all.xp);
  adventure.remember(`levels:shrines:${key}`, shrines.slice(0, all.level - 1));
  noFirstBench(adventure, player);
  // The professions that they have found by then, each with what its first time teaches.
  for (const [craft, has] of [['gathering', at(all.step) > at('axe')], ['farming', at(all.step) > at('planter')], ['cooking', all.cooks]] as const) if (has) beginWith(adventure, player, craft, FIRST_OF_KIND);
  if (at(all.step) > at('wood')) giveGoals(adventure, player);

  // The start calms down once the Seamantis was beaten (gathering-more.ts).
  // She left them the patch for their weapon, and its recipe comes as they start to sew.
  if (won('seamantis')) { adventure.remember(backAt('seamantis'), 0); firstPatchFor(adventure, player); }
  // Whoever is just beaten is back after a few minutes, as in the game. The rules would put them there at their first step.
  if (stage.just) adventure.remember(backAt(stage.beats as BossKind), adventure.now + 5 * 60_000);
  // The rules have to see the first trail before it ends, or they put up no shrines.
  wait(300);

  // The first trail's puzzles are theirs alone until the Seamantis, so they come before the step.
  const sunk = (id: string): ThingState => { const old = oldPuzzles(adventure).find(g => g.id === id); if (!old) return {}; return { gone: true, up: false, cave: CAVE.left }; };
  const solve = (board: string) => {
    const garden = adventure.thingsOf('garden').find(t => t.state.board === board), place = placeOfGarden(board), { board: beds } = gardensOf(land.map, true).find(g => g.id === board)!;
    if (!garden) return;
    // What it taught is in `learns`, so that it isn't left to chance.
    if (place && !TRAIL.includes(board)) { solvedBefore(adventure, garden); markTaught(adventure, player, place); }
    for (const fence of allFences(beds)) if (holds(beds, fence)) { changeGarden(adventure, player, garden, { fence: fenceText(fence), solved: true, ...sunk(board) }); break; }
  };
  for (const board of all.solves) if (TRAIL.includes(board)) solve(board);
  openTrail(adventure, all.step);
  for (const board of all.solves) if (!TRAIL.includes(board)) solve(board);
  const asked = puzzle ? oldPuzzles(adventure).find(g => g.id === puzzle) : undefined, nearly = asked?.id ?? stage.nearly;
  if (nearly) {
    const garden = adventure.thingsOf('garden').find(t => t.state.board === nearly), beds = gardensOf(land.map, true).find(g => g.id === nearly)?.board, fence = beds && [...allFences(beds)].find(f => holds(beds, f));
    if (garden && fence) changeGarden(adventure, player, garden, { fence: fenceText(fence.slice(0, -1)), solved: false, up: false });
    const stones = cairnsIn(adventure.things.values(), nearly as CairnPlace);
    if (stones) nearlyDone(adventure, player, stones, nearly as CairnPlace);
  }
  for (const place of all.stacks) {
    const cairns = cairnsIn(adventure.things.values(), place);
    if (!cairns) continue;
    solvedBefore(adventure, cairns);
    for (const name of puzzlesAt(place)) markTaught(adventure, player, name);
    changeStones(adventure, player, cairns, { step: stepsAt(place).length - 1, solved: true, ...sunk(place) });
  }

  for (const [item, before] of [['workbench', 'bench'], ['planter', 'planter'], ['gem_seed', 'seed'], ['storage_chest', 'sew']] as const) if (at(all.step) > at(before)) hasPlaced(adventure, player, item);
  buildCamp(adventure, all.step, stage.homeless);
  if (all.step === 'done' && !stage.homeless) endHome(adventure, player);
  if (won('wartlock')) {
    // Won long ago, so that nobody is shown the light for the mist again.
    adventure.remember(`ending:${key}`, 'seen');
    finish(adventure, player);
    outfits.ask!(adventure, player, { choose: 'forest_warden' });
    // At the highest level they have them all, or the screen for that would come up before a late boss.
    if (all.level >= MOST_LEVEL) giveOutfits(adventure, player);
  }
  if (won('bellwether')) clearMist(adventure);
  if (id === 'high-mountain') nearlyTaught(adventure, player, 3);
  if (stage.late) openLate(adventure, player, stage.late === 'both');
  if (stage.rides) giveSteed(adventure, player);
  if (stage.maps) hasBeen(adventure, player, stage.maps);
  if (stage.been) hasWalked(adventure, player, (x, z) => stage.been!.includes(riddlePlaceAt(land, x, z)));
  if (all.cooks && hasCook(land.map)) { thank(adventure, player); setSpiritStage(adventure, player, id === 'stump-spirit' || id === 'burlwick-soup' ? 'sent' : 'done'); }
  if (STAGES.indexOf(stage) > STAGES.findIndex(s => s.id === 'canoe')) adventure.remember(`canoe:rode:${key}`, true);
  if (all.market) openBeachGate(adventure);
  if (all.market && land.map.market) {
    adventure.remember(`market:${key}`, all.market);
    if (STAGES.indexOf(stage) > STAGES.findIndex(s => s.id === 'memory')) hasRemembered(adventure, player);
    if (id === 'mender' && hasMender(land.map)) setMenderStage(adventure, player, 'sent');
    if (all.light) { giveLight(adventure, player); if (hasMender(land.map)) { adventure.remember(`mender-met:${key}`, true); setMenderStage(adventure, player, 'done'); } }
    if (all.mended || stage.late) hasMended(adventure, player);
    if (all.market === 'seen') for (const door of adventure.thingsOf('moon_door')) adventure.change(door, { open: true });
  }
  for (const recipe of all.learns) adventure.learn(recipe);
  const has: Items = { ...all.bag, ...all.own };
  if (has.needle && at(all.step) < at('sew')) startEarly(adventure, player, roleWith(all.wears.weapon) ?? 'fighter');
  adventure.give(player, has);
  // What people had on the way and made into something else has taught them too.
  const passed = Object.fromEntries(STAGES.slice(0, STAGES.indexOf(stage)).flatMap(s => listItems(s.gets ?? {})).filter(([item]) => !has[item])) as Items;
  adventure.give(player, passed);
  wait(1500);
  // The rules hand out some things by themselves, which are in the lists here already.
  const now = adventure.bag(player), over = Object.fromEntries(listItems(now).flatMap(([item, count]) => (count > (has[item] ?? 0) ? [[item, count - (has[item] ?? 0)]] : []))) as Items;
  adventure.take(player, over);
  adventure.give(player, Object.fromEntries(listItems(has).flatMap(([item, count]) => (count > (now[item] ?? 0) ? [[item, count - (now[item] ?? 0)]] : []))) as Items);
  wearAll(adventure, player, all.wears);
  if (id === 'first-dish') drainPlayer(adventure, player, Math.floor(healthOf(adventure, player).health * 0.8));
  if (all.sewn) {
    const HOME: { readonly [S in WearSlot]?: readonly [x: number, y: number] } = { weapon: [2, 1], pendant: [3, 1], boots: [5, 2] };
    const wears = (Object.entries(all.wears) as [WearSlot, ItemId][]).flatMap(([slot, item]): Placed[] => (HOME[slot] ? [{ item, x: HOME[slot][0], y: HOME[slot][1], turn: 0 }] : []));
    lay(adventure, player, { spaces: [...NEW_BOARD.spaces, ...all.sewn.pockets], pieces: [...wears, ...all.sewn.patches.map(([item, x, y, turn]) => ({ item, x, y, turn }))] });
  }
  hasFought(adventure, player);
  // Wim leads nobody around who has begun to explore, and has said so.
  if (all.level > 1) wim.ask!(adventure, player, { parted: true });
  fillBar(adventure, player, all.own);
  hasLookedAt(adventure, player, adventure.recipesOf(player));
  const spot = asked ? besideSign(asked) : stage.at?.(adventure);
  if (stage.shrine) { const { x, z } = land.nearestFree(stage.shrine().x, stage.shrine().z); adventure.clearGround(x, z); adventure.add('shrine', x, z, { name: `stage:${id}` }); }
  if (spot) { const free = land.nearestFree(spot.x, spot.z); adventure.clearGround(free.x, free.z); adventure.moveTo(player, free.x, free.z); if (land.map.mountain && mountainOf(land.map).isBeyond(free.x, free.z)) clearMist(adventure); }
  // Whoever tries a stage falls back to the waystone of its area, as if they had come there on foot.
  const stone = hasWaystones(land.map) ? stoneFor(land, player)?.state.stone : null;
  if (isWaystoneId(stone)) pass(adventure, player, stone);
  // Only now, because they sink again when nobody is there.
  const awake = stage.stones && cairnsIn(adventure.things.values(), stage.stones);
  if (awake) changeStones(adventure, player, awake, { step: stepsAt(stage.stones!).length - 1, moves: '', solved: false, hint: '', up: true });
  if (id === 'mount-garden') stageGarden(adventure, player);
  if (id === 'house' || id === 'large-house') stageHouse(adventure, player, id === 'large-house');
  // Tough enough to be there still when he comes.
  if (id === 'brightbeard-fight') (['imp', 'cub', 'imp', 'cub', 'imp', 'cub'] as const).forEach((kind, i) => { const at = land.nearestFree(player.x + Math.sin(i * 1.05) * 4.5, player.z + Math.cos(i * 1.05) * 4.5), foe = spawnFoe(adventure, kind, at.x, at.z, null, 0, 5); if (foe) { foe.target = player.id; foe.mild = 0.3; } });
  wait(500);
  if (stage.falls && stage.beats === 'wartlock') nearlyBeaten(adventure, player);
}
/** The boss whose last blow a stage begins with. */
export const fallsAt = (id: string): Win | 'knightshift' | 'snufferer' | null => { const stage = STAGES.find(s => s.id === id); return stage?.last ?? (stage?.falls ? stage.beats! : null); };
/** The three puzzles of the first trail. */
const TRAIL: readonly string[] = ['dawn', 'pen', 'glen'];

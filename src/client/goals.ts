// The goals as they stand for you, and the big places in the world that each one is about.
// The list at the top right shows them (ui/features/goals.ts), and the places sparkle (view/features/goals.ts).
import { menus } from './ui/menus-on';
import { caveIn, lookInside, fromCave, isGiven, isUp, MOUTH, risesOn, signOf } from '../rules/cave';
import { canoeSpot, towardsRiver, type Berth } from '../rules/features/canoe';
import { DROPS } from '../rules/features/drops';
import { byWater, isThirsty } from '../rules/features/farming';
import { cookIn, cookStageOf, smellsSoup } from './cook';
import type { FarmStep } from '../rules/features/farm-steps';
import type { GoalsNews } from '../rules/features/goals';
import { lateHome, type LateKind } from '../rules/features/late';
import { CAMPS } from '../rules/features/camp-grounds';
import { CLEARED } from '../rules/features/camp-grounds/stage';
import { treasureOf } from '../rules/features/camp-grounds/treasures';
import { entranceOf } from '../rules/camps-land';
import { BASICS } from '../rules/recipe-book';
import { STATION } from '../rules/station';
import { cookbook, mixOf } from './ui/cooking-page';
import { nextShrine, openShrine, standingOf } from './levels';
import { MOST_LEVEL } from '../rules/features/levels';
import { worthOf } from '../rules/features/silk';
import { threadCost, type ThreadId } from '../rules/golden-thread';
import { nextThread, threadsUsed } from './threads';
import { IMP_KINDS } from '../rules/features/kinds';
import { BIOMES, WEAPON_MAPS, type MapId } from '../rules/weapon-maps';
import { chosenGoals, colorOf, COLORS, SEVERAL, setChosen, WAY } from './tracking';
import { BOSS_MAPS, mapGoal, markedOn, placeName, stepOf, weaponMapsOf } from './weapon-maps';
import { FROM_LEVEL } from '../rules/patch-order';
import { isPatch } from '../rules/patchwork';
import { bestPick } from '../rules/mining';
import { bestAxe, cuts, treesOf } from '../rules/chopping';
import { CROPS, cropOf, isRipe, pailOf, PLANTER_SEEDS, seedsIn, wildCrop } from '../rules/crops';
import type { Thing } from '../rules/things';
import type { WimLineId } from '../rules/wim-lines';
import type { BossKind } from '../rules/features/bosses/boss';
import type { DishId } from '../rules/dishes';
import { itemInfo, listItems, RECIPE_IDS, RECIPES, wearOf, type ItemId, type RecipeId, type Items } from '../rules/items';
import { ROLES } from '../rules/first-role';
import { FIRST_ARMS } from '../rules/teaches';
import { choosesRole, roleOf } from './first-role';
import { CAIRNS, cairnsIn } from '../rules/features/cairns';
import { FENCINGS } from './fencing';
import { fightOf } from './fight';
import { hands } from './hands';
import type { Game } from './game';
import { ROOM_SIZE } from '../rules/features/first-room';
import { weaponGoal } from './better-weapon';
import { buildGoals } from './builds';
import { firstRoom, roomNow } from './first-room';
import { workGoals } from './next-patch';
import { pickGoals, picksNow } from './patch-picks';
import { wayOffBeach } from './beach-gate';
import { remembersSoon, waitsToRemember } from './memory';
import { LIGHT_AT, REMEMBERS_AT } from './market-place';
import { goesBack, hasMoonPiece, isMarketEarly, moonDoor, toMarket } from './market';
import { mendStageOf } from './mending';
import { hasTraded, traderIn } from './trader';
import { towerOf, towerStageOf } from './tower';
import { mistOf } from './mist';
import { oldOn, oldStates } from './old-puzzles';
import { mountainOf } from '../rules/mountain';
import { LESSON, placeOfGarden } from '../rules/features/puzzle-places';
import { GUIDE_STEPS, INTRO_STEPS, TUFTS, type GuideStep } from '../rules/features/guide-steps';
import { favorOf, menderIn, menderOf, seeksStatue, statueIn } from './mender';
import { hasMender, FAVOR, MENDER_NAME, YARN_AT } from '../rules/mender';
import { spiritIn, spiritStageOf } from './stump-spirit';
import { ownsSteed } from './steed/ride';
import { STEED_PRICE } from '../rules/steed';
import { WARES } from '../rules/features/trader';
import { HOME } from './home';
import { SPIRIT_NAME } from '../rules/stump-spirit';
import { INTRO_SPOTS } from '../rules/intro-land';
import { canSew, hasPocketFor, hasSewn } from './sewing';
import { sewnAnywhere } from '../rules/features/crafting';
import { spiritOf } from './spirit';

/** Somewhere that sparkles: its middle, how far the sparkles reach across and down the screen and up, in tiles, and how many show at once. */
export interface Place { x: number; z: number; wide: number; deep: number; tall: number; count: number; /** How far they stay in front of its middle, so that nothing round hides them. */ front?: number; /** What the small map shows there in place of the blue dot, and what it says. */ sign?: { readonly icon: 'canoe'; readonly name: string } }
/** 'patchwork' opens that page of the bag. */
export type Names = Readonly<Record<string, ItemId | 'patchwork'>>;
export interface Goal {
  /** Its text once it is reached, where the usual one says what is still missing. */
  short?: string;
  text: string; done: boolean; count?: string; /** What it asks people to craft. Those names in its text open the recipe book there, and the book marks them (`toCraft`). */ crafts?: readonly RecipeId[]; /** What else its text names, by the words it uses: each opens its card there, or its page. Also the words for something in `crafts` that has another name there. */ names?: Names; /** On the first trail, where a goal moves up the list once it is done. */ step?: GuideStep; /** Tells it apart from the others where its words change or it comes and goes. */ id?: string;
  /** The big things to go to for it now. Never small ones, such as a single item to pick up. */
  places(): Place[];
  /** Where it is for the maps alone, for whoever follows it by a click. Without this it is `places`. */
  onMap?(): Place[];
  /** It is about the boss they are fighting right now. A phone held sideways shows only this one then. */
  fight?: boolean;
  /** What Wim says there. */
  line?: WimLineId;
  /** What Wim says as this goal comes, where the story goes on. Only there, because Becca found that Wim said too much. */
  leads?: WimLineId;
  /** What Wim says about it to whoever talks to it once it no longer leads them. */
  about?: WimLineId;
  /** Whether it was reached, for one that is gone from the list without having been done there. Without this it was. */
  reached?(): boolean;
  /** The story sends you to a place for it, so Wim leads you there, also once you have beaten the Seamantis. */
  story?: true;
  /** Whether it belongs to the main story, where that isn't the same as `story`: Wim also leads people to the cook, but cooking is no story quest. */
  quest?: boolean;
  /** You can see where to go, or are there already, so the maps and Wim may stay quiet about it for a while. It is still the goal that you follow. */
  signs?: true;
  /** Something beside the way through the game, so the map doesn't send you there. */
  aside?: true;
  /** How many of what are still missing, for a goal that stays in the list for long. They stand below its words as pictures, because all their names took four lines of a phone. */
  still?: readonly (readonly [item: ItemId, count: number])[];
  /** The weapon map that it is about, whose picture stands beside the words. */
  map?: MapId;
  /** You asked for it yourself, so the map shows this one first (builds.ts). */
  chosen?: true;
  /** What it is dismissed as, where its name also stands for later ones that people should still hear of. */
  dismissAs?: string;
  /** Where Wim hovers, if that is somewhere else than the first of `places`. now: where it does so already. */
  hover?(now: { x: number; z: number } | null): { x: number; z: number } | null;
}

const STARS = { deep: 1, tall: 1.1, count: 5 };
/** On the first trail: only what comes next, and before it the one that was just done. */
function onTrail(game: Game, now: GuideStep): Goal[] {
  const things = [...game.land.things.values()], { bag, land: { map } } = game, at = (GUIDE_STEPS as readonly GuideStep[]).indexOf(now);
  const thing = (kind: string, wide: number): Place[] => { const t = things.find(t => t.kind === kind); return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const clearing = (stage: number): Place[] => { const c = map.places?.hedge.clearings.find(c => c.stage === stage); return c ? [{ x: c.x, z: c.z, wide: c.reach * 1.4, deep: c.reach, tall: 0.8, count: 12 }] : []; };
  const needs = listItems(RECIPES.thorn_sword.needs), missing = needs.filter(([item, of]) => (bag[item] ?? 0) < of);
  const all: { readonly [S in GuideStep]?: () => Goal } = {
    puzzle: () => {
      const garden = FENCINGS.find(f => f.garden.id === LESSON)!.garden;
      return { text: 'Solve the fence puzzle', line: 'go.puzzle', done: at > 0, places: () => [{ x: garden.x, z: garden.z, wide: garden.wide, deep: garden.deep, tall: 1.2, count: Math.round(garden.wide * 2.5) }] };
    },
    bench: () => benchGoal(game, at > 1),
    seed: () => ({ text: bag.gem_seed || at > 2 ? 'Plant a gem seed in a planter' : 'Find a gem seed at the end of the dirt path', names: { 'gem seed': 'gem_seed', planter: 'planter' }, done: at > 2, places: () => (bag.gem_seed ? [] : clearing(1)) }),
    tuft: () => ({ text: 'Beat an imp for its thistle tuft', names: { 'thistle tuft': 'thistle_tuft' }, done: at > 3, places: () => { const imps = map.places?.firstImps; return imps ? [{ x: imps[0], z: imps[1], wide: 6, deep: 4, tall: 0.8, count: 12 }] : []; } }),
    sword: () => ({
      text: at > 4 ? 'Craft a Wooden Sword' : missing.length ? `For a sword, find ${listed(missing.map(([item, of]) => named(item, of - (bag[item] ?? 0))))}` : 'Craft a Wooden Sword at your workbench', done: at > 4,
      ...(missing.length ? { names: Object.fromEntries(missing.map(([item, of]) => [wordFor(item, of - (bag[item] ?? 0)), item])) } : { crafts: ['thorn_sword'], names: { workbench: 'workbench' } }),
      // At the end of the dirt path, unless only branches are missing.
      places: () => (!missing.length ? thing('workbench', 1.8) : missing.some(([item]) => item === 'glow_gem') ? clearing(1) : []),
    }),
  };
  return [GUIDE_STEPS[at - 1], now].flatMap(step => { const goal = step && all[step]?.(); return goal ? [{ ...goal, step }] : []; });
}
const NAMES: { readonly [I in ItemId]?: readonly [one: string, more: string] } = { amber: ['amber', 'amber'], glowcap: ['glowcap', 'glowcaps'], glow_gem: ['gem fruit', 'gem fruit'], branch: ['branch', 'branches'], thistle_tuft: ['thistle tuft', 'thistle tufts'], stone: ['stone', 'stones'], reed: ['reed', 'reeds'], pale_silk: ['pale silk', 'pale silk'] };
const wordFor = (item: ItemId, count: number) => NAMES[item]?.[count > 1 ? 1 : 0] ?? itemInfo(item).name;
export const named = (item: ItemId, count: number) => `${count} ${wordFor(item, count)}`;
/** Items that a goal calls by their own names. */
const byName = (items: readonly ItemId[]): Names => Object.fromEntries(items.map(item => [itemInfo(item).name, item]));
const listed = (words: readonly string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** Whether the box shows the lights at the top. They are about the bosses of the whole game, so Becca took them out until they are closer to what people do. */
const LIGHTS = false;
/** What the longer first trail is about, and what stays afterwards: the light that each of the three bosses holds. */
function lightsGoal(game: Game, told: GoalsNews): Goal[] {
  if (!LIGHTS) return [];
  const { bag } = game, lit = [bag.living_thread || bag.healing_patch, told.won, told.storm].filter(Boolean).length;
  return [{ text: 'Wake the three old lights', done: lit === 3, count: `${lit}/3`, id: 'lights', places: () => [] }];
}
/** Whether they have this or something that was made out of it, such as the Silver Shield out of an Acorn Shield. Pale silk out of Blue is left out, because that goes round in a circle. */
export const hasOrUsed = (bag: Game['bag'], item: ItemId): boolean => Boolean(bag[item]) || RECIPE_IDS.some(id => item in RECIPES[id].needs && id !== 'pale_silk' && hasOrUsed(bag, RECIPES[id].makes));
/** So many patches somebody has, sewn on or not. */
const patchesIn = (game: Game) => listItems(game.bag).reduce((sum, [item, count]) => sum + (isPatch(item) ? count : 0), 0);
const HEARTS = ['cloth_heart', 'quilted_heart', 'gem_heart'] as const satisfies readonly ItemId[];
/** The recipes that everyone has with their Needle. */
const EASY = ['cloth_heart', 'ladybird'] as const satisfies readonly RecipeId[];
/** Crafting this, in as few words as that takes. Its name opens the recipe book there, which says what it needs, and the places are where the next of that comes from. */
function craftGoal(game: Game, recipe: RecipeId, another = false): Pick<Goal, 'text' | 'short' | 'crafts' | 'places'> {
  const { bag, position, land: { map } } = game, missing = listItems(RECIPES[recipe].needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item]) => item), far = (t: { x: number; z: number }) => Math.hypot(t.x - position.x, t.z - position.z);
  const near = (kind: string, is: (thing: Thing) => boolean = () => true) => (): Place[] => { const t = [...game.land.things.values()].filter(t => t.kind === kind && is(t)).sort((a, b) => far(a) - far(b))[0]; return t ? [{ x: t.x, z: t.z, wide: 1.6, ...STARS }] : []; };
  const item = missing.find(item => item === 'thistle_tuft') ?? missing.find(item => item !== 'branch') ?? missing[0], { name } = itemInfo(RECIPES[recipe].makes);
  // The two homes of imps that are the closest: one of them is right beside where most people have their workbench.
  const homes = (map.places ? [map.places.firstImps, ...map.places.startImps ?? []] : []).toSorted(([ax, az], [bx, bz]) => far({ x: ax, z: az }) - far({ x: bx, z: bz })).slice(0, 2);
  const places = item === 'glow_gem' ? near('planter', t => cropOf(t) === 'gem') : item === 'branch' ? () => [] : item === 'thistle_tuft' || item === 'pale_silk' ? (): Place[] => homes.map(([x, z]) => ({ x, z, wide: 6, deep: 4, tall: 0.8, count: 12 })) : near('workbench');
  // Patches are crafted anywhere (rules/features/crafting.ts).
  const sewn = sewnAnywhere(game.gear, recipe, canSew(game));
  // What the places are about, or people stand among imps and wonder what for.
  const text = `Craft ${another ? 'another' : /^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
  // All of it at once: with one thing at a time, people brought that one and were sent off again for the next.
  const lacks = [...new Set([item, ...missing])].flatMap(item => { const more = item ? (RECIPES[recipe].needs as Items)[item]! - (bag[item] ?? 0) : 0; return item && NAMES[item] ? [`${more}${bag[item] ? ' more' : ''} ${wordFor(item, more)}`] : []; });
  return { ...(item && lacks.length === missing.length ? { short: text, text: `${text}: ${listed(lacks)}` } : item ? { text } : { short: text, text: `${text}${!sewn ? ' at a workbench' : hands.touch ? '' : ' (C)'}` }), crafts: [recipe], places: sewn && !item ? () => [] : places };
}
/** The closest workbench. */
const benchNear = (game: Game) => (): Place[] => { const far = (t: Thing) => Math.hypot(t.x - game.position.x, t.z - game.position.z), t = [...game.land.ofKind('workbench')].sort((a, b) => far(a) - far(b))[0]; return t ? [{ x: t.x, z: t.z, wide: 1.6, ...STARS }] : []; };
/** Its key is in there, because people looked for it in the inventory. */
const sewOn = (what: string) => `Open your Patchwork${hands.touch ? '' : ' (P)'} and sew your ${what} on`;
/** Right after the first trail, one after the other: the Cloth Heart, which brings people to more imps, sewing it on, and only then a second Ladybird, whose first the Seamantis gave them. In a playtest the second one came while the heart was still in the bag. The Ladybird's pocket comes with the level after that. Another third patch is as good, and whoever is further than that needs neither. */
function patchGoals(game: Game, told: GoalsNews): Goal[] {
  const { level } = standingOf(game);
  if (told.won || level > 2 || !canSew(game) || !EASY.every(r => game.recipes.has(r))) return [];
  const hasHeart = () => HEARTS.some(heart => game.bag[heart]), isOn = () => hasSewn(game, ...HEARTS), hasMore = () => Boolean(game.bag.fire_patch) || patchesIn(game) >= 3;
  if (!hasHeart()) return [{ ...craftGoal(game, 'cloth_heart'), done: false, id: 'heart', reached: hasHeart, about: 'now.patch' }];
  // Whoever has no free pocket for it, or went on without it, isn't held up.
  if (game.bag.cloth_heart && !isOn() && hasPocketFor(game, 'cloth_heart') && !(hasMore() && (level > 1 || game.bag.fire_patch))) return [{ text: sewOn('Cloth Heart'), names: { ...byName(['cloth_heart']), Patchwork: 'patchwork' }, done: false, id: 'heart-on', reached: isOn, about: 'now.sew', places: () => [] }];
  // Where people pick their next patch, that is the goal instead.
  return hasMore() || picksNow(game) ? [] : [{ ...craftGoal(game, 'ladybird', true), done: false, id: 'patch', reached: hasMore, about: 'now.patch' }];
}
/** What there is to do after the first trail, mostly one thing after the other, because four goals at once were too many to begin with. Nothing is locked by it: whoever does something else first finds that it is done. */
function onward(game: Game, told: GoalsNews): Goal[] {
  const patches = kept(game, patchGoals(game, told)), { level } = standingOf(game), farm = level > 1 || (told.farm && told.farm !== 'pick') ? farmGoal(game, told) : [];
  // Whoever walked to the cook that early, such as with friends, has his riddle in the list all the same.
  const riddle = cookStageOf(game) === 'met' ? kept(game, soupGoal(game, told)) : [];
  const home = kept(game, roomGoal(game));
  if (patches.length) return [...patches, ...riddle, ...home, ...farm];
  if (level === 1 && !told.won && !isDismissed(game, 'shrine1')) return [...shrineGoal(game), ...riddle, ...home, ...farm];
  // A dismissed goal never holds the story back.
  const soup = kept(game, soupGoal(game, told));
  // With the coal in their bag, people meet the cook first and then wake the Wartlock. After his riddle comes his friend, above the Wartlock (`friendGoal`).
  return [...shrineGoal(game), ...(soup.length && !told.won && game.bag.waking_coal && cookStageOf(game) !== 'done' ? soup : [...nextLight(game, told), ...soup]), ...home, ...farm];
}
/** Farther from the old spirit than this, only the yellow leaves lead there, because Becca wants people to look for them. In tiles. */
const LEAVES_LEAD = 24;
/** Farther from every leaf than this, the maps and Wim show where the closest one is. In tiles. */
const LEAVES_LOST = 30;
/** The soup for the cook's old friend, who sleeps on a stump (rules/features/stump-spirit.ts). It is part of the story and comes right after the riddle, above everything else, whatever level people have by then, because Becca asked for that. */
function friendGoal(game: Game): Goal[] {
  const at = spiritIn(game), far = (p: { x: number; z: number }) => Math.hypot(p.x - game.position.x, p.z - game.position.z);
  if (!at || spiritStageOf(game) !== 'sent') return [];
  const isNear = () => far(at) < LEAVES_LEAD;
  return [{
    text: `Follow the yellow leaves and bring the cook’s soup to ${SPIRIT_NAME}`, done: false, id: 'soup-friend', story: true, signs: true, reached: () => spiritStageOf(game) === 'done', about: 'now.friend',
    places: () => (isNear() ? [{ x: at.x, z: at.z, wide: 4.2, deep: 2.8, tall: 2.4, count: 7, front: 2 }] : []),
    hover() { if (isNear()) return null; const leaf = [...game.land.ofKind('leaf_patch')].sort((a, b) => far(a) - far(b))[0]; return leaf && far(leaf) > LEAVES_LOST ? { x: leaf.x, z: leaf.z } : null; },
  }];
}
/** A room of your own, from right after the Seamantis, one kind of piece after the other (rules/features/first-room.ts). Nobody has to build it. */
function roomGoal(game: Game): Goal[] {
  const { home, outline } = firstRoom, goal = { done: false, id: 'first-room', aside: true, reached: () => !firstRoom.home } as const;
  if (!home) return [];
  if (home === 'wand') return [{ ...craftGoal(game, 'builders_wand'), ...goal }];
  const now = roomNow(game.land), more = now ? now.left.length - (game.bag.branch ?? 0) : 0, short = 'Build a room with your wand', names = { wand: 'builders_wand' } as const;
  if (!game.bag.branch) return [{ ...goal, short, text: `Gather branches for a room${more > 0 ? `: ${more} more` : ''}`, names: { branches: 'branch' }, places: () => [] }];
  const says = !now?.next ? { text: `${short}: a floor, walls and a door` } : now.next === 'floor' ? { text: 'Lay the floor of your room with your wand', count: `${now.floors}/${ROOM_SIZE ** 2}` } : now.next === 'wall' ? { text: 'Put walls around your room with your wand', count: `${now.walls}/${now.of}` } : { text: 'Add a door to your room with your wand' };
  return [{ ...goal, ...says, short, names, places: () => (outline ? [{ x: outline.x + ROOM_SIZE / 2, z: outline.z + ROOM_SIZE / 2, wide: ROOM_SIZE + 0.6, ...STARS }] : []) }];
}
/** What the old spirit asks for: a home of your own, and then its price for the Homeward Button. */
function homeGoal(game: Game, at: { x: number; z: number }): Goal[] {
  if (game.bag.homeward_button) return [];
  const has = () => Boolean(game.bag.homeward_button), lacks = listItems(WARES.homeward_button[0]).flatMap(([item, of]) => { const more = of - (game.bag[item] ?? 0); return more > 0 ? [[item, more] as const] : []; });
  // The same as the goal for the first room, for as long as that one shows.
  if (!HOME.built && roomGoal(game).length && !isDismissed(game, 'first-room')) return [];
  if (!HOME.built) return [{ text: 'Build a home with a floor, walls and a door', done: false, id: 'home', aside: true, reached: () => HOME.built, places: () => [] }];
  return [{ short: 'Buy the Homeward Button', ...(lacks.length ? { text: 'Gather for the Homeward Button', still: lacks } : { text: `Buy the Homeward Button from ${SPIRIT_NAME}` }), done: false, id: 'home-button', aside: true, reached: has, places: () => (lacks.length ? [] : [{ x: at.x, z: at.z, wide: 4.2, deep: 2.8, tall: 2.4, count: 7, front: 2 }]) }];
}
/** What Ondalo wants for the Spirit Mount, from when you have met it until you have one. Its price takes a while to gather, and with its shop closed nothing said what was still missing. */
function mountGoal(game: Game, at: { x: number; z: number }): Goal[] {
  if (ownsSteed(game) || !hasMoonPiece(game)) return [];
  const lacks = listItems(STEED_PRICE).flatMap(([item, of]) => { const has = game.bag[item] ?? 0; return has < of ? [[item, of - has] as const] : []; });
  return [{ short: 'Buy the Spirit Mount', ...(lacks.length ? { text: 'Gather for the Spirit Mount', still: lacks } : { text: 'Buy the Spirit Mount from Ondalo' }), done: false, id: 'mount', aside: true, reached: () => ownsSteed(game), places: () => (lacks.length ? [] : [{ x: at.x, z: at.z, wide: 2.8, deep: 1.6, tall: 2.4, count: 7, front: 1 }]) }];
}
/** The cook in the Mushroom Hollow: first the smell of its soup, and then its riddle. */
function soupGoal(game: Game, told: GoalsNews): Goal[] {
  const at = cookIn(game), stage = cookStageOf(game), places = (): Place[] => (at ? [{ x: at.x, z: at.z, wide: 3.2, deep: 2.2, tall: 1.8, count: 7, front: 2 }] : []);
  if (stage === 'done') { const spirit = spiritIn(game), trader = traderIn(game); return spirit && spiritStageOf(game) === 'done' ? [...weaponGoal(game, benchNear(game)), ...homeGoal(game, spirit), ...(trader ? mountGoal(game, trader) : [])] : []; }
  if (!at) return [];
  if (stage === 'met') return [{ text: 'Put the right ingredients in the pot', done: false, id: 'soup-pot', story: true, quest: false, reached: () => cookStageOf(game) === 'done', about: 'now.pot', places }];
  return smellsSoup(game, told.won) ? [{ text: 'Follow the smell of soup', done: false, id: 'soup', story: true, quest: false, reached: () => cookStageOf(game) !== null, about: 'now.soup', leads: 'new.soup', places }] : [];
}
/** The level that the goal was about, and when it was last seen so. How long it shows its tick after that, in milliseconds. */
const LEVELED = new WeakMap<Game, { level: number; at: number }>(), TICKED = 6000;
/** While you can level up. A shrine that nobody has seen yet counts too, because the small map shows where the goal is. */
function shrineGoal(game: Game): Goal[] {
  const shrine = openShrine(game), { level } = standingOf(game), last = LEVELED.get(game), now = performance.now(), justNow = last !== undefined && last.level < level;
  if (!last || (justNow && now - last.at > TICKED)) LEVELED.set(game, { level, at: now }); else if (!justNow) last.at = now;
  // The one just used gets its tick, and the next is another goal. In the playtest the same goal stood there again at once, as if nothing had happened.
  const used: Goal[] = justNow && now - last.at <= TICKED ? [{ text: 'Level up at a shrine', done: true, id: `shrine${last.level}`, places: () => [] }] : [];
  // The very first level has its goal before there is enough XP for it, so that people know what it is for.
  const { have, needs } = standingOf(game);
  const at = (to: Thing): Place[] => [{ x: to.x, z: to.z, wide: 2.2, ...STARS }];
  // Until there is enough XP it leads to the closest enemies, and then to the shrine. Without that nobody had anywhere to go for about 7 minutes after the Seamantis.
  if (!shrine && level === 1 && game.intro) { const to = nextShrine(game), prey = have < needs ? TOLD.get(game)?.prey : undefined; return [...used, { ...(have < needs ? { text: 'Beat enemies for XP, then level up at the shrine', count: `${have}/${needs}` } : { text: 'Level up at a shrine' }), done: false, id: 'shrine1', reached: () => standingOf(game).level > 1, about: 'now.xp', places: () => (prey ? [{ ...prey, wide: 6, deep: 4, tall: 0.8, count: 9 }] : to ? at(to) : []) }]; }
  return shrine ? [...used, { text: level > 1 ? 'Level up again, at another shrine' : 'Level up at a shrine', done: false, id: `shrine${level}`, reached: () => standingOf(game).level > level, about: 'now.shrine', places: () => at(shrine) }] : used;
}
/** Where to go for a puzzle that lies in the ground: its sign while it sleeps, the puzzle itself, and then the door of its cave, because people walked up its outside when Wim waited beside it. null where puzzles stand in the open. */
function atOld(game: Game, id: string): { places(): Place[]; up: boolean; solved: boolean; cave: boolean; given: boolean } | null {
  const at = oldOn(game.land.map).find(o => o.id === id), state = at && oldStates(game).get(id);
  if (!at || !state) return null;
  const sign = signOf(at), cave = state.gone === true || caveIn(state) > 0, door = fromCave(at, 0, MOUTH.z + 1);
  return { cave, up: isUp(state), solved: state.solved === true, given: isGiven(state), places: () => [cave ? { ...door, wide: 1, ...STARS } : !isUp(state) ? { x: sign.x, z: sign.z, wide: 1.6, ...STARS } : { x: at.x, z: at.z, wide: at.wide, deep: at.deep, tall: 1.2, count: 14 }] };
}
/** The words for a puzzle on the first trail, and then for its cave. There Wim has nothing to say, and not while the solved puzzle sinks away either: his words are about the puzzle. Once it is up, nobody needs to be told of it. */
const solve = (id: string, old: ReturnType<typeof atOld>, text: string, leads: WimLineId): Pick<Goal, 'text' | 'line' | 'leads'> => (old?.cave ? { text: lookInside(id) } : { text, ...(!old?.solved && { line: 'go.puzzle' as const }), ...(!old?.up && !old?.solved && { leads }) });
/** The puzzle whose sign comes out of the ground once the Wartlock is beaten, until somebody has opened what its cave keeps. */
function oldPuzzle(game: Game): Goal[] {
  const id = FENCINGS.find(f => f.garden.cave?.after)?.garden.id, old = id && atOld(game, id), state = () => oldStates(game).get(id!);
  if (!old || old.given || state()!.waits) return [];
  return [{ text: old.cave ? 'Look inside the cave near the shelled beast' : 'Solve the old puzzle near the shelled beast', done: false, id: old.cave ? 'old-cave' : 'old-puzzle', story: true, reached: old.cave ? () => isGiven(state()) : () => state()?.solved === true, about: 'now.old', places: old.places }];
}
/** Caves of solved puzzles whose crystal nobody has opened yet, unless another goal leads there already. A cave takes a while to come up, so somebody in a playtest had walked on by then and thought that the puzzle had given nothing. */
function leftCaves(game: Game, others: readonly Goal[]): Goal[] {
  const waits = [...oldStates(game)].flatMap(([id, state]) => { const old = state.solved === true && !isGiven(state) ? atOld(game, id) : null; return old?.cave ? old.places() : []; });
  if (!waits.length) return [];
  const led = others.filter(goal => !goal.done).flatMap(goal => goal.places()), left = waits.filter(({ x, z }) => !led.some(p => p.x === x && p.z === z));
  return left.length ? [{ text: left.length > 1 ? 'Get your puzzle rewards from the old caves' : 'Get your puzzle reward from the old cave', ...(left.length > 1 && { count: `${left.length} caves` }), done: false, id: 'left-cave', dismissAs: `left-cave:${left.map(({ x, z }) => `${Math.round(x)},${Math.round(z)}`).join(';')}`, aside: true, places: () => left }] : [];
}
/** The canoe that this cave gave you, until you have ridden down the river in one. It stays through the ride, so that no other goal comes up for those few seconds. */
function riverGoal(game: Game, told: GoalsNews): Goal[] {
  if (told.river === 'rides') return [{ text: 'Ride down the river', done: false, id: 'river', story: true, signs: true, reached: () => !TOLD.get(game)?.river, about: 'now.river', places: () => [] }];
  const at = told.river && landing(game);
  return at ? [{ text: at.west ? 'Take the canoe to the big river in the west' : 'Take the canoe to the river', names: { canoe: 'canoe' }, done: false, id: 'river', story: true, signs: true, /** Wim waits on the bank, not on the water. */ hover: () => (game.bag.canoe ? { x: at.x, z: at.z } : null), reached: () => !TOLD.get(game)?.river, about: 'now.river', places: () => {
    // Once it lies on the water somewhere, that is where to go.
    const mine = game.bag.canoe ? null : canoeNear(game), { x, z } = mine ?? at.boat;
    return [{ x, z, wide: 3.6, ...STARS, deep: 1.8, count: 7, sign: { icon: 'canoe', name: mine ? 'Your canoe' : 'Put your canoe on the river here' } }];
  } }] : [];
}
/** Where people are sent with the canoe from the old cave. */
function landing(game: Game) { const cave = FENCINGS.find(f => f.garden.cave?.gives?.canoe)?.garden; const at = cave && towardsRiver(game.land, cave); return at ? { ...at, /** Far enough that people need to know which way: someone followed a brook east instead. */ west: at.x < cave.x - 60 } : null; }
const canoeNear = (game: Game) => { const far = (t: Thing) => Math.hypot(t.x - game.position.x, t.z - game.position.z); return [...game.land.things.values()].filter(t => t.kind === 'canoe' && t.state.afloat && !t.state.ridden).sort((a, b) => far(a) - far(b))[0]; };
/** Where to draw a canoe of light on the river, while a goal sends you there with yours and nothing lies there yet. */
export function canoeMark(game: Game): Berth | null {
  const boat = TOLD.get(game)?.river && game.bag.canoe ? landing(game)?.boat : null;
  return boat ? canoeSpot(game.land, boat.x, boat.z) && boat : null;
}
/** Whether you have been in the Mushroom Hollow since the page opened. */
const IN_HOLLOW = new WeakSet<Game>();
function beenInHollow(game: Game) {
  const { x, z } = game.position;
  if (!IN_HOLLOW.has(game) && (game.land.map.wild?.hollow?.(x, z) ?? 0) > 0.5) IN_HOLLOW.add(game);
  return IN_HOLLOW.has(game);
}
/** And then the bosses in their order, with the puzzle that gives what wakes each: the Wartlock in the Mushroom Hollow, and the Bellwether on the mountain. Last, whatever puzzles are left. */
function nextLight(game: Game, told: GoalsNews): Goal[] {
  const { land: { map: { wild, boss, ram, market } }, bag } = game, things = [...game.land.things.values()];
  const big = (at: { x: number; z: number } | undefined, isBoss = false) => () => (!at || (isBoss && fightOf(game).boss?.resting === false) ? [] : [{ x: at.x, z: at.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }]);
  // Once it is awake, nobody needs to be told to wake it, and not in the moment between its end and the news of it either.
  const awake = isFighting(game);
  // A step of its own for each, so that the one before gets its tick.
  const won = () => TOLD.get(game)?.won === true, rang = () => TOLD.get(game)?.storm === true;
  if (!told.won) {
    if (bag.waking_coal) return [{ ...(awake ? { text: 'Fight the shelled beast' } : { text: 'Wake the shelled beast with your Waking Coal, and fight it', names: byName(['waking_coal']) }), done: false, id: 'wartlock', story: true, fight: awake, reached: won, about: 'now.coal', places: big(boss, true) }];
    const old = atOld(game, 'cairns1');
    // First only the way there. The stone path leads to it, with small mushrooms beside it.
    if (wild?.hollowAt && !old?.cave && !beenInHollow(game)) return [{ text: 'Follow the stone path to the Mushroom Hollow', done: false, id: 'to-hollow', story: true, reached: () => won() || Boolean(game.bag.waking_coal) || beenInHollow(game), about: 'now.stones', places: old?.places ?? big(cairnsIn(things) ?? wild.hollowAt) }];
    return wild?.hollowAt ? [{ text: old?.cave ? 'Look inside the cave in the Mushroom Hollow' : 'Solve the stacked stones puzzle in the Mushroom Hollow', done: false, id: 'hollow', story: true, reached: () => won() || Boolean(game.bag.waking_coal), about: 'now.stones', places: old?.places ?? big(cairnsIn(things) ?? wild.hollowAt) }] : [];
  }
  const old = [...oldPuzzle(game), ...riverGoal(game, told)], camp = campGoal(game, told), puzzles = things.filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
  if (ram && !told.storm) {
    // A camp only shows from the mountain on, where people need the levels for the Tollstorm. Before that the story is one long way, and a second goal pulls them back from it.
    // Up there is nothing to do until the mist is gone. The market and its light come first, with goals of their own (`exploreGoal`, `mistGoal`).
    if (mistOf(game).waits || mistOf(game).carries) return old;
    // For whoever joins friends who cleared it already, the way to the market still comes first.
    if (!bag.sky_bell && (old.length || traderGoal(game, told).length || toMarket(game) || waitsToRemember(game))) return old;
    if (bag.sky_bell) return [...old, { ...(awake ? { text: 'Beat the Tollstorm' } : { text: 'Wake the Tollstorm with your Sky Bell, and beat it', names: byName(['sky_bell']) }), done: false, id: 'bellwether', story: true, fight: awake, reached: rang, about: 'now.bell', places: big(ram, true) }, ...camp];
    const garden = things.find(t => t.kind === 'garden' && placeOfGarden(String(t.state.board)) === 'garden6'), up = garden && atOld(game, String(garden.state.board));
    return [...old, { text: up?.cave ? 'Look inside the cave on the mountain' : 'Solve the puzzle up on the mountain', done: false, id: 'mountain', story: true, reached: () => rang() || Boolean(game.bag.sky_bell), about: 'now.mountain', places: up?.places ?? big(garden) }, ...camp];
  }
  // Whoever only helped friends with the Tollstorm goes their own way to the market first, before anything that comes after the story.
  if (told.storm && market === 'large' && mendStageOf(game) === null && (old.length || traderGoal(game, told).length || toMarket(game) || waitsToRemember(game))) return old;
  const late = kept(game, [...lateGoals(game, told), ...rareGoal(game, told), ...camp, ...laterGoal(game, !!told.late)]);
  // Three goals to grow stronger are enough at once, so the puzzles wait until one of them is gone.
  return solved < puzzles.length && late.length < 3 ? [...old, ...late, { text: 'Solve the puzzles that are left', count: `${solved}/${puzzles.length}`, done: false, id: 'puzzles', reached: () => ![...game.land.things.values()].some(t => (t.kind === 'garden' || t.kind === 'cairns') && t.state.solved !== true), about: 'now.puzzles', places: () => [], onMap: () => puzzles.filter(t => t.state.solved !== true && !t.state.waits).map(({ x, z }) => ({ x, z, wide: 2.4, ...STARS })) }] : [...old, ...late];
}
/** What comes after the story: the two bosses behind the storm doors, in whichever order, and then the Midnight Seamantis. */
function lateGoals(game: Game, told: GoalsNews): Goal[] {
  const { late } = told, { map } = game.land, { level } = standingOf(game);
  // The way back to the market comes first, which is the end of the story.
  if (!late || mendStageOf(game) === 'ready') return [];
  const beaten = (kind: LateKind) => late.beaten.includes(kind), now = (kind: LateKind) => () => TOLD.get(game)?.late?.beaten.includes(kind) === true;
  const at = (kind: LateKind) => () => { const to = lateHome(map, kind); return to && fightOf(game).boss?.resting !== false ? [{ x: to.x, z: to.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; };
  // One thing to work towards until they are strong enough. What makes them stronger is the goal below it, from `laterGoal`.
  const waiting = ([['knightshift', 'Brightbeard'], ['snufferer', 'the Pandragon']] as const).filter(([kind]) => !beaten(kind)).map(([, name]) => name);
  const why = waiting.length ? `to face ${waiting.join(' and ')}` : 'to face the Seamantis again';
  if (level < MOST_LEVEL) return [{ text: `Reach level ${MOST_LEVEL}, ${why}`, count: `${level}/${MOST_LEVEL}`, done: false, id: 'late-level', quest: true, about: 'now.stronger', reached: () => standingOf(game).level >= MOST_LEVEL, places: () => [] }];
  // Two far doors at once, so people choose. Wim leads to the first.
  // Nobody needs the way there while they fight it.
  const fought = (kind: LateKind) => { const home = isFighting(game) ? lateHome(map, kind) : null; return !!home && Math.hypot(home.x - game.position.x, home.z - game.position.z) < 30; };
  const doors = ([['knightshift', 'Beat Brightbeard', ', behind the storm door in the far west. Best with friends', 'now.watch'], ['snufferer', 'Beat the Pandragon', ', behind the storm door in the far south. Best with friends', 'now.lamps']] as const)
    .filter(([kind]) => !beaten(kind)).map(([kind, text, way, about], i): Goal => ({ text: fought(kind) ? text : text + way, done: false, id: kind, quest: true, story: true, ...(i === 0 && { leads: 'late.doors' as const }), reached: now(kind), about, fight: fought(kind), places: at(kind) }));
  if (doors.length) return doors;
  return beaten('midnight') ? [] : [{ text: fought('midnight') ? 'Beat the Midnight Seamantis' : 'The Seamantis is awake again. Face her in her glade, best with friends', done: false, id: 'midnight', story: true, fight: fought('midnight'), reached: now('midnight'), about: 'now.midnight', leads: 'late.midnight', places: at('midnight') }];
}
/** Another area every night, for whoever needs a reason to hunt somewhere else on the way to the last level. */
function rareGoal(game: Game, { rare }: GoalsNews): Goal[] {
  if (!rare?.next || goesBack(game)) return [];
  const { kind, biome, x, z } = rare.next;
  return [{ text: `Hunt the rare ${IMP_KINDS[kind].one} near ${BIOMES[biome].replace(/^The/, 'the')}, before nightfall`, done: false, id: `rare.${kind}`, about: 'now.rare', reached: () => TOLD.get(game)?.rare?.beaten.includes(kind) === true, places: () => [{ x, z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] }];
}
/** One enemy camp at a time, which is what brings the most XP and silk on the way to the last level. While there is a rare enemy to hunt, that comes first, so that the list stays short. */
function campGoal(game: Game, { camp, rare }: GoalsNews): Goal[] {
  const id = camp?.next, site = game.land.map.camps?.find(site => site.id === id);
  if (!id || !site || (rare?.next && !isDismissed(game, `rare.${rare.next.kind}`)) || goesBack(game)) return [];
  const { name, xp, level } = CAMPS[id];
  const has = treasureOf(id);
  return [{ text: `Clear an enemy camp for ${has ? `${has.many} ${itemInfo(has.item).name} and ` : ''}${xp ?? CLEARED[level]} XP: ${name}`, done: false, id: `camp.${id}`, about: 'now.camp', reached: () => TOLD.get(game)?.camp?.beaten.includes(id) === true, places: () => [{ ...entranceOf(site), wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] }];
}
/** The patches of Golden silk, the strongest there are, and the first level that any of them comes at. */
const GOLDEN = RECIPE_IDS.filter(id => 'golden_silk' in RECIPES[id].needs && isPatch(RECIPES[id].makes)), GOLDEN_FROM = Math.min(...GOLDEN.map(id => FROM_LEVEL[RECIPES[id].makes] ?? 1));
/** All the silk that you have, in Violet, because Golden silk is made of that. */
function inViolet({ bag: { pale_silk: pale = 0, blue_silk: blue = 0, violet_silk: violet = 0, golden_silk: golden = 0 } }: Game): number {
  return golden * worthOf('golden_silk') + violet + Math.floor((blue + Math.floor(pale / worthOf('blue_silk'))) / worthOf('violet_silk'));
}
/** After the end of the story, for whoever plays on: growing stronger, one thing at a time, until there is nothing more to reach. No story quest, so it stands below those. */
function laterGoal(game: Game, doors: boolean): Goal[] {
  const { level, have, needs, ready, top } = standingOf(game);
  // The end of the story first, and a shrine that waits has a goal of its own.
  if (!game.gear || goesBack(game) || towerStageOf(game) === 'ready' || ready) return [];
  const reach = (to: number, why = ''): Goal[] => (top ? [] : [{ text: `Reach level ${to}${why}`, count: level === to - 1 ? `${Math.min(have, needs)}/${needs}` : `${level}/${to}`, done: false, id: `level${to}`, reached: () => standingOf(game).level >= to, places: () => [] }]);
  // With storm doors, `lateGoals` already says how far it is to the last level, and two goals for levels would leave no room for the puzzles, which help whoever plays alone.
  if (level < GOLDEN_FROM) return doors ? [] : reach(GOLDEN_FROM, ', for the strongest patches');
  const recipe = GOLDEN.some(id => hasOrUsed(game.bag, RECIPES[id].makes)) ? undefined : GOLDEN.find(id => game.recipes.has(id));
  if (recipe) {
    // Golden silk is made of Violet, and that of the silk that every fight brings. So it counts all of it, in Violet.
    const { makes } = RECIPES[recipe], silk = inViolet(game), of = (listItems(RECIPES[recipe].needs).find(([item]) => item === 'golden_silk')?.[1] ?? 0) * worthOf('golden_silk'), { name } = itemInfo(makes), reached = () => hasOrUsed(game.bag, makes);
    if (silk >= of) return [{ ...craftGoal(game, recipe), done: false, id: 'golden', reached }];
    return [{ text: `Collect Violet silk, to craft ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`, names: byName(['violet_silk', makes]), count: `${silk}/${of}`, done: false, id: 'golden', reached, places: () => [] }];
  }
  // The best patches are sewn, or nobody knows one yet: Golden Threads, one after the other.
  const thread = nextThread();
  if (level >= MOST_LEVEL && thread && game.recipes.has(thread)) return threadGoal(game, thread);
  return level < MOST_LEVEL && !doors ? reach(MOST_LEVEL) : [];
}
/** Craft or use the Golden Thread of your next level. */
function threadGoal(game: Game, thread: ThreadId): Goal[] {
  const used = threadsUsed(), reached = () => threadsUsed() > used, silk = inViolet(game), of = threadCost(used + 1) * worthOf('golden_silk'), id = `thread${used}`;
  if (game.bag[thread]) return [{ text: `Take the ${itemInfo(thread).name} in hand and sew it into you`, names: byName([thread]), done: false, id, reached, places: () => [] }];
  if (silk >= of) return [{ ...craftGoal(game, thread), done: false, id, reached }];
  return [{ text: `Collect Violet silk, to craft a ${itemInfo(thread).name}`, names: byName(['violet_silk', thread]), count: `${silk.toLocaleString('en')}/${of.toLocaleString('en')}`, done: false, id, reached, places: () => [] }];
}
/** What you do for each step of farming and cooking (rules/features/farm-steps.ts), in short, for when it is done. */
const FARMED: Readonly<Record<FarmStep, string>> = { pick: 'Pick a plant that grows wild', plant: 'Plant your new seed', water: 'Water your plant', harvest: 'Harvest your plant', book: 'Read the recipe book', cook: 'Cook your first dish', grow: 'Upgrade your cooking fire', kitchen: `Build a ${STATION[2]!.name}`, oven: `Build a ${STATION[3]!.name}` };
/** Which step of the station each of these is about, and the line of Wim's that all of them share. */
const GROWS: Partial<Record<FarmStep, number>> = { grow: 2, kitchen: 3, oven: 4 };
/** The step that each game was at, the one that was done just before, and when. */
const FARMS = new WeakMap<Game, { step: FarmStep | 'done'; last: FarmStep | null; at: number }>();
/** After the first trail: one small thing after the other, from the first berry to a better kitchen. Beside the way through the game, so it comes last in the list. */
function farmGoal(game: Game, { farm }: GoalsNews): Goal[] {
  if (!farm) return [];
  const now = performance.now(), before = FARMS.get(game);
  if (before?.step !== farm) FARMS.set(game, { step: farm, last: before && before.step !== 'done' && farm !== 'harvest' ? before.step : null, at: now });
  const { last, at } = FARMS.get(game)!;
  const did: Goal[] = last && now - at < TICKED ? [{ text: FARMED[last], done: true, id: `farm.${last}`, places: () => [] }] : [];
  // The metal for the last kitchen lies on the mountain, so that goal waits until you have found some.
  if (farm === 'done' || (farm === 'oven' && !game.bag.dawnsilver)) return did;
  return [...did, { ...farmNow(game, farm), done: false, id: `farm.${farm}`, about: farm === 'kitchen' || farm === 'oven' ? 'now.grow' : `now.${farm}`, aside: true, ...(farm === 'pick' && { leads: 'new.farm' }) }];
}
/** The area where the enemies live that drop this, on land that has one. */
const homeOf = ({ land: { map } }: Game, item: ItemId) => map.places?.regions.find(r => DROPS[r.kind] === item);
/** Where each game last looked for water, and what it found. Moving this far, in tiles, makes it look again, and it looks this far. */
const PONDS = new WeakMap<Game, { from: { x: number; z: number }; at: { x: number; z: number } | null }>(), LOOKS_AGAIN = 4, LOOKS_FAR = 90, AT_WATER = 0.5;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };
/** The nearest place where you can stand and fill a pail, with no tree in front that would hide you. Right at the water, so that E works for whoever stops a step before it. */
function pondNear(game: Game): { x: number; z: number } | null {
  const { x, z } = game.position, known = PONDS.get(game);
  if (known && Math.hypot(known.from.x - x, known.from.z - z) < LOOKS_AGAIN) return known.at;
  let at: { x: number; z: number } | null = null;
  for (let far = 0; far < LOOKS_FAR && !at; far++) for (let i = 0, all = Math.max(1, Math.ceil(far * 3)); i < all && !at; i++) {
    const p = { x: x + Math.sin(i / all * Math.PI * 2) * far, z: z + Math.cos(i / all * Math.PI * 2) * far };
    if (byWater(game.land, p) && game.land.map.wild!.shore(p.x, p.z) < AT_WATER && [0, 1.2, 2.4, 3.6].every(down => game.land.isFree(p.x + DOWN.x * down, p.z + DOWN.z * down, 0.3))) at = p;
  }
  PONDS.set(game, { from: { x, z }, at });
  return at;
}
/** What the map marks for the farming goal, beside the way through the game: water for the pail, or the home of the enemies that drop what the station still needs. */
export function farmMarks(game: Game): { pond: { x: number; z: number } | null; homes: readonly { x: number; z: number }[] } {
  const farm = TOLD.get(game)?.farm;
  if (farm && isDismissed(game, `farm.${farm}`)) return { pond: null, homes: [] };
  if (farm === 'water') return { pond: pailOf(game.bag) && !game.people.get(game.you)?.water ? pondNear(game) : null, homes: [] };
  if (farm !== 'grow' && farm !== 'kitchen' && farm !== 'oven') return { pond: null, homes: [] };
  const { needs, dishes } = STATION[GROWS[farm]! - 1]!;
  return { pond: null, homes: cookbook.book.made.length < dishes ? [] : listItems(needs).flatMap(([item, of]) => ((game.bag[item] ?? 0) < of ? homeOf(game, item) ?? [] : [])) };
}
/** Where an item that you have lies, with the key that gets it. */
export function whereIs(game: Game, item: ItemId): string {
  const slot = game.bar.indexOf(item);
  return slot >= 0 ? `hotbar${hands.touch ? '' : ` (${slot + 1})`}` : `inventory${hands.touch ? '' : ' (I)'}`;
}
/** For a plant that grows nowhere at the moment, in tiles. */
const FAR_OFF = 5000;
/** The dish that the goal for the first one named last. */
const firstDish = new WeakMap<Game, DishId>();
/** The words say the very next thing to do, so they change with what you have. */
function farmNow(game: Game, step: FarmStep): Pick<Goal, 'text' | 'count' | 'crafts' | 'names' | 'places'> {
  const { bag, position } = game, things = [...game.land.things.values()], far = (t: { x: number; z: number }) => Math.hypot(t.x - position.x, t.z - position.z);
  const near = (is: (thing: Thing) => boolean, wide = 1.6) => (): Place[] => { const t = things.filter(is).sort((a, b) => far(a) - far(b))[0]; return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const bench = near(t => t.kind === 'workbench', 1.8), fire = near(t => t.kind === 'cooking_fire', 2), nowhere = () => [];
  const make = (item: 'planter' | 'cooking_fire', what: string, then: string) => (bag[item] ? { text: `Put down your ${what}`, names: { [what]: item }, places: nowhere } : { text: `Craft a ${itemInfo(item).name} at a workbench, ${then}`, crafts: [item], places: bench });
  switch (step) {
    case 'pick': return { text: 'Pick a plant that grows wild beside a path', places: near(t => wildCrop(t) !== null && !t.state.gone) };
    case 'plant': {
      if (!PLANTER_SEEDS.some(seed => bag[seed])) return { text: 'Find a seed: pick a wild plant', places: near(t => wildCrop(t) !== null && !t.state.gone) };
      const open = (t: Thing) => t.kind === 'planter' && !cropOf(t) && seedsIn(bag, t).some(seed => PLANTER_SEEDS.includes(seed));
      return things.some(open) ? { text: 'Plant your new seed in an empty planter', names: { planter: 'planter' }, places: near(open, 1.2) } : make('planter', 'planter', 'for your new seed');
    }
    case 'water': {
      const pail = pailOf(bag);
      // Says why, because people didn't see what water is for.
      if (!pail) return { text: `Craft a ${itemInfo('pail').name} for faster plant growth`, crafts: ['pail'], places: bench };
      const dry = (t: Thing) => t.kind === 'planter' && isThirsty([t], Date.now());
      return game.people.get(game.you)?.water ? { text: 'Water a plant in a planter', names: { planter: 'planter' }, places: near(dry, 1.2) } : { text: 'Fill your pail at a pond', names: { pail }, places: () => { const pond = pondNear(game); return pond ? [{ ...pond, wide: 1.6, ...STARS }] : []; } };
    }
    case 'harvest': return { text: 'Your plant is ripe: harvest it', places: near(t => t.kind === 'planter' && isRipe(t) && cropOf(t) !== 'gem', 1.2) };
    case 'book': return { text: 'Read the recipe book beside the ruins', places: near(t => t.kind === 'recipe_book', 1.2) };
    case 'cook': {
      // Where it really is: people who were given their fire looked for it among what they can build (B).
      if (bag.cooking_fire && !things.some(t => t.kind === 'cooking_fire')) return { text: `Put down the cooking fire from your ${whereIs(game, 'cooking_fire')}`, names: { 'cooking fire': 'cooking_fire' }, places: nowhere };
      if (!things.some(t => t.kind === 'cooking_fire')) return make('cooking_fire', 'cooking fire', 'to cook on');
      // The easy dish of the book that is the least way from here: how far the nearest of each missing plant is, since one plant is enough for a dish. Counting only what people had led them to look for a Bellsquash, because they had glowcaps, and none of them ever cooked. It names only what is still missing, because "2/3" didn't tell people which one.
      const way = (item: ItemId) => Math.min(...things.filter(t => { const crop = wildCrop(t); return crop !== null && CROPS[crop].fruit === item && !t.state.gone; }).map(far), FAR_OFF);
      const easy = BASICS.map(id => { const needs = listItems(mixOf(id)); return { id, needs, have: needs.reduce((sum, [item, of]) => sum + Math.min(of, bag[item] ?? 0), 0), way: needs.reduce((sum, [item, of]) => ((bag[item] ?? 0) < of ? sum + way(item) : sum), 0) }; });
      // It stays with the dish it named, unless another is less than half the way, so that it doesn't change with every step.
      const least = easy.reduce((best, next) => (next.way < best.way ? next : best)), last = easy.find(e => e.id === firstDish.get(game)), { id: dish, needs, have } = last && last.way <= least.way * 2 ? last : least;
      firstDish.set(game, dish);
      const all = needs.reduce((sum, [, of]) => sum + of, 0), missing = needs.flatMap(([item, of]) => { const more = of - (bag[item] ?? 0); return more > 0 ? [{ item, more }] : []; });
      if (have === all || things.some(t => t.kind === 'cooking_fire' && t.state.mix)) return { text: 'Cook your first dish at your cooking fire', names: { 'cooking fire': 'cooking_fire' }, places: fire };
      return { text: `Gather for ${itemInfo(dish).name}: ${listed(missing.map(({ item, more }) => `${more}${bag[item] ? ' more' : ''} ${itemInfo(item).name}`))}`, count: `${have}/${all}`, names: byName([dish, ...missing.map(({ item }) => item)]), places: near(t => { const crop = wildCrop(t); return crop !== null && missing.some(({ item }) => item === CROPS[crop].fruit) && !t.state.gone; }) };
    }
    case 'grow': case 'kitchen': case 'oven': {
      const { name, dishes, needs } = STATION[GROWS[step]! - 1]!, station = step === 'grow' ? 'cooking fire' : 'cooking station', made = cookbook.book.made.length, short = listItems(needs).filter(([item, of]) => (bag[item] ?? 0) < of);
      if (made < dishes) return { text: `Cook ${dishes} different dishes, to upgrade your ${station}`, names: { 'cooking fire': 'cooking_fire' }, count: `${made}/${dishes}`, places: fire };
      // What only one kind of enemy drops comes last, with where they live.
      const homes = short.flatMap(([item, of]) => { const home = homeOf(game, item); return home ? [{ item, of, home }] : []; }), rest = short.filter(([item]) => !homes.some(h => h.item === item));
      const from = homes.map(({ item, of, home }) => `${of} ${itemInfo(item).name} from ${home.name}`);
      return short.length ? { text: `Gather for the ${name}: ${listed([...rest.map(([item, of]) => `${of} ${itemInfo(item).name}`), ...from])}`, names: byName(short.map(([item]) => item)), places: () => homes.map(({ home: { x, z } }) => ({ x, z, wide: 8, deep: 5, tall: 1.1, count: 12 })) } : { text: `Upgrade your ${station} to the ${name}`, names: { 'cooking fire': 'cooking_fire' }, places: fire };
    }
  }
}
/** While the first patch that needs energy has no connection, and then done. */
function energyGoal(game: Game): Goal[] {
  const first = spiritOf(game).first;
  if (!first || !(first.dry || first.linked)) return [];
  return [{ ...(first.dry && { names: byName([first.dry]) }), text: first.dry ? `Connect your ${itemInfo(first.dry).name} to your pendant: side by side${first.beads ? ', or with beads between them' : ''}` : 'Connect a patch to your pendant', done: first.linked, id: 'energy', reached: () => spiritOf(game).first?.linked === true, about: first.beads ? 'now.beads' : 'now.dry', places: () => [] }];
}
/** What to do while the Seamantis doesn't wake yet, because everyone has to be ready and there. */
const WAITING = { behind: 'Wait for your friends to catch up', apart: 'Meet your friends at the Seamantis' } as const;
/** What the friend who is furthest behind has to do next. Only waiting told nobody how to help them. The list shows a goal's words as HTML, and a name can't have any in it (rules/names.ts). */
const STILL: { readonly [S in GuideStep]?: string } = { puzzle: 'solve the first puzzle', bench: 'put down a workbench', axe: 'craft an axe', wood: 'cut down a tree', pick: 'craft a pickaxe', rock: 'break a gray rock', garden2: 'solve the second puzzle', planter: 'put down a planter', seed: 'plant a gem seed', garden3: 'solve the third puzzle', sword: 'craft a weapon', imps: 'beat thistle imps', boots: 'craft Woven Boots' };
const waitingFor = ({ why, who }: NonNullable<GoalsNews['waits']>): string => { const still = who && STILL[who.step]; return still ? `Wait for ${who.name}, who still has to ${still}` : WAITING[why]; };
/** What each game was told last, for the map. */
const TOLD = new WeakMap<Game, GoalsNews>();
/** Whether you have beaten her. Your Needle comes before that on the longer first trail, where the rules say when you are past her. */
const hasBeatenMantis = (game: Game) => canSew(game) && !isOnOwn(game);
/** Whether the Seamantis still waits for you in her glade: until you have beaten her, and once more as the Midnight Seamantis after both bosses behind the storm doors. */
export function mantisWaits(game: Game): boolean {
  const beaten = TOLD.get(game)?.late?.beaten ?? [];
  return !hasBeatenMantis(game) || (beaten.includes('knightshift') && beaten.includes('snufferer') && !beaten.includes('midnight'));
}
/** Whether you have beaten the Wartlock. */
export const hasWonHere = (game: Game) => TOLD.get(game)?.won === true;
export const hearGoals = (game: Game, told: GoalsNews) => { TOLD.set(game, told); };
/** What you dismissed or took back since you came, which the rules may not have said yet. */
const SINCE = new WeakMap<Game, Map<string, boolean>>();
/** Whether you don't want to see this side goal any more, by its name. Only in worlds with the longer first trail, where goals come one after the other. */
function isDismissed(game: Game, name: string): boolean { return game.intro && (SINCE.get(game)?.get(name) ?? TOLD.get(game)?.dismissed?.includes(name) ?? false); }
const dismissedAs = (goal: Goal) => goal.dismissAs ?? nameOf(goal);
function kept(game: Game, goals: Goal[]): Goal[] { return goals.filter(goal => isStory(goal) || !isDismissed(game, dismissedAs(goal))); }
/** Whether it has a cross to dismiss it: everything but the story, because Becca asked for that. */
export const canDismiss = (game: Game, goal: Goal): boolean => game.intro && !isStory(goal);
export const wasDismissed = (game: Game, goal: Goal): boolean => canDismiss(game, goal) && isDismissed(game, dismissedAs(goal));
/** Dismisses it for good, or takes that back, and gives the name for the rules. */
export function dismissGoal(game: Game, goal: Goal, gone: boolean): string {
  const name = dismissedAs(goal), since = SINCE.get(game) ?? new Map<string, boolean>();
  SINCE.set(game, since.set(name, gone));
  return name;
}
/** Once you have joined again, only what the rules say counts. */
export const forgetDismissed = (game: Game): void => { SINCE.delete(game); };
/** What the goals ask you to craft right now, for the marks in the recipe book. */
export function toCraft(game: Game): ReadonlySet<RecipeId> {
  const told = TOLD.get(game);
  return new Set(told ? goalsOf(game, told).filter(goal => !goal.done).flatMap(goal => goal.crafts ?? []) : []);
}
/** What tells a goal apart from the others, also once its words have changed. */
export const nameOf = (goal: Goal): string => goal.step ?? goal.id ?? goal.text;
/** The goal that you clicked to follow, by its name, or the first of them. The list keeps it on this browser (ui/features/goals.ts). */
export const picked = (): string | null => chosenGoals()[0] ?? null;
export const pick = (name: string | null): void => setChosen(name === null ? [] : [name]);
/** You deselected your goal and follow none, because Becca asked for that: nothing leads you anywhere, neither Wim nor the maps nor the fireflies, until you click a goal again. A new goal doesn't change it. */
let none = false;
export const followsNone = (): boolean => none;
export const followNone = (on: boolean): void => { none = on; };
/** Whether Wim may lead you to one of these goals: not while you follow none, or clicked another one that you still have. */
function mayLead(game: Game, ...names: readonly string[]): boolean {
  const mine = chosenGoals(), told = TOLD.get(game);
  return !none && (!mine.length || names.some(name => mine.includes(name)) || !told || !goalsOf(game, told).some(goal => !goal.done && mine.includes(nameOf(goal))));
}
/** Whether Wim leads you to the ruined market, and whether he may to the mist. */
export const ledToMarket = (game: Game): boolean => toMarket(game) !== null && mayLead(game, 'market', 'mending');
export const ledToMist = (game: Game): boolean => mayLead(game, 'mist');
/** Which goal each game followed last without anybody having clicked one. */
const LAST = new WeakMap<Game, string>();
/** The goal that both maps show and that is lit in the list: the one you clicked, and otherwise the first that sends you somewhere. While a boss is awake its goal has no place, and is still the one. */
function followed(game: Game, told: GoalsNews): Goal | null {
  if (none) return null;
  const all = storyFirst(goalsOf(game, told)).filter(goal => !goal.done), mine = picked(), own = all.find(goal => nameOf(goal) === mine);
  if (own) return own;
  if (!game.intro) return null;
  // What you asked for yourself comes first (builds.ts), and what is only beside the way comes last.
  const order = [...all.filter(goal => goal.chosen), ...all.filter(goal => !goal.chosen && !goal.aside), ...all.filter(goal => !goal.chosen && goal.aside)];
  const goal = order.find(goal => nameOf(goal) === LAST.get(game) || goal.signs || goal.places().length || goal.hover?.(null)) ?? order[0] ?? null;
  if (goal) LAST.set(game, nameOf(goal));
  return goal;
}
/** The name of the goal that you follow, for the list. */
export const followedName = (game: Game, told: GoalsNews): string | null => { const goal = followed(game, told); return goal && nameOf(goal); };
/** What the goals that you still have speak of or need for crafting, with the goal that you follow first. */
export function askedItems(game: Game): ItemId[] {
  const told = TOLD.get(game);
  if (!told) return [];
  return [...new Set(asListed(goalsOf(game, told)).filter(goal => !goal.done).flatMap(goal => [...Object.values(goal.names ?? {}), ...(goal.crafts ?? []).flatMap(id => listItems(RECIPES[id].needs).map(([item]) => item))]))].filter((item): item is ItemId => item !== 'patchwork');
}
/** Where to go now, for the maps: the closest place of the goal that you follow, or null while that is wherever you like. */
export function whereNext(game: Game): Place | null {
  const told = TOLD.get(game), goal = told ? followed(game, told) : null;
  if (!goal) return null;
  const far = (p: Place) => Math.hypot(p.x - game.position.x, p.z - game.position.z), near = (nameOf(goal) === picked() && goal.onMap ? goal.onMap() : goal.places()).sort((a, b) => far(a) - far(b))[0], at = near ? null : goal.hover?.(null);
  return near ?? (at ? { x: at.x, z: at.z, wide: 1.6, ...STARS } : null);
}

/** One of the goals that you follow, for the list and both maps. */
export interface Tracked { readonly name: string; readonly goal: Goal; readonly color: string }
/** All goals that you follow, the first one of them above. Without any of your own it is the one that the game would send you to. */
export function trackedGoals(game: Game): Tracked[] {
  const told = TOLD.get(game), first = told ? followed(game, told) : null;
  if (!told || !first) return [];
  const all: Tracked[] = [{ name: nameOf(first), goal: first, color: SEVERAL && picked() !== null ? colorOf(nameOf(first)) : COLORS[0] }], goals = SEVERAL || WAY === 'near' ? goalsOf(game, told).filter(goal => !goal.done) : [];
  const add = (goal: Goal | undefined, color: string) => { if (goal && !all.some(one => one.name === nameOf(goal))) all.push({ name: nameOf(goal), goal, color }); };
  if (SEVERAL) for (const name of chosenGoals()) add(goals.find(goal => nameOf(goal) === name), colorOf(name));
  if (WAY === 'near') { const next = markedOn(game).find(m => m.next); if (next) add(goals.find(goal => nameOf(goal) === mapGoal(next.id)), COLORS[1]); }
  return all;
}
/** Where the goals beside the first one are, each at its closest place. */
export function alsoNext(game: Game): { readonly x: number; readonly z: number; readonly color: string; readonly name: string }[] {
  const far = (p: Place) => Math.hypot(p.x - game.position.x, p.z - game.position.z);
  return trackedGoals(game).slice(1).flatMap(({ goal, color }) => { const at = (goal.onMap?.() ?? goal.places()).sort((a, b) => far(a) - far(b))[0]; return at ? [{ x: at.x, z: at.z, color, name: goal.text }] : []; });
}
/** Without a choice of several, only the newest map stands in the list, and the one that you follow. More would reach down to the buttons on a phone. */
const NEWEST = 1;
/** Each weapon map that you have bought, until you know its recipe. Its place shows on the maps for whoever follows it, and never sends anyone there by itself. */
function mapGoals(game: Game): Goal[] {
  const waits = markedOn(game).filter(m => m.step === 'own' && !isDismissed(game, mapGoal(m.id))), order = [...weaponMapsOf(game).own].map(mapGoal), is = picked();
  const newest = waits.sort((a, b) => order.indexOf(mapGoal(b.id)) - order.indexOf(mapGoal(a.id))), shown = SEVERAL ? newest : WAY === 'near' ? newest.filter(m => m.next) : newest.filter((m, i) => i < NEWEST || mapGoal(m.id) === is);
  return shown.map(({ id, all, x, z }): Goal => {
    const { boss } = WEAPON_MAPS[id], weapons = listed(all.map(one => itemInfo(one).name)), count = WAY === 'near' && waits.length > 1 ? { count: `${waits.length} maps` } : {};
    return { text: boss ? `Learn the ${weapons}: ${BOSS_MAPS[boss].task.split(' to learn')[0]!.replace('Beat', 'beat')}` : `Learn the ${weapons}: solve the puzzle in ${placeName(id).replace(/^The /, 'the ')}`, short: `Learn the ${weapons}`, names: byName(all), ...count, done: false, id: mapGoal(id), map: id, aside: true, reached: () => stepOf(game, id) !== 'own', places: () => [], onMap: () => [{ x, z, wide: 2.4, ...STARS }] };
  });
}

/** Where Wim hovers, and how far from its middle. */
export interface Stop { x: number; z: number; aside: number }
/** Where Wim should be, or null for beside you, and what it says to whoever comes close. */
export interface Next { stop: Stop | null; line: WimLineId | null; /** The goal of the story that it is about, after the first trail. */ id?: string; /** Where that is, while something on the way comes first. The map shows it. */ to?: { x: number; z: number } }
/** On the longer first trail this is what comes next, and elsewhere the closest place of a goal. Once you are free it is only where the story sends you, because Becca wants Wim to guide people there and nowhere else. now: where it is already, so that it doesn't change between two that are as good. */
export function nextFor(game: Game, now: Stop | null): Next {
  const told = TOLD.get(game), far = (p: { x: number; z: number }) => Math.hypot(p.x - game.position.x, p.z - game.position.z);
  if (!told || none) return { stop: null, line: null };
  const market = ledToMarket(game) ? toMarket(game) : null;
  // There it waits in one place, or is about to.
  if (remembersSoon(game)) return { stop: null, line: null };
  if (market) return { stop: { x: market.x, z: market.z, aside: 0.7 }, line: market.gate ? 'beach.gate' : market.open ? null : 'market.door', to: market.to };
  const stopAt = (at: { x: number; z: number } | null, place?: Place): Stop | null => (at ? { x: at.x, z: at.z, aside: 0.7 } : place ? { x: place.x, z: place.z, aside: place.wide > 2.5 ? place.wide / 2 + 0.5 : 0.7 } : null);
  if (isFree(game)) {
    const goal = goalsOf(game, told).find(goal => goal.story && !goal.done && mayLead(game, nameOf(goal))), stop = goal ? stopAt(goal.hover?.(now) ?? null, goal.places()[0]) : null, off = stop && goal?.id !== TRADER ? wayOffBeach(game) : null;
    // From the beach there is only one way out.
    return off ? { stop: stopAt(off), line: 'beach.gate', id: 'gate', ...(stop && { to: stop }) } : { stop, line: null, ...(goal?.id && { id: goal.id }) };
  }
  if (game.intro) {
    const goal = onIntro(game, ownStep(game, told.guide ?? 'done')).at(-1)!, { hover, line = null, places } = goal;
    if (!mayLead(game, nameOf(goal))) return { stop: null, line: null };
    return { stop: stopAt(hover?.(now) ?? null, places()[0]), line };
  }
  const place = goalsOf(game, told).filter(goal => !goal.done && mayLead(game, nameOf(goal))).flatMap(goal => goal.places().map(at => ({ ...at, line: goal.line ?? null }))).sort((a, b) => far(a) - far(b))[0];
  return place ? { stop: { x: place.x, z: place.z, aside: place.wide / 2 + 0.5 }, line: place.line } : { stop: null, line: null };
}

/**
 * The rules say how far you are yourself (`ownStep` in rules/features/guide-steps.ts). Whoever has lost their sword or boots since, or is past the Seamantis without her Needle, needs that first.
 */
function ownStep(game: Game, group: GuideStep): GuideStep {
  const { bag } = game, steps: readonly GuideStep[] = INTRO_STEPS, at = steps.indexOf(group), wears = (slot: 'weapon' | 'boots') => listItems(bag).some(([item]) => wearOf(item) === slot);
  if (at <= steps.indexOf('sword')) return group;
  if (at >= steps.indexOf('mantis') && hasBeatenMantis(game)) return hasSewn(game) ? 'done' : 'sew';
  if (!wears('weapon')) return 'sword';
  if (at < steps.indexOf('mantis')) return group;
  return wears('boots') ? 'mantis' : (bag.thistle_tuft ?? 0) < TUFTS ? 'imps' : 'boots';
}
/** Whether you are past the first trail without having beaten the Seamantis: you have beaten the Wartlock, or leveled up. Worlds from before the longer trail have people like that. */
const isFarther = (game: Game, told: GoalsNews) => !told.guide && (told.won || standingOf(game).level > 1);
/** Whether you have beaten the Seamantis or got further without her, in worlds with gear. From then on Wim leads only where the story goes on, and the goals show the rest. */
export function isFree(game: Game): boolean {
  const told = TOLD.get(game);
  if (!told || !game.gear) return false;
  if (isFarther(game, told)) return true;
  if (!hasBeatenMantis(game)) return false;
  return !game.intro || ['sew', 'done'].includes(ownStep(game, told.guide ?? 'done'));
}
/** Whether you still go along the longer first trail by yourself, as the rules see it (`isOnOwn` in rules/features/guide-steps.ts): your puzzles, recipes and rewards are your own. */
export function isOnOwn(game: Game): boolean {
  const step = TOLD.get(game)?.guide, steps: readonly GuideStep[] = INTRO_STEPS;
  return game.intro && step !== undefined && steps.indexOf(step) < steps.indexOf('sew');
}
/** Whether it is part of the main story: every step of the first trail up to the Seamantis, and after her whatever the story sends you to. Not sewing, shrines, crafting, farming or cooking. */
export const isStory = (goal: Goal): boolean => goal.quest ?? (goal.step ? goal.step !== 'sew' : goal.story === true);
/** The list as people see it: the story at the top, because Becca asked for that, and otherwise in the order they had. */
export const storyFirst = (goals: readonly Goal[]): Goal[] => [...goals.filter(isStory), ...goals.filter(goal => !isStory(goal))];
/** The same, with the goal that you clicked above all of them. Where people choose several, each stays in its place. */
export const asListed = (goals: readonly Goal[]): Goal[] => { const all = storyFirst(goals), own = SEVERAL ? undefined : all.find(goal => nameOf(goal) === picked()); return own ? [own, ...all.filter(goal => goal !== own)] : all; };
/** The goals that you still have, for Wim to talk about. */
export const goalsLeft = (game: Game): Goal[] => { const told = TOLD.get(game); return told ? storyFirst(goalsOf(game, told)).filter(goal => !goal.done) : []; };
const awake = new WeakMap<Game, number>();
/** Whether the boss is awake or was so until just now, because it is gone a few seconds before what it brings arrives. */
function isFighting(game: Game) {
  if (fightOf(game).boss?.resting === false) awake.set(game, performance.now());
  return performance.now() - (awake.get(game) ?? -Infinity) < 10_000;
}
/** The longer first trail: only what comes next, and before it the one that was just done. The words are short and plain, because Becca wants a new player to understand each of them. Wim is the playful one. What a recipe takes stands with the recipe. */
function onIntro(game: Game, now: GuideStep): Goal[] {
  const things = [...game.land.things.values()], { bag, position, land: { map } } = game, steps: readonly GuideStep[] = INTRO_STEPS, at = steps.indexOf(now);
  const far = (t: { x: number; z: number }) => Math.hypot(t.x - position.x, t.z - position.z);
  const near = (kind: string, wide: number, is: (state: Thing['state'], thing: Thing) => boolean = () => true): Place[] => { const t = things.filter(t => t.kind === kind && is(t.state, t)).sort((a, b) => far(a) - far(b))[0]; return t ? [{ x: t.x, z: t.z, wide, ...STARS }] : []; };
  const imps = (): Place[] => { const i = map.places?.firstImps; return i ? [{ x: i[0], z: i[1], wide: 6, deep: 4, tall: 0.8, count: 12 }] : []; };
  const garden = (board: string): Place[] => { const old = atOld(game, board); if (old) return old.places(); const g = FENCINGS.find(f => f.garden.id === board)?.garden; return g ? [{ x: g.x, z: g.z, wide: g.wide, deep: g.deep, tall: 1.2, count: Math.round(g.wide * 2.5) }] : []; };
  /** The closest tree that this axe cuts, and the same one for as long as it stands and you are around. */
  const tree = (now: { x: number; z: number } | null) => {
    const axe = bestAxe(bag) ?? 'axe_stone', open = [...treesOf(game.land).values()].filter(t => cuts(axe, t.wood) && far(t) < 30 && !game.land.felled.has(t.id)), inFront = (t: { x: number; z: number; wide: number }) => ({ x: t.x + 0.6691 * (t.wide + 0.4), z: t.z + 0.7431 * (t.wide + 0.4) });
    const same = now && open.find(t => far(t) < 14 && Math.hypot(inFront(t).x - now.x, inFront(t).z - now.z) < 0.1), best = same || open.sort((a, b) => far(a) - far(b))[0];
    return best ? inFront(best) : null;
  };
  /** Something to make: the workbench once everything for it is there, and before that wherever the next of it comes from. Sticks and the like lie everywhere, so Wim stays beside you for them. */
  const craft = (text: string, recipe: RecipeId, word = itemInfo(RECIPES[recipe].makes).name): Omit<Goal, 'done'> => {
    const missing = listItems(RECIPES[recipe].needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item]) => item), nowhere = () => [], says = { text, crafts: [recipe], names: { [word]: RECIPES[recipe].makes, workbench: 'workbench' } } as const;
    if (!missing.length) return { ...says, places: () => near('workbench', 1.8), line: 'go.make' };
    // How many are still to find, because people came back to the workbench one short.
    const loose = (['branch', 'stone', 'reed'] as const).flatMap(item => { const more = ((RECIPES[recipe].needs as Items)[item] ?? 0) - (bag[item] ?? 0); return more > 0 ? [`${more} more ${NAMES[item]![more === 1 ? 0 : 1]}`] : []; });
    if (loose.length) return { ...says, short: text, text: `${text}: ${listed(loose)}`, places: nowhere, line: missing.some(item => item === 'branch' || item === 'stone') ? 'go.sticks' : 'go.reeds' };
    if (missing.includes('birch_wood')) return { ...says, places: nowhere, hover: tree, line: 'go.wood' };
    if (missing.includes('glow_gem')) {
      // The goal says it too. Without that it looked ready to make while the fruit was still growing.
      const planters = things.filter(t => t.kind === 'planter'), fruit = named('glow_gem', (RECIPES[recipe].needs as Items).glow_gem! - (bag.glow_gem ?? 0)).replace(' ', ' more ');
      const grows = (what: string, is: (state: Thing['state'], thing: Thing) => boolean, line: NonNullable<Goal['line']>) => ({ ...says, short: text, text: `${text}: ${what}`, places: () => near('planter', 1.2, is), line });
      if (planters.some(isRipe)) return grows(`pick ${fruit}`, (_, t) => isRipe(t), 'go.ripe');
      return planters.some(t => cropOf(t) !== null) ? grows(fruit, (_, t) => cropOf(t) !== null, 'go.grow') : grows(fruit, () => true, 'go.seed');
    }
    if (missing.includes('thistle_tuft') && at > steps.indexOf('sword')) return { ...says, places: imps, line: 'go.imps', leads: 'new.imps' };
    return { ...says, places: nowhere, line: 'go.more' };
  };
  /** Their first weapon, whichever they like. All of them take the gem fruit that grows meanwhile, and the sword the fewest sticks. */
  const arms = (): Omit<Goal, 'done'> => {
    // Whoever lost their first weapon is led to the one they took. Making another is as good.
    const role = roleOf(game), took = role && ROLES[role].item;
    if (took && !choosesRole(game)) return craft(`Craft your ${itemInfo(took).name}`, took);
    const has = (id: RecipeId) => listItems(RECIPES[id].needs).every(([item, of]) => (bag[item] ?? 0) >= of), text = 'Craft your first weapon: a sword, a staff or a shield', goal = craft(text, FIRST_ARMS.find(has) ?? 'thorn_sword');
    return { ...goal, short: 'Craft your first weapon', text, crafts: FIRST_ARMS, names: { sword: 'thorn_sword', staff: 'bloom_staff', shield: 'acorn_shield' } };
  };
  const camp = () => ({ x: INTRO_SPOTS.camp[0], z: INTRO_SPOTS.camp[1] });
  const all: { readonly [S in GuideStep]?: () => Omit<Goal, 'done'> } = {
    puzzle: () => ({ ...solve(LESSON, atOld(game, LESSON), 'Solve the puzzle down the path', 'new.puzzle'), places: () => garden(LESSON) }),
    // Wim knows a good place for it, but any other is as good.
    bench: () => ({ text: 'Put down your workbench', names: { workbench: 'workbench' }, places: () => [], hover: camp, line: 'go.put' }),
    axe: () => craft('Craft an axe at your workbench', 'axe_stone', 'axe'),
    // Any tree will do.
    wood: () => ({ text: 'Cut down a tree with your axe', names: { axe: bestAxe(bag) ?? 'axe_stone' }, places: () => [], hover: tree, line: 'go.wood' }),
    pick: () => craft('Craft a pickaxe', 'pick_stone', 'pickaxe'),
    rock: () => ({ text: 'Break a big gray rock with your pickaxe', names: { pickaxe: bestPick(bag) ?? 'pick_stone' }, places: () => near('ore_rock', 1.8, s => s.ore === 'stone' && !s.gone), line: 'go.rock' }),
    garden2: () => ({ ...solve('pen', atOld(game, 'pen'), 'Solve the puzzle up the forest path', 'new.garden2'), places: () => garden('pen') }),
    planter: () => (bag.planter ? { text: 'Put down your planter', names: { planter: 'planter' }, places: () => near('workbench', 1.8), line: 'go.put' } : craft('Craft a planter to grow things in', 'planter')),
    seed: () => ({ text: 'Plant your gem seed in the planter', names: { 'gem seed': 'gem_seed', planter: 'planter' }, places: () => near('planter', 1.2, s => !s.crop), line: 'go.seed' }),
    garden3: () => ({ ...solve('glen', atOld(game, 'glen'), 'Solve the puzzle farther along the path', 'new.garden3'), places: () => garden('glen') }),
    sword: arms,
    imps: () => ({ text: now === 'imps' && TOLD.get(game)?.alone ? 'Beat a thistle imp yourself' : 'Beat thistle imps and collect their tufts', names: { tufts: 'thistle_tuft' }, ...((bag.thistle_tuft ?? 0) < TUFTS && { count: `${bag.thistle_tuft ?? 0}/${TUFTS}` }), places: imps, line: 'go.imps' }),
    boots: () => craft('Craft Woven Boots', 'leather_boots'),
    mantis: () => {
      const at = map.mantis, waits = now === 'mantis' && fightOf(game).boss?.resting !== false ? TOLD.get(game)?.waits : undefined;
      return { text: waits ? waitingFor(waits) : (now === 'mantis' ? !isFighting(game) : !isPast('mantis')) ? 'Find the Seamantis' : 'Beat the Seamantis', ...(waits && { count: `${waits.ready}/${waits.all}` }), places: () => (at && fightOf(game).boss?.resting !== false ? [{ x: at.x, z: at.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []), line: waits ? (waits.why === 'behind' ? 'go.wait' : 'go.meet') : 'go.mantis', leads: 'new.mantis' };
    },
    sew: () => ({ text: sewOn('patch'), names: { Patchwork: 'patchwork' }, places: () => [], line: 'go.sew', about: 'now.sew' }),
  };
  // Someone who lost their sword is sent back, and has done nothing by that.
  const isPast = (step: GuideStep) => steps.indexOf(ownStep(game, TOLD.get(game)?.guide ?? 'done')) > steps.indexOf(step) && !isLeft(step);
  // Whoever left a puzzle or their own pickaxe out on the way hasn't done it.
  const isLeft = (step?: GuideStep) => (step === 'pick' || step === 'rock') && !bestPick(bag) || step === 'garden2' && [...game.land.things.values()].some(t => t.kind === 'garden' && t.state.board === 'pen' && (t.state.cave !== undefined && risesOn(game.land.map) ? !isGiven(t.state) : t.state.solved !== true));
  return [steps[at - 1], now].flatMap(step => { const goal = step && (step === now || !isLeft(step)) && all[step]?.(); return goal ? [{ ...goal, done: step !== now, step, reached: () => isPast(step!) }] : []; });
}

/** The first thing to make in the world with gear, in the bag itself. The others may have put one down already. */
function benchGoal(game: Game, done: boolean): Goal {
  const needs = listItems(RECIPES.workbench.needs), all = needs.reduce((sum, [, of]) => sum + of, 0), have = needs.reduce((sum, [item, of]) => sum + Math.min(of, game.bag[item] ?? 0), 0);
  const text = done ? 'Make a workbench' : game.bag.workbench ? 'Put your workbench down' : have === all ? menus.small ? `Craft a workbench: open Crafting` : 'Craft a workbench: open your bag, then Recipes' : `Gather ${needs.map(([item, of]) => `${of} ${item === 'branch' ? 'branches' : 'stones'}`).join(' and ')} for a workbench`;
  const names: Names = game.bag.workbench ? { workbench: 'workbench' } : have === all ? {} : { branches: 'branch', stones: 'stone' };
  return { text, done, id: 'bench', names, ...(!game.bag.workbench && game.recipes.has('workbench') && { crafts: ['workbench'] as const }), ...(done || game.bag.workbench || have === all ? {} : { count: `${have}/${all}` }), places: () => [] };
}

/** What `Next.id` is while Wim leads you to Ondalo. */
export const TRADER = 'trader';
/** With the moon piece in the bag. The first goal, whatever else there is to do. */
function marketGoal(game: Game): Goal[] {
  const to = toMarket(game);
  // The gate of the beach is only something on the way, so it is no goal of its own. Becca asked for that.
  if (to && goesBack(game)) return [{ text: 'Go back to the market with Wim', done: false, id: 'mending', quest: true, reached: () => mendStageOf(game) === 'done', about: to.gate ? 'now.gate' : 'now.mend', leads: 'mend.calls', places: () => [{ x: to.x, z: to.z, wide: 2.4, ...STARS }] }];
  // Whoever joins friends who are further finds the door open and the mist gone, so that `exploreGoal` never comes. Then this one leads all the way in.
  const allTheWay = !mistOf(game).waits;
  return to && (!to.open || allTheWay) ? [{ text: 'Follow Wim', done: false, id: 'market', quest: true, reached: () => (allTheWay ? toMarket(game) === null : moonDoor(game)?.state.open === true), about: to.gate ? 'now.gate' : 'now.market', places: () => [{ x: to.x, z: to.z, wide: 2.4, ...STARS }] }] : [];
}
/** From the end of the canoe ride until Ondalo has given you its gift, which comes after your first talk. If you walk away before that, Wim comes for you (`callsBack` in companion.ts). */
function traderGoal(game: Game, told: GoalsNews): Goal[] {
  const at = told.trader && isFree(game) && !hasMoonPiece(game) ? traderIn(game) : null;
  return at ? [{ text: hasTraded(game) ? 'Ondalo has something for you before you go' : 'Talk to Ondalo, the trader on the beach', done: false, id: TRADER, story: true, reached: () => Boolean(game.bag.moon_piece), about: 'now.trader', places: () => [{ x: at.x, z: at.z, wide: 2.8, deep: 1.6, tall: 2.4, count: 7, front: 1 }] }] : [];
}
/** From the open moon door until you have the light from the temple, and Wim leads you up to it. Where the Mender has the light, until Wim has found her statue. */
function exploreGoal(game: Game): Goal[] {
  const mist = mistOf(game);
  // Not while Wim waits with his memory: exploring leads to nothing before that, and both goals stood together.
  if (!game.gear || !mist.waits || waitsToRemember(game) || !hasMoonPiece(game) || isMarketEarly(game) || moonDoor(game)?.state.open !== true) return [];
  if (hasMender(game.land.map)) return menderOf(game).stage ? [] : [{ text: 'Explore the market', done: false, id: 'explore', story: true, signs: true, reached: () => menderOf(game).stage !== null, places: () => [], hover: () => (seeksStatue(game) ? statueIn(game) : null) }];
  return [{ text: 'Explore the market', done: false, id: 'explore', story: true, signs: true, reached: () => mist.carries || mist.clearedAt !== null, places: () => [], hover: () => LIGHT_AT }];
}
/** From her statue to the Mender, and then what she asks for. The story only waits for it while people need her light: for everyone else she is somebody to visit, and Wim doesn't lead there. */
function menderGoal(game: Game): Goal[] {
  const { stage } = menderOf(game), at = menderIn(game), story = mistOf(game).waits;
  if (!at || isMarketEarly(game) || (stage !== 'sent' && stage !== 'asked')) return [];
  const places = () => [{ x: at.x, z: at.z, wide: 4, deep: 2.4, tall: 2.3, count: 7, front: 2 }];
  if (stage === 'sent') return [{ text: 'Find the one who hums, in the far south', done: false, id: 'mender', quest: story, ...(story && { story }), reached: () => menderOf(game).stage !== 'sent', about: 'now.mender', leads: menderOf(game).hears ? 'mender.hears' : 'mender.goes', places }];
  const { have, of } = favorOf(game), all = have >= of;
  return [{ text: all ? `Bring ${MENDER_NAME} her yarn and the glowcaps` : `Gather ${FAVOR.glowcap} glowcaps and ${YARN_AT.length} strands of lost yarn for ${MENDER_NAME}`, names: byName(['glowcap']), count: `${have}/${of}`, done: false, id: 'favor', quest: story, ...(story && { story }), reached: () => menderOf(game).stage === 'done', about: all ? 'now.mender' : 'now.favor', places: () => (all ? places() : []), onMap: places }];
}
/** Wim waits in front of the temple, to show how it was there. */
const memoryGoal = (game: Game): Goal[] => (waitsToRemember(game) ? [{ text: 'Find Wim at the big temple', done: false, id: 'memory', story: true, reached: () => !remembersSoon(game), places: () => [{ ...REMEMBERS_AT, wide: 2.4, ...STARS }] }] : []);
/** Once the Tollstorm is beaten: the end of the alpha, in the ruined market. */
function towerGoal(game: Game): Goal[] {
  const tower = towerStageOf(game) === 'ready' ? towerOf(game) : null, door = moonDoor(game), to = door && door.state.open !== true ? door : tower;
  return tower && to ? [{ text: `Light the old lantern tower in the market${game.bag.storm_pearl ? ' with your Storm Pearl' : ''}`, names: byName(['storm_pearl']), done: false, id: 'tower', story: true, reached: () => towerStageOf(game) === 'lit', about: 'now.tower', leads: 'tower.lead', places: () => [{ x: to.x, z: to.z, wide: 2.8, deep: 2, tall: 2.6, count: 8, front: 1.4 }] }] : [];
}
/** With the light from the temple. */
const mistGoal = (game: Game): Goal[] => (game.gear && mistOf(game).carries ? [{ text: mistOf(game).north ? 'Clear the mountain mist in the north' : 'Clear the mountain mist', done: false, id: 'mist', story: true, about: 'now.mist', places: () => [{ ...mountainOf(game.land.map).beforeVeil, wide: 2.4, ...STARS }] }] : []);
/** The weapon and the Wartlock are your own, and on land where they lie in the ground the puzzles too. */
const workOut = (game: Game, told: GoalsNews): Goal[] => [...friendGoal(game), ...buildGoals(game), ...workGoals(game), ...marketGoal(game), ...traderGoal(game, told), ...memoryGoal(game), ...exploreGoal(game), ...(mistOf(game).waits ? menderGoal(game) : []), ...towerGoal(game), ...mistGoal(game), ...usualGoals(game, told), ...pickGoals(game), ...(mistOf(game).waits ? [] : menderGoal(game)), ...mapGoals(game)];
/** One goal for the next level and not two that say nearly the same: the shrine's also names the patch that you picked and get there. While no shrine waits, the patch has a goal of its own, and that says enough about the level too. */
export function oneForLevel(goals: readonly Goal[]): Goal[] {
  const pick = goals.find(goal => !goal.done && goal.id?.startsWith('pick-')), shrine = goals.find(goal => !goal.done && goal.id?.startsWith('shrine'));
  if (!pick) return [...goals];
  if (!shrine) return goals.filter(goal => goal.done || !/^level\d/.test(goal.id ?? ''));
  return goals.flatMap(goal => (goal === pick ? [] : goal === shrine ? [{ ...shrine, text: `${shrine.text.replace('Level up again, at another', 'Level up at another')} for your ${Object.keys(pick.names!)[0]}`, names: pick.names! }] : [goal]));
}
let holds = false, held: { game: Game; told: GoalsNews; chosen: string; goals: Goal[] } | null = null;
/** Makes a picture in which the goals are worked out only once: the list, both maps, Wim and the fireflies all ask for them, several times in every picture. */
export function withOneListOfGoals(picture: () => void) { holds = true; try { picture(); } finally { holds = false; held = null; } }
export function goalsOf(game: Game, told: GoalsNews): Goal[] {
  const all = () => { const goals = workOut(game, told); return oneForLevel(kept(game, [...leftCaves(game, goals), ...goals])); };
  if (!holds) return all();
  const chosen = chosenGoals().join();
  if (held?.game !== game || held.told !== told || held.chosen !== chosen) held = { game, told, chosen, goals: all() };
  return [...held.goals];
}
function usualGoals(game: Game, told: GoalsNews): Goal[] {
  if (game.intro) {
    const step = ownStep(game, told.guide ?? 'done'), after = () => [...energyGoal(game).filter(goal => !goal.done), ...onward(game, told)];
    // Sewing comes first, but nobody needs the Patchwork to go on: whoever makes another patch or levels up instead goes on too.
    return [...lightsGoal(game, told), ...(step === 'done' ? [] : onIntro(game, step)), ...(step === 'done' || (step === 'sew' && (isDismissed(game, 'sew') || patchesIn(game) > 1 || standingOf(game).level > 1)) || isFarther(game, told) ? after() : [])];
  }
  if (told.guide) return onTrail(game, told.guide);
  const things = [...game.land.things.values()], puzzles = things.filter(t => t.kind === 'garden' || t.kind === 'cairns'), solved = puzzles.filter(t => t.state.solved === true).length;
  /** A boss of the world with gear, from when you have what wakes it, until you have beaten it. */
  const boss = (name: BossKind, text: string, key: ItemId, done: boolean): Goal[] => {
    if (!game.gear || !(game.bag[key] || done)) return [];
    return [{ text, done, quest: true, places() { const { boss } = fightOf(game); return boss?.resting && boss.name === name ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; } }];
  };
  return [
    {
      text: 'Solve the puzzles', line: 'go.puzzle', done: puzzles.length > 0 && solved === puzzles.length, count: `${solved}/${puzzles.length}`,
      places: () => puzzles.flatMap(({ kind, x, z, state }): Place[] => {
        if (state.solved === true) return [];
        if (kind === 'cairns') return [{ x, z, wide: CAIRNS.apart * 4, deep: 3, tall: 1.6, count: 10 }];
        // The gardens in the forest stay a surprise until the way there opens.
        const garden = FENCINGS.find(f => f.open && f.garden.id === state.board)?.garden;
        return garden ? [{ x: garden.x, z: garden.z, wide: garden.wide, deep: garden.deep, tall: 1.2, count: Math.round(garden.wide * 2) }] : [];
      }),
    },
    ...(game.gear ? [benchGoal(game, told.bench || things.some(t => t.kind === 'workbench'))] : []),
    {
      text: 'Forge the weapon', line: 'go.make', done: listItems(game.bag).some(([item]) => itemInfo(item).wear === 'weapon'),
      // Only once it can be made there, and only the closest one, because everyone has their own.
      places() {
        if (!game.recipes.has('thorn_sword')) return [];
        const far = (t: { x: number; z: number }) => Math.hypot(t.x - game.position.x, t.z - game.position.z);
        const bench = things.filter(t => t.kind === 'workbench').sort((a, b) => far(a) - far(b))[0];
        return bench ? [{ x: bench.x, z: bench.z, wide: 1.8, deep: 1, tall: 1.1, count: 4, front: 0.8 }] : [];
      },
    },
    ...boss('seamantis', 'Defeat the silky one', 'golden_thimble', hasBeatenMantis(game)),
    ...(game.gear && canSew(game) ? [{ text: 'Sew a patch into your patchwork', names: { patchwork: 'patchwork' } as const, about: 'now.sew' as const, done: hasSewn(game), places: () => [] }] : []),
    ...energyGoal(game),
    {
      text: 'Fight the shelled beast', done: told.won, quest: true,
      // Not in a fight, where people have to see what it does.
      places() { const { boss } = fightOf(game); return boss?.resting && boss.name === 'wartlock' ? [{ x: boss.x, z: boss.z, wide: 3.6, deep: 2.4, tall: 2.3, count: 7, front: 2 }] : []; },
    },
    ...boss('bellwether', 'Defeat the woolly one', 'sky_bell', told.storm === true),
    ...shrineGoal(game),
  ];
}

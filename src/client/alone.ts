// A world that runs in this page only: no server, no family code, nothing saved but your look. For trying things quickly.
import { TIP } from '../rules/features/boots';
import { CHECKS_SPEED, PUZZLE, query, STAGE, TEST, TRY } from './address';
import { BEGINS } from './intro';
import { drainPlayer, growHealth } from '../rules/features/combat';
import { finish as finishWartlock } from '../rules/features/ending';
import { Adventure, NEW_ADVENTURE, type SavedAdventure } from '../rules/adventure';
import { STEP_MS } from '../rules/config';
import { isMoreGarden, tryGarden } from '../rules/features/gardens-try';
import { BOSS_KINDS, bossesOf, homeOf, hurryBoss, type BossKind } from '../rules/features/bosses';
import { BEGIN, isFight, keepTrying, tryFight } from '../rules/features/crags-try';
import { clearingOf, keepTryingOffhand, prepareOffhands, trialOf, tryOffhand } from '../rules/features/offhands-try';
import { askChests, tryChests } from '../rules/features/chest-try';
import { layProps } from '../rules/features/props-try';
import { comerOf, crowdOf, feelOf, HEARD, MOST_FRIENDS, prepareFeel, SEWN_IDS, sewnBoard, sewnFeel, sewnNow, wearFeel, type SewnId } from '../rules/features/feel-try';
import { Endless } from '../rules/features/endless';
import { askFood, type FoodAsk } from '../rules/features/food-try';
import { dressFriend, ladderOf, prepareLadders } from '../rules/features/ladders';
import { prepareLeads } from '../rules/features/leads-try';
import { forgetBuilds, startBuilds } from '../rules/features/builds';
import { giveGoals } from '../rules/features/goals';
import { isHintPlace, tryHints } from '../rules/features/hints-try';
import { tryBoard } from '../rules/features/board-try';
import { tryItems } from '../rules/features/items-try';
import { stationLuck, stationStep, stationSupplies, tryStation } from '../rules/features/cooking-try';
import { tryCrops, tryFarm } from '../rules/features/farm-try';
import { setOff, setsOff } from '../rules/features/sources-try';
import { isStage as isAggro, stageAggro } from '../rules/features/aggro-try';
import { askYard, keepYard, prepareYard, type YardAsk } from '../rules/features/yard-try';
import { forgetForRising, isRising, keepRising, tryRising } from '../rules/features/rising-try';
import { tryRain } from '../rules/features/rain-try';
import { tryChopping } from '../rules/features/chopping-try';
import { tryMining } from '../rules/features/mining-try';
import { bringHog } from '../rules/features/hogs';
import { askBar, type BarAsk } from '../rules/features/one-bar-try';
import { offAtOnce, wearAtOnce } from '../rules/features/quick-gear';
import { isItemId, isRecipeId, isWearSlot, type ItemId, type Items } from '../rules/items';
import { difficultyOf, setDifficulty, type Difficulty } from '../rules/features/difficulty';
import { asksReset, WAS_RESET } from '../rules/features/testing';
import { layOut } from '../rules/features/uses-try';
import { WAYS } from '../rules/patch-ways';
import { prepareWays } from '../rules/features/ways-try';
import { tryMaps } from '../rules/features/weapon-maps-try';
import { tryTray } from '../rules/features/tray-try';
import { tryFurnish } from '../rules/features/furnish-try';
import { tryHouse, tryTurned, tryWalls } from '../rules/features/house-try';
import { HUNT_STAGE, isHuntTry, readyFriend, nightFalls, tellHunt, toStronghold, tryHunt } from '../rules/features/hunt-try';
import { CAMPS as CAMPS_OF, dressForCamps, enter, IN_ORDER } from '../rules/features/isles';
import { GROUNDS, isIsle, onIsle, type IsleId } from '../rules/isles-land';
import { tryNight } from '../rules/features/night-try';
import { tryRaid } from '../rules/features/raid-try';
import { beginStage, fallsAt, FIRST_STAGE, isStage } from '../rules/features/stages';
import { COMES, Situation, trainAs } from '../rules/features/situation';
import { giveLight } from '../rules/features/mist';
import { giveMoonPiece } from '../rules/features/market';
import { DOOR, fromMarket } from './market-place';
import { traderSpot } from '../rules/features/trader';
import { besideRiver } from '../rules/features/canoe';
import { openTrail } from '../rules/features/guide';
import { stepsOf } from '../rules/features/guide-steps';
import { CHOICES, isLook, type Picks } from '../rules/features/look';
import { nameKey } from '../rules/protocol';
import { isLone } from '../rules/lone-worlds';
import { ADVENTURES, WORLDS, type WorldName } from '../rules/lands';
import type { WorldMap } from '../rules/map';
import type { NewWorld } from '../server/new-world';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { boardWith } from '../rules/features/build';
import { lay, liftPockets, replace, respot } from '../rules/features/patchwork';
import { useTouch } from '../rules/patch-touch';
import { GEAR_LOOK } from './ui/gear-moments';
import { trickBoard, TRICKS, useTricks } from '../rules/element-tricks';
import { usePowers } from '../rules/features/powers';
import { POWERS } from '../rules/powers';
import { usePendants } from '../rules/features/tank-pendants';
import { RADIANT_BOARD, TANK, useAreas, useBuilds, useCat, WHOLE_BOARDS, useEdge, useHearts, useIdeas, useRadiant, useTank } from '../rules/tank-trial';
import { MORE, NEW } from '../rules/new-board';
import { startNewBoard } from '../rules/features/new-board';
import { isPlacesOn } from '../rules/patch-places';
import { isSpotsOn } from '../rules/patch-spots';
import { askedOf, beLevel, fightBetween, isWay, keepTryingBetween, layWay, prepareBetween } from '../rules/features/between-try';
import { endToad, hitToad, nearlyBeaten, toadOf, wakeToad } from '../rules/features/toad';
import type { ThingKind } from '../rules/things';
import { World, type Player } from '../rules/world';
import { Helpers } from './helpers';
import { kitFor, wearKit } from './allies/kits';
import { feelAs, groupOf, type Group } from './allies/roles';
import { usual } from './pace';
import { thinkHere } from './think';
import { clock, moment } from './view/sky';
import { hands } from './hands';
import { TRIES_TRAY } from './building';

/** &lag=100: as over a connection where an answer takes so many milliseconds, to see what waits for the server's word. */
const LAG = Math.min(1000, Math.max(0, Number(query.get('lag')) || 0));
/** Your look stays in this browser until the world is reset, so that its screen comes once and not at every visit. Pages made for trying don't keep it. */
const LOOK = 'look-alone';
/** The boss that a page made for trying begins beside. */
const BOSS = BOSS_KINDS.find(kind => TRY.includes(`show=${kind}`));
/** SHOW=seamantis-ends: one blow beats it. */
const ENDS = BOSS !== undefined && TRY.includes(`show=${BOSS}-ends`);
const MOUNTAIN = TRY.includes('show=mountain'), OFFHANDS = TRY.includes('show=offhands'), BETWEEN = TRY.includes('show=between'), NUMBERS = TRY.includes('show=numbers'), FEEL = NUMBERS || TRY.includes('show=feel');
/** The playground for gathering and crafting. */
const YARD = TRY.includes('show=craft');
/** SHOW=canoe: beside the river with a canoe, a good way above the sea. */
const CANOE = TRY.includes('show=canoe');
/** There the rules have the same time of day as the picture, or no monsters would come. */
const NIGHT = TRY.includes('show=night');
/** Which stage of the game it begins at, for ?stages. null: the game as it is. */
/** The three paths through the first patches, on trial (rules/patch-ladders.ts). */
const LADDERS = TEST !== null && query.has('ladders');
/** Patches help everything they touch, on trial (rules/patch-touch.ts). */
/** What gear does, told by moment, on trial (ui/gear-moments.ts). */
if (TEST !== null && query.has('moments')) GEAR_LOOK.on = true;
/** A tank whose Turtle goes off, on trial (rules/tank-trial.ts). */
if (TEST !== null && query.has('tank')) { useTank(); if (query.get('tank') === 'radiant') useRadiant(); if (query.get('tank') === 'cat') useCat(); if (query.get('tank') === 'pendants') usePendants(); if (query.get('tank') === 'tricks') useTricks(query.get('trick')); if (query.get('tank') === 'edge') useEdge(); if (query.get('tank') === 'hearts') useHearts(); if (query.get('tank') === 'ideas') useIdeas(); if (query.get('tank') === 'areas' || query.get('tank') === 'builds') { useCat(); useAreas(); } if (query.get('tank') === 'builds') useBuilds(); }
if (LADDERS || TEST !== null && query.has('touch')) useTouch();
/** The patchwork with few rules, on trial (rules/new-board.ts). */
if (TEST !== null && query.has('newboard')) startNewBoard(MORE.find(m => m === query.get('newboard')));
/** One strong ability for each pendant, on trial (rules/powers.ts). After the new patchwork, whose Shift it replaces. */
if (query.get('powers') === 'swap' || (TEST !== null && query.has('powers'))) usePowers(query.get('powers') === 'swap');
const HUNT = TRY.includes('show=hunt'), FROM = HUNT ? HUNT_STAGE : TRY.includes('show=maps') ? 'shrine' : isStage(STAGE) && STAGE !== FIRST_STAGE ? STAGE : null;
/** The camps on islands of their own, and the one that it begins at. */
const CAMPS = TRY.includes('show=camps'), FIRST_CAMP = [/isle=(\w+)/.exec(TRY)?.[1]].find(isIsle) ?? IN_ORDER[0]!;
/** How long the Wartlock is seen standing before the last blow, in milliseconds and at least so many pictures. */
const SEEN_FOR = 900, SEEN_PICTURES = 15;
type Notes = SavedAdventure['notes'];
/** Whoever has never picked a look goes straight in with the first one of each, unless this is about the beginning. It isn't kept, so the real game still asks. */
export const PLAIN = Object.fromEntries(Object.keys(CHOICES).map(choice => [choice, 0])) as Picks;
const asNote = (picks: Picks): Notes => [[`look:${nameKey('You')}`, picks]];
/** What someone wears in the world they share is what they have when they try something in this browser. */
export const keepOwnLook = (picks: Picks) => keepLook(asNote(picks));
function keptLook(): Notes { try { const kept = localStorage.getItem(LOOK); return kept && !__TRY__ ? JSON.parse(kept) as Notes : []; } catch { return []; } }
function keepLook(notes: Notes | null) {
  if (TRY) return;
  try { if (notes) localStorage.setItem(LOOK, JSON.stringify(notes)); else localStorage.removeItem(LOOK); } catch { /* private browsing */ }
}

export class Alone {
  private world!: World;
  private you!: Player;
  private adventure!: Adventure | null;
  private helpers!: Helpers | null;
  /** What a test link asks for. */
  private situation: Situation | null = null;
  /** Endless waves, while they last. */
  private endless: Endless | null = null;
  private last = performance.now();
  /** While a stage is made ready, how far the rules are behind the clock, in milliseconds. */
  private behind = 0;

  /** map: the land, which the page has already made. Making it takes long, and nobody changes it: what people fell and clear is kept elsewhere. */
  constructor(private readonly name: WorldName, private readonly map: WorldMap, private readonly tell: (message: ServerMessage) => void, at?: { x: number; z: number }, /** What a new world begins with, if the build worked it out. */ private readonly begins: NewWorld | null = null) {
    // The rules run in this page, so what they say is here at once.
    if (!LAG) TIP.ahead = 1;
    if (LAG) {
      const { tell: at } = this, go = this.send.bind(this);
      this.tell = message => { window.setTimeout(() => at(message), LAG / 2); };
      this.send = m => { window.setTimeout(() => go(m), LAG / 2); return true; };
    }
    // The playground shows what fires, whichever feature says so.
    if (FEEL) { const { tell: on } = this; this.tell = message => { on(message); if (message.t === 'news') dispatchEvent(new CustomEvent(HEARD, { detail: { feature: message.feature, news: message.news } })); }; }
    this.begin(at);
    window.setInterval(() => this.step(), STEP_MS);
  }

  /** How hard fights are. Only a world of one's own can change it. */
  get difficulty(): Difficulty { return this.adventure ? difficultyOf(this.adventure) : 'normal'; }
  set difficulty(to: Difficulty) { if (this.adventure) setDifficulty(this.adventure, to); }

  /** A new world, also in place of the one before. */
  private begin(at?: { x: number; z: number }) {
    const { name, tell } = this;
    const home = BOSS && homeOf(this.map, BOSS);
    // Down the screen from it, just too far away to wake it.
    if (home) at ??= { x: home.x + 5.5, z: home.z + 5.5 };
    const extra = ADVENTURES[name], skip = () => {};
    // Copied, because the rules go on changing it, and a reset begins with it again.
    const made = extra && this.begins?.testing === extra.testing ? structuredClone(this.begins) : null;
    this.world = new World(this.map, [], 1, made ?? undefined);
    if (MOUNTAIN) at ??= BEGIN;
    if (OFFHANDS || BETWEEN) at ??= clearingOf(this.world.land.map);
    if (CAMPS) at ??= onIsle(FIRST_CAMP, GROUNDS[FIRST_CAMP].begins);
    if (CANOE) at ??= besideRiver(this.map);
    if (TRY.includes('show=mining')) at ??= { x: 96.5, z: 89.3 };
    if (TRY.includes('show=chopping')) at ??= { x: 125.6, z: 126.9 };
    let arrived = false;
    const kept = keptLook(), begun: SavedAdventure = made ? { ...NEW_ADVENTURE, things: made.things, nextThing: Math.max(0, ...made.things.map(t => t.id)) + 1, recipes: made.recipes.filter(isRecipeId), notes: made.notes } : NEW_ADVENTURE;
    this.adventure = extra ? new Adventure(this.world, { ...begun, notes: [...begun.notes, ...(!TRY && !BEGINS && !kept.length ? asNote(PLAIN) : kept)] }, {
      now: () => (NIGHT ? clock() : Date.now() - this.behind), moment, watch: () => performance.now(), random: Math.random, ...(__TRY__ && { think: thinkHere() }), keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: (key, value) => { if (isLook(key)) keepLook([[key, value]]); } },
      // Copied, as a connection would, so that the page can't share memory with the rules.
      failed: (what, error) => console.error(`Error in ${what}`, error),
      cleared: chunks => { if (arrived) tell({ t: 'cleared', chunks: structuredClone(chunks) }); },
      felled: id => { if (arrived) tell({ t: 'felled', id }); }, grown: ids => { if (arrived) tell({ t: 'grown', ids }); },
      tell: (message, to) => { if (!arrived) return; this.helpers?.hear(message); if (!to || to === this.you) tell(structuredClone(message)); },
    }, extra.testing, extra.gear, extra.intro) : null;
    if (this.adventure && query.has('ways')) WAYS.add(this.adventure);
    this.you = this.world.join('You', 0, at && { ...at, facing: 0 });
    this.helpers = this.adventure && new Helpers(this.world, this.adventure, this.you, tell);
    if (HUNT && this.helpers && this.adventure) { const { adventure } = this; this.helpers.hunts = friend => readyFriend(adventure, this.you, friend); }
    if (CAMPS && this.helpers && this.adventure) { const { adventure } = this; this.helpers.camps = true; this.helpers.hunts = friend => { adventure.joined(friend); dressForCamps(adventure, friend, this.helpers!.count); }; }
    // On a phone the top of the screen is covered, so they come from below. Where a page's text and buttons hang down from the top they come from the right: below you, their health and the damage numbers would hide you and your swing.
    COMES.from = hands.touch && innerWidth < innerHeight ? 0.785 : query.has('tank') || POWERS.on ? 2.356 : -2.356;
    this.situation = TEST !== null && this.adventure ? new Situation(this.adventure, this.you, query, isLone(name)) : null;
    this.situation?.prepare();
    if (LADDERS && this.adventure && this.helpers) { const { adventure } = this; prepareLadders(adventure, ladderOf(query.get('ladders'))); this.helpers.hunts = friend => dressFriend(adventure, friend); }
    if (YARD && this.adventure) prepareYard(this.adventure, this.you);
    if (FEEL && this.adventure) prepareFeel(this.adventure, this.you);
    if (OFFHANDS && this.adventure) prepareOffhands(this.adventure, this.you);
    if (BETWEEN && this.adventure) prepareBetween(this.adventure, this.you);
    if (FROM && this.adventure) {
      const { adventure } = this;
      this.behind = 3000;
      beginStage(adventure, this.you, FROM, ms => { for (let t = 0; t < ms; t += STEP_MS) { this.behind = Math.max(0, this.behind - STEP_MS); this.world.step(STEP_MS); adventure.step(); } }, PUZZLE);
      if (at) adventure.moveTo(this.you, at.x, at.z);
      trainAs(adventure, this.you, query);
      // With friends from the computer everyone has the gear of the lab in place of what the stage gave them (ui/features/stage-allies.ts). It is all there before the page shows, and nothing of it is announced.
      const group = STAGE === null ? null : groupOf(query.get('party'));
      if (group) {
        const had = { ...adventure.bag(this.you) };
        // It would come back by itself, and be shown big.
        delete had.golden_thimble; adventure.take(this.you, had); adventure.give(this.you, { deeper_backpack: 3 });
        prepareFeel(adventure, this.you); for (const loot of [...adventure.thingsOf('loot')]) adventure.remove(loot); wearFeel(adventure, this.you, feelAs(group));
      }
      this.behind = 0;
    }
    if (__TRY__) Object.assign(globalThis, { whereAmI: () => ({ x: this.you.x, z: this.you.z }), goTo: (x: number, z: number) => this.adventure?.moveTo(this.you, x, z), thingsOf: (kind: ThingKind) => structuredClone(this.adventure?.thingsOf(kind)), giveMe: (items: Items) => this.adventure?.give(this.you, items) }); // for trying it from a script
    const { id, look, x, z, facing } = this.you;
    if (this.adventure && TRY.includes('show=rising')) forgetForRising(this.adventure);
    if (this.adventure && (query.has('builds') || query.has('stall') || query.has('choice'))) forgetBuilds(this.adventure, this.you, query.has('choice') || query.has('stall'));
    if (this.adventure && query.get('ways') === 'teacher') prepareWays(this.adventure, this.you);
    if (this.adventure && query.has('leads')) prepareLeads(this.adventure, this.you);
    tell({ t: 'welcome', you: id, tick: 0, players: [{ id, name: 'You', look, x, z, facing }], objects: [], wild: { land: WORLDS[name], felled: [...this.world.land.felled], cleared: structuredClone([...this.world.land.cleared.values()]) },
      ...(this.adventure && { adventure: structuredClone(this.adventure.welcome(this.you)) }) });
    arrived = true;
    const from = stepsOf(extra?.intro === true).find(step => TRY.includes(`show=trail-${step}`));
    if (this.adventure && from) { openTrail(this.adventure, from); this.adventure.give(this.you, from === 'sword' ? { glow_gem: 3, branch: 2, thistle_tuft: 1 } : {}); }
    if (this.adventure && TRY.includes('show=acorn')) { this.adventure.give(this.you, { golden_acorn: 4 }); }
    if (this.adventure && (TRY.includes('show=opened') || TRY.includes('show=look-'))) { openTrail(this.adventure); this.adventure.give(this.you, { thorn_sword: 1, leather_boots: 1 }); if (TRY.includes('show=opened-lit')) { finishWartlock(this.adventure, this.you); giveLight(this.adventure, this.you); } }
    if (this.adventure && CANOE) { openTrail(this.adventure); this.adventure.learn('canoe'); this.adventure.give(this.you, { canoe: 1, thorn_sword: 1, leather_boots: 1 }); }
    if (this.adventure && TRY.includes('show=trader')) { openTrail(this.adventure); this.adventure.remember(`canoe:rode:${this.adventure.key(this.you)}`, true); this.adventure.give(this.you, { leather_boots: 1, glow_gem: 18, glowcap: 6, reed: 30, brook_flax: 40, branch: 48, beeswax: 12, bell_petal: 6 }); const { x, z } = traderSpot(this.map) ?? this.you; this.adventure.moveTo(this.you, x + 1.7, z - 1.1); }
    if (this.adventure && TRY.includes('show=market')) { openTrail(this.adventure); this.adventure.remember(`canoe:rode:${this.adventure.key(this.you)}`, true); this.adventure.give(this.you, { thorn_sword: 1, leather_boots: 1 }); const inside = TRY.includes('show=market-in'), { x, z } = inside ? fromMarket(8, 48) : fromMarket(DOOR.r, DOOR.u + 3); this.adventure.moveTo(this.you, x, z); giveMoonPiece(this.adventure, this.you); if (inside) for (const door of this.adventure.thingsOf('moon_door')) this.adventure.change(door, { open: true }); }
    if (this.adventure && TRY.includes('show=maps')) tryMaps(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=chopping')) openTrail(this.adventure);
    this.adventure?.joined(this.you);
    if (this.adventure && (query.has('builds') || query.has('stall') || query.has('choice'))) startBuilds(this.adventure, this.you, { stall: query.has('stall'), choice: query.has('choice') });
    if (CAMPS && this.adventure) { dressForCamps(this.adventure, this.you, 0); this.kitted(FIRST_CAMP); enter(this.adventure, FIRST_CAMP); }
    if (this.situation) this.beginSituation(this.situation);
    const falls = FROM && fallsAt(FROM);
    if (falls && this.adventure) { if (falls === 'wartlock') this.beginFall(this.adventure); else this.dazes(this.adventure, falls); }
    if (this.adventure && TRY.includes('show=hog')) bringHog(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=hogs')) { this.adventure.give(this.you, { unicorn_carrot: 5 }); for (const x of [-1.6, 1.6]) bringHog(this.adventure, { x: this.you.x + x, z: this.you.z }); }
    if (this.adventure && TRY.includes('show=revive')) { const { adventure } = this; const wait = window.setInterval(() => { if (document.getElementById('loading')) return; clearInterval(wait); const falls = () => drainPlayer(adventure, this.you, 1000); window.setTimeout(() => { falls(); window.setInterval(falls, 17_000); }, 3000); }, 100); }
    if (this.adventure && TRY.includes('show=shrine')) {
      const first = this.adventure.thingsOf('shrine')[0];
      if (first) this.adventure.moveTo(this.you, first.x + 0.4, first.z + 1.7);
    }
    if (this.adventure && TRY.includes('show=uses')) layOut(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=planting')) {
      // A seed to pick up, a plant to pick and one that still grows, and a workbench.
      const { x, z } = this.you;
      this.adventure.add('pickup', x - 1.6, z + 0.6, { item: 'gem_seed' });
      this.adventure.add('gem_plant', x + 2.2, z - 1.8, { stage: 3 }); this.adventure.add('gem_plant', x + 3.6, z - 0.6, { stage: 1 });
      this.adventure.add('workbench', x - 1.5, z - 3);
    }
    if (this.adventure && TRY.includes('show=sounds')) {
      // One of everything that has a recorded sound (sound-files.ts). The first puzzle is close.
      const { x, z } = this.you;
      this.adventure.learnAll('storage_chest'); this.adventure.give(this.you, { thorn_sword: 1, stone: 12, branch: 36 });
      this.adventure.add('workbench', x - 1.5, z - 3); this.adventure.add('door', Math.round(x) + 3, Math.floor(z) + 0.5, { turn: 1 });
      for (const [a, b] of [[-2.2, 0.6], [-2.8, 1.6], [-1.6, 1.9]] as const) this.adventure.add('pickup', x + a, z + b, { item: 'branch' });
      for (const a of [0.4, 2]) this.adventure.add('gem_plant', x + a, z + 2.4, { stage: 3 });
      bringHog(this.adventure, this.you);
    }
    if (this.adventure && TRY.includes('show=board')) tryBoard(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=items')) tryItems(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=farm')) tryFarm(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=station')) tryStation(this.adventure, this.you, Number(/step=([1-4])/.exec(TRY)?.[1] ?? 1));
    if (this.adventure && TRY.includes('show=crops')) tryCrops(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=chests')) tryChests(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=rain')) tryRain(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=mining')) tryMining(this.adventure, this.you, TRY.includes('show=mining-epic') ? 'epic' : TRY.includes('show=mining-rare') ? 'rare' : null);
    if (this.adventure && TRY.includes('show=chopping')) tryChopping(this.adventure, this.you, (['uncommon', 'rare', 'superb', 'epic'] as const).find(r => TRY.includes(`show=chopping-${r}`)) ?? null, TRY.includes('show=chopping-'));
    if (this.adventure && TRY.includes('show=sparkles')) {
      giveGoals(this.adventure, this.you);
      this.adventure.learnAll('thorn_sword');
      this.adventure.add('workbench', this.you.x + 1.5, this.you.z - 3);
    }
    if (this.adventure && TRY.includes('show=hints')) tryHints(this.adventure, this.you, 'glen');
    if (this.adventure && TRY.includes('show=rising')) tryRising(this.adventure, this.you, null);
    if (this.adventure && TRY.includes('show=gardens')) tryGarden(this.adventure, this.you, null);
    if (this.adventure && TRY.includes('show=house')) tryHouse(this.adventure, this.you);
    if (this.adventure && (TRY.includes('show=furnish') || TRIES_TRAY)) tryFurnish(this.adventure, this.you);
    if (this.adventure && TRIES_TRAY) tryTray(this.adventure, this.you, (['walls', 'doors', 'floors', 'upstairs', 'corners', 'terrace', 'puzzle', 'materials', 'slanted', 'halfway', 'slants'] as const).find(by => new URLSearchParams(location.search).has(by)) ?? null);
    if (this.adventure && TRY.includes('show=walls')) tryWalls(this.adventure, this.you);
    if (this.adventure && TRY.includes('show=turned')) tryTurned(this.adventure, this.you);
    if (this.adventure && NIGHT) tryNight(this.adventure, this.you, TRY.includes('show=night-yard'));
    if (BOSS) this.adventure?.give(this.you, { thorn_sword: 1, leather_boots: 1, golden_thimble: 1, sky_bell: 1 });
    if (MOUNTAIN) this.adventure?.give(this.you, { thorn_sword: 1, leather_boots: 1 });
    if (TRY.includes('show=worn')) this.adventure?.give(this.you, { thorn_sword: 1, leather_boots: 1, builders_wand: 1, branch: 12, gem_seed: 3 });
  }

  /** The Wartlock stands there stunned until the loading screen is gone and one has seen it. Then the last blow lands. */
  private beginFall(adventure: Adventure) {
    let seen: number | null = null, pictures = 0;
    // On a slow device the first pictures take a while, and nobody should miss the fall.
    const count = () => { if (++pictures < SEEN_PICTURES) requestAnimationFrame(count); };
    const wait = window.setInterval(() => {
      if (this.adventure !== adventure || !nearlyBeaten(adventure, this.you)) { clearInterval(wait); return; }
      if (document.querySelector('#loading:not(.gone)')) return;
      if (seen === null) { seen = performance.now(); requestAnimationFrame(count); }
      if (performance.now() - seen < SEEN_FOR || pictures < SEEN_PICTURES) return;
      clearInterval(wait);
      hitToad(adventure, this.you, 1000, 0);
    }, 50);
  }

  /** One of the other bosses is dazed there until you hit it, and that is the last blow. */
  private dazes(adventure: Adventure, kind: BossKind) {
    const daze = () => { const boss = this.adventure === adventure && bossesOf(adventure).find(b => b.kind === kind); return boss && boss.dazes(); };
    if (daze()) { const wait = window.setInterval(() => { if (!daze()) clearInterval(wait); }, 50); }
  }

  /** Once the loading screen is gone, so that nobody is hit before they see anything. */
  private beginSituation(situation: Situation) {
    const wait = window.setInterval(() => {
      if (this.situation === situation && document.querySelector('#loading:not(.gone)')) return;
      clearInterval(wait);
      if (this.situation !== situation) return;
      situation.begin();
      const friends = Number(query.get('friends') ?? 0);
      if (friends && this.helpers) { this.helpers.practice = query.get('hurt') !== null; this.helpers.set(Math.min(5, friends)); }
      const say = query.get('say')?.replace('PRESS', hands.touch ? 'The round weapon button' : 'Right click');
      const text = situation.unknown.length ? `This link asks for what the game doesn’t know: ${situation.unknown.join(', ')}` : say;
      if (text) this.tell({ t: 'say', text });
    }, 50);
  }

  private step() {
    const now = performance.now();
    // In slow motion a step of the rules comes as much later. A timer is a little early now and then.
    if (!usual() && now - this.last < STEP_MS - 1) return;
    this.helpers?.step();
    if (TRY.includes('show=steed')) this.you.dodge = Math.max(this.you.dodge, 3);
    const moved = this.world.step(now - this.last);
    this.last = now;
    this.adventure?.step();
    if (this.adventure && TRY.includes('show=rising')) keepRising(this.adventure);
    this.situation?.step();
    this.endless?.step();
    if (ENDS && this.adventure) for (const boss of bossesOf(this.adventure)) if (boss.act !== 'home' && boss.act !== 'rise') boss.health = Math.min(boss.health, 1);
    if (YARD && this.adventure) keepYard(this.adventure, this.you);
    if (MOUNTAIN && this.adventure) keepTrying(this.adventure, this.you);
    if ((OFFHANDS || BETWEEN) && this.adventure) keepTryingOffhand(this.adventure, this.you);
    if (BETWEEN && this.adventure) keepTryingBetween(this.adventure, this.you);
    if (moved.length) this.tell({ t: 'tick', tick: this.world.tick, moved: moved.map(p => [p.id, p.x, p.z, p.facing, p.story]), ack: this.you.ack });
  }

  /** Changes how many helpers fight beside you, and starts the fight again if there is one. */
  /** Who plays along in the camps, and for which level everyone is dressed. */
  private plays: Group | null = null; private wears: number | null = null;
  /** On the page of the camps everyone wears what people have at the level that a camp is meant for. Only when that changes, so that what somebody sews there themselves stays. */
  private kitted(isle: IsleId) {
    const { adventure, you } = this, level = kitFor(CAMPS_OF[isle].level), role = this.plays?.mine ?? 'damage';
    if (!adventure || this.wears === level || this.plays?.gear === 'first') return;
    this.wears = level; wearKit(adventure, you, role === 'tank' ? 'Tank' : role === 'healer' ? 'Healer' : 'Sword', level);
    // The page for damage numbers needs many quick hits.
    if (query.has('numbers') && role === 'damage') this.dress(you, 'shield_chain');
    for (const { player, place } of this.helpers?.members ?? []) wearKit(adventure, player, place, level);
  }
  /** Gives somebody all the pieces of a sewn patchwork, and puts it on. */
  private dress(player: Player, id: SewnId) {
    const { adventure } = this, has: Partial<Record<ItemId, number>> = { needle: 1 };
    if (!adventure) return;
    for (const { item } of sewnBoard(id).pieces) has[item] = (has[item] ?? 0) + 1;
    adventure.give(player, has); wearFeel(adventure, player, sewnFeel(id));
  }
  /** For films of a mixed group (scripts/crowds.mjs): "others=nightglass_halberd.shadow,ramhorn_bow.wind" says what each of the computer's friends holds, and its element. They have no patches for health, so they fall sooner. The name of a whole patchwork does it too, such as "clones_sword", and "chained" is the tank of the page with Radiance. "&mine=" is the same for you. */
  private dressOthers() {
    const all = query.get('others')?.split(',') ?? [], mine = query.get('mine'), { adventure } = this;
    const board = (player: Player, name: string | undefined | null) => { if (name === 'chained') { this.dress(player, 'verbs_both'); adventure!.give(player, { greater_radiance: 1 }); lay(adventure!, player, boardWith(RADIANT_BOARD)); } else if (SEWN_IDS.includes(name as SewnId)) this.dress(player, name as SewnId); else return false; return true; };
    if (adventure && mine) board(this.you, mine);
    if (adventure) this.helpers?.members.forEach(({ player }, i) => { if (board(player, all[i])) return; const [weapon, element] = all[i]?.split('.') ?? [], feel = weapon ? feelOf({ weapon, offhand: null, pendant: 'yellow_pendant', boots: 'leather_boots', joints: {}, turns: element ? [`${element}.weapon`] : [] }) : null; if (feel) wearFeel(adventure, player, feel); });
  }
  /** Friends for the page with three whole boards, each with another one. */
  private builders(count: number) {
    const { adventure, helpers } = this; if (!adventure || !helpers) return;
    /** For the elements on trial a friend has no patches, so that what your light gives them stands out. */ const boards = TRICKS.on ? [{ good: trickBoard('shadow', 'moonsliver', false).filter(([item]) => item !== 'shadow_patch') }] : [WHOLE_BOARDS.star_lantern, WHOLE_BOARDS.candle, WHOLE_BOARDS.black_cat]; let friend = 0;
    helpers.practice = false;
    helpers.hunts = player => {
      adventure.joined(player);
      const { good } = boards[friend++ % boards.length]!, has: Partial<Record<ItemId, number>> = { needle: 1 };
      for (const [item] of good) has[item] = (has[item] ?? 0) + 1;
      adventure.give(player, has); liftPockets(adventure, player, 20); lay(adventure, player, boardWith(good)); growHealth(adventure, player, 10);
    };
    helpers.set(Math.min(3, Math.max(0, Math.floor(count))));
  }
  private bring(count: number) {
    if (!this.adventure || !this.helpers) return;
    this.helpers.set(Math.min(5, Math.max(0, Math.floor(count))));
    const called = !toadOf(this.adventure)?.home;
    // At home it comes back by itself.
    if (endToad(this.adventure) && called) wakeToad(this.adventure, this.you);
    // It starts over at home, with as many players as there are now.
    if (BOSS) hurryBoss(this.adventure, BOSS);
  }

  /** For the speed test: everyone wears a full patchwork, each another one, and so many friends fight every enemy nearby. */
  private fighters(count: number) {
    const { adventure, helpers, you } = this, boards = sewnNow();
    if (!adventure || !helpers) return;
    const dress = (player: Player, id: SewnId) => { this.dress(player, id); };
    let friend = 0;
    if (!helpers.count) dress(you, boards[0]!);
    helpers.hunts = player => { adventure.joined(player); dress(player, boards[++friend % boards.length]!); growHealth(adventure, player, 10); };
    helpers.set(Math.min(5, Math.max(0, Math.floor(count))));
  }

  send(m: ClientMessage): boolean {
    const { world, you } = this;
    switch (m.t) {
      case 'walk': world.receive(you, m.seq, m.moves, m.face); break;
      case 'face': world.look(you, m.face); break;
      case 'place': { const o = world.place(you, m.kind, m.x, m.z); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'placed', object: o }); break; }
      case 'remove': { const o = world.remove(you, m.id); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'removed', id: o.id }); break; }
      case 'fell': { const why = world.fell(you, m.id); this.tell(why ? { t: 'refused', why } : { t: 'felled', id: m.id }); break; }
      case 'clear': { const c = world.clear(you, m.x, m.z); this.tell(typeof c === 'string' ? { t: 'refused', why: c } : { t: 'cleared', chunks: c }); break; }
      case 'use': case 'useItem': case 'ask':
        // Helpers and raids are only here, because on a server they would happen in everyone's world.
        if (m.t === 'ask' && asksReset(m.feature, m.ask)) { keepLook(null); this.begin(); this.tell({ t: 'say', text: WAS_RESET }); }
        else if (m.t === 'ask' && m.feature === 'testing' && typeof m.ask.helpers === 'number') this.bring(m.ask.helpers);
        // Allies who play roles, on any page. dress: you wear what your role does too, where the page has no gear of its own.
        else if (m.t === 'ask' && m.feature === 'testing' && 'party' in m.ask) {
          const group = groupOf(m.ask.party), { adventure } = this;
          this.helpers?.gather(group); this.dressOthers();
          if (adventure && m.ask.dress === true) { if (group) { if (STAGE === null) prepareFeel(adventure, you); wearFeel(adventure, you, feelAs(group)); } else if (CAMPS) dressForCamps(adventure, you, 0); }
          this.plays = group; this.wears = null;
        }
        else if (m.t === 'ask' && m.feature === 'testing' && typeof m.ask.practice === 'boolean') { if (this.helpers) { this.helpers.practice = m.ask.practice; this.helpers.set(m.ask.practice ? 2 : 0); } }
        else if (m.t === 'ask' && m.feature === 'testing' && isHintPlace(m.ask.hints)) { if (this.adventure) tryHints(this.adventure, you, m.ask.hints); }
        else if (TEST !== null && m.t === 'ask' && m.feature === 'testing' && isItemId(m.ask.wears)) { if (this.adventure) wearAtOnce(this.adventure, you, m.ask.wears, TEST === 'gear-on-top'); }
        else if (TEST === 'gear-on-top' && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.carry === 'object' && m.ask.carry) { if (this.adventure) askBar(this.adventure, you, m.ask.carry as BarAsk); }
        else if (TEST !== null && m.t === 'ask' && m.feature === 'testing' && isWearSlot(m.ask.off)) { if (this.adventure) offAtOnce(this.adventure, you, m.ask.off, TEST === 'gear-on-top'); }
        else if (YARD && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.yard === 'object' && m.ask.yard) { if (this.adventure) askYard(this.adventure, you, m.ask.yard as YardAsk); }
        else if (MOUNTAIN && m.t === 'ask' && m.feature === 'testing' && isFight(m.ask.fight)) { if (this.adventure) tryFight(this.adventure, you, m.ask.fight); }
        else if (BETWEEN && m.t === 'ask' && m.feature === 'testing' && isWay(m.ask.way)) { if (this.adventure) layWay(this.adventure, you, m.ask.way); }
        else if (BETWEEN && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.level === 'number') { if (this.adventure) beLevel(this.adventure, you, m.ask.level); }
        else if ((BETWEEN || FEEL) && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.sees === 'boolean') this.adventure?.news('bag', { opens: m.ask.sees ? 'board' : 'none' }, you);
        else if (BETWEEN && m.t === 'ask' && m.feature === 'testing' && 'between' in m.ask) { const asked = askedOf(m.ask.between); if (this.adventure && this.helpers && asked) { this.helpers.set(asked.tank && asked.fight ? 1 : 0); fightBetween(this.adventure, you, asked); } }
        else if (CHECKS_SPEED && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.fighters === 'number') this.fighters(m.ask.fighters);
        else if ((TANK.builds || TRICKS.on) && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.friends === 'number') this.builders(m.ask.friends);
        else if ((FEEL || POWERS.on) && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.friends === 'number') { if (this.helpers) { this.helpers.practice = m.ask.fights !== true; this.helpers.runs = m.ask.runs === true; this.helpers.close = TRICKS.on; this.helpers.set(Math.min(MOST_FRIENDS, Math.max(0, Math.floor(m.ask.friends)))); } }
        else if ((FEEL || TANK.on) && m.t === 'ask' && m.feature === 'testing' && isPlacesOn(m.ask.places)) { if (this.adventure) replace(this.adventure, you, m.ask.places); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && isSpotsOn(m.ask.spots)) { if (this.adventure) respot(this.adventure, you, m.ask.spots); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && 'feel' in m.ask) { const feel = feelOf(m.ask.feel); if (this.adventure && feel) wearFeel(this.adventure, you, feel, Array.isArray(m.ask.bare) ? m.ask.bare.filter(isWearSlot) : []); }
        else if ((FEEL || TANK.on || POWERS.on || NEW.on) && m.t === 'ask' && m.feature === 'testing' && 'meet' in m.ask) { const crowd = crowdOf(m.ask.meet); if (crowd) this.endless?.stop(); if (crowd) this.situation?.meet(crowd.foes, crowd.still, crowd.boss, crowd.apart ? 1.9 : 1, crowd.only, crowd.half); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && setsOff(m.ask.setsOff)) { if (this.adventure) setOff(this.adventure, you, m.ask.setsOff); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && 'aggro' in m.ask) { if (this.adventure) stageAggro(this.adventure, you, isAggro(m.ask.aggro) ? m.ask.aggro : null); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && 'spawn' in m.ask) { const comer = comerOf(m.ask.spawn); if (comer) this.situation?.add(comer); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.endless === 'number') { if (this.adventure) { this.endless?.stop(); this.situation?.meet([], false); this.helpers?.set(0); this.endless = new Endless(this.adventure, you, m.ask.endless); } }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && typeof m.ask.food === 'object' && m.ask.food) { if (this.adventure) askFood(this.adventure, you, m.ask.food as FoodAsk); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && (typeof m.ask.props === 'boolean' || m.ask.props === 'fires')) { if (this.adventure) layProps(this.adventure, you, m.ask.props); }
        else if (FEEL && m.t === 'ask' && m.feature === 'testing' && m.ask.endless === false) this.endless?.stop();
        else if (OFFHANDS && m.t === 'ask' && m.feature === 'testing' && 'offhands' in m.ask) { const trial = trialOf(m.ask.offhands); if (this.adventure && trial) tryOffhand(this.adventure, you, trial); }
        else if (TRY.includes('show=chests') && m.t === 'ask' && m.feature === 'testing' && 'chests' in m.ask) { if (this.adventure) askChests(this.adventure, you, m.ask.chests); }
        else if (TRY.includes('show=rising') && m.t === 'ask' && m.feature === 'testing' && isRising(m.ask.rising)) { if (this.adventure) tryRising(this.adventure, you, m.ask.rising); }
        else if (TRY.includes('show=gardens') && m.t === 'ask' && m.feature === 'testing' && isMoreGarden(m.ask.garden)) { if (this.adventure) tryGarden(this.adventure, you, m.ask.garden); }
        else if (TRY.includes('show=station') && m.t === 'ask' && m.feature === 'testing' && 'step' in m.ask) { if (this.adventure) stationStep(this.adventure, m.ask.step); }
        else if (TRY.includes('show=station') && m.t === 'ask' && m.feature === 'testing' && 'supplies' in m.ask) { if (this.adventure) stationSupplies(this.adventure, you); }
        else if (TRY.includes('show=station') && m.t === 'ask' && m.feature === 'testing' && 'lucky' in m.ask) { if (this.adventure) stationLuck(this.adventure, m.ask.lucky); }
        else if (CAMPS && m.t === 'ask' && m.feature === 'testing' && isIsle(m.ask.isle)) { if (this.adventure) { this.kitted(m.ask.isle); enter(this.adventure, m.ask.isle, Number(m.ask.ranks)); } }
        else if (HUNT && m.t === 'ask' && m.feature === 'testing' && m.ask.hunt === 'next') { if (this.adventure) tellHunt(this.adventure); }
        else if (HUNT && m.t === 'ask' && m.feature === 'testing' && m.ask.hunt === 'strong') { if (this.adventure) toStronghold(this.adventure); }
        else if (HUNT && m.t === 'ask' && m.feature === 'testing' && m.ask.hunt === 'night') { if (this.adventure) nightFalls(this.adventure); }
        else if (HUNT && m.t === 'ask' && m.feature === 'testing' && isHuntTry(m.ask.hunt)) { if (this.adventure) tryHunt(this.adventure, you, m.ask.hunt); }
        else if (m.t === 'ask' && m.feature === 'testing' && m.ask.raid === true) { if (this.adventure) tryRaid(this.adventure, you); }
        else this.adventure?.receive(you, m);
        break;
      case 'hello': case 'here': case 'leave': break;
    }
    return true;
  }
}

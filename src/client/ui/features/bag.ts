// The bar of nine items and the slot for what you just crafted, the bag's window with its recipes, the patchwork's own window or an open storage chest beside it, and the list of what you still gather for the recipes you chose.
import { onForget } from '../../firsts';
import { switchOff } from '../over-windows';
import { isFor, KEY } from '../../keys';
import { OURS, query, TEST } from '../../address';
import { hasCook } from '../../../rules/cook';
import { hintOf, placesOf, shortOf } from '../item-effects';
import { toolRow } from '../tool-row';
import { byHand, enoughFor, hasTool, sewnAnywhere } from '../../../rules/features/crafting';
import { FRESH, MOST_CHOSEN, NO_ROOM, WAND, type Packed } from '../../../rules/features/bag';
import { keep, NO_SLOTS, openTo, rearrange, slotsWith, stacksIn, used as usedUp, waitsFor, without, type Bar, type Slots, type Stack } from '../../../rules/slots';
import { keptFor } from '../places';
import { isDishId, type DishId } from '../../../rules/dishes';
import { isEdible, isFood, type FoodId } from '../../../rules/food';
import { BITES } from '../../fed';
import { threadsGive, whyNot } from '../../threads';
import { threadLevel } from '../../../rules/golden-thread';
import { THREAD_USE } from './golden-thread';
import { spelled } from '../spelled';
import { canBeRose } from '../../../rules/features/rose';
import { isRose, roseName } from '../../rose';
import { OUTFIT_HEALTH, OUTFITS } from '../../../rules/features/outfits';
import { canPutDown, canStore, chestsBy, contents, matching as matchingIn, stockOf } from '../../../rules/features/storage';
import { LEAVE_REACH } from '../../../rules/config';
import { farToUse } from '../../../rules/things';
import { craftSounds } from '../../craft-sounds';
import { CraftShow } from '../craft-show';
import { givesFor, roomFor, GROUPS, holds, isItemId, isKeepsake, isRecipeId, itemInfo, ITEMS, listItems, RECIPES, stackOf, recipesOf, bestTool, carriedOf, inUse, slotsIn, TOOL_SLOTS, toolSlotOf, heldIn, WEAR_SLOTS, type Group, type ItemId, type Items, type RecipeId, type WearSlot, type Worn, type ToolSlot } from '../../../rules/items';
import { Gift } from '../gift';
import { cookbook, cookingPage, knowsDish, sortClick } from '../cooking-page';
import { cookingCard, isAboutDish, isDishSort, topCooking, type DishSort } from '../cooking-top';
import { menus } from '../menus-on';
import './menus.css';
import './at-bench.css';
import { BUILDING } from '../home-building';
import { firstTrade, isOpen, isPart, shownTrades, trades, tradesWait, type Trade } from '../../trades';
import { professionsPage } from '../professions-page';
import { stacksGrow } from '../../skills';
import { isComfort } from '../../../rules/house-levels';
import { CRAFT_IDS, isCraft, isKnack } from '../../../rules/professions';
import { HOME } from '../../home';
import { levelRow } from '../level-row';
import { Leaves, star } from '../leaves';
import { askedItems, isOnOwn, toCraft } from '../../goals';
import { noteTouched, STORY_ICON, topThree, type Section } from '../top-three';
import { found as patchesFor } from './patchwork-find';
import { AIM, inOrder, onShelves, shelfOf, SHELVES, type Shelf } from '../recipe-order';
import { wayTo } from '../../patch-teacher';
import { shapeDetails, shapePocket, unlearned } from '../unlearned';
import { bestRank, gem, rankOf, RANKS } from '../find-rank';
import { isPatch, kindOf, SLOT_ICONS } from '../kinds';
import '../lacking.css';
import { looksNow, overlay, picture, SATCHEL, showKinds } from '../pictures';
import { moments } from '../moments';
import { WHAT_NOW } from '../what-now';
import { shownByPick } from '../../patch-picks';
import { isAlone, RecipeCard, sign, spray, type Unlocked } from '../recipe-card';
import { isArriving } from '../../arriving';
import { carrying } from './carry';
import { chestPage, chestWindow, crateOf, shelvesOf, staying } from './chest-window';
import { offAtOnce, wearsAtOnce } from '../quick-gear';
import { SwapRow } from '../swaps';
import { backIn, bareSlot, bareTool, gearSlots, slotFor, toolSlots, toolSays } from './gear';
import { dashOf } from '../../dash';
import { spiritOf } from '../../spirit';
import { changesWell, isSeed, powerIn, SEED_POCKETS, takesBoth, takesSpace } from '../../../rules/items';
import { POWER_INFO } from '../../../rules/powers';
import { NO_SLOT } from '../../../rules/features/gear';
import { RELEASES, type Energy } from '../../../rules/spirit';
import { TANK } from '../../../rules/tank-trial';
import { NEW } from '../../../rules/new-board';
import { fightOf } from '../../fight';
import { inCave } from '../../old-puzzles';
import { goesOver, needsPlanter } from '../../../rules/features/farming';
import { hasPlaceFor } from '../../placing';
import { wand } from '../../building';
import { furnishing } from '../../furnishing';
import { canSew } from '../../sewing';
import { PatchCalls } from '../../patch-calls';
import '../patch-calls.css';
import { newPocket } from '../../new-pocket';
import { newItems, newMark } from '../new-items';
import { roomLeft } from '../../room-left';
import { kept, little, onRoom, Pane, room, roomForTwo, roomOnce, windowed } from '../pane';
import { isStep, runsOff } from '../walks';
import '../small.css';
import { madeRow, matching, recipeOf, searchField, wayBack } from '../recipe-needs';
import { boardPage as anyBoard } from './patchwork';
import { NOT_CRAFTING } from '../../../rules/features/in-combat';
import { HEART } from './reward';
import { statsFor } from '../stats';
import { cardOf, changeButton, changePage, gearTop, type CardDeed } from '../gear-top';
import { rareMark, rareSwitch } from '../rare-look';
import { kindLine, Tip, tipBody } from '../tip';
import { onWhole } from '../brief';
import { onExplain, withWords } from '../words';
import { showing } from '../showing';
import { isVictory } from '../victory';
import './bag.css';
import './bag-window.css';
import './unfold.css';
import './tabs.css';
import { DEV, side, type StartScreen } from './screen';
import { studio, type Clothes, type Model } from '../../view/studio';
import { hands } from '../../hands';
import { ToBench } from '../../to-bench';

const line = (paths: string, width = 3.6) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
/** A kind of its own in the bag: all seeds lie in the seed bag (docs/guide/items.md). */
type Kind = Group | 'seeds';
const KINDS_OF: Readonly<Record<Kind, string>> = { ...GROUPS, seeds: 'Seeds' };
const ICONS: Record<Kind, string> = {
  seeds: line('<path d="M17 15C9 21 5 28 5 34c0 7 6 10 19 10s19-3 19-10c0-6-4-13-12-19"/><path d="M15 15h18M17 15 12 6c4 2 6 0 8-2 2 3 6 3 8 0 2 2 4 4 8 2l-5 9"/><path d="M24 38v-7c-5 0-7-2-7-6 5 0 7 2 7 6 0-4 2-6 7-6 0 4-2 6-7 6"/>'),
  plants: line('<path d="M24 44V22"/><path d="M24 26C10 27 5 18 5 8c12 0 19 6 19 18Z"/><path d="M24 32c0-11 7-16 19-16 0 11-7 17-19 16Z"/>'),
  gems: line('<path d="M14 7h20l9 12-19 23L5 19Z"/><path d="M5 19h38M17 19l7 23 7-23-7-12Z"/>'),
  weapons: line('<path d="M43 5 30 7 14 27l7 7L41 18Z"/><path d="m10 24 14 14M16 32 6 42"/>'),
  materials: line('<ellipse cx="35" cy="30" rx="8" ry="10"/><path d="M35 20H13c-5 0-8 5-8 10s3 10 8 10h22M35 27v6"/><path d="M20 20c0-7 3-11 10-12M12 28h9M10 34h7"/>'),
  tools: line('<path d="M8 16 20 5l14 3 7 8-6 6-6-5-4 4-7-7-5 6Z"/><path d="m21 20 5 5L13 43l-7-6Z"/>'),
};
const CROSS = line('<path d="m9 9 30 30M39 9 9 39"/>', 7), TICK = line('<path d="m8 26 11 11L40 11"/>', 8);
const PATCH_ORDER = ['charm', 'connector', 'heart'];
const isTab = (value: unknown): value is Kind => typeof value === 'string' && Object.hasOwn(KINDS_OF, value);
/** Everything is in one list, sorted by one of these. A tab beside it puts its kind on top, and the rest below in gray. */
const KIND_ORDER: readonly Kind[] = ['weapons', 'tools', 'plants', 'seeds', 'gems', 'materials'];
const ALL = line('<path d="M7 7h14v14H7ZM27 7h14v14H27ZM7 27h14v14H7ZM27 27h14v14H27Z"/>');
const OUT = line('<path d="M20 10H8v30h30V28"/><path d="M27 6h15v15M42 6 22 26"/>', 5), BACK = line('<path d="M20 10H8v30h30V28"/><path d="M22 11v15h15M22 26 42 6"/>', 5);
/** The tabs beside the recipes on the page with gear at the top: what someone can craft right now, and then one kind of thing each. */
/** The menus beside the inventory, their keys and pictures. */
const MENU_KEYS = { board: KEY.patchwork, recipes: KEY.crafting, cooking: KEY.cooking, professions: KEY.professions } as const;
type KeyedId = keyof typeof MENU_KEYS;
/** All tabs of the window. Outfits are its last one and have no key. */
const MENU_IDS = [...Object.keys(MENU_KEYS) as KeyedId[], 'outfits'] as const;
type MenuId = (typeof MENU_IDS)[number];
const CLOAK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3c-5 2-8 6-8 11 0 2 .6 3.6 1.6 5L5 28h22l-4.600-9c1-1.400 1.600-3 1.600-5 0-5-3-9-8-11z" fill="#d9583f" stroke="#4a2c20" stroke-width="2.400" stroke-linejoin="round"/><ellipse cx="16" cy="14.500" rx="4.800" ry="5" fill="#f3d3a4" stroke="#4a2c20" stroke-width="2"/></svg>';
/** The book of all menus, with a patch on its cover because it begins with the Patchwork. */
const AGAIN = OURS && new URLSearchParams(location.search).get('book') === 'new';
const BOOK = () => `<i class="book">${picture('recipe_book', false, true)}${picture('cloth_heart', false, true)}</i>`;
/** The ways to sort without the tabs (menus-on.ts). */
const RECIPE_SORTS = { kind: 'Kind', ready: 'Ready', name: 'Name' } as const, DISH_SORTS = { known: 'Known', ready: 'Ready', effect: 'Effect' } as const;
type RecipeSort = keyof typeof RECIPE_SORTS;
const isRecipeSort = (way: string): way is RecipeSort => Object.hasOwn(RECIPE_SORTS, way);
const RECIPE_TABS: readonly { id: string; name: string; icon: string; shelves: readonly Shelf[] }[] = [
  { id: 'ready', name: 'What you can craft now', icon: TICK, shelves: [] }, { id: 'weapon', name: 'Weapons', icon: ICONS.weapons, shelves: ['weapon'] }, { id: 'worn', name: 'Boots and pendants', icon: line(SLOT_ICONS.boots), shelves: ['worn'] }, { id: 'tool', name: 'Tools', icon: ICONS.tools, shelves: ['tool'] },
  { id: 'place', name: 'Things to place', icon: line('<path d="M6 22 24 7l18 15M11 19v22h26V19"/><path d="M20 41V29h8v12"/>'), shelves: ['place'] }, { id: 'patch', name: 'Patches', icon: line('<path d="M9 9h30v30H9Z"/><path d="M17 17h4M27 17h4M17 31h4M27 31h4M17 24h4M27 24h4"/>'), shelves: ['patch'] }, { id: 'rest', name: 'Other things', icon: ICONS.materials, shelves: ['rest'] },
];
const SPARKS = line('<path d="M24 6c1 11 6 16 17 18-11 2-16 7-17 18-1-11-6-16-17-18C18 22 23 17 24 6Z"/>', 3);
/** Empty pockets, so that the recipes look like a bag. */
const RECIPE_POCKETS = 10;
/** After you arrive, nothing counts as new for this long. How long something takes to fly to its place, and how long that place is lit, in milliseconds. */
const SETTLES_MS = 3000, FLIES_MS = 520;
/** How wide the card beside an open chest has to be at least, in pixels. */
const LEAST_TIP = 220;
/** The sign over someone's first boots. Fingers have a round Dash button instead of a key. */
const DASH_CALL = '<span class="call dash-call"><span>Hold <kbd>Space</kbd> to Dash</span></span>';
/** The sign over someone's first pendant of each kind, until they let its energy go. */
const energyCall = (words: string) => `<span class="call dash-call energy-call"><span>${words}</span></span>`;
const ENERGY_CALLS: Record<Energy, string> = { yellow: energyCall('Press <kbd>Shift</kbd> to Rush'), blue: energyCall('Press <kbd>Shift</kbd>, then right click'), white: energyCall('Press <kbd>Shift</kbd>, then dash through enemies') };
/** The same for fingers, beside the pendant's round button. */
const ENERGY_TAPS: Record<Energy, () => string> = { yellow: () => 'Tap to Rush', blue: () => `Tap this, then the one ${matchMedia('(max-width: 660px)').matches ? 'above' : 'beside it'}`, white: () => 'Tap, then dash through enemies' };
/** How often to look whether the sign over something to put down should show, in milliseconds. It hides in combat. */
const LOOKS_EVERY = 250;
/** How long each sign over the bar shows, once in this browser, in milliseconds. */
const CALL_MS = 4000;
/** How long the tooltip of what you take in hand stays, and in a fight, in milliseconds. */
const TIP_MS = 2800, TIP_IN_FIGHT_MS = 1500;
/** How long the scroll wheel rests before what it stopped at counts for everyone else. */
const RESTS_MS = 150;
/** How far a press moves before it is a drag, in pixels. */
const DRAG = 7;
/** How long a finger rests on a slot of the hotbar until that keeps the slot, in milliseconds. */
const HOLD = 550;
/** The small sewn button on a slot that is kept for one item. */
const PIN = '<svg class="pin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/><circle class="rim" cx="10" cy="10" r="5.200"/><path d="M8 8.500l4 3M12 8.500l-4 3"/></svg>';
/** Milliseconds: how long a chest gets to open before what was in it is said, how long after closing something else, and for how long after a puzzle whatever comes is from it. */
const SAID_AFTER_MS = 1100, SAID_NEXT_MS = 350, FROM_PUZZLE_MS = 1000;
/** What the first fight brings. Its card doesn't wait until that fight has been over for a while, only this long after the last enemy, in milliseconds. */
const WON: RecipeId = 'leather_boots', WON_AFTER_MS = 1000;
/** How long the workbench that someone walked to may take to open with their recipe, in milliseconds. */
const WANTS_MS = 3000;
/** Milliseconds until someone has surely read the big card of recipes. */
const READ_MS = 1500;
/** So many recipes share one big card. */
const CARD_HOLDS = 12;
/** With more rows than this, the rest is only counted. */
const MOST_ROWS = 4;
/** How long a chest says what a button did, in milliseconds. */
const NOTES_MS = 3500;
/** How long Wim's warning stays in an open chest, in milliseconds. */
const WARNS_MS = 12_000;
const HALO = `<svg class="halo" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(16, 98, 80)}" fill="#ffdf86" stroke="#1d1830" stroke-width="2.5" stroke-linejoin="round"/><polygon points="${star(16, 84, 69)}" fill="#fff3c0"/></svg>`;
const GLOW = `<svg class="glow" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#59b3a4"/></svg>`;

/** For the workbench: what was just made flies from there to its place, and can be taken in hand at once. */
export const handOver: { made(item: ItemId, from: DOMRect): void; takeUp(item: ItemId): void; /** The recipes that this person hasn't looked at yet. */ fresh(): RecipeId[]; looked(recipes: RecipeId[]): void; /** Opens the patchwork, for whoever has one. */ openBoard(): void; /** Opens the recipe book at one of its recipes. */ showRecipe(id: RecipeId): void; /** Opens the Cooking page at a dish. */ showDish(id: DishId): void; /** Shows the card of what has a `data-tip`, for a click on it. It stays for as long as the mouse does. */ showCard(on: HTMLElement): void; /** The recipe that someone walked to the workbench for, and until when it is chosen as that opens. */ wants: { recipe: RecipeId; until: number } | null; /** With the small inventory the workbench is the Crafting page: opens it there. False without. */ atBench(id: number): boolean; /** How a craft there went. False if it wasn't one. */ crafted(made: RecipeId | null, count: number): boolean } = { atBench: () => false, crafted: () => false, made() {}, takeUp() {}, fresh: () => [], looked() {}, openBoard() {}, showRecipe() {}, showDish() {}, showCard() {}, wants: null };

/** What you hold that came right out of the inventory, without a slot of the bar. Only this browser counts it as one, after those of the rules (FRESH and WAND). */
const LOOSE = WAND + 1;
/** For so long after a click took something in hand, in milliseconds, and so near to it, in pixels, another one is its second half. It would put the thing down at once. */
const DOUBLE = { ms: 350, near: 12 };

/** How long to wait for the answer to a craft, in milliseconds. */
const ANSWER_MS = 4000;
/** For so long a tap shows where to find what a recipe still needs, in milliseconds. */
const HINTED = 5000;
const hintFor = (item: ItemId) => { const hint = hintOf(item); return hint && `<small class="hint"><em>${ITEMS[item].name}</em>${hint}</small>`; };

export const bag: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!;
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; hud.append(e); return e; };
  const worn = make('worn'), hotbar = make('hotbar'), satchel = make('satchel', 'button') as HTMLButtonElement, tracks = make('tracks'), ways = make('menus'), gathering = document.createElement('div'), pack = make('bag'), split = make('split', 'form') as HTMLFormElement, ghost = make('dragged');
  // The goals go above it: see goals.ts.
  tracks.append(gathering);
  // Without a mouse a tap shows where to find something for a while, and another tap or one elsewhere takes it away.
  let untold = 0;
  const point = (li: Element | null) => { clearTimeout(untold); const was = gathering.querySelector('.told'); was?.classList.remove('told'); if (!li || li === was) return; li.classList.add('told'); untold = window.setTimeout(() => li.classList.remove('told'), HINTED); };
  addEventListener('pointerdown', e => { if (!gathering.contains(e.target as Node)) point(null); });
  // The minus on a recipe you gather for takes it off, without the bag.
  gathering.addEventListener('click', e => { if (hands.touch) point((e.target as Element).closest('li')); const id = (e.target as Element).closest<HTMLElement>('[data-untrack]')?.dataset.untrack; if (isRecipeId(id) && chosen.includes(id)) choose(id); });
  satchel.type = 'button'; satchel.setAttribute('aria-label', 'Open the bag');
  pack.hidden = split.hidden = ghost.hidden = true;
  split.setAttribute('role', 'dialog'); split.setAttribute('aria-label', 'How many to drop');
  split.innerHTML = `<div class="card"><button type="button" class="shut" aria-label="Don’t drop anything">${CROSS}</button><header></header>
    <div class="amount"><button type="button" class="less" aria-label="One less">−</button><input type="range" min="1" aria-label="How many to drop"><button type="button" class="more" aria-label="One more">+</button></div>
    <button class="go"></button></div>`;
  // What lies between the windows and the world: things are dropped there, and a click closes the bag.
  const behind = document.createElement('div'), main = document.createElement('div'), beside = document.createElement('div'), crate = document.createElement('div');
  behind.className = 'behind'; main.className = 'items'; beside.className = 'board'; crate.className = 'chest'; beside.hidden = crate.hidden = true;
  for (const [pane, name] of [[main, 'Your bag'], [beside, 'Your patchwork'], [crate, 'Storage chest']] as const) { pane.setAttribute('role', 'dialog'); pane.setAttribute('aria-label', name); }
  /** Beside an open chest: the place at the right of both windows for what is pointed at, so that no pocket is ever covered. Only with the page of ui/gear-top.ts, and only where there is room. */
  const besideChest = document.createElement('aside');
  besideChest.className = 'telling stands'; besideChest.innerHTML = '<p class="nothing">Point at something to see what it does.</p>'; besideChest.hidden = true;
  pack.append(behind, besideChest, crate, main, beside);
  const itemsPane = new Pane(main, { name: 'items', least: { w: 400, h: 320 }, home: ({ x, y, w, h }) => { const sews = page === 'board', wide = Math.min(w, sews ? 2100 : little() ? 1180 : page === 'items' || (gearTop.on && game.gear) ? 990 : 780), tall = Math.min(h, sews ? 1150 : 780); return { x: x + (w - wide) / 2, y: y + (h - tall) / 2, w: wide, h: tall }; } });
  const boardPane = new Pane(beside, { name: 'board', least: { w: 430, h: 400 }, home: ({ x, y, w, h }) => { const wide = Math.min(w * 0.58, 860); return { x: x + w - wide, y, w: wide, h: Math.min(h, 760) }; } });

  const chestPane = new Pane(crate, { name: 'chest', least: { w: 300, h: 320 }, home: ({ x, y, h }) => ({ x, y, w: 420, h: Math.min(h, 640) }) });

  // The bar takes the place of the tools for chopping and decorating, so those move to the side, in dev mode only.
  const tools = document.getElementById('tools')!, craft = document.createElement('button');
  craft.type = 'button'; craft.textContent = 'Chop and decorate'; craft.setAttribute('aria-expanded', 'false');
  tools.hidden = true; hud.classList.add('has-bar');
  craft.addEventListener('click', () => { tools.hidden = !tools.hidden; craft.setAttribute('aria-expanded', String(!tools.hidden)); craft.blur(); });
  if (DEV) side().append(craft, tools);

  /** The slots of the bar, and only what is in them. */
  let slotted: Slots = NO_SLOTS, bar: Bar = slotted.bar, chosen: readonly RecipeId[] = [], placed: readonly ItemId[] | null = null;
  /** What you just crafted, or found, which has a slot of its own beside the bar. */
  let made: ItemId | null = null, found = false;
  const lay = (next: Slots) => { slotted = next; bar = next.bar; };
  /** What lies in your inventory: all that you have but what you wear. The same object for as long as nothing changes, as in the rules (carried in rules/features/bag.ts). */
  let lain: { bag: Items; worn: Worn; grows: number; is: Readonly<Items> } | null = null;
  const mine = () => { const { bag, worn } = game, grows = stacksGrow(); if (lain?.bag !== bag || lain.worn !== worn || lain.grows !== grows) lain = { bag, worn, grows, is: carriedOf(bag, worn, grows) }; return lain.is; };
  roomLeft.has = item => roomFor(mine(), item, openTo(slotted, item)) > 0;
  const stacksOf = (item: ItemId) => stacksIn(mine(), slotted, item);
  /** Everyone hears what you hold, and its card shows, only once the wheel rests, and not for all that it passes. */
  let turning = false, rests = 0;
  /** The stack in a slot. In the one for what is new, it is the last stack, because the others were there before. */
  const stackIn = (slot: number): Stack | undefined => { const item = inSlot(slot); return !item ? undefined : slot === FRESH ? stacksOf(item).at(-1) : slot === LOOSE ? stacksOf(item).findLast(stack => stack.slot === null) ?? stacksOf(item).at(-1) : stacksOf(item).find(stack => stack.slot === slot); };
  /** What is in a slot, that one included. */
  const inSlot = (slot: number | null): ItemId | null => (slot === null ? null : slot === FRESH ? made : slot === LOOSE ? loose : slot === WAND ? (game.gear && count('builders_wand') ? 'builders_wand' : null) : bar[slot] ?? null);
  /** The slot in hand. */
  let hand: number | null = null, told = '';
  /** What is in LOOSE, and what you held before you took something out of the inventory. That comes back once the other is used up or put away. */
  let loose: ItemId | null = null, back: typeof waits = null;
  /** Whether crafting put it in your hand, so that reaching for it doesn't put it away. */
  let handed = false;
  /** What a weapon took the place of in your hand. It comes back once the weapon is on your back again and the fight is over. */
  /** How many empty slots of the bar are kept for something. */
  const keptEmpty = () => bar.filter((_, i) => waitsFor(slotted, i)).length;
  /** How many new recipes the closed bag shows. Those that come with a new level wait until its pocket is there. */
  let freshShown = 0;
  let waits: { item: ItemId; slot: number; bar: Bar; had: number } | null = null;
  /** Your last swing, and how far the weapon was out in the last picture. */
  let swung: unknown, out = 0;
  /** Tells everyone what you hold. */
  const tell = () => { const item = inSlot(hand), now = item ? `${item} ${hand}` : ''; if (now !== told && !turning) { told = now; app.ask('bag', { hand: item, at: hand }); } app.hold(item); };
  /** Whether the inventory is unfolded above the hotbar, without the window, while the game goes on, and whether that was in a fight. */
  let unfolded = false, bold = false;
  /** The section above the slots that shows all it has. */
  let spread: Section | null = null;
  let wide = false, open = false, page: 'items' | 'board' | 'recipes' | 'cooking' | 'outfits' | 'professions' = 'items', trade: Trade = CRAFT_IDS[0]!, recipesBy: RecipeSort = 'kind', dishesBy: DishSort = 'known', dish: DishId | 'how' | null = null, group: Kind | null = null, shown: RecipeId | null = null, note = '';
  /** Whether the patchwork has a window of its own. */
  let apart = kept.read<boolean>('board-apart') === true;
  /** The bag's own window was closed, while the patchwork beside it stays open. */
  let bagShut = false;
  let search = '', seek = '';
  /** What is searched among the patches at the end of the recipes, and how much room that part keeps meanwhile, so that its field stays where it is. */
  let patchSeek = '', patchRoom = 0;
  /** What the card beside the list is about (ui/gear-top.ts), and whether a click keeps it there. */
  let tellsOn: ItemId | null = null, stays = false;
  /** The same for the recipes: the one that was last pointed at, and the tab beside them. */
  let glimpsed: RecipeId | null = null, recipeTab: string | null = null;
  /** And for the dishes, with what is searched there. */
  let glimpsedDish: DishId | null = null, dishTab: string | null = null, seekDish = '';
  /** The recipes that someone came from, by clicking what each needs. */
  let trail: RecipeId[] = [];
  /** What came into the bag since you last had it open. */
  const unseen = new Set<ItemId>();
  /** What this browser ever had in an inventory. Whatever isn't among it is new, see new-items.ts. */
  const everHad = new Set<ItemId>(kept.read<ItemId[]>('ever-had') ?? []);
  /** Patches that came since you last saw your patchwork, for the mark on its tab. */
  const patchCalls = new PatchCalls(game);
  /** The outfits that someone has seen on their page, so that its tab only counts new ones. */
  const seenOutfits = new Set<string>(kept.read<string[]>('seen-outfits') ?? []);
  const newPatches = new Set<ItemId>(kept.read<ItemId[]>('new-patches') ?? []);
  let settled = 0, before: Readonly<Record<string, number | undefined>> | null = null, beforeMine: Readonly<Items> = {};
  /** Something on its way out of the bar while the bag is closed: to another slot, into the bag or onto the ground. In the open bag carry.ts does that. */
  let drag: { item: ItemId; from: number; stack?: Stack; id: number; x: number; y: number; /** How big its picture is where it comes from, in pixels. */ wide: number; moving: boolean } | null = null;
  /** Whether the new recipes were on screen since the bag opened, and whether it is opening on them right now. */
  let looked = false, arriving = false;
  /** How the items that change, like a pail, looked when this was last drawn. */
  let lookedLike = '';
  /** Whether you just got your needle and haven't opened the bag since. */
  let begins = false;
  /** The board, for whoever has a needle. */
  const boardPage = () => (canSew(game) ? anyBoard() : null);
  /** The stack that someone is moving a part of, how many, and where to. */
  let parting: { item: ItemId; some: number; stack?: Stack; way: 'drop' | 'put' | 'take' } | null = null;
  /** The slot that a stack is split at, with the small inventory. */
  let splitAt: DOMRect | null = null;
  /** What Wim says about the open chest, where the bag's window was before it, and whether raiders could come when it was last drawn. */
  let warning: string | null = null, chestNote: string | null = null;
  /** What was just dropped, and how many there were, until the rules have taken it. */
  let falling: { item: ItemId; had: number } | null = null;
  let touch = hands.touch, swallow = false;
  /** Whether the rows above the hotbar are the only inventory there is (menus-on.ts), and whether they lie below an open chest right now. */
  const small = () => menus.small && game.gear, belowChest = () => small() && open && !!chest();
  /** Where something flies that lies in no slot on the screen. */
  /** Where the patchwork opens: the button with P, or its tab where an open window covers that. */
  const boardSign = () => [...hud.querySelectorAll<HTMLElement>('[data-menus], [data-page=board], [data-menu=board]')].find(e => e.checkVisibility());
  /** The Patchwork's tab at the top of an open window, while people craft in it. */
  const boardTab = () => [...hud.querySelectorAll<HTMLElement>('[role=tab][data-page=board]')].find(e => e.checkVisibility());
  /** What an item flies into that is in no slot on screen. Patches are kept with the patchwork as soon as someone has one, because Tobias found the inventory confusing for them. */
  const homeOf = (item: ItemId): HTMLElement => (small() && isPatch(item) && canSew(game) ? boardTab() ?? boardSign() : undefined) ?? (small() ? hotbar.querySelector<HTMLElement>('.unfold') : null) ?? satchel;

  // ---- new recipes ----
  /** The recipes you have looked at in the bag. null until the rules said which. */
  let old: ReadonlySet<RecipeId> | null = null;
  /** Every recipe that was known when this was last drawn. */
  let known = new Set<RecipeId>();
  /** What still has to be said. page: for the recipe book. mine: you unlocked it, so everything but what a friend's puzzle or find brought. by: who solved the puzzle that it came from, or found it. */
  interface News { recipe?: RecipeId; item?: ItemId; page?: DishId; now?: string; mine: boolean; by?: number }
  let news: News[] = [], sayAt = 0;
  /** The last puzzle that was solved: by whom, whether you were at it too, and until when what comes is from it. */
  let solved: { by: number; mine: boolean; until: number } | null = null;
  let landed: ItemId | null = null;
  const slotOf = (item: ItemId) => (item === made ? hotbar.querySelector('.fresh') : bar.includes(item) ? (hud.classList.contains('bar-in-bag') ? main : hotbar).querySelector(`[data-slot="${bar.indexOf(item)}"]`) : toolOf(item) ? worn.querySelector(`[data-tool="${toolOf(item)}"]`) : null);
  const leaves = new Leaves();
  /** What you unlocked: things, shown big one after the other, and then one big card with all the recipes. bigAt: not before then. */
  const manyOf = new Map<ItemId, number>();
  let gifts: ItemId[] = [], cards: Unlocked[] = [], onCard: Unlocked[] = [], cardSince = 0, bigAt = 0;
  const next = () => { bigAt = performance.now() + SAID_NEXT_MS; draw(); };
  const gift = new Gift(leaves, item => slotOf(item) ?? (item === 'homeward_button' ? document.getElementById('homeward') : item === 'spirit_whistle' ? document.getElementById('steed') : null) ?? homeOf(item), item => { landed = item; if (item === 'homeward_button') HOME.shines(); if (item === 'spirit_whistle') document.getElementById('steed')?.classList.add('landed'); next(); if (item === made && hand === FRESH) peek(); });
  const card = new RecipeCard(leaves, () => (small() ? hud.querySelector<HTMLElement>('[data-menu=recipes], [data-menus]') : null) ?? satchel, () => { satchel.classList.add('landed'); next(); });
  hud.append(gift.element, card.element, leaves.front);
  /** Whether an item's slot still looks empty, because the item is on its way there. In a fight it is there at once. */
  const comes = (item: ItemId) => !open && count(item) === 1 && !inFight() && (gift.item === item || gifts.includes(item) || news.some(n => n.item === item && n.mine && (n.by !== undefined || isUnlock(n))));
  /** What is still to come or to be seen of the big ones. */
  const isBig = () => gifts.length > 0 || cards.length > 0 || gift.item !== null || card.open;
  const comesFrom = () => (solved && performance.now() < solved.until ? { by: solved.by, mine: solved.mine } : null);
  const hear = (what: { recipe: RecipeId } | { item: ItemId; now?: string }, after: number) => { news.push({ mine: true, ...what, ...comesFrom() }); sayAt = performance.now() + after; };
  moments.got = (item, now) => {
    const same = news.find(n => n.item === item);
    if (same) same.now = now; else hear({ item, now }, SAID_AFTER_MS);
  };
  moments.page = (page, by) => { news.push({ page, mine: by === undefined || by === game.you, by }); sayAt = performance.now() + SAID_AFTER_MS; };
  /** Whether you were still on the first trail when this looked last, and whether the book has yet to show all that its end brought. `&book=new` shows that again. */
  let onTrail = AGAIN, fills = false, trailAt = 0;
  /** The first trail ends when you beat the Seamantis. Then the crafting book gets a place for everything there is to learn, which unlearned.ts held back. */
  const finished = () => {
    const now = isOnOwn(game);
    if (onTrail && !now && game.intro && game.recipes.size) { fills = true; cards.push({ book: picture('workbench', false, true) }); showing.waits = true; }
    onTrail = now;
  };
  /** Its places come in one after the other, the first time you see them. */
  const fillIn = () => {
    const places = fills && open && page === 'recipes' ? [...main.querySelectorAll<HTMLElement>('.pocket.unknown')] : [];
    if (!places.length) return;
    fills = false;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) places.forEach((place, i) => place.animate([{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.08, offset: 0.7 }, { opacity: 1, scale: 1 }], { duration: 380, delay: 250 + Math.min(i, 60) * 45, fill: 'backwards', easing: 'ease-out' }));
  };
  moments.recipe = recipe => { cards.push({ recipe }); showing.waits = true; };
  // `showing` at once, so that Wim doesn't talk before the next picture.
  moments.gift = given => { cards.push(given); showing.waits = true; };
  /** The first of something to wear, the needle, and what wakes a boss are unlocked like a recipe. Anything else you are given stays small. */
  const isUnlock = (n: News) => n.item !== undefined && (n.now !== undefined || n.item === 'needle' || itemInfo(n.item).wear !== undefined || WHAT_NOW[n.item]?.startsWith('Wakes') === true);
  /** Its slot already has a sign that says what to do with it, and the line above the bar that it came. A card would be the third to say so. */
  const isCalled = (n: News) => small() && n.item !== undefined && !open && bar[calling()] === n.item;
  /** A rare find has a large line of its own above the bar (features/gathering.ts), so a card beside it that has nothing to add would only say it twice. */
  const isFind = (n: News) => game.gear && n.item !== undefined && rankOf(n.item) !== null && !WHAT_NOW[n.item];
  /** The same for what things are made of: its line above the bar says that it came, and what for. */
  const isPlain = (n: News) => game.gear && n.item !== undefined && n.now === undefined && itemInfo(n.item).group === 'materials' && !WHAT_NOW[n.item];
  /** Whatever you unlock comes up big, wherever it came from. Recipes and pages that friends unlocked are only one quiet line, which stays out of the way. Anything else you were given is a small moment. */
  function sayAll() {
    // The page for the three paths (ladders.ts) says by itself what came, and a card on top of its cards would be in the way.
    if (TEST !== null && query.has('ladders')) { news.length = 0; return; }
    const all = news.splice(0).filter(n => !(n.mine && shownByPick(n.recipe ? RECIPES[n.recipe].makes : n.item))), others = all.filter(n => !n.mine), small: News[] = [];
    const itemOf = (n: News): ItemId => n.item ?? n.page ?? RECIPES[n.recipe!].makes;
    const given = new Set(all.flatMap(n => (n.mine && n.item) || []));
    // Somebody who was just given the thing itself, as with the canoe, doesn't need a large card for its recipe too.
    for (const n of all) if (n.mine && !(n.recipe && given.has(RECIPES[n.recipe].makes))) { if (n.recipe) cards.push({ recipe: n.recipe }); else if (n.page) cards.push({ page: n.page }); else if (n.by !== undefined || isUnlock(n)) gifts.push(n.item!); else if (isCalled(n) || isFind(n) || isPlain(n)) landed = n.item!; else small.push(n); }
    const tell = (some: News[], title: string, text?: string, begins?: () => void) => {
      const rows = [...some.filter(n => n.item), ...some.filter(n => !n.item)], more = rows.length - MOST_ROWS;
      moments.tell({
        title, begins,
        rows: rows.slice(0, more > 0 ? MOST_ROWS - 1 : MOST_ROWS).map(n => ({ picture: n.page ? picture(n.page, false, true) : picture(itemOf(n)), name: ITEMS[itemOf(n)].name, text: n.item ? n.now ?? WHAT_NOW[n.item] : text })),
        after: more > 0 ? `and ${more + 1} more` : undefined,
      });
    };
    if (small.length) tell(small, 'You got', undefined, () => {
      landed = small[0]!.item ?? null; draw();
      if (landed !== null && landed === made && hand === FRESH) peek();
    });
    const nameOf = (by: number) => game.people.get(by)?.name ?? 'Someone', solvedFor = others.filter(n => n.item), theirs = others.filter(n => !n.item);
    if (solvedFor.length) {
      const who = [...new Set(solvedFor.flatMap(n => n.by ?? []))];
      tell(solvedFor, who.length > 1 ? 'Friends solved puzzles for everyone!' : `${nameOf(who[0]!)} solved a puzzle for everyone!`, 'New recipe');
    }
    if (theirs.length) {
      const who = [...new Set(theirs.map(n => n.by!))], names = theirs.map(n => ITEMS[itemOf(n)].name);
      moments.tell({ quiet: true, title: `${who.length > 1 ? 'Friends' : nameOf(who[0]!)} unlocked ${names.length > 2 ? `${names.length} recipes` : names.join(' and ')}`, rows: theirs.map(n => ({ picture: picture(itemOf(n), false, n.page !== undefined), name: ITEMS[itemOf(n)].name })) });
    }
  }
  /** Whether what waits or shows is what you just won in a fight, and nothing else big comes before it. */
  const isWon = () => gifts.length === 0 && gift.item === null && (news.some(n => n.recipe === WON) || [...cards, ...(card.open ? onCard : [])].some(c => 'recipe' in c && c.recipe === WON));
  /** Whether the card of a dish that was just made is on the screen. A first dish brings recipes at the same moment, and their card lay on top of it. */
  const dishShows = () => ['cooked', 'chopped'].some(id => { const e = document.getElementById(id); return e?.hidden === false && e.getClientRects().length > 0; });
  /** The big ones wait for the end of a fight too, or until a tree or rock is done, and go when one begins. A card that nobody had time to read comes again after it. */
  function frameBig(now: number, covered: boolean) {
    if (!isBig()) return;
    if (covered || moments.inTheWay(game, now, isWon())) {
      bigAt = Math.max(bigAt, now + SAID_NEXT_MS);
      if (gift.item !== null) { gifts.unshift(gift.item); gift.hide(); draw(); }
      if (card.open) { if (now - cardSince < READ_MS) cards.unshift(...onCard); card.hide(); }
    } else if (!card.open && gift.item === null && now >= bigAt) {
      if (gifts.length) { const item = gifts.shift()!; gift.show(item, manyOf.get(item)); }
      else { const alone = cards.findIndex(isAlone); onCard = cards.splice(0, !game.gear || alone === 0 ? 1 : alone > 0 ? Math.min(alone, CARD_HOLDS) : CARD_HOLDS); cardSince = now; card.show(onCard); }
    }
  }
  // It watches everything with a `data-tip` on the whole screen, not only the bag.
  showKinds(game.gear);
  statsFor(() => game);
  const tip = game.gear ? new Tip(hud) : null;
  const wornDeed = (slot: WearSlot) => {
    const back = backIn(game, slot);
    return heldIn(game.worn, slot) ? { text: 'Take off', key: 'Right click', run: () => { takeOff(slot); } } : back && { text: `Put the ${ITEMS[back].name} back on`, key: 'Right click', run: () => putBack(slot) };
  };
  if (tip) tip.deedOf = ({ dataset: { slot, tool, wear } }) => (wear ? wornDeed(wear as WearSlot) : tool === 'wand' && count('builders_wand') ? { text: 'Start building', key: 'B', run: build }
    : Number(slot) === LOOSE ? { text: 'Put it back', key: 'Z', run: letGoOf } : slot && hotbar.childElementCount ? { text: Number(slot) === FRESH ? 'Put in your bag' : 'Remove from hotbar', key: 'Z', run: () => remove(Number(slot)) } : null);
  if (tip) tip.quiet = on => on.closest('.gear-top .pockets') !== null;
  onExplain(() => { if (open && (shown || onTop())) draw(); });
  onWhole(() => { if (open && onTop()) draw(); });
  /** Shows for a moment what you just took in hand, only the very first time you do, also after the page was loaded again. */
  const peeked = new Set<ItemId>(kept.read<ItemId[]>('peeked') ?? []);
  const peek = () => { const item = inSlot(hand); if (!item || turning || peeked.has(item)) return; if (!open && hand !== null && !busy()) { peeked.add(item); kept.write('peeked', [...peeked]); tip?.peek(hotbar.querySelector(`[data-slot="${hand}"]`), inFight() ? TIP_IN_FIGHT_MS : TIP_MS); } };
  const fresh = () => (old ? [...game.recipes].filter(id => !old!.has(id)) : []);
  /** By its id, because this is asked in every picture and looking through the page for it takes long. */
  const isShown = (id: string) => document.getElementById(id)?.hidden === false;
  /** Whether something else fills the screen. */
  const busy = () => open || document.body.matches('.at-garden:not(.between-stones), .reading, .picking-home') || isShown('bench') || isShown('reward');
  /** What you looked at in the bag or at the workbench since you came. Its card still comes once that is closed. */
  const lookedAtNow = new Set<RecipeId>();
  const markOld = (recipes: RecipeId[]) => { for (const id of recipes) lookedAtNow.add(id); old = new Set([...(old ?? []), ...recipes]); app.ask('bag', { old: recipes }); };
  handOver.fresh = () => fresh().filter(id => !byHand(game.gear, id));
  handOver.looked = recipes => { if (recipes.length) { markOld(recipes); draw(); } };
  if (DEV) {
    const again = document.createElement('button');
    let turn = 0;
    again.type = 'button'; again.textContent = 'Unlock a recipe';
    // One you know already is only shown as new again, in this browser.
    again.addEventListener('click', () => {
      const all = recipesOf(game.gear), id = all[turn++ % all.length]!;
      again.blur();
      if (news.length || isBig() || !moments.empty) return;
      if (!game.recipes.has(id)) { app.ask('testing', { learn: id }); return; }
      old = new Set([...(old ?? [])].filter(other => other !== id));
      hear({ recipe: id }, 0); draw();
    });
    side().append(again);
  }

  // ---- drawing ----
  const drawn = new Map<HTMLElement, string>();
  /** The button that crafts, while it is held down. If its card was drawn again meanwhile, browsers forget the click. */
  let craftHeld: { button: HTMLElement; pointer: number; redrawn: boolean } | null = null, clickedFor = false;
  let drawnPage = '';
  /** How far the window was scrolled when it was closed, while it opens again. Asking the page itself would lay out all that was in it, only to replace it. */
  let wasAt: { pockets: number; tells: number } | null = null, closedAt = { pockets: 0, tells: 0 };
  const scrolled = (where: HTMLElement) => ({ pockets: where.querySelector('.pockets, .craft')?.scrollTop ?? 0, tells: where.querySelector('.tells')?.scrollTop ?? 0 });
  /** Replaces what is inside, if it changed, and keeps the keyboard where it was. */
  const put = (where: HTMLElement, html: string) => {
    if (drawn.get(where) === html) return;
    drawn.set(where, html);
    const at = where.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.at : undefined;
    // Another page begins at its top.
    const was = where === itemsPane.body && wasAt ? wasAt : scrolled(where), scroll = where === itemsPane.body && drawnPage !== page ? 0 : was.pockets, of = where.querySelector<HTMLElement>('[data-of]')?.dataset.of, read = was.tells;
    // The patchwork has more than a thousand pieces. Taken out first, they aren't styled once more only to go.
    const board = boardPage()?.element;
    if (board && where.contains(board)) board.remove();
    // The button that crafts stays the same one, so that a press or its movement goes on while its card is drawn again.
    const crafts = where === itemsPane.body ? where.querySelector<HTMLElement>('[data-craftnow]') : null;
    where.innerHTML = html;
    if (crafts) { 
      const now = where.querySelector<HTMLElement>('[data-craftnow]');
      if (now && now.dataset.craftnow === crafts.dataset.craftnow) {
        for (const name of ['disabled', 'aria-label']) { const is = now.getAttribute(name); if (is === null) crafts.removeAttribute(name); else crafts.setAttribute(name, is); }
        crafts.replaceChildren(...now.childNodes); now.replaceWith(crafts);
        if (craftHeld) craftHeld.redrawn = true;
      }
    }
    const again = at ? where.querySelector<HTMLElement>(`[data-at="${at}"]`) : null;
    again?.focus({ preventScroll: true });
    if (again instanceof HTMLInputElement) again.setSelectionRange(again.value.length, again.value.length);
    const pockets = where.querySelector('.pockets, .craft');
    // New ones begin at the top by themselves, and setting that would lay out the page as well.
    if (pockets && scroll) pockets.scrollTop = scroll;
    if (where === itemsPane.body) drawnPage = page;
    // The same recipe stays where you were reading, and another one begins at the top.
    const tells = where.querySelector('.tells');
    if (tells && read && of === where.querySelector<HTMLElement>('[data-of]')?.dataset.of) tells.scrollTop = read;
  };
  const count = (item: ItemId) => game.bag[item] ?? 0;
  /** What of all that lies in one slot is next, and is seen there: a plain dish before a boosted one. */
  /** The storage chest that is open, and what it has. */
  const chest = () => (chestWindow.on === null ? undefined : game.land.things.get(chestWindow.on));
  const inChest = (item: ItemId) => { const at = chest(); return at ? contents(at)[item] ?? 0 : 0; };
  const shelf = (item: ItemId, nth: number) => { const at = chest(); return at ? shelvesOf(contents(at), byName, mine()).find(s => s.item === item && s.nth === nth)?.count ?? 0 : 0; };
  /** Which small slot a tool has, in worlds with gear. */
  function toolOf(item: ItemId) { return game.gear ? toolSlotOf(item) : undefined; }
  /** The slot of something for the ground that you never put there yet, with a sign over it until you take it in hand. Not in a fight, not while there is nowhere to put it, and for seeds only until you planted any. */
  const callOf = (item: ItemId) => (isSeed(item) ? 'seed' : item);
  const calling = () => { if (open || hand !== null || waits || !placed || inFight() || inCave(game) || inCanoe()) return -1; const i = [...bar, made].findIndex(item => item && !called.has(callOf(item)) && itemInfo(item).use && count(item) && !comes(item) && !placed!.includes(item) && !(isSeed(item) && placed!.some(isSeed)) && hasPlaceFor(game, item)); return i < 0 && inSlot(WAND) && count('branch') && !placed.includes('builders_wand') && !called.has('builders_wand') ? WAND : i; };
  /** The signs that this person has seen, all seeds as one, and how long the others have shown so far. */
  const called = new Set(kept.read<string[]>('called') ?? []), callSeen = new Map<string, number>();
  onForget(() => { for (const had of [everHad, newPatches, peeked, called, callSeen]) had.clear(); });
  const inFight = () => fightOf(game).inCombat;
  /** On the river nobody can do what a sign asks for. */
  const inCanoe = () => document.body.classList.contains('in-canoe');
  /** How many there are. One that shows something else about itself, such as its water, only says so from two up. */
  const many = (item: ItemId, n: number) => `${overlay(item)}${overlay(item) && n < 2 ? '' : `<b class="count">${n}</b>`}`;
  const dash = dashOf(game);
  let calls = -1, lookedAt = 0, dashCalls = false;
  /** Over the boots until you dash for the first time. One sign at a time beside the bar, so it waits for the wand's. */
  const dashCalling = () => !TANK.on && !NEW.on && !open && !inCanoe() && calls !== WAND && dash.calls && !called.has('dash');
  /** Over the pendant, after the dash and the wand. */
  let energyCalls: Energy | null = null;
  const energyCalling = () => { const energy = !TANK.on && !NEW.on && !open && !inCanoe() && calls === -1 && !dashCalling() ? spiritOf(game).calls : null; return energy && !called.has(energy) ? energy : null; };
  /** Counts how long the sign that shows now was really in sight. After that it never comes back. */
  function countCall(ms: number) {
    if (busy() || gift.item !== null || card.open || document.body.classList.contains('picking') || document.body.classList.contains('boss-rises') || document.getElementById('loading')) return;
    const item = calls === -1 || (dashCalls && calls !== WAND) ? null : inSlot(calls), all = [item && callOf(item), dashCalls && 'dash', energyCalls].filter(name => typeof name === 'string');
    for (const name of all) {
      const seen = (callSeen.get(name) ?? 0) + Math.min(ms, 100);
      callSeen.set(name, seen);
      if (seen < CALL_MS || called.has(name)) continue;
      called.add(name); kept.write('called', [...called]); lookedAt = 0;
    }
  }
  const call = (item: ItemId, i: number) => `<span class="call" style="--at: ${i === FRESH ? 88 : 8 + (i + (small() ? 4 : 0)) * 10.5}%"><kbd>${(i + 1) % 10}</kbd>${itemInfo(item).use} your ${ITEMS[item].name.toLowerCase()}${item === 'heirloom_seed' ? ' beside a plant' : item === 'starlit_fruit' ? ' on a growing plant' : goesOver(item) ? ' on a planter' : needsPlanter(item, game.gear) ? ' in a planter' : ''}!</span>`;
  const slots = (below = false) => { calls = calling(); return `<div class="strap">${below && small() ? '<i class="for-gear"><b></b><u></u></i>' : ''}${bar.map((kept, i) => {
    const n = stackIn(i)?.count ?? 0, item = kept && n && !comes(kept) ? kept : null, keeps = slotted.keeps?.[i] ?? null, is = [keeps && 'keeps', keeps && !item && 'waits', !open && hand === i && 'on', item && landed === item && 'landed', calls === i && 'calls'].filter(Boolean).join(' ');
    return `<button type="button" class="slot ${is}" data-at="slot-${i}" data-slot="${i}"${unfolded || belowChest() ? newMark(item) : ''}${rareMark(item)} ${item ?? keeps ? `data-tip="${item ?? keeps}"` : ''} aria-label="${i + 1}: ${item ? `${ITEMS[item].name}, ${n}` : 'empty'}${keeps ? `, kept for ${ITEMS[keeps].name}` : ''}" ${open ? '' : `aria-pressed="${hand === i}"`}><kbd>${i + 1}</kbd>${item ? `${picture(item)}${threadLevel(item) ? many(item, n) : `<b class="count">${n}</b>`}` : keeps ? picture(keeps) : ''}${keeps ? PIN : ''}${item && calls === i ? call(item, i) : ''}</button>`;
  }).join('')}</div>`; };
  /** The slot for what is new. It is only there while it holds something, and empty for as long as that is still flying in. */
  const freshSlot = () => {
    if (hand === LOOSE && loose && !open) return `<button type="button" class="slot fresh has on" data-at="slot-${LOOSE}" data-slot="${LOOSE}"${rareMark(loose)} data-tip="${loose}" aria-label="In your hand: ${ITEMS[loose].name}, ${stackIn(LOOSE)?.count ?? 0}. Press to put it back" aria-pressed="true">${itemInfo(loose).use ? '<kbd>Q</kbd>' : ''}${picture(loose)}${threadLevel(loose) ? many(loose, stackIn(LOOSE)?.count ?? 0) : `<b class="count">${stackIn(LOOSE)?.count ?? 0}</b>`}<em>In hand</em></button>`;
    if (!made) return '';
    const item = !comes(made) ? made : null, n = stackIn(FRESH)?.count ?? 0, calls = calling() === FRESH, is = [item ? 'has' : 'bare', !open && hand === FRESH && 'on', item && landed === item && 'landed', calls && 'calls'].filter(Boolean).join(' ');
    return `<button type="button" class="slot fresh ${is}" data-at="slot-${FRESH}" data-slot="${FRESH}"${rareMark(item)} ${item ? `data-tip="${item}"` : ''} aria-label="0, just ${found ? 'found' : 'crafted'}: ${item ? `${ITEMS[item].name}, ${n}` : 'nothing'}"><kbd>0</kbd>${item ? `${picture(item)}${threadLevel(item) ? many(item, n) : `<b class="count">${n}</b>`}` : SPARKS}<em>${item && !found ? 'Just made' : 'New'}</em>${item && calls ? call(item, FRESH) : ''}</button>`;
  };
  /** A row that Ondalo's backpack adds comes in for a moment. */
  let rowsWere = 0, grewFrom = 999, grewAt = 0, askedAt = 0;
  const isTest = TEST === 'gear-on-top';
  /** With this few slots left, the closed tab shows the number too. */
  const NEARLY = 3;
  /** The small button above the hotbar, and the rest of the inventory while it is unfolded: the same slots in the same order as in the bag, and the seeds in one small row. */
  const unfolds = () => {
    if (!game.gear || (open && !small())) return '';
    const shows = unfolded || belowChest(), used = inUse(mine(), bar, keptEmpty()), all = slotsIn(game.bag, bar), special = !shows ? bestRank(unseen) : null, only = small(), nearly = all - used <= NEARLY;
    const button = `<button type="button" class="unfold" data-at="unfold" aria-expanded="${shows}" aria-label="${shows ? 'Close your inventory' : 'Open your inventory'}">${only ? '' : ARROW(shows)}${only || shows || nearly ? `<span class="says-full">Inventory${shows || nearly ? ` <b class="${used >= all ? 'full' : nearly ? 'low' : ''}">${used}/${all}</b>` : ''}<em class="is-now">full</em></span>` : ''}<kbd>I</kbd>${special ? `<i class="waits" data-rank="${special}">${gem(special)}</i>` : ''}</button>`;
    const head = only && menus.onEdge ? `<div class="heads">${button}${menuButton()}</div>` : button;
    if (!shows) return head;
    const cells = carry.inBag();
    if (cells.length !== rowsWere) { grewFrom = rowsWere && cells.length > rowsWere ? rowsWere : 999; rowsWere = cells.length; grewAt = performance.now(); }
    const grows = (i: number) => (i >= grewFrom && performance.now() - grewAt < 1200 ? 'grows' : '');
    const stays = (item: ItemId) => (belowChest() && !canStore(item) ? 'stays' : '');
    const slot = (item: ItemId, n: number, i: number, nth: number) => `<button type="button" class="slot ${stays(item)} ${grows(i)}"${newMark(item)} data-at="cell-${i}" data-cell="${i}" data-item="${item}" data-nth="${nth}"${rareMark(item)} data-tip="${item}" aria-label="${ITEMS[item].name}, ${n}">${picture(item)}${slotFor(item) ? overlay(item) : threadLevel(item) ? many(item, n) : `<b class="count">${n}</b>`}</button>`;
    // What takes no slot lies in one small row above: seeds first, then what is always with you.
    const loose = carry.unpocketed(), shown = new Set<ItemId>([...wornNow(), ...TOOL_SLOTS.flatMap(slot => bestTool(game.bag, slot) ?? [])]), seeds = loose.filter(item => tabOf(item) === 'seeds'), others = only ? loose.filter(item => tabOf(item) !== 'seeds' && !shown.has(item)) : [];
    const little = (item: ItemId) => `<button type="button" class="seed ${stays(item)}"${newMark(item)} data-at="item-${item}" data-item="${item}" data-tip="${item}" aria-label="${ITEMS[item].name}, ${carry.spare(item)}">${picture(item)}${carry.spare(item) > 1 || tabOf(item) === 'seeds' ? `<b class="count">${carry.spare(item)}</b>` : ''}</button>`;
    const deeds = only ? `<span class="deeds"><small title="Sort">Sort</small>${Object.entries(SORTS).map(([way, [name]]) => `<button type="button" data-at="sort-${way}" data-tidy="bag" data-way="${way}">${name}</button>`).join('')}${open ? '' : `<button type="button" class="clad" data-at="to-outfits" data-outfits title="Change your outfit">${CLOAK}<span>Outfit</span></button>`}</span>` : '';
    const asked = askedItems(game);
    /** One section: its icon, and the three that matter most, or all of them once you click the icon. */
    const part = (id: Section, name: string, icon: string, all: readonly ItemId[]) => {
      if (!all.length) return '';
      const best = topThree(all, asked, carry.spare), more = all.length - best.length, on = more > 0 && spread === id;
      const sign = more ? `<button type="button" class="all" data-at="all-${id}" data-section="${id}" aria-expanded="${on}" aria-label="${name}: ${on ? 'show fewer' : `show all ${all.length}`}" title="${name}">${icon}${on ? '' : `<b>+${more}</b>`}</button>` : `<i title="${name}">${icon}</i>`;
      return `<div class="seed-row ${on ? 'wide' : ''}" role="group" aria-label="${name}">${sign}${(on ? all : best).map(little).join('')}</div>`;
    };
    const parts = part('seeds', 'Seed bag', ICONS.seeds, seeds) + part('story', 'Quest items', STORY_ICON, others), row = parts && `<div class="seed-rows">${parts}</div>`;
    return `${head}<div class="unfolded" role="group" aria-label="Inventory">${row || deeds ? `<div class="top-row ${parts && spread ? 'spreads' : ''} ${seeds.length && others.length ? 'both' : ''}">${row || '<i></i>'}${deeds}</div>` : ''}<div class="rows">${cells.map((c, i) => (c ? slot(c.item, c.count, i, c.nth) : `<div class="slot ${grows(i)}" data-cell="${i}"></div>`)).join('')}</div>${belowChest() ? '' : `<button type="button" class="folds" data-at="folds" aria-label="Close your inventory" title="Close your inventory">${CROSS}</button>`}</div>`;
  };
  /** The other menus, with their keys, each in the place that the arrangement gives it. */
  const ARROW = (down: boolean) => `<svg viewBox="0 0 24 14" aria-hidden="true"><path d="${down ? 'm4 3 8 8 8-8' : 'm4 11 8-8 8 8'}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const nameOf = (id: MenuId) => ({ board: 'Patchwork', recipes: 'Crafting', cooking: 'Cooking', professions: 'Professions', outfits: 'Outfits' })[id];
  const waitsIn = (id: MenuId) => (id === 'board' ? (canSew(game) ? newPatches.size : 0) : id === 'recipes' ? fresh().length : id === 'professions' ? tradesWait() : id === 'outfits' ? game.outfits.filter(o => !seenOutfits.has(o)).length : 0);
  const has = (id: MenuId) => (id === 'board' ? boardPage() !== null : id === 'cooking' ? cookbook.has : id === 'professions' ? shownTrades(game.bag).length > 0 : id === 'outfits' ? game.outfits.length > 0 : true);
  const onPage = (id: MenuId) => open && !chest() && page === id;
  const allMenus = () => MENU_IDS.filter(has);
  /** The one button for all of them. */
  const menuButton = () => { const all = allMenus(), n = all.reduce((sum, id) => sum + waitsIn(id), 0), on = open && !chest(), names = all.map(nameOf).join(', '); return `<button type="button" class="menu" data-at="menus" data-menus aria-pressed="${on}" aria-label="${names}${n ? `, ${n} new` : ''}" title="${names}">${BOOK()}<span>Menus</span><kbd>P</kbd>${n ? sign(n) : ''}</button>`; };
  const openTrade = (to: Trade) => { trade = to; if (to !== BUILDING) trades.fresh.delete(to); };
  /** Opens one of the menus, or closes it if it is the one that is open. */
  function openMenu(id: MenuId) {
    if (id === 'board' && !has(id)) id = 'recipes';
    if (onPage(id)) { show(false); return; }
    if (!has(id) || busy() && !open) return;
    leaveBench();
    if (chest()) show(false);
    carry.let(); shown = dish = null; trail = []; note = '';
    if (id === 'professions') openTrade(firstTrade(game.bag));
    // The page comes first, so that the bag doesn't draw the one it showed last before this one.
    page = id; if (open) draw(); else show(true, true);
  }
  /** The button for all menus: opens them at the first, or closes them. */
  const allOfThem = () => { if (open && !chest()) show(false); else openMenu('board'); };
  /** The outfits, from the small picture of you in the inventory. */
  function openOutfits() { page = 'outfits'; if (open) { seen = clad(); seenFor = 0; draw(); } else show(true, true); }
  /** Whether something is after you, or you fought a moment ago. */
  const fights = () => inFight() || fightOf(game).hunted(game.you, game.position.x, game.position.z);
  function unfold(value: boolean) {
    if (unfolded === value || (value && (open || busy() || !game.gear))) return;
    unfolded = value; bold = fights(); spread = null; if (!value) unseen.clear();
    swaps.close(); drop(); carry.let(); tip?.hide();
    hud.classList.toggle('unfolds', value);
    draw();
    // Only as it opens, and not each time that something in it is drawn again.
    if (value && !matchMedia('(prefers-reduced-motion: reduce)').matches) hotbar.querySelector('.unfolded')?.animate([{ clipPath: 'inset(100% 0 0 0)', translate: '0 1.2rem' }, { clipPath: 'inset(-1rem)', translate: '0 0' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  /** The workbench that the Crafting page was opened at, how many to craft, until when to wait for the answer, and what was just made and goes on the ground. */
  let stopped = false, benchAt: number | null = null, times = 1, crafting = 0, toPlace: ItemId | null = null;
  /** The recipe that was just crafted and is still open. Its row for how many stays, also once there is enough for only one more. */
  let crafted: RecipeId | null = null;
  /** The chests that this workbench can use, and all there is to craft from. */
  const chestsHere = () => { const at = benchAt === null ? undefined : game.land.things.get(benchAt); return at ? chestsBy(game.land, at) : []; };
  const stock = (): Readonly<Items> => (benchAt === null ? game.bag : stockOf(game.bag, chestsHere()));
  /** A patch or silk, which is crafted right here instead of at a workbench. */
  const sews = (id: RecipeId) => benchAt === null && sewnAnywhere(game.gear, id, canSew(game));
  /** Whether the recipe book itself crafts it, at a workbench or as a patch. */
  const craftsHere = (id: RecipeId) => (benchAt !== null || sews(id) || besideBench(id)) && !byHand(game.gear, id);
  /** You stand at a workbench with all it takes in your bag, so there is no need to open that first. */
  const besideBench = (id: RecipeId) => benchAt === null && bench.way?.steps.length === 0 && canMake(id);
  const canMake = (id: RecipeId) => { const all = byHand(game.gear, id) ? game.bag : stock(); return hasTool(game.bag, id) && holds(all, RECIPES[id].needs); };
  /** With `where`, what is still missing says where to get it. With `hints`, that comes up at the side when you point at it or tap it. */
  const needs = (id: RecipeId, where = false, hints = false, many = 1) => listItems(RECIPES[id].needs).map(([item, wanted]) => {
    const here = where && craftsHere(id), all = here ? stock() : game.bag, much = here ? wanted * many : wanted, has = here ? all[item] ?? 0 : count(item), mine = game.bag[item] ?? 0;
    const enough = has >= much, own = where ? recipeOf(item, game.recipes) : null, chested = here && mine < much ? Math.min(much, has) - mine : 0;
    if (own) return madeRow(own, much, all, TICK, here && !enough && craftsHere(own) && !(sews(own) && inFight()), chested);
    return `<li class="${enough ? 'enough' : ''}">${picture(item)}<span>${ITEMS[item].name}${chested > 0 ? `<small class="chested">${chested} from chest</small>` : where && !enough ? `<small>${placesOf(item) || shortOf(item)}</small>` : ''}</span><b>${spelled(has)}/${spelled(much)}</b><i>${enough ? TICK : ''}</i>${hints ? hintFor(item) : ''}</li>`;
  }).join('') + toolRow(id, game.bag, TICK);
  const empty = (have: number, all: number) => '<div class="pocket none"></div>'.repeat(Math.max(0, all - have));

  const tabOf = (item: ItemId): Kind => (game.gear && isSeed(item) ? 'seeds' : itemInfo(item).group);
  const tabs = () => KIND_ORDER.filter(id => id !== 'seeds' || game.gear).map(id => ({ id, name: KINDS_OF[id], icon: ICONS[id] }));
  /** Patches are only on the Patchwork page, because Tobias asked for that. Until people have their Needle there is none, so they are in the bag. */
  const onBoard = (item: ItemId) => canSew(game) && isPatch(item);
  /** The order of the kinds, and of what is worn or sewn within them, and then the name. */
  const byName = (a: ItemId, b: ItemId) => ITEMS[a].name.localeCompare(ITEMS[b].name);
  const WORN = ['weapon', 'offhand', 'boots', 'pendant'], within = (item: ItemId) => (isPatch(item) ? PATCH_ORDER.indexOf(kindOf(item)) : WORN.indexOf(slotFor(item) ?? 'weapon'));
  const byKind = (a: ItemId, b: ItemId) => KIND_ORDER.indexOf(tabOf(a)) - KIND_ORDER.indexOf(tabOf(b)) || within(a) - within(b) || byName(a, b);
  /** The ways to sort on the page with gear at the top. Each only puts things in order once, and then they stay where they are. */
  const SORTS = { type: ['Type', byKind], rarity: ['Rarity', (a: ItemId, b: ItemId) => rarest(b) - rarest(a) || byKind(a, b)], amount: ['Amount', (a: ItemId, b: ItemId) => (game.bag[b] ?? 0) - (game.bag[a] ?? 0) || byKind(a, b)] } as const;
  const rarest = (item: ItemId) => { const rank = rankOf(item); return rank ? 1 + RANKS.indexOf(rank) : 0; };
  let sortedBy: keyof typeof SORTS = 'type';
  const isSort = (way: string | undefined): way is keyof typeof SORTS => way !== undefined && way in SORTS;
  /** Weapons, then what goes in the other hand, boots and pendants. */
  const bySlot = (a: ItemId, b: ItemId) => WORN.indexOf(slotFor(a) ?? '') - WORN.indexOf(slotFor(b) ?? '') || byName(a, b);
  /** Whether the tab beside the pockets is about this item, or none is chosen. These come first, and the others turn gray. */
  const wanted = (item: ItemId) => group === null || tabOf(item) === group;
  /** Whether this item is what someone searches for. */
  const listed = (item: ItemId) => ITEMS[item].name.toLowerCase().includes(search.trim().toLowerCase());
  /** The tabs beside the pockets, which show one kind first and turn the others gray. */
  const kinds = (all: readonly ItemId[]) => `<nav aria-label="Show one kind">${[{ id: 'all', name: 'Everything', icon: ALL }, ...tabs()].map(({ id, name, icon }) => {
    const n = id === 'all' ? all.length : all.filter(item => tabOf(item) === id).length;
    return `<button type="button" class="${n || id === 'all' ? '' : 'nothing'}" data-at="group-${id}" data-group="${id}" aria-label="${name}: ${n}" title="${name}" aria-pressed="${id === (group ?? 'all')}">${icon}${n && id !== 'all' ? `<b>${n}</b>` : ''}</button>`;
  }).join('')}</nav>`;
  /** Each thing lies in one place: the pockets, always all of them, and below them what needs none. What is in the bar or worn is only there. */
  function items(now: typeof carry) {
    const at = chest(), top = gearTop.on && game.gear; if (top) group = null;
    const on = top ? wornNow() : [], cells = now.inBag(), used = inUse(mine(), bar, keptEmpty()), room = slotsIn(game.bag, bar), rest = now.unpocketed().filter(item => !on.includes(item)), seeds = rest.filter(item => tabOf(item) === 'seeds'), gear = rest.filter(item => canPutDown(item) && !seeds.includes(item)), own = rest.filter(item => !canPutDown(item));
    const lit = (item: ItemId) => wanted(item) && listed(item);
    const pocket = (item: ItemId, n: number, nth: number, cell: number | null, slot: number | null = null) => `<button type="button" class="pocket ${lit(item) ? '' : 'other'} ${chest() && !canStore(item) ? 'stays' : ''}" data-at="${slot !== null ? `slot-${slot}` : cell === null ? `item-${item}` : `cell-${cell}`}" data-item="${item}"${rareMark(item)} data-nth="${nth}" ${cell === null ? '' : `data-cell="${cell}"`} ${slot === null ? '' : `data-slot="${slot}"`} data-tip="${item}">${slot === null ? '' : `<kbd>${slot + 1}</kbd>`}${picture(item)}${(cell === null && n < 2) || slotFor(item) ? overlay(item) : many(item, n)}<span>${ITEMS[item].name}</span>${(item === made || unseen.has(item)) && !nth ? `<em${unseen.has(item) && rankOf(item) ? ` class="rank-${rankOf(item)}"` : ''}>${item === made && !found ? 'Just made' : 'New'}</em>` : ''}${toolOf(item) && bestTool(game.bag, toolOf(item)!) === item ? `<i class="worn" aria-label="In use">${TICK}</i>` : ''}</button>`;
    const only = (items: readonly ItemId[]) => items.map(item => pocket(item, now.spare(item), 0, null)).join('');
    const seedBag = (all: readonly ItemId[]) => `<div class="seed-bag ${all.length || group === 'seeds' ? '' : 'idle'}"><h3>${ICONS.seeds}<b>Seed bag</b></h3><div class="seeds">${only(all)}${group === 'seeds' ? empty(all.length + 1, SEED_POCKETS) : ''}<div class="pocket none ${group === 'seeds' ? 'stands' : ''}" data-hole="seed"></div></div></div>`;
    const wears = (item: ItemId, slot = slotFor(item)!, both = false) => `<button type="button" class="pocket wears ${both ? 'both' : ''} ${lit(item) ? '' : 'other'}" data-at="worn-${slot}" data-wear="${slot}" data-tip="${item}" aria-label="${ITEMS[item].name}, worn${both ? ', needs both hands' : ''}">${picture(item)}<span>${ITEMS[item].name}</span></button>`;
    // While a tab or a search picks some, those are shown first. Only the view: each keeps its cell.
    const picks = group !== null || search.trim() !== '', fits = [...on.filter(lit).map(item => [item, wears(item)] as const), ...bar.flatMap((item, i) => { const s = item && lit(item) ? stackIn(i) : undefined; return s ? [[item!, pocket(item!, s.count, 0, null, i)] as const] : []; }), ...cells.flatMap((c, i) => (c && lit(c.item) ? [[c.item, pocket(c.item, c.count, c.nth, i)] as const] : [])), ...rest.filter(item => lit(item) && (canPutDown(item) || !chest())).map(item => [item, only([item])] as const)];
    // What people wear and fight with comes before the patches for it.
    const ordered = [...fits.filter(([item]) => slotFor(item)).sort(([a], [b]) => (top ? bySlot(a, b) : 0)), ...fits.filter(([item]) => !slotFor(item))].map(([, drawn]) => drawn).join('');
    const first = picks ? `${group === 'seeds' ? seedBag(seeds) : ordered || '<p class="nothing">Nothing like that in here.</p>'}<h3>Everything else</h3>` : '';
    const below = (items: readonly ItemId[]) => items.filter(item => !picks || !lit(item)), left = (all: readonly (readonly [ItemId | undefined, string])[]) => all.map(([item, drawn]) => (picks && item && lit(item) ? '' : drawn)).join('');
    const all = kinds([...new Set([...cells.flatMap(c => c?.item ?? []), ...bar.flatMap(item => item ?? []), ...on, ...rest])]), showingOne = group ? `<h2 class="showing">Showing ${KINDS_OF[group].toLowerCase()} <button type="button" data-group="all">Show all</button></h2>` : '';
    const drawnCells = left(cells.map((c, i) => [c?.item, c ? pocket(c.item, c.count, c.nth, i) : `<div class="pocket none" data-cell="${i}"></div>`]));
    if (top) {
      // What you wear and your tools have places of their own above the slots. Then come the slots, nine in a row, and the bar is the first of them. So the number beside the heading is what people can count.
      const gone = '<div class="pocket none" aria-hidden="true"></div>', out = (item: ItemId) => picks && lit(item);
      const wearing = WEAR_SLOTS.map(slot => { const item = heldIn(game.worn, slot), both = item && !game.worn[slot]; return item ? wears(item, slot, !!both) : bareSlot(slot); }).join('');
      const kit = TOOL_SLOTS.map(slot => { const item = bestTool(game.bag, slot); return item ? only([item]) : bareTool(slot); }).join(''), best = TOOL_SLOTS.map(slot => bestTool(game.bag, slot));
      const row = bar.map((item, i) => { const s = item && stackIn(i); return s ? pocket(item!, s.count, 0, null, i) : `<div class="pocket none" data-slot="${i}"><kbd>${i + 1}</kbd></div>`; }).join('');
      const slotsBelow = cells.map((c, i) => (c && out(c.item) ? gone : c ? pocket(c.item, c.count, c.nth, i) : `<div class="pocket none" data-cell="${i}"></div>`)).join('');
      const always = below(rest.filter(item => !best.includes(item) && !seeds.includes(item) && (!at || canPutDown(item))));
      return `<section class="with-gear whole-names neat gear-top ${at ? 'by-chest' : ''}"><header>${searchField('item-filter', search, 'Search your inventory')}${changeButton()}${at ? '' : levelRow(game, menus.joined)}</header>
        <div class="pockets">${first && `<div class="found">${first}</div>`}<div class="whole">
          <div class="on-you ${menus.joined && !at ? 'with-outfit' : ''}"><div><h3>Wearing</h3><div class="nine">${wearing}${menus.joined && !at ? `<button type="button" class="pocket outfit" data-at="to-outfits" data-page="outfits" title="Change your outfit"><img src="${still(clad())}" alt="" draggable="false"><small>Outfit</small></button>` : ''}</div></div><div><h3>Tools</h3><div class="nine">${kit}</div></div></div>
          <h3>Inventory <b class="${used >= room ? 'full' : ''}" aria-label="${used} of ${room} slots in use">${used}/${room}</b><span class="sort-by" role="group" aria-label="Sort by">Sort by${Object.entries(SORTS).map(([way, [name]]) => `<button type="button" data-at="sort-${way}" data-tidy="bag" data-way="${way}" title="Your hotbar stays as it is">${name}</button>`).join('')}</span></h3>
          <div class="nine bar" role="group" aria-label="Hotbar">${row}</div><div class="nine">${slotsBelow}</div>
        </div>${group === 'seeds' ? '' : seedBag(below(seeds))}${always.length ? `<h3>Always with you</h3>${only(always)}` : ''}<div class="pocket none" data-hole="gear"></div></div>${at ? '' : '<aside class="telling"></aside>'}</section>`;
    }
    return `${all}
      <section class="with-gear whole-names neat"><header>${showingOne || `<h2>Inventory <b class="${used >= room ? 'full' : ''}" aria-label="${used} of ${room} slots in use">${used}/${room}</b></h2>`}
        ${searchField('item-filter', search, 'Search your items')}
        <button type="button" class="tidy" data-at="tidy" data-tidy="bag" title="Sorts your inventory by kind. Your hotbar stays as it is">Sort</button>${game.gear && !chest() ? `${changeButton()}${levelRow(game)}` : ''}</header>
        ${gearSlots(game.worn, undefined, game.gear, false, slot => backIn(game, slot))}<aside data-tips><p>Point at something to see what it does.</p></aside><div class="pockets">${first}${drawnCells}
        ${group === 'seeds' ? '' : seedBag(below(seeds))}
        <h3 class="${below(gear).length ? '' : 'idle'}">Tools</h3>${only(below(gear))}<div class="pocket none" data-hole="gear"></div>${below(own).length && !chest() ? `<h3>Always with you</h3>${only(below(own))}` : ''}</div></section>`;
  }
  /** Whether the Items page has gear at the top and the card. Beside an open chest it is the page as ever. */
  const onTop = () => gearTop.on && game.gear && !chest();
  const wornNow = () => [...new Set(WEAR_SLOTS.flatMap(slot => heldIn(game.worn, slot) ?? []))];
  /** What the button in the card does. Eating has no key, so that nobody does it by accident. */
  function deedFor(item: ItemId): CardDeed | null {
    const slot = slotFor(item), now = slot && heldIn(game.worn, slot);
    if (slot && now === item) return { text: 'Take off', key: 'E', run: () => { takeOff(slot); } };
    if (slot) return { text: 'Wear this', key: 'E', then: now ? `Your ${ITEMS[now].name} goes in its place` : '', run: () => wear(item, slot) };
    if (isFood(item)) return { text: 'Eat', run: () => { app.ask('food', { eat: item }); show(false); } };
    // Only on what you wear, so that it says which one it will be before it is used up.
    if (item === 'rose_binding') { const { weapon } = game.worn; return weapon && canBeRose(weapon) && !isRose(game.you, weapon) ? { text: 'Upgrade your weapon', then: `Your ${ITEMS[weapon].name} turns to ${roseName(weapon).toLowerCase()} for good`, run: () => { app.ask('rose', { bind: true }); } } : { text: 'Upgrade your weapon', off: true, then: weapon && isRose(game.you, weapon) ? `Your ${ITEMS[weapon].name} already has one` : 'Wear a silver weapon or a sickle first', run() {} }; }
    if (threadLevel(item)) { const why = whyNot(item); return why === null ? { text: 'Sew it into you', then: `You then have ${threadsGive(threadLevel(item))} health, damage and healing for good`, run: () => { show(false); THREAD_USE.run(); } } : { text: 'Sew it into you', off: true, then: why, run() {} }; }
    return toolOf(item) === 'wand' ? { text: 'Start building', key: 'B', run: () => { build(); } } : null;
  }
  /** Fingers have no card until they tap something, because it takes room there. */
  const tellsOf = (): ItemId | null => (tellsOn && count(tellsOn) ? tellsOn : touch || hands.touch ? null : wornNow()[0] ?? null);
  let cardIn: Element | null = null, cardHtml = '';
  /** Fills the card. The list beside it isn't drawn again for that. */
  function fillCard() {
    const card = main.querySelector<HTMLElement>('.telling');
    if (!card) return;
    const item = tellsOf(), html = item ? cardOf(item, deedFor(item)) : '<p class="nothing">Point at something to see what it does.</p>';
    card.classList.toggle('empty', !item);
    if (card !== cardIn || html !== cardHtml) { const again = card.contains(document.activeElement); card.innerHTML = html; if (again) card.querySelector<HTMLElement>('.do')?.focus({ preventScroll: true }); }
    cardIn = card; cardHtml = html;
    for (const pocket of main.querySelectorAll<HTMLElement>('.gear-top .pocket')) pocket.classList.toggle('picked', item !== null && pocket.dataset.tip === item);
    // On a phone the card has just taken some of the list's room.
    if (item && stays && hands.touch) main.querySelector('.gear-top .picked')?.scrollIntoView({ block: 'nearest' });
  }
  const pointsAt = (e: Event) => {
    if (open && page === 'recipes' && !shown && onTop()) {
      const id = (e.target as Element).closest<HTMLElement>('.gear-top .pockets [data-recipe]')?.dataset.recipe;
      if (isRecipeId(id) && id !== glimpsed) { glimpsed = id; fillRecipe(); }
    }
    if (open && page === 'cooking' && !dish && onTop()) {
      const id = (e.target as Element).closest<HTMLElement>('.gear-top .pockets [data-dish]')?.dataset.dish;
      if (isDishId(id) && id !== glimpsedDish) { glimpsedDish = id; fillDish(); }
    }
    if (!open || page !== 'items' || stays || carry.held || !onTop()) return;
    const id = (e.target as Element).closest<HTMLElement>('.gear-top .pockets [data-tip]')?.dataset.tip;
    if (isItemId(id) && id !== tellsOn) { tellsOn = id; fillCard(); }
  };
  /** Where the mouse was. What is drawn again under a resting mouse isn't pointed at. */
  let mouseAt = '';
  main.addEventListener('pointerover', e => { const at = `${e.clientX} ${e.clientY}`, moved = at !== mouseAt; mouseAt = at; if (moved && e.pointerType === 'mouse' && !e.buttons) pointsAt(e); });
  main.addEventListener('focusin', e => { if ((e.target as Element).matches(':focus-visible')) pointsAt(e); });
  /** Its button was pressed: it still shows, but pointing at something else changes it again. */
  const lets = (item: ItemId) => { if (open) tellsOn = item; stays = false; };
  /** A click on gear keeps its card, and a second one lets go of it. Anything else is taken up as ever. */
  function chooses(item: ItemId | null): boolean {
    if (!onTop()) return false;
    const gear = item !== null && slotFor(item) !== undefined, again = gear && stays && tellsOn === item;
    if (item) tellsOn = again && touch ? null : item;
    stays = gear && !again;
    return gear;
  }
  /** One sentence that is true everywhere, or why something didn't work. */
  function itemsHint({ held }: typeof carry) {
    const mine = held && held.from.in !== 'chest', eats = held && mine && !chest() && game.gear && isFood(held.item);
    return `<strong class="will"></strong><span class="${note ? 'refused' : ''}">${note || (held ? `Choose where the ${ITEMS[held.item].name} goes.` : touch ? 'Drag things, or tap one and then its new place.' : chest() && gearTop.on && game.gear ? 'Shift + click moves things across. You can also drag them.' : onTop() ? 'E puts gear on, and a click keeps its card. Drag anything else, or click it and then its new place. Q drops it.' : 'Drag things, or click one and then its new place. Shift + click moves it at once, Q drops it, and a right click puts gear on.')}</span>${eats ? `<button type="button" data-at="eat" data-eat="${held.item}">Eat</button>` : ''}${held && chest() && (!mine || canStore(held.item)) && held.from.in !== 'worn' ? `<button type="button" data-at="across" data-across>${mine ? 'Put in' : 'Take'}</button>` : ''}${held && !chest() && held.from.in !== 'worn' && canPutDown(held.item) ? `<button type="button" data-at="drop" data-drop="${held.item}">Drop</button>` : ''}`;
  }
  /** Why someone can't put this down or into a chest. */
  const STAYS = 'Always with you: ', keeps = (item: ItemId) => isPatch(item) ? 'Patches go on your patchwork, not into chests.' : `${STAYS}everyone has their own ${ITEMS[item].name}. It takes no space.`;
  /** Shows something flying from one place on the screen to another. */
  function fly(item: ItemId, from: DOMRect, to: Element | null, then?: () => void) {
    const at = to?.getBoundingClientRect();
    if (!at?.width || !from.width || matchMedia('(prefers-reduced-motion: reduce)').matches) { then?.(); return; }
    const it = document.createElement('div'), size = Math.min(72, Math.max(36, from.width * 0.8)), x = from.left + from.width / 2, y = from.top + from.height / 2, toX = at.left + at.width / 2, toY = at.top + at.height / 2, up = 40 + Math.hypot(toX - x, toY - y) * 0.12;
    it.className = 'flying'; it.innerHTML = picture(item); it.style.width = it.style.height = `${size}px`;
    hud.append(it);
    const steps = Array.from({ length: 13 }, (_, i) => { const t = i / 12, e = t * t * (3 - 2 * t); return { transform: `translate(${x + (toX - x) * e}px, ${y + (toY - y) * e - Math.sin(e * Math.PI) * up}px) translate(-50%, -50%) scale(${1 + Math.sin(e * Math.PI) * 0.35})` }; });
    it.animate(steps, { duration: FLIES_MS }).finished.catch(() => null).then(() => { it.remove(); then?.(); });
  }
  /** The menu that a key opens. */
  const menuFor = (code: string): KeyedId | null => (Object.keys(MENU_KEYS) as KeyedId[]).find(id => code === `Key${MENU_KEYS[id]}`) ?? null;
  const slotBox = (slot: number | string) => [...document.querySelectorAll<HTMLElement>(typeof slot === 'number' ? `#hud [data-slot="${slot}"]` : `#hud [data-wear="${slot}"]`)].find(e => e.checkVisibility({ visibilityProperty: true }))?.getBoundingClientRect();
  /** What the recipe that someone clicked makes: its picture, what it is good for, its numbers next to what you wear, and what it needs. A click on a recipe only opens this, and never crafts or chooses anything. */
  function details(id: RecipeId) {
    const { makes } = RECIPES[id], byHands = byHand(game.gear, id), ready = canMake(id), on = chosen.includes(id), kind = game.gear ? kindLine(makes) : '';
    const here = craftsHere(id), all = here ? stock() : game.bag, most = here && ready ? enoughFor(all, id) : 0;
    if (here) times = Math.max(1, Math.min(times, most));
    const craft = byHands ? `<button type="button" class="craft" data-at="make" data-make="${id}" ${ready ? '' : `disabled aria-label="Craft. ${hasTool(game.bag, id) ? 'Something is missing' : 'You need an axe'}"`}>${ready || hasTool(game.bag, id) ? 'Craft' : 'You need an axe'}</button>` : here ? benchDeeds(id, most) : walkButton(id);
    return `<article class="makes" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all recipes">${CROSS}</button>${wayBack(trail.at(-1))}
      <header>${picture(makes)}<div><h3>${ITEMS[makes].name}</h3><p>${kind ? `${kind}<br>` : ''}You have ${count(makes)}</p></div></header>
      <div class="tells">${game.gear ? `<div class="tip-text">${withWords(tipBody(makes, false))}</div>` : ''}${onTop() ? '</div>' : ''}<div class="takes"><div class="heads"><h4>What you need</h4>${flag(id, on)}</div><ul>${needs(id, game.gear, false, here ? times : 1)}</ul></div>${onTop() ? '' : '</div>'}
      <div class="deeds">${here && toPlace === makes && itemInfo(makes).use ? `<button type="button" class="use-now" data-at="use-now" data-usenow="${makes}">${itemInfo(makes).use} it now</button>` : ''}${here && (most > 1 || crafted === id) ? howMany(most) : ''}${craft}</div></article>`;
  }
  const FLAG = '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21.5V3.5M6 4.5h12.5l-3.4 4.4 3.4 4.4H6"/></svg>';
  /** Pins what a recipe needs beside the world. It stands at that list and says so in words, away from the button that crafts. */
  const flag = (id: RecipeId, on: boolean) => `<button type="button" class="flag" data-at="gather" data-choose="${id}" aria-pressed="${on}" aria-label="${on ? 'Pinned. Unpin this recipe' : 'Pin this recipe'}" title="${on ? 'Take it off your screen' : 'Keep this list on your screen'}">${FLAG}<span>${on ? 'Pinned' : 'Pin recipe'}</span></button>`;
  /** At a workbench: the button that crafts. It has the lowest row to itself, so that it stays under the mouse for one more, whatever comes or goes above it. */
  function benchDeeds(id: RecipeId, most: number) {
    const n = times * givesFor(id), stops = sews(id) && inFight();
    return `${stops ? `<p class="stops">${NOT_CRAFTING}</p>` : ''}<button type="button" class="craft" data-at="craft" data-craftnow="${id}" ${stops ? 'disabled' : most ? '' : 'disabled aria-label="Craft. Something is missing"'}>${benchAt === null ? '' : picture('workbench')}<span>Craft${most && n > 1 ? ` ${n}` : ''}</span></button>`;
  }
  const howMany = (most: number) => `<div class="how-many"><button type="button" data-at="less" data-times="${times - 1}" aria-label="One less" ${times <= 1 ? 'disabled' : ''}>−</button><b>${times}</b><button type="button" data-at="more" data-times="${times + 1}" aria-label="One more" ${times >= most ? 'disabled' : ''}>+</button><button type="button" class="most" data-at="most" data-times="${most}" ${times >= most ? 'disabled' : ''}>All ${most}</button></div>`;
  const craftShow = new CraftShow(hud);
  /** Pressed again before the answer to the last one came: it goes as soon as that is there, so that quick presses all count. */
  let nextCraft: { id: RecipeId; many: number; part: boolean } | null = null;
  const craftButton = (id: RecipeId, part: boolean) => main.querySelector<HTMLElement>(part ? `.makes [data-quick="${id}"]` : `.makes [data-craftnow="${id}"]`);
  function craftHere(id: RecipeId, many: number, part = false) {
    if (!craftsHere(id)) return;
    if (performance.now() < crafting) { nextCraft = { id, many, part }; return; }
    crafting = performance.now() + ANSWER_MS;
    const button = craftButton(id, part), rows = part ? [] : [...main.querySelectorAll('.makes .takes li')], needs = listItems(RECIPES[id].needs);
    if (button) craftShow.begin(button, needs.flatMap(([, n], i) => { const at = rows[i]?.querySelector(':is(img, .no-picture)'); return at ? [{ picture: at, many: n * many }] : []; }));
    app.ask('crafting', { make: id, count: many });
  }
  /** Walks to the nearest workbench, which opens with this recipe. Without one it is gray and says so. It isn't `disabled`, because a finger can only ask by pressing it. */
  const bench = new ToBench(), NO_BENCH = 'No workbench nearby';
  const walkButton = (id: RecipeId) => {
    const none = bench.way === null, says = none ? NO_BENCH : bench.way?.steps.length === 0 ? 'Open the workbench' : 'Walk to a workbench';
    return `<button type="button" class="to-bench" data-at="to-bench" data-walk="${id}" aria-label="${says}" aria-disabled="${none}">${picture('workbench')}<span>${says}</span></button>`;
  };
  /** The recipe on screen that is made at a workbench. */
  const forBench = () => { const id = shown ?? (onTop() ? glimpse() : null); return open && !bagShut && page === 'recipes' && id && game.recipes.has(id) && !byHand(game.gear, id) && !sews(id) ? id : null; };
  function walkToBench(id: RecipeId) {
    const way = bench.now(game.land, game.position);
    if (!way) { note = `${NO_BENCH}.`; draw(); return; }
    show(false);
    app.walkToBench(way, bench, () => { handOver.wants = { recipe: id, until: performance.now() + WANTS_MS }; });
  }
  /** The same for the nearest place to cook. The station opens there. */
  const stove = new ToBench('cooking_fire'), NO_STOVE = 'No station nearby';
  const forStove = () => { const id = dish ?? glimpsedDish; return open && !bagShut && page === 'cooking' && onTop() && id !== 'how' && (id === null || knowsDish(id)); };
  const stoveButton = () => `<button type="button" class="to-bench alone" data-at="to-stove" data-stove aria-disabled="${stove.way === null}">${picture('cooking_fire')}<span>${stove.way === null ? NO_STOVE : 'Walk to a station'}</span></button>`;
  function walkToStove() {
    const way = stove.now(game.land, game.position);
    if (!way) { note = `${NO_STOVE}.`; draw(); return; }
    show(false);
    app.walkToBench(way, stove, () => {});
  }
  const dishCard = () => cookingCard(game.bag, dish ?? glimpsedDish, stoveButton(), CROSS, TICK);
  /** Fills the card while no dish is chosen, as fillRecipe does. */
  function fillDish() {
    const card = main.querySelector<HTMLElement>('.dishes.gear-top .makes');
    if (!card || dish) return;
    card.outerHTML = dishCard();
    const about = main.querySelector<HTMLElement>('.dishes.gear-top .makes')?.dataset.of;
    for (const pocket of main.querySelectorAll<HTMLElement>('.gear-top [data-dish]')) pocket.classList.toggle('told', pocket.dataset.dish === about);
  }
  /** Whether you have a workbench, or put one down before. */
  const hasBench = () => count('workbench') > 0 || (placed?.includes('workbench') ?? false);
  /** What the card is about until someone clicks a recipe: the last one they pointed at, or else one that a goal asks for or that they can craft. */
  const glimpse = (): RecipeId | null => { if (glimpsed) return glimpsed; if (hands.touch) return null; const all = inOrder(game.recipes), aims = toCraft(game); return all.find(id => aims.has(id)) ?? all.find(canMake) ?? all[0] ?? null; };
  const aboutRecipe = (id: RecipeId) => (game.recipes.has(id) ? details(id) : shapeDetails(id, game.intro, hasCook(game.land.map), game.land.map, CROSS, wayTo(game, id)));
  /** Fills the card while no recipe is chosen. The list beside it isn't drawn again for that. */
  function fillRecipe() {
    const card = shown ? null : main.querySelector<HTMLElement>('.gear-top .makes'), id = card && glimpse();
    if (!card || !id) return;
    card.outerHTML = aboutRecipe(id);
    for (const pocket of main.querySelectorAll<HTMLElement>('.gear-top [data-recipe]')) pocket.classList.toggle('told', pocket.dataset.recipe === id);
  }
  /** All patches, with a search of their own in the heading, which finds what the one in the Patchwork finds. It looks through every patch that people can craft, also the new ones at the top. */
  const patchShelf = (draws: (id: RecipeId) => string) => (some: readonly RecipeId[]) => {
    const known = inOrder(game.recipes).filter(id => shelfOf(id) === 'patch'), seeks = patchSeek.trim() !== '';
    if (!known.length) return some.length ? `<h3>${SHELVES.patch}</h3>${some.map(draws).join('')}` : '';
    const all = seeks ? patchesFor(known.map(id => ({ id, item: RECIPES[id].makes })), patchSeek).map(({ id }) => id) : some;
    return `<h3 class="finds-patches">${SHELVES.patch}${searchField('patch-recipes', patchSeek, 'Search your patch recipes')}</h3>${all.map(draws).join('') || (seeks ? '<p class="nothing">None of your patches has that.</p>' : '')}${seeks ? `<div class="patch-room" style="height:${patchRoom}px"></div>` : ''}`;
  };
  /** Drawn anew, what is scrolled away above only has about its height again (recipe-order.css), so the list is moved until the field is where it was. */
  function seekPatch(value: string) {
    const list = main.querySelector('.pockets'), top = () => main.querySelector('.finds-patches')?.getBoundingClientRect().top ?? 0, was = top();
    if (!patchSeek.trim()) patchRoom = list?.clientHeight ?? 0;
    patchSeek = value; draw();
    for (let i = 0; i < 3; i++) { const off = top() - was; if (Math.abs(off) < 1) break; main.querySelector('.pockets')?.scrollBy({ top: off, behavior: 'instant' }); }
  }
  /** The recipes beside tabs like those of the items: what a tab or the search picks comes first, and the rest is gray below. The order stays the one of recipe-order.ts. */
  function topRecipes(pocket: (id: RecipeId) => string, isNew: readonly RecipeId[], firsts: string, rest: readonly RecipeId[]) {
    const tab = menus.aside ? RECIPE_TABS.find(t => t.id === recipeTab) : undefined, known = [...game.recipes], ready = known.filter(canMake).length, bySort = menus.aside ? 'kind' : recipesBy, fits = (id: RecipeId) => !tab || (tab.id === 'ready' ? game.recipes.has(id) && canMake(id) : tab.shelves.includes(shelfOf(id)));
    const draws = (id: RecipeId) => (game.recipes.has(id) ? pocket(id) : shapePocket(id, shown === id)), gray = (id: RecipeId) => draws(id).replace('class="pocket', 'class="pocket other'), all = [...known, ...unlearned(game)];
    const nav = !menus.aside ? '' : `<nav aria-label="Show one kind">${[{ id: 'all', name: 'All recipes', icon: ALL }, ...RECIPE_TABS].map(({ id, name, icon }) => `<button type="button" class="${id === 'ready' && !ready ? 'nothing' : ''}" data-at="shelf-${id}" data-shelf="${id}" aria-label="${name}${id === 'ready' ? `: ${ready}` : ''}" title="${name}" aria-pressed="${id === (recipeTab ?? 'all')}">${icon}${id === 'ready' && ready ? `<b>${ready}</b>` : ''}</button>`).join('')}</nav>`;
    const picked = all.filter(fits), list = seek.trim() ? matching(game.recipes, seek, pocket) : tab ? `${picked.length ? inOrder(picked.filter(id => game.recipes.has(id))).map(draws).join('') + inOrder(picked.filter(id => !game.recipes.has(id))).map(draws).join('') : `<p class="nothing">${tab.id === 'ready' ? 'You don’t have everything for a recipe yet.' : 'Nothing like that yet.'}</p>`}<h3>Everything else</h3>${inOrder(all.filter(id => !fits(id))).map(gray).join('')}` : bySort !== 'kind' ? sortedRecipes(bySort, isNew, draws) : known.length ? `${firsts}${onShelves(rest, draws, { name: 'New', recipes: isNew }, unlearned(game), patchShelf(draws))}` : '<p class="nothing">You don’t know any recipes yet.</p>';
    return `${nav}<section class="recipes whole-names gear-top ${shown ? 'opened' : ''}"><header>${tab ? `<h2 class="showing">${tab.id === 'ready' ? 'You can craft' : `Showing ${tab.name.toLowerCase()}`} <button type="button" data-shelf="all">Show all</button></h2>` : ''}${bookSwitch()}${searchField('recipe-filter', seek, 'Search your recipes')}${menus.aside || !known.length ? '' : sortRow(RECIPE_SORTS, recipesBy)}${changeButton()}</header><div class="pockets">${list}</div>${shown ? aboutRecipe(shown) : '<article class="makes none"></article>'}</section>`;
  }
  /** Things and dishes are two halves of one recipe book (menus-on.ts). */
  const bookSwitch = () => (menus.joined && !small() && cookbook.has ? `<div class="halves" role="group" aria-label="Recipe book">${([['recipes', 'Things'], ['cooking', 'Dishes']] as const).map(([id, name]) => `<button type="button" data-at="half-${id}" data-page="${id}" aria-pressed="${page === id}">${name}</button>`).join('')}</div>` : '');
  const sortRow = (all: Readonly<Record<string, string>>, on: string) => `<span class="sort-by" role="group" aria-label="Sort by">Sort by${Object.entries(all).map(([id, name]) => `<button type="button" data-at="order-${id}" data-order="${id}" aria-pressed="${id === on}">${name}</button>`).join('')}</span>`;
  /** Where recipes stand stays the same while the book is open, whatever people craft or look at, so that nothing slips under the pointer: what was new, what could be made, and whether there was a workbench. */
  let places: { fresh: Set<RecipeId>; can: Set<RecipeId> | null; bench: boolean } | null = null;
  /** The whole list in another order. What is new stays marked, wherever it is. */
  function sortedRecipes(by: 'ready' | 'name', isNew: readonly RecipeId[], draws: (id: RecipeId) => string): string {
    const later = unlearned(game), all = [...new Set([...isNew, ...inOrder(game.recipes)])], unknown = later.length ? `<h3>Still to learn</h3>${inOrder(later).map(draws).join('')}` : '';
    if (by === 'name') return all.sort((a, b) => byName(RECIPES[a].makes, RECIPES[b].makes)).map(draws).join('') + unknown;
    const held = places?.can ?? new Set(all.filter(canMake)), can = all.filter(id => held.has(id)); if (places) places.can = held;
    return `<h3>You can craft <b>${all.filter(canMake).length}</b></h3>${can.map(draws).join('') || '<p class="nothing">You don’t have everything for a recipe yet.</p>'}${all.every(id => held.has(id)) ? '' : '<h3>Something is missing</h3>'}${all.filter(id => !held.has(id)).map(draws).join('')}${unknown}`;
  }
  function recipes() {
    const aims = toCraft(game), isNew = inOrder(handOver.fresh()), stay = (places ??= { fresh: new Set(), can: null, bench: hasBench() }); for (const id of isNew) stay.fresh.add(id);
    const first = inOrder(stay.fresh), hands = [...game.recipes].filter(id => byHand(game.gear, id) && !stay.fresh.has(id)), rest = inOrder(game.recipes).filter(id => !stay.fresh.has(id) && (stay.bench || !hands.includes(id))), known = [...first, ...rest];
    const pocket = (id: RecipeId) => {
      const { makes } = RECIPES[id], on = chosen.includes(id), mark = isNew.includes(id), ready = canMake(id);
      return `<button type="button" class="pocket ${ready ? 'ready' : 'lacks'} ${on ? 'chosen' : ''} ${shown === id ? 'picked' : ''} ${mark ? 'new' : ''} ${mark && arriving ? 'arrives' : ''} ${aims.has(id) ? 'aim' : ''}" data-at="recipe-${id}" data-recipe="${id}" ${game.gear && shown !== id ? `data-tip="${makes}"` : ''} aria-pressed="${shown === id}">${mark ? GLOW : ''}${picture(makes)}<span>${ITEMS[makes].name}</span>${mark ? `${spray('up')}${spray('down')}<em class="fresh">New!</em>` : ''}${on ? '<em>Pinned</em>' : ''}${aims.has(id) ? AIM : ''}</button>`;
    };
    if (onTop()) return topRecipes(pocket, first, stay.bench || !hands.length ? '' : `<h3>To begin with</h3>${hands.map(pocket).join('')}`, rest);
    return `<section class="recipes whole-names ${shown ? 'opened' : ''}"><div class="finder"><h2>Recipes</h2>${game.recipes.size ? searchField('recipe-filter', seek, 'Search your recipes') : ''}</div><div class="pockets">${seek.trim() ? matching(game.recipes, seek, pocket) : game.gear && game.recipes.size ? `${stay.bench || !hands.length ? '' : `<h3>To begin with</h3>${hands.map(pocket).join('')}`}${onShelves(rest, id => (game.recipes.has(id) ? pocket(id) : shapePocket(id, shown === id)), { name: 'New', recipes: first }, unlearned(game), patchShelf(id => (game.recipes.has(id) ? pocket(id) : shapePocket(id, shown === id))))}` : `${known.map(pocket).join('')}${empty(known.length, RECIPE_POCKETS)}`}</div>${shown ? game.recipes.has(shown) ? details(shown) : shapeDetails(shown, game.intro, hasCook(game.land.map), game.land.map, CROSS) : game.recipes.size ? '<p class="makes none">Click a recipe to see what it makes.</p>' : ''}</section>`;
  }
  /** The outfit that the big picture shows, how long it has shown it, and the small pictures, made again when your look changes. */
  let seen: Clothes = null, seenFor = 0;
  const model = (): Model => game.me ?? { look: 0 }, clad = () => game.me?.wears ?? null;
  const stills = new Map<string, string>(), still = (id: Clothes) => { const { look, outfit } = model(), key = `${id} ${look} ${JSON.stringify(outfit)}`; const had = stills.get(key); if (had) return had; const made = studio().still({ look, outfit }, id); if (made.length > 4000) stills.set(key, made); return made; };
  /** The same tiles, words and card as on the other pages (ui/gear-top.ts). What you wear lies among the rest and says so. One click puts an outfit on, and the card shows you in it. */
  function topOutfits(all: readonly Clothes[], name: (id: Clothes) => string) {
    const tile = (id: Clothes) => `<button type="button" class="pocket ${clad() === id ? 'wears' : ''} ${seen === id ? 'picked' : ''}" data-at="outfit-${id}" data-outfit="${id ?? ''}" aria-pressed="${seen === id}"><img src="${still(id)}" alt="" draggable="false"><span>${name(id)}</span>${clad() === id ? '<em class="is-worn">Worn</em>' : ''}</button>`;
    return `<section class="recipes whole-names gear-top wardrobe opened"><header>${menus.joined && !small() ? '<button type="button" class="to-items" data-at="to-items" data-page="items">‹ Inventory</button>' : ''}${changeButton()}</header><div class="pockets"><h3>Outfits <b>${all.length}</b></h3>${all.map(tile).join('')}${empty(all.length, 12)}</div>
      <article class="makes wearing"><h3>${name(seen)}</h3>${OUTFIT_HEALTH ? `<p>${seen ? `${HEART}+${OUTFIT_HEALTH} health` : 'No extra health'}</p>` : ''}<div class="stage"><i></i><canvas></canvas></div></article></section>`;
  }
  function outfits() {
    const all: Clothes[] = [null, ...game.outfits], name = (id: Clothes) => (id ? OUTFITS[id].name : 'Your own cloak'), on = clad() === seen;
    if (onTop()) return topOutfits(all, name);
    return `<section class="outfits"><h2>Outfits</h2><div class="wearing"><div class="stage"><i></i><canvas></canvas></div><h3>${name(seen)}</h3>${OUTFIT_HEALTH ? `<p>${seen ? `${HEART}+${OUTFIT_HEALTH} health` : 'No extra health'}</p>` : ''}<button type="button" data-at="put-on" data-puton ${on ? 'disabled' : ''}>${on ? 'Wearing it' : 'Wear'}</button></div>
      <div class="pockets">${all.map(id => `<button type="button" class="pocket" data-at="outfit-${id}" data-outfit="${id ?? ''}" aria-pressed="${seen === id}"><img src="${still(id)}" alt="" draggable="false"><span>${name(id)}</span>${clad() === id ? `<i class="worn" aria-label="Worn">${TICK}</i>` : ''}</button>`).join('')}${empty(all.length, 8)}</div></section>`;
  }
  const hint = () => `<span>${note || (page !== 'recipes' || onTop() ? '' : !game.recipes.size ? 'You don’t know any recipes yet.' : '')}</span>`;

  /** Moving things by hand in the open bag. */
  const carry = carrying({
    hud, main, crate, behind, bag: mine, isOpen: () => (open || unfolded) && parting === null, slots: () => bar.length, keeps: () => slotted.keeps, onItems: () => !open || page === 'items', quick: () => (unfolded && !open) || belowChest(), stacks: stacksOf, inSlot: slot => (slot === LOOSE ? null : inSlot(slot)), stackIn, reaches, worn: () => game.worn, gear: () => game.gear, order: (a, b) => (gearTop.on && game.gear ? SORTS[sortedBy][1] : byKind)(a, b), shows: item => !onBoard(item),
    chest: () => { const at = chest(); return at ? { id: at.id, stacks: shelvesOf(contents(at), byKind, mine()).map(({ item, count, nth }) => ({ item, count, nth, started: takesSpace(item) && count < stackOf(item, mine()) })) } : null; },
    move, wear, takeOff, putIn, takeOut, drop: (item, stack, at) => { if (unfolded && at) putDown(item, stack?.slot ?? null, at, stack); else dropFrom(item, stack); }, wearsAtOnce: item => wearsAtOnce(app, item), chooses, say: text => { note = text; if ((unfolded || belowChest()) && text) app.say(text); }, draw, reads: () => cookbook.show(),
  });
  let showsBoard = false, upWas = '', up = '';
  /** Tells whatever makes room for the unfolded inventory how high it is. Only those get it, because on the whole interface the browser would style every part of it again. Phones place nearly everything above the hotbar by it, so there the whole interface has it. */
  const phone = matchMedia('(max-width: 660px)');
  const raise = () => {
    const to = `${hotbar.querySelector<HTMLElement>('.unfolded')?.offsetHeight ?? 0}px`, few = [hotbar, crate, document.getElementById('hint'), document.getElementById('gathered')];
    up = to;
    for (const e of phone.matches ? [hud] : few) if (e && e.style.getPropertyValue('--up') !== to) e.style.setProperty('--up', to);
    for (const e of phone.matches ? few : [hud]) if (e?.style.getPropertyValue('--up')) e.style.removeProperty('--up');
  };
  phone.addEventListener('change', () => { if (up) raise(); });
  cookbook.heard = () => { if (open && (page === 'cooking' || page === 'items' || page === 'professions')) draw(); };
  cookbook.show = (at?: DishId) => { if (!open) show(true); page = 'cooking'; shown = null; dish = at ?? 'how'; draw(); };
  /** With fingers, the signs beside the round buttons lie where enemies stand. So in a fight each is only a small name on its button (bag.css), and on a phone on its side always, where they would cover other buttons. */
  const low = matchMedia('(max-height: 500px)'); let briefly = false;
  const brief = (now: boolean) => { if (now === briefly) return; briefly = now; for (const id of ['pendant', 'dash']) document.getElementById(id)?.toggleAttribute('data-brief', now); };
  function draw() {
    if (carry.moving) return;
    drawAll();
    fillIn();
    carry.mark();
  }
  function drawAll() {
    if (drag?.moving) return; // The finger is on something that this would replace.
    const windows = windowed(), below = belowChest(), covered = open && !windows && !below;
    hud.classList.toggle('with-windows', open && windows);
    if (!open) hud.classList.remove('bar-in-bag');
    put(hotbar, covered ? '' : unfolds() + slots(true) + (open ? '' : freshSlot()));
    if (unfolded || below) raise();
    dashCalls = dashCalling(); energyCalls = energyCalling();
    const round = document.getElementById('pendant');
    if (round) round.dataset.call = energyCalls ? ENERGY_TAPS[energyCalls]() : '';
    if (round) round.dataset.name = energyCalls ? RELEASES[energyCalls].name : '';
    put(worn, covered ? '' : (game.gear ? toolSlots(game.bag, !open && hand === WAND, calls === WAND ? '<span class="call" style="--at: 14%"><kbd>B</kbd>Build with your wand!</span>' : '') : '') + gearSlots(game.worn, open ? undefined : slot => (swapsFor(slot).length ? 'Press to choose another' : 'Press to open the bag'), game.gear, game.gear, slot => backIn(game, slot), { ...(dashCalls && { boots: DASH_CALL }), ...(energyCalls && { pendant: powerIn(game.worn.pendant) ? energyCall(`<kbd>Shift</kbd> ${POWER_INFO[powerIn(game.worn.pendant)!].name}`) : ENERGY_CALLS[energyCalls] }) }));
    swaps.changed();
    satchel.hidden = small();
    hud.classList.toggle('small-bag', small()); hud.classList.toggle('below-chest', below); hud.classList.toggle('shows-rows', unfolded || below);
    hud.classList.toggle('one-bar', small());
    const wants = small() ? 5 : 9;
    if (wants !== bar.length && game.gear && isTest && performance.now() - askedAt > 700) { askedAt = performance.now(); app.ask('testing', { carry: { bar: wants } }); }
    put(ways, small() && !covered && !menus.onEdge ? menuButton() : '');
    const newOnes = fresh().length;
    if (!newPocket.flies) freshShown = newOnes;
    const isNew = Math.min(newOnes, freshShown), patches = canSew(game) ? newPatches.size : 0, pocket = canSew(game) && newPocket.waits, special = game.gear && !open ? bestRank(unseen) : null;
    satchel.classList.toggle('has-new', isNew > 0);
    satchel.setAttribute('aria-label', `Open the bag${isNew ? `. New recipes: ${isNew}` : ''}${patches ? `. New patches: ${patches}` : ''}${pocket ? '. A new pocket on your patchwork' : ''}${special ? '. A special find' : ''}`);
    put(satchel, `${isNew ? HALO : ''}<img src="${SATCHEL}" alt="" draggable="false"><kbd>I</kbd>${special ? `<i class="waits" data-rank="${special}">${gem(special)}</i>` : ''}${isNew + patches + +pocket ? sign(isNew + patches + +pocket) : ''}`);
    put(gathering, chosen.filter(id => game.recipes.has(id)).map(id => `<section class="${canMake(id) ? 'ready' : ''}"><h2>${picture(RECIPES[id].makes)}<span>${ITEMS[RECIPES[id].makes].name}</span><button type="button" data-untrack="${id}" aria-label="Unpin ${ITEMS[RECIPES[id].makes].name}" title="Unpin this recipe"><i class="tiny"></i></button></h2><ul>${needs(id, false, true)}</ul></section>`).join(''));
    if (!open) return;
    if (page === 'board' && !canSew(game)) page = 'items';
    if (small() && page === 'items' && !chest()) page = 'recipes';
    if (page === 'professions' && !menus.joined) page = 'items';
    if (page === 'recipes') looked = true;
    // The board is a page of its own, only where there is gear, or a window beside this one.
    const board = boardPage(), at = chest(), two = windows && roomForTwo(), own = !!board && apart && two && !at && !small();
    if (own && page === 'board') page = 'items';
    // The patchwork takes all the width there is, for what it does.
    if (open && wide !== (page === 'board')) { wide = page === 'board'; itemsPane.place(); }
    if ((own || page === 'board') && newPatches.size) { newPatches.clear(); kept.write('new-patches', []); draw(); return; }
    if (page === 'outfits' && waitsIn('outfits')) { for (const id of game.outfits) seenOutfits.add(id); kept.write('seen-outfits', [...seenOutfits]); draw(); return; }
    const waits = +newPocket.waits + newPatches.size;
    const joined = menus.joined, tab = small() ? page : joined ? page === 'cooking' ? 'recipes' : page === 'outfits' ? 'items' : page : page, choices = waitsIn('professions');
    const pages = at ? ['items'] as const : small() ? [...allMenus(), ...(page === 'outfits' && !has('outfits') ? ['outfits'] as const : [])] : (['items', 'board', 'recipes', 'cooking', 'outfits', 'professions'] as const).filter(id => (id !== 'board' || (board && !own)) && (id !== 'cooking' || (cookbook.has && !joined)) && (id !== 'outfits' || !joined) && (id !== 'professions' || (joined && has(id)))), names = { professions: `Professions${choices ? sign(choices) : ''}`, items: 'Inventory', board: `Patchwork<kbd aria-hidden="true">P</kbd>${waits ? sign(waits) : ''}`, recipes: `Recipes${isNew ? sign(isNew) : ''}`, cooking: 'Cooking', outfits: `Outfits${waitsIn('outfits') ? sign(waitsIn('outfits')) : ''}` }, keyed = (id: keyof typeof names) => (small() && (id === 'recipes' || id === 'cooking' || id === 'professions') ? `${id === 'recipes' ? nameOf(id) + (isNew ? sign(isNew) : '') : names[id]}<kbd aria-hidden="true">${MENU_KEYS[id]}</kbd>` : names[id]);
    const button = (what: string, label: string, icon: string) => `<button type="button" class="${what}" data-at="${what}" data-${what} aria-label="${label}" title="${label}">${icon}</button>`;
    put(itemsPane.body, `<div class="tabs ${pages.length > 3 ? 'four' : ''} ${pages.length > 4 ? 'five' : ''}" role="tablist">${pages.map(id => `<button type="button" role="tab" data-at="page-${id}" data-page="${id}" aria-selected="${tab === id}">${keyed(id)}</button>`).join('')}</div>
      ${board && two && !own && !at && !small() ? button('pull', 'Open the patchwork in a window of its own', `${OUT}<span>Patchwork beside this</span>`) : ''}${button('shut', at ? 'Close the chest and the bag' : 'Close the bag', CROSS)}
      <div class="lining ${page === 'board' ? 'has-board' : ''}">${page === 'board' || ((windows || small()) && page !== 'items') || (page === 'items' && gearTop.on && game.gear) ? '' : slots()}<div class="page">${page === 'items' ? items(carry) : page === 'board' ? '' : page === 'recipes' ? recipes() : page === 'cooking' ? onTop() ? topCooking(game.bag, dish, dishTab, seekDish, { all: ALL, tick: TICK }, dishCard(), bookSwitch(), menus.aside ? null : { by: dishesBy, row: sortRow(DISH_SORTS, dishesBy) }) : cookingPage(game.bag, dish, CROSS, TICK) : page === 'professions' ? professionsPage(trade, game.bag, everHad, game.land) : outfits()}<p class="hint" role="status">${page === 'items' ? itemsHint(carry) : hint()}</p></div></div>`);
    if (page === 'items') fillCard(); else if (page === 'recipes' && onTop()) fillRecipe(); else if (page === 'cooking' && onTop()) fillDish();
    if (!at || below) besideChest.hidden = true;
    crate.hidden = !at; pack.classList.toggle('with-chest', !!at);
    if (at) put(chestPane.body, small() ? crateOf(at, mine(), bar, carry.inChest(), warning, chestNote, button('shut', 'Close the chest', CROSS)) : `<div class="tabs"><button type="button" data-at="chest-title" aria-selected="true">Storage chest</button></div>${button('shut', 'Close the chest and the bag', CROSS)}<div class="lining"><div class="page">${chestPage(at, mine(), bar, carry.inChest(), warning, chestNote)}</div></div>`);
    beside.hidden = !own;
    bagShut &&= own;
    main.hidden = bagShut || below;
    hud.classList.toggle('bar-in-bag', windows && page === 'items' && !bagShut && !below);
    if (below && upWas !== up) { upWas = up; chestPane.place(); }
    if (own) put(boardPane.body, `<div class="tabs"><button type="button" data-at="title" aria-selected="true">Patchwork${waits ? sign(waits) : ''}</button></div>${button('dock', 'Put the patchwork back into the bag', BACK)}${button('away', 'Close the patchwork', CROSS)}<div class="lining has-board"><div class="page"></div></div>`);
    if (board) { const on = own || page === 'board', place = (own ? beside : main).querySelector('.page')!; if (on && board.element.parentElement !== place) place.prepend(board.element); if (on !== showsBoard) board.show(showsBoard = on); }
  }
  /** How many of a stack to drop, or to move between the bag and the chest. */
  function drawSplit() {
    if (parting && (parting.way === 'take' ? inChest(parting.item) : count(parting.item)) < 1) parting = null;
    const had = split.hidden;
    split.hidden = !parting; pack.inert = parting !== null;
    if (!parting) return;
    const { item, stack, way } = parting, has = way === 'take' ? inChest(item) : count(item), all = Math.min(has, stack?.count ?? Infinity), some = parting.some = Math.max(1, Math.min(all, parting.some)), range = split.querySelector('input')!;
    put(split.querySelector('header')!, `${picture(item)}<div><h2>${ITEMS[item].name}</h2><p>${way === 'take' ? `${has > some ? has - some : 'None'} left in the chest` : has > some ? `You keep ${has - some}` : 'You keep none'}</p></div>`);
    range.max = String(all); range.value = String(some);
    range.style.setProperty('--at', String(all > 1 ? (some - 1) / (all - 1) : 1));
    split.querySelector<HTMLButtonElement>('.less')!.disabled = some <= 1; split.querySelector<HTMLButtonElement>('.more')!.disabled = some >= all;
    const go = split.querySelector<HTMLButtonElement>('.go')!;
    go.textContent = way === 'take' ? `Take ${some}` : way === 'put' ? `Put in ${some}` : `Drop ${some}`;
    for (const e of [split, range]) e.setAttribute('aria-label', `How many to ${way === 'put' ? 'put in' : way}`);
    const near = small() && splitAt;
    split.classList.toggle('at-slot', !!near);
    if (had && near) { const card = split.querySelector<HTMLElement>('.card')!, { offsetWidth: w, offsetHeight: h } = card, mid = near.left + near.width / 2, x = Math.max(8, Math.min(innerWidth - w - 8, mid - w / 2)), below = near.top - h - 14 < 8; card.style.setProperty('--x', `${x}px`); card.style.setProperty('--y', `${below ? near.bottom + 14 : near.top - h - 14}px`); card.style.setProperty('--tail', `${mid - x}px`); card.classList.toggle('below', below); }
    if (had) go.focus({ preventScroll: true });
  }

  // ---- doing ----
  /** Nothing is gray: a tab or a search lasts only until the bag closes, or people wonder why everything is gray. */
  const everything = () => { group = null; search = ''; };
  /** Shows or hides the windows and draws them. from: how far the bag was scrolled, when that is known already. */
  function appear(from: typeof wasAt) {
    wasAt = from;
    try {
      pack.hidden = !open;
      if (!open && chestWindow.on !== null) { app.ask('storage', { chest: chestWindow.on, shut: true }); chestWindow.on = null; warning = chestNote = null; itemsPane.lend(null); chestPane.lend(null); }
      if (open) { itemsPane.place(); boardPane.place(); chestPane.place(); }
      if (!open && showsBoard) anyBoard()?.show(showsBoard = false);
      // Nothing behind the bag can be reached with the Tab key.
      switchOff(hud, open, other => [pack, split, ghost, leaves.front].includes(other as HTMLElement) || (windowed() && [hotbar, worn, satchel, ways].includes(other as HTMLElement)) || (other === hotbar && belowChest()));
      draw();
    } finally { wasAt = null; }
  }
  /** straight: right to the page it is on, also when there is something new on another one. */
  function show(value: boolean, straight = false) {
    if (open === value) return;
    if (!value) { craftShow.clear(); nextCraft = null; benchAt = null; times = 1; toPlace = crafted = null; crafting = 0; }
    const isNew = fresh();
    if (!value && looked && isNew.length) markOld(isNew);
    looked = false; places = null; arriving = value && !straight && isNew.length > 0 && !chest();
    if (arriving) page = 'recipes';
    // A new needle: the bag opens at the board, once.
    if (value && !straight && begins && canSew(game) && !chest()) { if (!apart || !roomForTwo()) page = 'board'; arriving = begins = false; }
    satchel.classList.remove('landed');
    if (value) unfold(false);
    if (value) gift.hide(); else { unseen.clear(); tellsOn = glimpsed = glimpsedDish = null; recipeTab = dishTab = null; seekDish = ''; stays = false; seek = patchSeek = ''; trail = []; everything(); }
    if (page === 'outfits') { seen = clad(); seenFor = 0; }
    open = value; bagShut = false; landed = null; shown = null; note = ''; parting = falling = null; drawSplit(); drop(); carry.let();
    if (!open) closedAt = scrolled(itemsPane.body);
    // With a chest the bar below the windows changes as they open, so there they have to look again.
    if (open && !chest()) roomOnce(() => appear(closedAt)); else appear(null);
    arriving = false;
    if (open) for (const pocket of pack.querySelectorAll('.pocket.new')) { const { left, top, width, height } = pocket.getBoundingClientRect(); leaves.burst(left + width / 2, top + height / 2, { count: 26, speed: 900, unit: width / 300, from: 110, seconds: 1.7 }); }
    if (open) (main.hidden ? crate : main).querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
  }
  /** stack: which one of the item. */
  function move(item: ItemId | null, slot: number, swap = false, stack?: Stack) {
    if (item !== null && toolOf(item)) {
      note = `Your ${ITEMS[item].name} has a place of its own, left of what you wear. ${toolOf(item) === 'wand' ? touch ? 'Tap it there to build.' : 'Press B to build.' : 'It works by itself.'}`;
      if (!open) app.say(note);
      return;
    }
    if (item !== null && isKeepsake(item)) { note = `${STAYS}your ${ITEMS[item].name} takes no space and needs no slot.`; if (!open) app.say(note); return; }
    const there = inSlot(slot), from = slotBox(slot);
    if (item !== null && slot === FRESH) { note = 'This slot is only for what you just made or found.'; return; }
    if (item !== null && there === item) return;
    const kept = slotted.keeps?.[slot];
    if (item !== null && kept && kept !== item) { note = `${keptFor(kept)}.`; if (!open) app.say(note); return; }
    const held = inSlot(hand), way = { swap, from: stack?.slot ?? null, started: stack?.started ?? false }, next = slot === FRESH ? slotted : rearrange(mine(), slotted, item, slot, way), had = there ? slotsWith(bar, there).length : 0;
    if (!next) { if (open) note = 'Your inventory is full.'; else app.say(NO_ROOM); return; }
    if (slot === FRESH) made = null;
    lay(next);
    // What you just crafted stays in your hand when it gets a place in the bar.
    if (item !== null && item === made) { made = null; if (hand === FRESH) hand = slot; }
    if (hand !== null && inSlot(hand) !== held) take(null);
    app.ask('bag', { item, slot, ...way });
    // What had this slot is only in the bag now, so show where. In the open bag carry.ts does.
    if (!open && !unfolded && there && (slot === FRESH ? !bar.includes(there) : slotsWith(bar, there).length < had) && there !== made) { draw(); if (from && count(there)) fly(there, from, homeOf(there)); }
  }
  /** Takes a stack out of the bar, back into the bag. It stays when the bag is full. */
  function remove(slot: number) {
    if (drag || !inSlot(slot)) return;
    note = '';
    move(null, slot);
    draw();
  }
  /** Takes the wand in hand to build, or puts it away. In worlds without gear it is in the bar. */
  function build(): boolean {
    const slot = game.gear ? WAND : bar.indexOf('builders_wand');
    if (!count('builders_wand') || slot < 0) return false;
    if (open) show(false);
    unfold(false); // Opening it ends building (tray.ts).
    leaveBench();
    tip?.hide(); // It would cover the pieces to choose from.
    take(slot);
    return true;
  }
  furnishing.empties = folds => { if (folds) unfold(false); take(null); };
  wand.start = () => { if (inSlot(hand) !== 'builders_wand') build(); };
  wand.stop = () => { if (inSlot(hand) === 'builders_wand') take(null); };
  /** Whether what comes off has a free slot. If not, the line below says so at once, because what the server says is behind the window. */
  function spares(next: Worn): boolean {
    if (!open || !gearTop.on || !game.gear || changesWell(game.bag, openTo(slotted, null), game.worn, next, stacksGrow())) return true;
    note = NO_SLOT; draw();
    return false;
  }
  /** Empties a slot of what you wear. A weapon for both hands goes off from the off-hand's slot too, which it fills. */
  function takeOff(slot: string): boolean {
    const item = heldIn(game.worn, slot as WearSlot), from = item && slotFor(item);
    if (!from) return false;
    if (!spares({ ...game.worn, [from]: null })) return true;
    if (!offAtOnce(app, from)) app.ask('gear', { off: from });
    return true;
  }
  /** Puts back on what was in an empty slot last. */
  function putBack(slot: WearSlot) { const item = backIn(game, slot); if (item) wear(item, slotFor(item)!); }
  /** Puts an item on, if it belongs in that slot. */
  function wear(item: ItemId, slot: string) {
    if (slotFor(item) !== slot || !spares({ ...game.worn, ...(takesBoth(item) && { offhand: null }), [slot]: item }) || wearsAtOnce(app, item)) return;
    app.ask('gear', { wear: item });
  }
  /** What else in the bag goes into a slot of what you wear, and the row that shows it over that slot while the bag is closed. In a fight it only comes up for a click, so that it isn't in the way of a mouse that goes past. */
  const swapsFor = (slot: WearSlot) => listItems(game.bag).map(([item]) => item).filter(item => slotFor(item) === slot && heldIn(game.worn, slot) !== item).sort(byKind);
  const swaps = new SwapRow(hud, { others: swapsFor, wear, may: () => !busy() && !card.open && !fightOf(game).isDown, mayRest: () => !inFight() });
  /** Puts some of an item into the open chest. The rules say what is in both afterwards. */
  function putIn(item: ItemId, some: number, stack?: Stack) {
    if (!canStore(item)) { note = keeps(item); return; }
    if (some < 1) return;
    if (stack && stack.slot !== null && some >= stack.count) lay(without(mine(), slotted, stack.slot));
    carry.expects('chest', item, some);
    app.ask('storage', { chest: chestWindow.on, put: item, count: some, from: stack?.slot ?? null });
  }
  /** Takes some out of it. With a slot of the bar they go there. */
  function takeOut(item: ItemId, some: number, slot: number | 'bag' | null = null) {
    if (some < 1) return;
    carry.expects('mine', item, some);
    app.ask('storage', { chest: chestWindow.on, take: item, count: some, bag: true });
    if (typeof slot === 'number' && slot !== FRESH && !toolOf(item)) app.ask('bag', { item, slot, swap: false, from: null, started: false });
  }
  const rare = rareSwitch(() => draw(), asks => { app.ask('testing', { carry: asks }); if ('load' in asks) setTimeout(() => carry.tidy(false), 300); });
  chestWindow.toggle = id => {
    const was = chestWindow.on;
    show(false);
    if (was === id) return;
    chestWindow.on = id; page = 'items'; group = null; upWas = '';
    // The chest on the left and the bag on the right, in the middle of the screen. The bag goes back to its place afterwards.
    const both = ({ x, y, w, h }: ReturnType<typeof room>) => {
      const wide = Math.min(850, w * (0.66)), left = Math.min(420, w - wide - 10), tall = Math.min(h, 660), start = x + (w - wide - left - 10) / 2, top = y + (h - tall) / 2;
      return { left: { x: start, y: top, w: left, h: tall }, right: { x: start + left + 10, y: top, w: wide, h: tall } };
    };
    // On the page with gear at the top the bag stays at the left, where it always is, and the chest stands where the card was.
    const three = ({ x, y, w, h }: ReturnType<typeof room>) => {
      const bag = Math.max(Math.min(500, w * 0.6), Math.min(640, w * 0.46)), box = Math.min(400, w - bag - 10), tip = Math.min(300, w - bag - box - 20), all = bag + box + 10 + (tip >= LEAST_TIP ? tip + 10 : 0), tall = Math.min(h, 660), start = x + (w - all) / 2, top = y + (h - tall) / 2;
      return { bag: { x: start, y: top, w: bag, h: tall }, chest: { x: start + bag + 10, y: top, w: box, h: tall }, tip: tip >= LEAST_TIP ? { x: start + bag + box + 20, y: top, w: tip, h: tall } : null };
    };
    const now = gearTop.on && game.gear;
    // With the small inventory the chest stands right above its rows, as wide as they are.
    const above = ({ x, y, w, h }: ReturnType<typeof room>) => { const up = (hotbar.querySelector<HTMLElement>('.unfolded')?.offsetHeight ?? 0) + 46, wide = Math.min(w, Math.max(480, hotbar.offsetWidth)), one = hotbar.offsetWidth / 1284, rows = carry.inChest().length / 9, tall = Math.max(320, Math.min(h - up - 90 * one, (142 + 137 * Math.min(rows, 5)) * one)); return { x: x + (w - wide) / 2, y: y + h - up - tall, w: wide, h: tall }; };
    chestPane.lend(all => (small() ? above(all) : now ? three(all).chest : both(all).left)); itemsPane.lend(all => (now ? three(all).bag : both(all).right));
    const tip = now && !small() && windowed() ? three(room()).tip : null;
    besideChest.hidden = !tip;
    if (tip) Object.assign(besideChest.style, { left: `${tip.x}px`, top: `${tip.y}px`, width: `${tip.w}px`, height: `${tip.h}px` });
    show(true);
  };
  chestWindow.says = text => {
    if (!chest()) { app.say(`Wim: ${text}`); return; }
    warning = text; draw();
    setTimeout(() => { if (warning === text) { warning = null; draw(); } }, WARNS_MS);
  };
  chestWindow.notes = text => {
    chestNote = text; draw();
    setTimeout(() => { if (chestNote === text) { chestNote = null; draw(); } }, NOTES_MS);
  };
  /** Drops one of an item in front of you at once, and asks how many of a stack. */
  function dropFrom(item: ItemId, stack?: Stack) {
    const all = stack?.count ?? count(item);
    note = '';
    if (!canPutDown(item)) note = keeps(item); else if (all > 1) parting = { item, some: 1, stack, way: 'drop' }; else if (all) letGo(item, 1, stack);
    draw(); drawSplit();
  }
  function letGo(item: ItemId, some: number, stack?: Stack) {
    falling = { item, had: count(item) };
    if (stack && stack.slot !== null && some >= stack.count) lay(without(mine(), slotted, stack.slot));
    app.ask('bag', { drop: item, count: some, from: stack?.slot ?? null });
  }
  /** Takes a slot in hand, or puts it away if it was in hand already. */
  function take(slot: number | null) {
    const item = inSlot(slot), was = hand, place = game.gear && item && count(item) ? slotFor(item) : undefined;
    // Gear that lies in the bar is put on by its key, and what you wore comes there in its place.
    if (place) { wear(item!, place); return; }
    hand = item && (slot !== hand || handed) && count(item) ? slot : null;
    handed = false; waits = back = null;
    if (was === FRESH) clears();
    tell();
    app.aim(hand !== null && item && itemInfo(item).use ? item : null); // This also draws.
    peek();
  }
  /** What works in your hand: things to place, plant or eat, and the few that are used on something else. */
  const isHandy = (item: ItemId) => !toolOf(item) && !slotFor(item) && (itemInfo(item).use !== undefined || isEdible(item) || threadLevel(item) > 0 || item === 'stone_wall' || item === 'rose_binding');
  /** When and where a click last took something out of the inventory. */
  let reached = { at: -1e9, x: 0, y: 0 };
  /** A click in the inventory takes something in hand at once and closes that, so nobody has to move it into the bar first. Tobias asked for it. from: its slot, if it lies in the bar. False if it does nothing in a hand. */
  function reaches(item: ItemId, from: number | null = null, at?: { x: number; y: number }): boolean {
    if (!isHandy(item) || !count(item)) return false;
    const held = inSlot(hand), was = hand === LOOSE || held === item ? back : held && hand !== null ? { item: held, slot: hand, bar, had: count(held) } : waits;
    const slot = from ?? (item === made ? FRESH : bar.indexOf(item));
    if (at) reached = { at: performance.now(), ...at };
    leaveBench();
    if (open) show(false);
    unfold(false); tip?.hide();
    hand = null;
    if (slot < 0) loose = item;
    take(slot < 0 ? LOOSE : slot);
    back = was?.item === item ? null : was;
    return true;
  }
  /** Puts away what you hold. What you held before comes back in the next picture (makeWay). */
  function letGoOf() { const then = back; take(null); waits = then; draw(); }
  const isSecondHalf = (e: MouseEvent) => performance.now() - reached.at < DOUBLE.ms && Math.hypot(e.clientX - reached.x, e.clientY - reached.y) < DOUBLE.near;
  for (const type of ['pointerdown', 'mousedown', 'click'] as const) addEventListener(type, e => {
    if ((e.target as Element).id !== 'view' || !isSecondHalf(e)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
  /** Nobody holds a weapon and something of the bar at once. Whoever takes something in hand between two swings puts the weapon away (view/features/combat.ts), until the next one. */
  function makeWay(now: number) {
    const fight = fightOf(game), drawn = game.me?.holds ? game.me.drawn : 0, swing = fight.swings.get(game.you);
    const comes = drawn > out || (swing !== swung && swing !== undefined && swing.weapon !== 'fists');
    out = drawn; swung = swing;
    if (comes) putAside();
    if (waits) follow(waits);
    if (!waits || drawn > 0 || open || busy() || moments.inFight(game, now)) return;
    const then = back; take(waits.slot); back = then;
  }
  /** Keeps to the same stack wherever people drag it, as an item can have several. One that left the bar no longer waits, but after one that was used up comes the next, as in your hand. */
  function follow(was: NonNullable<typeof waits>) {
    const { item } = was, n = count(item);
    let { slot } = was;
    if (inSlot(slot) !== item) {
      slot = bar.findIndex((other, i) => other === item && was.bar[i] !== item);
      if (slot < 0 && (was.slot === FRESH || n < was.had)) slot = bar.indexOf(item);
    }
    waits = slot < 0 ? null : { item, slot, bar, had: n };
  }
  function putAside() { const item = inSlot(hand), slot = hand; if (!item || slot === null) return; const then = back; take(null); waits = { item, slot, bar, had: count(item) }; back = then; }
  /** What you crafted more of and have in the bar anyway gives up the slot for new things once you put it away. */
  function clears() { if (hand !== FRESH && made && bar.includes(made)) { made = null; app.ask('bag', { item: null, slot: FRESH }); } }
  /** The scroll wheel goes through what is in the bar, and between the last and the first through empty hands. */
  function turn(way: 1 | -1) {
    if (busy()) return;
    const stops = [null, ...[...bar.keys(), FRESH].filter(slot => { const item = inSlot(slot); return item && count(item) && !(game.gear && slotFor(item)); })], at = Math.max(0, stops.indexOf(hand ?? waits?.slot ?? null));
    const next = stops[(at + way + stops.length) % stops.length]!;
    if (next === hand) return;
    leaveBench();
    tip?.hide();
    turning = true; take(next); turning = false;
    clearTimeout(rests);
    rests = window.setTimeout(() => { tell(); peek(); }, RESTS_MS);
  }
  function choose(id: RecipeId) {
    const on = !chosen.includes(id);
    if (on && chosen.length >= MOST_CHOSEN) { note = `You can pin ${MOST_CHOSEN} recipes at most. Unpin one first.`; draw(); return; }
    note = '';
    chosen = on ? [...chosen, id] : chosen.filter(other => other !== id);
    app.ask('bag', { recipe: id, on });
    const from = pack.querySelector(`.flag[data-choose="${id}"]`)?.getBoundingClientRect();
    draw();
    // It lands on the list that it adds to, so that people see where to find it.
    const list = gathering.querySelector(`[data-untrack="${id}"]`)?.closest('section');
    if (on && from && list) fly(RECIPES[id].makes, from, list.querySelector('h2'), () => list.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], 350));
  }

  // ---- pressing ----
  hotbar.addEventListener('click', e => {
    const on = (e.target as Element).closest<HTMLElement>('.unfold, .folds, [data-menus], [data-tidy], [data-outfits], [data-section]');
    if (on) {
      on.blur();
      if (on.dataset.menus !== undefined) allOfThem();
      else if (on.dataset.outfits !== undefined) openOutfits();
      else if (on.dataset.section) { const id = on.dataset.section as Section; spread = spread === id ? null : id; tip?.hide(); draw(); }
      else if (on.dataset.tidy) { if (isSort(on.dataset.way)) sortedBy = on.dataset.way; carry.tidy(false); }
      else { leaveBench(); if (small()) toggle(); else unfold(!unfolded); }
      return;
    }
    // Beside another menu the hotbar brings the inventory back, where things are moved.
    if (open && small() && !chest()) { show(false); unfold(true); return; }
    if (open) { pressed(e); return; }
    if (unfolded) { if (carry.pressed(e)) (document.activeElement as HTMLElement | null)?.blur(); return; }
    // Letting go took it in hand and closed the inventory, and this click belongs to the same press.
    if (isSecondHalf(e)) return;
    if (swallow) { swallow = false; return; }
    const slot = (e.target as Element).closest<HTMLElement>('[data-slot]');
    if (slot) { leaveBench(); if (Number(slot.dataset.slot) === LOOSE) letGoOf(); else take(Number(slot.dataset.slot)); (document.activeElement as HTMLElement | null)?.blur(); }
  });
  satchel.addEventListener('click', () => { leaveBench(); toggle(true); });
  ways.addEventListener('click', e => { const on = (e.target as Element).closest<HTMLElement>('[data-menus]'); if (on) { on.blur(); allOfThem(); } });
  handOver.showRecipe = id => {
    leaveBench();
    if (chest()) show(false);
    show(true); bagShut = false; page = 'recipes'; seek = patchSeek = ''; trail = []; shown = id; dish = null; draw();
    main.querySelector(`[data-recipe="${id}"]`)?.scrollIntoView({ block: 'center' });
  };
  handOver.atBench = id => {
    if (!small() || !game.gear) return false;
    if (open && benchAt === id) { show(false); return true; }
    if (open) show(false);
    const { wants } = handOver, now = wants && performance.now() < wants.until && game.recipes.has(wants.recipe) ? wants.recipe : null;
    handOver.wants = null; benchAt = id; craftSounds.wake(); page = 'recipes';
    show(true, true); bagShut = false; page = 'recipes'; seek = patchSeek = ''; trail = []; shown = now; dish = null; times = 1; looked = true; draw();
    if (now) main.querySelector(`[data-recipe="${now}"]`)?.scrollIntoView({ block: 'center' });
    return true;
  };
  handOver.crafted = (done, many) => {
    if (benchAt === null && performance.now() >= crafting) return false;
    crafting = 0;
    if (!done) { nextCraft = null; draw(); return true; }
    const { makes } = RECIPES[done], other = shown !== null && done !== shown;
    const from = main.querySelector(other ? `.makes [data-jump="${done}"] > :is(img, .no-picture)` : '.makes header > :is(img, .no-picture)')?.getBoundingClientRect();
    if (!other) { times = 1; crafted = done; toPlace = itemInfo(makes).use && !isPatch(makes) ? makes : null; }
    draw();
    craftShow.done(picture(makes), many * givesFor(done), from, many ? at => handOver.made(makes, at) : null);
    const again = nextCraft; nextCraft = null;
    if (again && craftButton(again.id, again.part)?.matches(':not(:disabled, [aria-disabled="true"])')) craftHere(again.id, again.many, again.part);
    return true;
  };
  handOver.showDish = id => {
    leaveBench();
    if (chest()) show(false);
    bagShut = false; cookbook.show(id);
    main.querySelector(`[data-dish="${id}"]`)?.scrollIntoView({ block: 'center' });
  };
  handOver.showCard = on => tip?.peek(on, TIP_MS);
  /** Opens the bag, always at the items because Tobias asked for that, or closes everything. From another page it goes to the items first, and while only something beside it is open, the bag comes back.
   * marked: for its button, whose sign for new recipes leads to those, and which opens at the board once for a new needle. */
  function toggle(marked = false) {
    if (small()) { if (open) { const was = chest(); show(false); if (was) return; } unfold(!unfolded); return; }
    if (open && !bagShut && page === 'items') { show(false); return; }
    page = 'items'; shown = dish = null; trail = [];
    if (open) { bagShut = false; note = ''; draw(); } else show(true, !marked);
  }
  // Never lights up one kind by itself: only a click on a tab beside the pockets does.
  worn.addEventListener('click', e => { const on = e.target as Element, tool = on.closest<HTMLElement>('[data-tool]'); if (tool?.dataset.tool === 'wand' && build()) return; if (tool && !open && !unfolded) { tool.blur(); app.say(toolSays(game.bag, tool.dataset.tool as ToolSlot)); return; } const slot = on.closest<HTMLElement>('[data-wear]'); if (!open && slot && swaps.press(slot.dataset.wear as WearSlot)) { slot.blur(); return; } if (open && !tool && !(small() && !chest())) pressed(e); else if (small() && (tool || slot)) { leaveBench(); unfold(true); } else if (tool || on.closest('[data-wear]')) { leaveBench(); page = 'items'; if (open) draw(); else show(true, true); } });
  behind.addEventListener('click', () => { if (swallow) swallow = false; else if (carry.held) { carry.let(); draw(); } else show(false); });
  main.addEventListener('input', e => { if ((e.target as Element).closest('.patchwork')) return; const { name, value } = e.target as HTMLInputElement; if (name === 'patch-recipes') { seekPatch(value); return; } if (name === 'recipe-filter') seek = value; else if (name === 'dish-filter') seekDish = value; else search = value; draw(); if (name === 'recipe-filter' || name === 'dish-filter') main.querySelector('.pockets')?.scrollTo(0, 0); });
  /** Gives the patchwork its own window, or puts it back. */
  function setApart(value: boolean) { apart = value; kept.write('board-apart', value); if (value) boardPane.raise(); else { page = 'board'; if (little()) itemsPane.forget(); } draw(); }
  /** Both windows next to each other, as large as the screen allows. */
  function sideBySide() {
    const { x, y, w, h } = room(), wide = Math.max(430, Math.min(860, w * 0.56)), tall = Math.min(h, 780), left = Math.min(780, w - wide - 10), start = x + (w - wide - left - 10) / 2, top = y + (h - tall) / 2;
    itemsPane.place({ x: start, y: top, w: left, h: tall }, true); boardPane.place({ x: start + left + 10, y: top, w: wide, h: tall }, true);
  }
  // Pull the tab Patchwork out of the large bag's window, and it becomes one. With the small inventory every tab moves the window.
  // The button that crafts answers as it goes in, and every press counts, however quickly they come.
  main.addEventListener('pointerdown', e => {
    clickedFor = false; craftHeld = null;
    const button = (e.target as Element).closest<HTMLElement>('[data-craftnow]:not(:disabled), .makes [data-quick]');
    if (e.button === 0 && button) { craftHeld = { button, pointer: e.pointerId, redrawn: false }; craftSounds.play('press', false); }
  });
  addEventListener('pointerup', e => {
    const held = craftHeld; if (held?.pointer !== e.pointerId) return;
    craftHeld = null;
    if (held.redrawn && held.button.contains(document.elementFromPoint(e.clientX, e.clientY))) { held.button.click(); clickedFor = true; }
  });
  main.addEventListener('click', e => { if (clickedFor && e.isTrusted && (e.target as Element).closest('[data-craftnow]')) { clickedFor = false; e.stopImmediatePropagation(); } }, true);
  let pulled: { id: number; x: number; y: number } | null = null;
  main.addEventListener('pointerdown', e => { if (e.button === 0 && windowed() && roomForTwo() && !apart && !small() && (e.target as Element).closest('[data-page="board"]')) pulled = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  addEventListener('pointermove', e => {
    if (pulled?.id !== e.pointerId || Math.hypot(e.clientX - pulled.x, e.clientY - pulled.y) < 18) return;
    pulled = null; swallow = true; page = 'items';
    boardPane.place();
    const { w, h } = boardPane.box!;
    boardPane.place({ x: e.clientX - 110, y: e.clientY - 24, w, h });
    setApart(true);
    boardPane.grab(e, '');
  });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => { if (pulled?.id === e.pointerId) pulled = null; if (swallow) setTimeout(() => { swallow = false; }); });
  onRoom(() => { const { on } = chestWindow; if (on !== null) { show(false); chestWindow.toggle(on); } else if (open) { show(false); show(true); } else draw(); });
  function pick(id: RecipeId) { shown = id; times = 1; toPlace = crafted = null; draw(); main.querySelector(`[data-recipe="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
  function pressed(e: Event) {
    if (swallow) { swallow = false; return; }
    if (page === 'items' && carry.pressed(e as MouseEvent)) return;
    const button = (e.target as Element).closest('button'), data = button?.dataset ?? {};
    note = '';
    if (data.across !== undefined || data.drop) { if (data.drop) carry.drop(); else carry.across(); draw(); return; }
    // A button of the card that only showed: from now on it stays.
    if (page === 'recipes' && !shown && onTop() && button?.closest('.makes')) shown = glimpse();
    if (data.shelf) { recipeTab = data.shelf === 'all' || data.shelf === recipeTab ? null : data.shelf; shown = null; seek = patchSeek = ''; draw(); main.querySelector('.pockets')?.scrollTo(0, 0); return; }
    if (data.cook) { dishTab = data.cook === 'all' || data.cook === dishTab ? null : data.cook; dish = null; seekDish = ''; draw(); main.querySelector('.pockets')?.scrollTo(0, 0); return; }
    if (data.stove !== undefined) { walkToStove(); return; }
    if (data.change !== undefined) { changePage(); rare.changed(); const { on } = chestWindow; if (on === null) draw(); else { show(false); chestWindow.toggle(on); } return; }
    if (data.deed !== undefined) { const item = tellsOf(); if (item) { deedFor(item)?.run(); lets(item); } draw(); return; }
    if (data.tidy) { if (isSort(data.way)) sortedBy = data.way; carry.tidy(data.tidy === 'chest'); return; }
    // A chest and the bag beside it close as one. Beside the patchwork, the bag closes only its own window.
    if (data.shut !== undefined) {
      if (chest() || !windowed() || beside.hidden) { show(false); return; }
      drop(); carry.let(); everything(); bagShut = true; draw();
      return;
    }
    // Back to the world, to see what it does.
    // Only a keyboard gets here: a mouse or a finger began with the press.
    if (isFood(data.eat)) { if ((e as MouseEvent).detail === 0) bites(data.eat); return; }
    if (data.pull !== undefined) { page = 'items'; sideBySide(); setApart(true); return; }
    if (data.dock !== undefined) { setApart(false); return; }
    if (data.away !== undefined && bagShut) { show(false); return; }
    if (data.away !== undefined) { apart = false; kept.write('board-apart', false); draw(); return; }
    const at = chest();
    if (at && (data.match !== undefined || data.all !== undefined)) { const stay = data.match === undefined ? null : staying(at, mine(), bar); if (stay) chestWindow.notes(stay); for (const [item, n] of listItems(data.all === undefined ? matchingIn(at, mine(), bar) : contents(at))) carry.expects(data.all === undefined ? 'chest' : 'mine', item, n); app.ask('storage', { chest: at.id, ...(data.all === undefined ? { match: true } : { all: true }) }); draw(); return; }
    if (data.outfit !== undefined) { const next = game.outfits.find(id => id === data.outfit) ?? null; if (next !== seen) seenFor = 0; seen = next; if (onTop() && next !== clad()) app.ask('outfits', { wear: next }); }
    else if (data.puton !== undefined) { app.ask('outfits', { wear: seen }); seenFor = 0; }
    else if (data.page) { carry.let(); if (data.page === 'outfits') { seen = clad(); seenFor = 0; } if (data.page === 'professions') openTrade(firstTrade(game.bag)); page = data.page === 'recipes' || data.page === 'cooking' || data.page === 'outfits' || data.page === 'board' || data.page === 'professions' ? data.page : 'items'; shown = dish = null; trail = []; }
    else if (isPart(data.part)) { trades.open.set(data.part, !isOpen(data.part)); draw(); return; }
    else if (isCraft(data.profession) || data.profession === BUILDING) { openTrade(data.profession); draw(); main.querySelector('.craft')?.scrollTo(0, 0); return; }
    else if (isComfort(data.comfort)) { app.ask('houses', { pick: data.comfort }); return; }
    else if (isKnack(data.knack)) { app.ask('knacks', { pick: data.knack, ...('free' in data && { free: true }) }); return; }
    else if (isDishId(data.todish)) { page = 'cooking'; dish = data.todish; }
    else if (data.order) { if (page === 'cooking' && isDishSort(data.order)) dishesBy = data.order; else if (isRecipeSort(data.order)) { recipesBy = data.order; if (places) places.can = null; } draw(); main.querySelector('.pockets')?.scrollTo(0, 0); return; }
    else if (data.group) { group = isTab(data.group) && data.group !== group ? data.group : null; stays = false; draw(); main.querySelector('.pockets')?.scrollTo(0, 0); return; }
    else if (isRecipeId(data.make)) { app.ask('crafting', { make: data.make, count: 1 }); return; }
    else if (isRecipeId(data.choose)) { choose(data.choose); return; }
    else if (isRecipeId(data.quick)) { if ((e as MouseEvent).detail < 2) craftHere(data.quick, Number(data.times), true); return; }
    else if (isRecipeId(data.craftnow)) { if ((e as MouseEvent).detail < 2 || times < 2) { shown = data.craftnow; craftHere(data.craftnow, times); } return; }
    else if (isItemId(data.usenow)) { const item = data.usenow; show(false); handOver.takeUp(item); return; }
    else if (data.times !== undefined) { times = Number(data.times); shown ??= glimpse(); draw(); return; }
    else if (isRecipeId(data.walk)) { walkToBench(data.walk); return; }
    else if (data.back !== undefined && dish) { const id = dish; dish = null; draw(); main.querySelector<HTMLElement>(`[data-dish="${id}"]`)?.focus({ preventScroll: true }); return; }
    else if (page === 'cooking' && sortClick(e.target as Element)) { dish = null; draw(); return; }
    else if (isAboutDish(data.dish)) { dish = data.dish === dish && onTop() ? null : data.dish; draw(); main.querySelector(`[data-dish="${dish}"]`)?.scrollIntoView({ block: 'nearest' }); return; }
    else if (data.back !== undefined) { const id = shown; shown = null; trail = []; draw(); main.querySelector<HTMLElement>(`[data-recipe="${id}"]`)?.focus({ preventScroll: true }); return; }
    else if (isRecipeId(data.recipe)) { trail = []; pick(data.recipe); return; }
    else if (isRecipeId(data.jump) && shown) { trail.push(shown); seek = patchSeek = ''; pick(data.jump); return; }
    else if (data.whence !== undefined) { pick(trail.pop()!); return; }
    // Beside another page, what you wear and the bar bring back the page where things are moved.
    else if (data.wear || data.slot) page = 'items';
    draw();
  }
  main.addEventListener('click', pressed); crate.addEventListener('click', pressed); beside.addEventListener('click', e => { if ((e.target as Element).closest('[data-dock], [data-away]')) pressed(e); });
  // A right click puts on what can be worn, takes off what you wear, and does nothing else, because Tobias asked for that. Only beside an open chest it still moves a part of a stack to the other side. A long press on a touch screen comes here too, but there it is the start of a drag.
  /** A slot of the hotbar is kept for what lies in it, or for anything again. Whether there was something to change. */
  function keepSlot(slot: number): boolean {
    const now = slotted.keeps?.[slot] ?? null, item = inSlot(slot), next = keep(slotted, slot, !now);
    if (!game.gear || next === slotted) return false;
    lay(next); app.ask('bag', { keeps: slot, on: !now });
    app.say(now ? `Slot ${slot + 1} is free for anything again.` : `Slot ${slot + 1} is kept for ${ITEMS[item!].name}, also when you run out.`);
    draw();
    return true;
  }
  const second = (e: MouseEvent) => {
    e.preventDefault();
    if (touch || drag || carry.moving || beside.contains(e.target as Node)) return;
    carry.let();
    const mark = (e.target as Element).closest<HTMLElement>('#hotbar .strap [data-slot]')?.dataset.slot;
    if (mark && !(chest() && inSlot(Number(mark))) && keepSlot(Number(mark))) return;
    const { item, slot, wear: off, nth, stored } = (e.target as Element).closest<HTMLElement>('[data-item], [data-slot], [data-wear], [data-stored]')?.dataset ?? {};
    if (off) { if (!takeOff(off)) putBack(off as WearSlot); draw(); return; }
    const own = stored ? null : slot ? inSlot(Number(slot)) : item, goes = isItemId(own) && count(own) ? slotFor(own) : undefined;
    if (goes) { note = ''; wear(own as ItemId, goes); draw(); return; }
    // Beside an open chest it moves a part of a stack to the other side.
    if (chest()) {
      const from = slot ? Number(slot) : null, it = stored ?? item ?? inSlot(from), stack = !isItemId(it) || stored ? undefined : from === null ? stacksOf(it)[Number(nth) || 0] : stackIn(from), all = !isItemId(it) ? 0 : stored ? shelf(it, Number(nth) || 0) : stack?.count ?? 0;
      if (!isItemId(it) || !all) return;
      note = ''; splitAt = (e.target as Element).closest('[data-item], [data-slot], [data-stored]')!.getBoundingClientRect();
      if (!stored && !canStore(it)) note = keeps(it); else if (all > 1) parting = { item: it, some: Math.ceil(all / 2), stack: stack ?? { count: all, slot: null, started: false }, way: stored ? 'take' : 'put' }; else if (stored) takeOut(it, 1); else putIn(it, 1, stack);
      draw(); drawSplit();
      return;
    }
  };
  /** Q in the open bag drops what is in hand, or else what the mouse is on, in the bag or in the bar: one at once, and of a stack it asks how many. all: the whole stack at once. */
  function dropPointed(all: boolean) {
    const { held } = carry, slotOn = held ? null : hud.querySelector<HTMLElement>('#bag .items [data-item]:hover, #hotbar .unfolded [data-item]:hover, #hotbar [data-slot]:hover, #bag .items [data-slot]:hover'), on = slotOn?.dataset;
    if (held && (held.from.in === 'worn' || held.from.in === 'chest')) return;
    const slot = on?.slot ? Number(on.slot) : null, item = held?.item ?? (slot === null ? on?.item : inSlot(slot));
    if (!isItemId(item) || !count(item)) return;
    const stack = held ? held.stack : slot === null ? stacksOf(item)[Number(on?.nth) || 0] : stackIn(slot);
    carry.let(); splitAt = slotOn?.getBoundingClientRect() ?? null;
    if (all && canPutDown(item)) { note = ''; letGo(item, stack?.count ?? count(item), stack); draw(); } else dropFrom(item, stack);
  }
  for (const where of [pack, hotbar, worn]) where.addEventListener('contextmenu', second);
  const part = (some: number) => { if (parting) { parting.some = some; drawSplit(); } }, whole = () => { parting = splitAt = null; drawSplit(); pack.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true }); };
  split.addEventListener('contextmenu', e => e.preventDefault());
  split.addEventListener('input', e => part(Number((e.target as HTMLInputElement).value)));
  split.addEventListener('click', e => {
    const on = e.target as Element;
    if (on === split || on.closest('.shut')) whole(); else if (parting && on.closest('.less')) part(parting.some - 1); else if (parting && on.closest('.more')) part(parting.some + 1);
  });
  split.addEventListener('submit', e => { e.preventDefault(); if (parting) { const { item, some, stack, way } = parting; if (way === 'take') takeOut(item, some); else if (way === 'put') putIn(item, some, stack); else letGo(item, some, stack); } whole(); draw(); });
  // Dragging out of the bar while the bag is closed, for a mouse and a finger alike.
  addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; swallow = false; }, true);
  // With a finger, holding a slot for a moment does what a right click does.
  hotbar.addEventListener('pointerdown', e => {
    const slot = (e.target as Element).closest<HTMLElement>('.strap [data-slot]')?.dataset.slot;
    if (e.pointerType === 'mouse' || !slot) return;
    const over = new AbortController(), ends = (up: PointerEvent) => { if (up.pointerId === e.pointerId && (up.type !== 'pointermove' || Math.hypot(up.clientX - e.clientX, up.clientY - e.clientY) > DRAG)) over.abort(); };
    const timer = setTimeout(() => { over.abort(); if (!keepSlot(Number(slot))) return; swallow = true; e.target!.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId, bubbles: true })); }, HOLD);
    over.signal.addEventListener('abort', () => clearTimeout(timer));
    for (const type of ['pointermove', 'pointerup', 'pointercancel'] as const) addEventListener(type, ends, { signal: over.signal });
  });
  // Eating goes on while people hold the button, so it begins with the press.
  const bites = (item: FoodId) => { show(false); BITES.get(game)?.(item); };
  main.addEventListener('pointerdown', e => { const item = e.button === 0 && (e.target as Element).closest<HTMLElement>('[data-eat]')?.dataset.eat; if (item && isFood(item)) { e.preventDefault(); bites(item); } });
  hotbar.addEventListener('pointerdown', e => {
    const place = (e.target as Element).closest<HTMLElement>('[data-slot]'), from = Number(place?.dataset.slot), item = place && inSlot(from);
    if (open || unfolded || !item || e.button !== 0 || drag) return;
    drag = { item, from, stack: stackIn(from), id: e.pointerId, x: e.clientX, y: e.clientY, wide: place.querySelector(':scope > :is(img, .no-picture)')?.getBoundingClientRect().width ?? 48, moving: false };
  });
  const under = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY), slotAt = (e: PointerEvent) => under(e)?.closest<HTMLElement>('#hotbar [data-slot]') ?? null;
  /** Whether the pointer is over the world, with no button or panel in between. */
  const outside = (e: PointerEvent) => under(e)?.id === 'view';
  /** Nothing can be put into the slot for what is new, so it doesn't light up. */
  const light = (slot: HTMLElement | null) => { for (const s of hud.querySelectorAll<HTMLElement>('.slot')) s.classList.toggle('over', s === slot && s.dataset.slot !== String(FRESH)); };
  addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG) return;
      note = ''; draw();
      drag.moving = true;
      const some = drag.stack?.count ?? 0;
      ghost.innerHTML = `${picture(drag.item)}${some > 1 ? `<b class="count">${some}</b>` : ''}${some ? '<em>Drop</em>' : ''}`; ghost.hidden = false;
      ghost.style.setProperty('--wide', `${drag.wide}px`);
      document.body.classList.add('dragging', 'grabs');
    }
    ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    ghost.classList.toggle('falls', outside(e));
    light(slotAt(e));
  });
  function drop() { if (!drag) return; drag = null; ghost.hidden = true; document.body.classList.remove('dragging', 'grabs'); light(null); }
  /** Puts a whole stack on the ground, for whoever takes it. One that ran out meanwhile only leaves the bar. */
  function putDown(item: ItemId, from: number | null, e: { x: number; y: number }, stack?: Stack) {
    if (!count(item)) { if (from !== null) move(null, from); return; }
    if (!canPutDown(item)) { app.say(keeps(item)); return; }
    const { x, z } = app.ground(e.x, e.y);
    // Its slot is free at once, and the other stacks stay where they are.
    if (stack && from !== null && from !== FRESH) lay(without(mine(), slotted, from));
    app.ask('bag', { drop: item, x, z, from, ...(stack && { count: stack.count }) });
  }
  addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { item, moving } = drag, slot = slotAt(e), falls = outside(e);
    // What you found may have gone to its place while you dragged it.
    const gone = drag.from === FRESH && made !== item, at = bar.indexOf(item), from = !gone ? drag.from : at < 0 ? null : at, stack = gone && from !== null ? stackIn(from) : drag.stack;
    drop();
    if (!moving) return;
    swallow = true; // The click that follows a drag means nothing.
    setTimeout(() => { swallow = false; });
    if (from === null) { /* It is only in the bag now. */ } else if (under(e)?.closest('#satchel')) move(null, from); else if (slot) move(item, Number(slot.dataset.slot), true, stack); else if (falls) putDown(item, from, e, stack);
    draw();
  });
  addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { drop(); draw(); } });
  // Z does what the tooltip of a slot offers. By its letter, because it lies elsewhere on some keyboards.
  addEventListener('keydown', e => {
    // Chrome sends a keydown without a key when it fills in a name.
    if (e.key?.toLowerCase() !== 'z' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.('input, textarea') || !tip?.offers('Z')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    tip.act();
  }, true);
  // While the bag is open, the keys for fighting must not reach the world behind it. Those to walk do.
  addEventListener('keydown', e => {
    if (open && e.target instanceof HTMLInputElement && e.target.closest('.patchwork .finds')) { e.stopImmediatePropagation(); if (e.code === 'Escape') boardPage()?.clears(); if (e.code === 'Enter' || e.code === 'Escape') e.target.blur(); return; }
    if (open && e.target instanceof HTMLInputElement && main.contains(e.target)) { e.stopImmediatePropagation(); if (e.code === 'Escape' || e.code === 'Enter') { if (e.code === 'Escape' && (e.target.name === 'patch-recipes' ? patchSeek : page === 'recipes' ? seek : page === 'cooking' ? seekDish : search)) { if (e.target.name === 'patch-recipes') seekPatch(''); else { if (page === 'recipes') seek = ''; else if (page === 'cooking') seekDish = ''; else search = ''; draw(); } if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur(); } else { if (e.code === 'Enter' && e.target.name === 'patch-recipes' && patchSeek.trim()) main.querySelector<HTMLElement>('.finds-patches ~ [data-recipe]')?.click(); else if (e.code === 'Enter' && page === 'recipes' && seek.trim()) main.querySelector<HTMLElement>('.recipes [data-recipe]')?.click(); e.target.blur(); } } return; }
    // By the letter, because Z and Y change places on some keyboards.
    if (open && showsBoard && (e.ctrlKey || e.metaKey) && !e.altKey && boardPage()?.control(`Key${e.key?.toUpperCase()}`, e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (open && showsBoard && !(e.ctrlKey || e.metaKey || e.altKey) && boardPage()?.key(e.code, e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (((benchAt !== null && page === 'recipes') || chest()) && e.code === 'KeyE' && !e.repeat && !parting) { e.preventDefault(); e.stopImmediatePropagation(); show(false); return; }
    if (open && (e.code === 'KeyE' || e.code === 'KeyB') && onTop() && page === 'items' && !bagShut && !parting && !carry.held && !(e.repeat || e.ctrlKey || e.metaKey || e.altKey)) { const item = tellsOf(), deed = item && deedFor(item); if (deed?.key && e.code === `Key${deed.key}`) { e.preventDefault(); note = ''; deed.run(); lets(item!); draw(); } }
    if (!open && unfolded && e.code === 'KeyQ' && !parting && !carry.moving && !(e.repeat || e.ctrlKey || e.metaKey || e.altKey) && hotbar.querySelector('.unfolded [data-item]:hover, .strap [data-tip]:hover')) { e.stopImmediatePropagation(); dropPointed(e.shiftKey); if (note) app.say(note); return; }
    if (open && e.code === 'KeyQ' && page === 'items' && !bagShut && !parting && !carry.moving && !(e.repeat || e.ctrlKey || e.metaKey || e.altKey)) dropPointed(e.shiftKey);
    if (open && !parting && isStep(e)) return;
    if (open && !parting && runsOff(e)) { e.preventDefault(); show(false); return; }
    if (open && !/^(KeyI|KeyP|Escape|Digit[0-9]|Tab)$/.test(e.code) && !(small() && menuFor(e.code))) e.stopImmediatePropagation();
  }, true);

  const leaveBench = () => document.dispatchEvent(new Event('leave-bench'));
  handOver.made = (item, from) => {
    // Its place is known once the rules' answer is drawn.
    requestAnimationFrame(() => {
      const slot = slotFor(item), to = slotOf(item) ?? (slot && game.worn[slot] === item ? worn.querySelector(`[data-wear="${slot}"]`) : null) ?? homeOf(item);
      fly(item, from, to, () => { landed = item; draw(); to.isConnected && to.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 320); });
    });
  };
  newPocket.changed = () => draw();
  handOver.openBoard = () => { if (!canSew(game)) return; if (chest()) show(false); if (!open) show(true); if (!showsBoard) { page = 'board'; shown = null; draw(); } };
  handOver.takeUp = item => { if (inSlot(hand) === item) return; const slot = item === 'builders_wand' && game.gear ? WAND : item === made ? FRESH : bar.indexOf(item); if (slot >= 0) { hand = null; take(slot); } else reaches(item); };

  return {
    // Where the window fills the screen, nobody sees where they go.
    strays() { const at = open ? chest() ?? (benchAt === null ? undefined : game.land.things.get(benchAt)) : undefined; return at ? farToUse(at, game.position) : null; },
    still: () => open && (!windowed() && !belowChest() ? true : chest() || benchAt !== null ? 'near' : 'roams'),
    welcome() { onTrail = AGAIN; fills = false; trailAt = performance.now() + 1500; lay(NO_SLOTS); made = null; before = null; beforeMine = {}; unseen.clear(); newItems.clear(); settled = performance.now() + SETTLES_MS; chosen = []; placed = null; hand = loose = back = null; told = ''; handed = false; waits = null; old = null; known = new Set(game.recipes); news = []; solved = null; gifts = []; cards = []; gift.hide(); card.hide(); moments.clear(); drop(); landed = null; app.hold(null); show(false); },
    changed() {
      for (const id of game.recipes) if (!known.has(id)) { known.add(id); const by = game.foundBy.get(id); if (by === undefined) hear({ recipe: id }, SAID_AFTER_MS); else { news.push({ recipe: id, mine: false, by }); sayAt = performance.now() + SAID_AFTER_MS; } }
      for (const [id, n] of listItems(game.bag)) if (n > (before?.[id] ?? 0)) { if (before && !before[id] && performance.now() > settled) { unseen.add(id); if (tabOf(id) === 'seeds' && id !== 'gem_seed' && id !== 'heirloom_seed' && !kept.read('seed-bag')) { kept.write('seed-bag', true); moments.tell({ title: 'Your seed bag', rows: [{ picture: picture(id), name: ITEMS[id].name, text: 'Seeds go in there by themselves. Choose one at an empty planter' }] }); } } if (before && isPatch(id) && performance.now() > settled && !newPatches.has(id)) { newPatches.add(id); kept.write('new-patches', [...newPatches]); } }
      const knew = everHad.size;
      for (const [item] of listItems(game.bag)) { if (everHad.has(item)) continue; everHad.add(item); if (before && performance.now() > settled) newItems.add(item); }
      const has = new Set(listItems(game.bag).map(([id]) => id));
      for (const item of newItems) if (!has.has(item)) newItems.delete(item);
      if (everHad.size !== knew) kept.write('ever-had', [...everHad]);
      for (const id of newPatches) if (!count(id)) newPatches.delete(id);
      const held = inSlot(hand);
      // The rules do the same, so that the numbers are right at once.
      lay(usedUp(mine(), slotted, beforeMine, hand));
      noteTouched(before, game.bag);
      before = game.bag; beforeMine = mine();
      // The stack in hand is used up, so go on with the next one.
      if (held && hand !== FRESH && inSlot(hand) !== held && bar.includes(held)) hand = bar.indexOf(held);
      const item = inSlot(hand);
      // Used up, or put away with Escape.
      if (!item || !count(item) || (itemInfo(item).use && app.aimed !== item)) { const was = hand; if (was !== null) { waits = back; back = null; } hand = null; handed = false; if (was === FRESH) clears(); }
      tell();
      carry.check(); bench.changed(); stove.changed();
      // Someone packed up the chest, or raiders broke it.
      if (chestWindow.on !== null && !chest()) show(false);
      if (falling && count(falling.item) < falling.had) { note = `You dropped ${falling.had - count(falling.item)} × ${ITEMS[falling.item].name}.`; falling = null; }
      drawSplit();
      draw();
    },
    news(said) {
      const { got, many, soon, made: byHands, solved: by } = said as { got?: unknown; many?: unknown; soon?: boolean; made?: boolean; solved?: unknown };
      // Whoever stood at it too, solved it too.
      if (typeof by === 'number') { solved = { by, mine: by === game.you || document.body.matches('.at-garden'), until: performance.now() + FROM_PUZZLE_MS }; return; }
      // Made in the bag: back to the world, where it goes.
      if (byHands) show(false);
      if (isItemId(got)) {
        manyOf.set(got, typeof many === 'number' ? many : 1);
        if (got === 'needle') { begins = true; anyBoard()?.begin(); }
        hear({ item: got }, soon ? 0 : SAID_AFTER_MS); draw(); return; }
      // A page made for trying that begins at the board.
      const { opens } = said as { opens?: unknown };
      if (opens === 'items' && small()) { unfold(true); return; }
      if (opens === 'board' || opens === 'items') { page = opens; show(true); return; }
      if (opens === 'none') { show(false); return; }
      // What you just crafted is in your hand at once, or after the fight.
      const { crafted, slot } = said as { crafted?: unknown; slot?: unknown };
      if (isItemId(crafted)) { if (typeof slot === 'number' && inSlot(slot) === crafted && count(crafted)) { hand = null; take(slot); handed = true; if (moments.inFight(game, performance.now())) putAside(); } return; }
      if (!('bar' in (said as object))) return;
      const packed = said as Packed, last = made, from = slotBox(FRESH);
      ({ chosen, placed } = packed); lay({ bar: packed.bar, part: packed.part, ...(packed.keeps && { keeps: packed.keeps }) }); made = packed.fresh; found = made !== null && !packed.crafted;
      if (found && made !== last) landed = made;
      // Its time was up while you held it: it stays in your hand from its new slot, if it got one.
      if (hand === FRESH && !made && last && bar.includes(last)) hand = bar.indexOf(last);
      if (hand !== null && !inSlot(hand)) take(null);
      old = new Set(packed.old);
      news = news.filter(n => !n.recipe || !old!.has(n.recipe) || lookedAtNow.has(n.recipe));
      draw();
      // Something else took its slot, or its time was up, so show where it went.
      if (last && last !== made && count(last) && from) fly(last, from, slotOf(last) ?? homeOf(last));
    },
    frame(now, elapsed) {
      const looks = looksNow();
      if (looks !== lookedLike) { lookedLike = looks; draw(); }
      swaps.frame();
      const stops = open && page === 'recipes' && inFight();
      if (stops !== stopped) { stopped = stops; draw(); }
      if (benchAt !== null) { const table = game.land.things.get(benchAt); if (!table || farToUse(table, game.position) > LEAVE_REACH || !game.land.reaches(game.position, table)) { if (page === 'recipes') show(false); else { benchAt = null; draw(); } } }
      // A fight needs the room. Whoever unfolds it in one gets to see it.
      if (unfolded) { const now = fights(); if (!now) bold = false; if (!carry.moving && (busy() || fightOf(game).isDown || (now && !bold))) unfold(false); }
      if (!forStove()) { if (stove.way !== undefined) stove.forget(); } else if (stove.frame(game.land, game.position, now)) { if (note === `${NO_STOVE}.`) note = ''; draw(); }
      if (!forBench()) { if (bench.way !== undefined) bench.forget(); } else if (bench.frame(game.land, game.position, now)) { if (note === `${NO_BENCH}.`) note = ''; draw(); }
      const seconds = Math.min(0.05, elapsed / 1000);
      countCall(elapsed);
      makeWay(now);
      const at = chest();
      if (at && (fightOf(game).isDown || Math.hypot(at.x - game.position.x, at.z - game.position.z) > LEAVE_REACH || !game.land.reaches(game.position, at))) show(false);
      if (now - lookedAt > LOOKS_EVERY) { lookedAt = now; brief(inFight() || low.matches); if (!open && (calling() !== calls || dashCalling() !== dashCalls || energyCalling() !== energyCalls)) draw(); }
      const covered = busy() || isVictory() || dishShows() || document.body.matches('.picking, .in-new-outfit, .at-roles') || document.getElementById('loading') !== null;
      const toPatches = patchCalls.frame(now, open && showsBoard) && (open || !covered && !isBig());
      hud.classList.toggle('patchwork-calls', toPatches && !open); pack.classList.toggle('patchwork-calls', toPatches && open);
      // All that comes while you fight is said in one go after it.
      // The moment of a new level comes first, and then the recipes that it brings.
      if (now < newPocket.busyUntil) { sayAt = Math.max(sayAt, newPocket.busyUntil); bigAt = Math.max(bigAt, newPocket.busyUntil); }
      if (now < showing.after) { sayAt = Math.max(sayAt, showing.after); bigAt = Math.max(bigAt, showing.after); }
      if (news.length) { const won = isWon(); if (covered || moments.inFight(game, now, won)) sayAt = Math.max(sayAt, now + (won ? WON_AFTER_MS : SAID_NEXT_MS)); else if (now >= sayAt && !isArriving(now)) sayAll(); }
      if (now - trailAt > 500) { trailAt = now; finished(); }
      frameBig(now, covered);
      // At the station they are hidden (cooking.css), so they wait until people leave it.
      moments.frame(now, game, covered || isBig() || now < showing.after || document.body.matches('.at-pot, .at-table'));
      showing.big = news.some(n => n.mine) || gifts.length > 0 || cards.length > 0; showing.waits = showing.big || moments.own || now < newPocket.busyUntil;
      const stage = open && page === 'outfits' ? pack.querySelector<HTMLCanvasElement>('.wearing canvas') : null;
      if (stage) { // It turns around once when it comes up, and then only looks about.
        seenFor += seconds;
        const t = Math.min(1, seenFor / 1.7);
        studio().pose(model(), new Map([[seen, 0.12 + Math.sin(seenFor * 0.7) * 0.25 + (t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0)]]), seconds); studio().draw(seen, stage);
      }
      gift.frame(seconds); card.frame(seconds); leaves.frame(seconds);
    },
    turn(way) { turn(way); return true; },
    key(code) {
      if (isFor(code, 'inventory')) { toggle(); return true; }
      if (code === 'Escape' && swaps.isOpen) { swaps.close(); return true; }
      if (code === 'Escape' && parting) { whole(); return true; }
      if (code === 'Escape' && unfolded) { if (carry.held) { carry.let(); draw(); } else unfold(false); return true; }
      const menu = small() ? menuFor(code) : null;
      if (menu) { openMenu(menu); return true; }
      if (isFor(code, 'patchwork') && boardPage() && !chest()) {
        if (open && showsBoard) show(false); else handOver.openBoard();
        return true;
      }
      if (code === 'Escape' && parting) { whole(); return true; }
      if (code === 'Escape' && carry.held) { carry.let(); draw(); return true; }
      if (code === 'Escape' && open) { show(false); return true; }
      if (code === 'Escape' && hand !== null) { letGoOf(); return true; }
      if (isFor(code, 'build')) return build();
      const digit = /^Digit([0-9])$/.exec(code)?.[1];
      if (digit === undefined) return false;
      const slot = digit === '0' ? FRESH : Number(digit) - 1;
      if (slot === FRESH ? !made : slot >= bar.length) return false;
      // While the inventory is unfolded, the number puts what the mouse is on into that slot.
      const on = unfolded ? hotbar.querySelector<HTMLElement>('.unfolded [data-item]:hover') : null;
      if (on && slot !== FRESH && carry.sends(on, slot)) return true;
      if (!open) take(slot); else carry.toSlot(slot);
      return true;
    },
  };
};

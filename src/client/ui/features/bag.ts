// The bar of nine items and the slot for what you just crafted, the bag's window with its recipes, the patchwork's own window or an open storage chest beside it, and the list of what you still gather for the recipes you chose.
import { shortOf } from '../item-effects';
import { toolRow } from '../tool-row';
import { byHand, hasTool } from '../../../rules/features/crafting';
import { FRESH, MOST_CHOSEN, NO_ROOM, WAND, type Packed } from '../../../rules/features/bag';
import { NO_SLOTS, rearrange, slotsWith, stacksIn, used as usedUp, without, type Bar, type Slots, type Stack } from '../../../rules/slots';
import { isDishId, type DishId } from '../../../rules/dishes';
import { isFood } from '../../../rules/food';
import { OUTFIT_HEALTH, OUTFITS } from '../../../rules/features/outfits';
import { canPutDown, canStore, contents } from '../../../rules/features/storage';
import { USE_REACH } from '../../../rules/config';
import { GROUPS, holds, isItemId, isKeepsake, isLoose, isRecipeId, itemInfo, ITEMS, listItems, RECIPES, stackOf, recipesOf, spacesIn, spacesUsed, bestTool, toolSlotOf, heldIn, type Group, type ItemId, type RecipeId, type WearSlot } from '../../../rules/items';
import { Gift } from '../gift';
import { cookbook, cookingPage, sortClick } from '../cooking-page';
import { levelRow } from '../level-row';
import { Leaves, star } from '../leaves';
import { inOrder, onShelves } from '../recipe-order';
import { shapeDetails, shapePocket, unlearned } from '../unlearned';
import { isPatch, kindOf } from '../kinds';
import { looksNow, overlay, picture, SATCHEL, showKinds } from '../pictures';
import { WHAT_NOW, moments } from '../moments';
import { RecipeCard, sign, spray, type Unlocked } from '../recipe-card';
import { isArriving } from '../../arriving';
import { carrying } from './carry';
import { chestPage, chestWindow, neatChest, shelvesOf } from './chest-window';
import { NEAT } from '../neat';
import { offAtOnce, QUICK, wearsAtOnce } from '../quick-gear';
import { backIn, gearSlots, slotFor, toolSlots } from './gear';
import { dashOf } from '../../dash';
import { spiritOf } from '../../spirit';
import { isSeed, SEED_POCKETS, takesSpace } from '../../../rules/items';
import type { Energy } from '../../../rules/spirit';
import { fightOf } from '../../fight';
import { goesOver, hasPlaceFor, needsPlanter } from '../../placing';
import { wand } from '../../building';
import { canSew } from '../../sewing';
import { kept, little, onRoom, Pane, room, roomForTwo, windowed } from '../pane';
import '../small.css';
import { NO_FILL } from '../no-fill';
import { boardPage as anyBoard } from './patchwork';
import { HEART } from './reward';
import { statsFor } from '../stats';
import { kindLine, Tip, tipBody } from '../tip';
import { onExplain, withWords } from '../words';
import { showing } from '../showing';
import { isVictory } from '../victory';
import './bag.css';
import './bag-window.css';
import { DEV, side, type StartScreen } from './screen';
import { studio, type Clothes, type Model } from '../../view/studio';
import { hands } from '../../hands';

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
const SORTS = { kind: 'Kind', newest: 'Newest', name: 'Name', most: 'Amount' } as const;
type Sort = keyof typeof SORTS;
const KIND_ORDER: readonly Kind[] = ['weapons', 'tools', 'plants', 'seeds', 'gems', 'materials'];
const ALL = line('<path d="M7 7h14v14H7ZM27 7h14v14H27ZM7 27h14v14H7ZM27 27h14v14H27Z"/>');
const LENS = line('<circle cx="21" cy="21" r="13"/><path d="m31 31 11 11"/>', 5), OUT = line('<path d="M20 10H8v30h30V28"/><path d="M27 6h15v15M42 6 22 26"/>', 5), BACK = line('<path d="M20 10H8v30h30V28"/><path d="M22 11v15h15M22 26 42 6"/>', 5);
const SPARKS = line('<path d="M24 6c1 11 6 16 17 18-11 2-16 7-17 18-1-11-6-16-17-18C18 22 23 17 24 6Z"/>', 3);
const plain = (text: string) => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
/** Empty pockets, so that the recipes look like a bag. */
const RECIPE_POCKETS = 10;
/** After you arrive, nothing counts as new for this long. How long something takes to fly to its place, and how long that place is lit, in milliseconds. */
const SETTLES_MS = 3000, FLIES_MS = 520, LIT_MS = 2600;
/** The sign over someone's first boots. Fingers have a round Dash button instead of a key. */
const DASH_CALL = '<span class="call dash-call"><span class="keys">Hold <kbd>Space</kbd> to Dash</span><span class="fingers">Tap Dash to dash</span></span>';
/** The sign over someone's first pendant of each kind, until they let its energy go. */
const energyCall = (words: string) => `<span class="call dash-call energy-call"><span>${words}</span></span>`;
const ENERGY_CALLS: Record<Energy, string> = { yellow: energyCall('Press <kbd>Shift</kbd> to Rush'), blue: energyCall('Press <kbd>Shift</kbd>, then right click') };
/** The same for fingers, beside the pendant's round button. */
const ENERGY_TAPS: Record<Energy, () => string> = { yellow: () => 'Tap to Rush', blue: () => `Tap this, then the one ${matchMedia('(max-width: 660px)').matches ? 'above' : 'beside it'}` };
/** How near an angry enemy hides the sign over something to put down, in tiles, and how often to look whether it should show, in milliseconds. */
const ANGRY = 12, LOOKS_EVERY = 250;
/** How long each sign over the bar shows, once in this browser, in milliseconds. */
const CALL_MS = 4000;
/** How long the tooltip of what you take in hand stays, and in a fight, in milliseconds. */
const TIP_MS = 2800, TIP_IN_FIGHT_MS = 1500;
/** How far a press moves before it is a drag, in pixels. */
const DRAG = 7;
/** Milliseconds: how long a chest gets to open before what was in it is said, how long after closing something else, and for how long after a puzzle whatever comes is from it. */
const SAID_AFTER_MS = 1100, SAID_NEXT_MS = 350, FROM_PUZZLE_MS = 1000;
/** Milliseconds until someone has surely read the big card of recipes. */
const READ_MS = 1500;
/** So many recipes share one big card. */
const CARD_HOLDS = 12;
/** With more rows than this, the rest is only counted. */
const MOST_ROWS = 4;
/** How long Wim's warning stays in an open chest, in milliseconds. */
const WARNS_MS = 12_000;
const HALO = `<svg class="halo" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(16, 98, 80)}" fill="#ffdf86" stroke="#1d1830" stroke-width="2.5" stroke-linejoin="round"/><polygon points="${star(16, 84, 69)}" fill="#fff3c0"/></svg>`;
const GLOW = `<svg class="glow" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 76)}" fill="#59b3a4"/></svg>`;

/** For the workbench: what was just made flies from there to its place, and can be taken in hand at once. */
export const handOver: { made(item: ItemId, from: DOMRect): void; takeUp(item: ItemId): void; /** The recipes that this person hasn't looked at yet. */ fresh(): RecipeId[]; looked(recipes: RecipeId[]): void; /** Opens the patchwork, for whoever has one. */ openBoard(): void } = { made() {}, takeUp() {}, fresh: () => [], looked() {}, openBoard() {} };

export const bag: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!;
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; hud.append(e); return e; };
  const worn = make('worn'), hotbar = make('hotbar'), satchel = make('satchel', 'button') as HTMLButtonElement, tracks = make('tracks'), gathering = document.createElement('div'), pack = make('bag'), split = make('split', 'form') as HTMLFormElement, ghost = make('dragged');
  // The goals go above it: see goals.ts.
  tracks.append(gathering);
  // The minus on a recipe you gather for takes it off, without the bag.
  gathering.addEventListener('click', e => { const id = (e.target as Element).closest<HTMLElement>('[data-untrack]')?.dataset.untrack; if (isRecipeId(id) && chosen.includes(id)) choose(id); });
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
  pack.append(behind, crate, main, beside);
  const itemsPane = new Pane(main, { name: 'items', least: { w: 400, h: 320 }, home: ({ x, y, w, h }) => { const sews = page === 'board', wide = Math.min(w, sews ? 2100 : little() ? 1180 : page === 'items' ? 990 : 780), tall = Math.min(h, sews ? 1150 : 780); return { x: x + (w - wide) / 2, y: y + (h - tall) / 2, w: wide, h: tall }; } });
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
  const stacksOf = (item: ItemId) => stacksIn(game.bag, slotted, item);
  /** The stack in a slot. In the one for what is new, it is the last stack, because the others were there before. */
  const stackIn = (slot: number): Stack | undefined => { const item = inSlot(slot); return !item ? undefined : slot === FRESH ? stacksOf(item).at(-1) : stacksOf(item).find(stack => stack.slot === slot); };
  /** What is in a slot, that one included. */
  const inSlot = (slot: number | null): ItemId | null => (slot === null ? null : slot === FRESH ? made : slot === WAND ? (game.gear && count('builders_wand') ? 'builders_wand' : null) : bar[slot] ?? null);
  /** The slot in hand. */
  let hand: number | null = null, told = '';
  /** Whether crafting put it in your hand, so that reaching for it doesn't put it away. */
  let handed = false;
  /** What a weapon took the place of in your hand. It comes back once the weapon is on your back again and the fight is over. */
  let waits: { item: ItemId; slot: number; bar: Bar; had: number } | null = null;
  /** Your last swing, and how far the weapon was out in the last picture. */
  let swung: unknown, out = 0;
  /** Tells everyone what you hold. */
  const tell = () => { const item = inSlot(hand), now = item ? `${item} ${hand}` : ''; if (now !== told) { told = now; app.ask('bag', { hand: item, at: hand }); } app.hold(item); };
  let wide = false, open = false, page: 'items' | 'board' | 'recipes' | 'cooking' | 'outfits' = 'items', dish: DishId | 'how' | null = null, group: Kind | null = null, shown: RecipeId | null = null, note = '';
  /** Whether the patchwork has a window of its own. */
  let apart = kept.read<boolean>('board-apart') === true;
  /** The bag's own window was closed, while the patchwork beside it stays open. */
  let bagShut = false;
  const storedSort = kept.read<Sort>('sort');
  let sort: Sort = storedSort && Object.hasOwn(SORTS, storedSort) ? storedSort : 'kind', search = '';
  /** When each item last came into the bag, counted up, and those that came since you last had it open. */
  const arrived = new Map<ItemId, number>(), unseen = new Set<ItemId>();
  /** Patches that came since you last saw your patchwork, for the mark on its tab. */
  const newPatches = new Set<ItemId>(kept.read<ItemId[]>('new-patches') ?? []);
  let arrivals = 0, settled = 0, before: Readonly<Record<string, number | undefined>> | null = null;
  /** Something that just went back into the bag, which is lit there, and what is still on its way. */
  let home: { item: ItemId; until: number } | null = null;
  /** Tapped, and waiting for a tap on a slot. from is its slot if it came from the bar, and stack is which one it is of its item. */
  let picked: { item: ItemId; from: number | null; stack?: Stack; nth?: number; /** It lies in the open chest. */ chest?: boolean } | null = null;
  let drag: { item: ItemId; from: number | null; stack?: Stack; /** How many lie there, if it comes out of the open chest. */ chest?: number; id: number; x: number; y: number; /** How big its picture is where it comes from, in pixels. */ wide: number; moving: boolean } | null = null;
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
  /** What Wim says about the open chest, where the bag's window was before it, and whether raiders could come when it was last drawn. */
  let warning: string | null = null;
  /** What was just dropped, and how many there were, until the rules have taken it. */
  let falling: { item: ItemId; had: number } | null = null;
  let touch = hands.touch, swallow = false;

  // ---- new recipes ----
  /** The recipes you have looked at in the bag. null until the rules said which. */
  let old: ReadonlySet<RecipeId> | null = null;
  /** Every recipe that was known when this was last drawn. */
  let known = new Set<RecipeId>();
  /** What still has to be said. page: for the recipe book. mine: you unlocked it, so everything but what a friend's puzzle brought or a friend found. by: who solved the puzzle that it came from, or found the page. */
  interface News { recipe?: RecipeId; item?: ItemId; page?: DishId; now?: string; mine: boolean; by?: number }
  let news: News[] = [], sayAt = 0;
  /** The last puzzle that was solved: by whom, whether you were at it too, and until when what comes is from it. */
  let solved: { by: number; mine: boolean; until: number } | null = null;
  let landed: ItemId | null = null;
  const slotOf = (item: ItemId) => (item === made ? hotbar.querySelector('.fresh') : bar.includes(item) ? hotbar.querySelector(`[data-slot="${bar.indexOf(item)}"]`) : toolOf(item) ? worn.querySelector(`[data-tool="${toolOf(item)}"]`) : null);
  const leaves = new Leaves();
  /** What you unlocked: things, shown big one after the other, and then one big card with all the recipes. bigAt: not before then. */
  let gifts: ItemId[] = [], cards: Unlocked[] = [], onCard: Unlocked[] = [], cardSince = 0, bigAt = 0;
  const next = () => { bigAt = performance.now() + SAID_NEXT_MS; draw(); };
  const gift = new Gift(leaves, item => slotOf(item) ?? satchel, item => { landed = item; next(); if (item === made && hand === FRESH) peek(); });
  const card = new RecipeCard(leaves, satchel, () => { satchel.classList.add('landed'); next(); });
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
  /** The first of something to wear, the needle, and what wakes a boss are unlocked like a recipe. Anything else you are given stays small. */
  const isUnlock = (n: News) => n.item !== undefined && (n.now !== undefined || n.item === 'needle' || itemInfo(n.item).wear !== undefined || WHAT_NOW[n.item]?.startsWith('Wakes') === true);
  /** Whatever you unlock comes up big, wherever it came from. What friends' puzzles brought becomes one small moment, and so does any other thing you were given. */
  function sayAll() {
    const all = news.splice(0), others = all.filter(n => !n.mine), small: News[] = [];
    const itemOf = (n: News): ItemId => n.item ?? n.page ?? RECIPES[n.recipe!].makes;
    for (const n of all) if (n.mine) { if (n.recipe) cards.push({ recipe: n.recipe }); else if (n.page) cards.push({ page: n.page }); else if (n.by !== undefined || isUnlock(n)) gifts.push(n.item!); else small.push(n); }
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
    const nameOf = (by: number) => game.people.get(by)?.name ?? 'Someone', pages = others.filter(n => n.page), solvedFor = others.filter(n => !n.page);
    if (solvedFor.length) {
      const who = [...new Set(solvedFor.flatMap(n => n.by ?? []))];
      tell(solvedFor, who.length > 1 ? 'Friends solved puzzles for everyone!' : `${nameOf(who[0]!)} solved a puzzle for everyone!`, 'New recipe');
    }
    if (pages.length) tell(pages, `${nameOf(pages[0]!.by!)} found a recipe page!`);
  }
  /** The big ones wait for the end of a fight too, and go when one begins. A card that nobody had time to read comes again after it. */
  function frameBig(now: number, covered: boolean) {
    if (!isBig()) return;
    if (covered || moments.inFight(game, now)) {
      bigAt = Math.max(bigAt, now + SAID_NEXT_MS);
      if (gift.item !== null) { gifts.unshift(gift.item); gift.hide(); draw(); }
      if (card.open) { if (now - cardSince < READ_MS) cards.unshift(...onCard); card.hide(); }
    } else if (!card.open && gift.item === null && now >= bigAt) {
      if (gifts.length) gift.show(gifts.shift()!);
      else { onCard = cards.splice(0, game.gear ? CARD_HOLDS : 1); cardSince = now; card.show(onCard); }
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
    : slot && hotbar.childElementCount ? { text: Number(slot) === FRESH ? 'Put in your bag' : 'Remove from hotbar', key: 'Z', run: () => remove(Number(slot)) } : null);
  onExplain(() => { if (open && shown) draw(); });
  /** Shows for a moment what you just took in hand, only the very first time you do, also after the page was loaded again. */
  const peeked = new Set<ItemId>(kept.read<ItemId[]>('peeked') ?? []);
  const peek = () => { const item = inSlot(hand); if (!item || peeked.has(item)) return; if (!open && hand !== null && !busy()) { peeked.add(item); kept.write('peeked', [...peeked]); tip?.peek(hotbar.querySelector(`[data-slot="${hand}"]`), inFight() ? TIP_IN_FIGHT_MS : TIP_MS); } };
  const fresh = () => (old ? [...game.recipes].filter(id => !old!.has(id)) : []);
  /** By its id, because this is asked in every picture and looking through the page for it takes long. */
  const isShown = (id: string) => document.getElementById(id)?.hidden === false;
  /** Whether something else fills the screen. */
  const busy = () => open || document.body.matches('.at-garden:not(.between-stones), .reading') || isShown('bench') || isShown('reward');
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
  /** Replaces what is inside, if it changed, and keeps the keyboard where it was. */
  const put = (where: HTMLElement, html: string) => {
    if (drawn.get(where) === html) return;
    drawn.set(where, html);
    const at = where.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.at : undefined;
    const scroll = where.querySelector('.pockets')?.scrollTop ?? 0, of = where.querySelector<HTMLElement>('[data-of]')?.dataset.of, read = where.querySelector('.tells')?.scrollTop ?? 0;
    where.innerHTML = html;
    const again = at ? where.querySelector<HTMLElement>(`[data-at="${at}"]`) : null;
    again?.focus({ preventScroll: true });
    if (again instanceof HTMLInputElement) again.setSelectionRange(again.value.length, again.value.length);
    const pockets = where.querySelector('.pockets');
    if (pockets) pockets.scrollTop = scroll;
    // The same recipe stays where you were reading, and another one begins at the top.
    const tells = where.querySelector('.tells');
    if (tells && of === where.querySelector<HTMLElement>('[data-of]')?.dataset.of) tells.scrollTop = read;
  };
  const count = (item: ItemId) => game.bag[item] ?? 0;
  /** The storage chest that is open, and what it has. */
  const chest = () => (chestWindow.on === null ? undefined : game.land.things.get(chestWindow.on));
  const inChest = (item: ItemId) => { const at = chest(); return at ? contents(at)[item] ?? 0 : 0; };
  const shelf = (item: ItemId, nth: number) => { const at = chest(); return at ? shelvesOf(contents(at), byName).find(s => s.item === item && s.nth === nth)?.count ?? 0 : 0; };
  /** Which small slot a tool has, in worlds with gear. */
  function toolOf(item: ItemId) { return game.gear ? toolSlotOf(item) : undefined; }
  /** The slot of something for the ground that you never put there yet, with a sign over it until you take it in hand. Not in a fight, not while there is nowhere to put it, and for seeds only until you planted any. */
  const callOf = (item: ItemId) => (isSeed(item) ? 'seed' : item);
  const calling = () => { if (open || hand !== null || waits || !placed || inFight()) return -1; const i = [...bar, made].findIndex(item => item && !called.has(callOf(item)) && itemInfo(item).use && count(item) && !comes(item) && !placed!.includes(item) && !(isSeed(item) && placed!.some(isSeed)) && hasPlaceFor(game, item)); return i < 0 && inSlot(WAND) && count('branch') && !placed.includes('builders_wand') && !called.has('builders_wand') ? WAND : i; };
  /** The signs that this person has seen, all seeds as one, and how long the others have shown so far. */
  const called = new Set(kept.read<string[]>('called') ?? []), callSeen = new Map<string, number>();
  const inFight = () => { const { x, z } = game.position; return fightOf(game).nearest(x, z, ANGRY, true) !== null; };
  /** How many there are. One that shows something else about itself, such as its water, only says so from two up. */
  const many = (item: ItemId, n: number) => `${overlay(item)}${overlay(item) && n < 2 ? '' : `<b class="count">${n}</b>`}`;
  const dash = dashOf(game);
  let calls = -1, lookedAt = 0, dashCalls = false;
  /** Over the boots until you dash for the first time. One sign at a time beside the bar, so it waits for the wand's. */
  const dashCalling = () => !open && calls !== WAND && dash.calls && !called.has('dash');
  /** Over the pendant, after the dash and the wand. */
  let energyCalls: Energy | null = null;
  const energyCalling = () => { const energy = !open && calls === -1 && !dashCalling() ? spiritOf(game).calls : null; return energy && !called.has(energy) ? energy : null; };
  /** Counts how long the sign that shows now was really in sight. After that it never comes back. */
  function countCall(ms: number) {
    if (busy() || gift.item !== null || card.open || document.body.classList.contains('picking') || document.getElementById('loading')) return;
    const item = calls === -1 ? null : inSlot(calls), all = [item && callOf(item), dashCalls && 'dash', energyCalls].filter(name => typeof name === 'string');
    for (const name of all) {
      const seen = (callSeen.get(name) ?? 0) + Math.min(ms, 100);
      callSeen.set(name, seen);
      if (seen < CALL_MS || called.has(name)) continue;
      called.add(name); kept.write('called', [...called]); lookedAt = 0;
    }
  }
  const call = (item: ItemId, i: number) => `<span class="call" style="--at: ${i === FRESH ? 88 : 8 + i * 10.5}%"><kbd>${(i + 1) % 10}</kbd>${itemInfo(item).use} your ${ITEMS[item].name.toLowerCase()}${item === 'heirloom_seed' ? ' beside a plant' : goesOver(item) ? ' on a planter' : needsPlanter(item, game.gear) ? ' in a planter' : ''}!</span>`;
  const slots = () => { calls = calling(); return `<div class="strap">${bar.map((kept, i) => {
    const n = stackIn(i)?.count ?? 0, item = kept && n && !comes(kept) ? kept : null, is = [!open && hand === i && 'on', picked && !(isKeepsake(picked.item) && !picked.chest) && 'open-to', picked?.from === i && 'picked', item && landed === item && 'landed', calls === i && 'calls'].filter(Boolean).join(' ');
    return `<button type="button" class="slot ${is}" data-at="slot-${i}" data-slot="${i}" ${item ? `data-tip="${item}"` : ''} aria-label="${i + 1}: ${item ? `${ITEMS[item].name}, ${n}` : 'empty'}" ${open ? '' : `aria-pressed="${hand === i}"`}><kbd>${i + 1}</kbd>${item ? `${picture(item)}<b class="count">${n}</b>` : ''}${item && calls === i ? call(item, i) : ''}</button>`;
  }).join('')}</div>`; };
  /** The slot for what is new. It is only there while it holds something, and empty for as long as that is still flying in. */
  const freshSlot = () => {
    if (!made) return '';
    const item = !comes(made) ? made : null, n = stackIn(FRESH)?.count ?? 0, calls = calling() === FRESH, is = [item ? 'has' : 'bare', !open && hand === FRESH && 'on', picked?.from === FRESH && 'picked', item && landed === item && 'landed', calls && 'calls'].filter(Boolean).join(' ');
    return `<button type="button" class="slot fresh ${is}" data-at="slot-${FRESH}" data-slot="${FRESH}" ${item ? `data-tip="${item}"` : ''} aria-label="0, just ${found ? 'found' : 'crafted'}: ${item ? `${ITEMS[item].name}, ${n}` : 'nothing'}"><kbd>0</kbd>${item ? `${picture(item)}<b class="count">${n}</b>` : SPARKS}<em>${item && !found ? 'Just made' : 'New'}</em>${item && calls ? call(item, FRESH) : ''}</button>`;
  };
  const canMake = (id: RecipeId) => hasTool(game.bag, id) && holds(game.bag, RECIPES[id].needs);
  /** With `where`, what is still missing says where to get it. */
  const needs = (id: RecipeId, where = false) => listItems(RECIPES[id].needs).map(([item, wanted]) => {
    const enough = count(item) >= wanted;
    return `<li class="${enough ? 'enough' : ''}">${picture(item)}<span>${ITEMS[item].name}${where && !enough ? `<small>${shortOf(item)}</small>` : ''}</span><b>${count(item)}/${wanted}</b><i>${enough ? TICK : ''}</i></li>`;
  }).join('') + toolRow(id, game.bag, TICK);
  const empty = (have: number, all: number) => '<div class="pocket none"></div>'.repeat(Math.max(0, all - have));

  const tabOf = (item: ItemId): Kind => (game.gear && isSeed(item) ? 'seeds' : itemInfo(item).group);
  const tabs = () => KIND_ORDER.filter(id => id !== 'seeds' || game.gear).map(id => ({ id, name: KINDS_OF[id], icon: ICONS[id] }));
  /** Patches are only on the Patchwork page, because Tobias asked for that. Until people have their Needle there is none, so they are in the bag. */
  const onBoard = (item: ItemId) => canSew(game) && isPatch(item);
  /** The order of the kinds, and of what is worn or sewn within them, and then the name. */
  const byName = (a: ItemId, b: ItemId) => ITEMS[a].name.localeCompare(ITEMS[b].name);
  const WORN = ['weapon', 'offhand', 'boots', 'pendant'], within = (item: ItemId) => (isPatch(item) ? PATCH_ORDER.indexOf(kindOf(item)) : WORN.indexOf(slotFor(item) ?? 'weapon'));
  const ORDERS: Record<Sort, (a: ItemId, b: ItemId) => number> = {
    kind: (a, b) => KIND_ORDER.indexOf(tabOf(a)) - KIND_ORDER.indexOf(tabOf(b)) || within(a) - within(b) || byName(a, b),
    newest: (a, b) => (arrived.get(b) ?? 0) - (arrived.get(a) ?? 0) || byName(a, b), name: byName, most: (a, b) => count(b) - count(a) || byName(a, b),
  };
  /** The parts of the list. Only the first is counted, so that nothing looks as if it took a space that doesn't. The free spaces come last, so that nobody has to scroll past them. */
  type Part = 'spaces' | 'bar' | 'seeds' | 'free' | 'yours';
  const PARTS: Record<Part, string> = { spaces: '', bar: 'In your bar', seeds: 'Seed bag', free: 'Takes no space', yours: 'Always with you' };
  const partOf = (item: ItemId, slot: number | null): Part => (!canPutDown(item) ? 'yours' : tabOf(item) === 'seeds' ? 'seeds' : slot !== null ? 'bar' : isLoose(item) && !isSeed(item) ? 'spaces' : 'free');
  /** Whether the tab beside the list is about this item, or none is chosen. The others are gray and come after it. */
  const wanted = (item: ItemId) => group === null || tabOf(item) === group;
  /** Whether the search leaves this item in the list. */
  const listed = (item: ItemId) => ITEMS[item].name.toLowerCase().includes(search.trim().toLowerCase());
  function items() {
    const all = listItems(game.bag).filter(([item]) => !onBoard(item)), mine = all.filter(([item]) => listed(item)).sort(([a], [b]) => Number(wanted(b)) - Number(wanted(a)) || ORDERS[sort](a, b)), whole = !search.trim(), used = spacesUsed(game.bag, bar), room = spacesIn(game.bag);
    // One pocket for each stack.
    const stacks = mine.flatMap(([item]) => stacksOf(item).map(({ count, slot }, i, all) => [item, count, i, slot, i === all.length - 1] as const));
    const name = tabs().find(tab => tab.id === group)?.name, none = '<p class="nothing">' + (search.trim() ? `Nothing here is called “${plain(search.trim())}”.` : `You have no ${name?.toLowerCase()} right now.`) + '</p>';
    // The parts with something of the chosen kind come first.
    const parts = (Object.keys(PARTS) as Part[]).map(part => ({ part, has: stacks.filter(([item, , , slot]) => partOf(item, slot) === part) })).filter(({ part, has }) => has.length || (part === 'seeds' && group === 'seeds' && whole));
    const first = ({ part, has }: (typeof parts)[number]) => Number(part === group || has.some(([item]) => wanted(item)));
    if (group !== null) parts.sort((a, b) => first(b) - first(a));
    const full = `${used} of ${room} spaces full`, lacks = !stacks.length ? !whole : group !== null && group !== 'seeds' && !stacks.some(([item]) => wanted(item));
    const pocket = ([item, n, nth, at, last]: (typeof stacks)[number]) => {
      const news = item === made ? 'Just made' : unseen.has(item) ? 'New' : '', stays = chest() && !canStore(item);
      return `<button type="button" class="pocket ${wanted(item) ? '' : 'other'} ${stays ? 'stays' : ''} ${picked?.item === item && !picked.chest && (picked.nth ?? picked.stack?.slot) === (picked.nth === undefined ? at : nth) ? 'picked' : ''} ${home?.item === item && last ? 'home' : ''}" data-at="item-${item}${nth || ''}" data-item="${item}" data-nth="${nth}" data-tip="${item}">${picture(item)}${many(item, n)}<span>${tabOf(item) === 'seeds' ? ITEMS[item].name.replace(/ (seed|spore)$/, '') : ITEMS[item].name}</span>${at !== null ? `<kbd>${at + 1}</kbd>` : ''}${news && !nth ? `<em>${news}</em>` : ''}${(slotFor(item) && game.worn[slotFor(item)!] === item) || (toolOf(item) && bestTool(game.bag, toolOf(item)!) === item) ? `<i class="worn" aria-label="Worn">${TICK}</i>` : ''}</button>`;
    };
    /** The seed bag, a pouch inside the bag. Its tab shows all of its pockets, and the list only those with something in them. */
    const pouch = (has: typeof stacks) => `<div class="seed-bag"><h3>${ICONS.seeds}<b>${PARTS.seeds}</b><span>${has.length} of ${SEED_POCKETS} kinds<i>, takes no space</i></span></h3><div class="seeds">${has.map(pocket).join('')}${group === 'seeds' && whole ? empty(has.length, SEED_POCKETS) : ''}</div></div>`;
    return `<nav aria-label="Put one kind first">${[{ id: 'all', name: 'Everything', icon: ALL }, ...tabs()].map(({ id, name, icon }) => {
      const n = id === 'all' ? all.length : all.filter(([item]) => tabOf(item) === id).length, on = id === (group ?? 'all'), lit = home && home.item && !listed(home.item) && tabOf(home.item) === id;
      return `<button type="button" class="${n ? '' : 'nothing'} ${lit ? 'lit' : ''}" data-at="group-${id}" data-group="${id}" aria-label="${name}: ${n}" title="${name}" aria-pressed="${on}">${icon}${n && id !== 'all' ? `<b>${n}</b>` : ''}</button>`;
    }).join('')}</nav>
      <section class="with-gear whole-names"><header><h2>${name ?? 'Everything'}</h2>
        <label class="search">${LENS}<input type="search" name="item-filter" data-at="search" value="${plain(search)}" placeholder="Search" aria-label="Search your items" ${NO_FILL} spellcheck="false" maxlength="30"></label>
        <div class="sorts" role="group" aria-label="Sort by">${Object.entries(SORTS).map(([id, name]) => `<button type="button" data-at="sort-${id}" data-sort="${id}" aria-pressed="${id === sort}">${name}</button>`).join('')}</div>${game.gear && !chest() ? levelRow(game) : ''}</header>
        ${gearSlots(game.worn, picked?.item ?? null, undefined, game.gear, false, slot => backIn(game, slot))}<div class="pockets">${lacks ? none : ''}${parts.map(({ part, has }) => part === 'seeds' ? pouch(has) : `<h3 class="${part} ${part === 'spaces' && used >= room ? 'full' : ''}">${part === 'spaces' ? full : `${PARTS[part]}${part === 'yours' && chest() ? ', not for chests' : ''}`}</h3>${has.map(pocket).join('')}`).join('')}${whole && used < room ? `<h3>${used ? `${room - used} free ${room - used === 1 ? 'space' : 'spaces'}` : `All ${room} spaces free`}</h3>${empty(used, room)}` : ''}</div></section>`;
  }
  /** The tabs beside the list. In the bag where everything stays in its place they only light up a kind. */
  const kinds = (all: readonly ItemId[]) => `<nav aria-label="Show one kind">${[{ id: 'all', name: 'Everything', icon: ALL }, ...tabs()].map(({ id, name, icon }) => {
    const n = id === 'all' ? all.length : all.filter(item => tabOf(item) === id).length;
    return `<button type="button" class="${n || id === 'all' ? '' : 'nothing'}" data-at="group-${id}" data-group="${id}" aria-label="${name}: ${n}" title="${name}" aria-pressed="${id === (group ?? 'all')}">${icon}${n && id !== 'all' ? `<b>${n}</b>` : ''}</button>`;
  }).join('')}</nav>`;
  /** The bag where each thing lies in one place: its pockets, always all of them, and below them what needs none. What is in the bar or worn is only there. */
  function neatItems(now: NonNullable<typeof carry>) {
    const cells = now.inBag(), used = cells.filter(Boolean).length, room = spacesIn(game.bag), rest = now.unpocketed(), seeds = rest.filter(item => tabOf(item) === 'seeds'), gear = rest.filter(item => canPutDown(item) && !seeds.includes(item)), own = rest.filter(item => !canPutDown(item));
    const lit = (item: ItemId) => wanted(item) && listed(item);
    const pocket = (item: ItemId, n: number, nth: number, cell: number | null) => `<button type="button" class="pocket ${lit(item) ? '' : 'other'} ${chest() && !canStore(item) ? 'stays' : ''}" data-at="${cell === null ? `item-${item}` : `cell-${cell}`}" data-item="${item}" data-nth="${nth}" ${cell === null ? '' : `data-cell="${cell}"`} data-tip="${item}">${picture(item)}${cell === null && n < 2 ? overlay(item) : many(item, n)}<span>${ITEMS[item].name}</span>${(item === made || unseen.has(item)) && !nth ? `<em>${item === made && !found ? 'Just made' : 'New'}</em>` : ''}${toolOf(item) && bestTool(game.bag, toolOf(item)!) === item ? `<i class="worn" aria-label="In use">${TICK}</i>` : ''}</button>`;
    const only = (items: readonly ItemId[]) => items.map(item => pocket(item, now.spare(item), 0, null)).join('');
    return `${kinds([...new Set([...cells.flatMap(c => c?.item ?? []), ...rest])])}
      <section class="with-gear whole-names neat"><header><h2>Pockets <b class="${used >= room ? 'full' : ''}" aria-label="${used} of ${room} in use">${used}/${room}</b></h2>
        <label class="search">${LENS}<input type="search" name="item-filter" data-at="search" value="${plain(search)}" placeholder="Search" aria-label="Search your items" ${NO_FILL} spellcheck="false" maxlength="30"></label>
        <button type="button" class="tidy" data-at="tidy" data-tidy="bag" title="Sorts your pockets by kind">Sort</button></header>
        ${gearSlots(game.worn, null, undefined, game.gear, false, slot => backIn(game, slot))}<aside data-tips><p>Point at something to see what it does.</p></aside><div class="pockets">${cells.map((c, i) => (c ? pocket(c.item, c.count, c.nth, i) : `<div class="pocket none" data-cell="${i}"></div>`)).join('')}
        <div class="seed-bag ${seeds.length || group === 'seeds' ? '' : 'idle'}"><h3>${ICONS.seeds}<b>${PARTS.seeds}</b></h3><div class="seeds">${only(seeds)}${group === 'seeds' ? empty(seeds.length + 1, SEED_POCKETS) : ''}<div class="pocket none ${group === 'seeds' ? 'stands' : ''}" data-hole="seed"></div></div></div>
        <h3 class="${gear.length ? '' : 'idle'}">Gear and tools</h3>${only(gear)}<div class="pocket none" data-hole="gear"></div>${own.length && !chest() ? `<h3>Always with you</h3>${only(own)}` : ''}</div></section>`;
  }
  /** One sentence that is true everywhere, or why something didn't work. */
  function neatHint({ held }: NonNullable<typeof carry>) {
    const mine = held && held.from.in !== 'chest', eats = held && mine && !chest() && game.gear && isFood(held.item);
    return `<strong class="will"></strong><span class="${note ? 'refused' : ''}">${note || (held ? `Choose where the ${ITEMS[held.item].name} goes.` : touch ? 'Drag things, or tap one and then its new place.' : 'Drag things, or click one and then its new place. Shift + click moves it at once.')}</span>${eats ? `<button type="button" data-at="eat" data-eat="${held.item}">Eat</button>` : ''}${held && chest() && (!mine || canStore(held.item)) && held.from.in !== 'worn' ? `<button type="button" data-at="across" data-across>${mine ? 'Put in' : 'Take'}</button>` : ''}${held && !chest() && held.from.in !== 'worn' && canPutDown(held.item) ? `<button type="button" data-at="drop" data-drop="${held.item}">Drop</button>` : ''}`;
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
  /** Something lost its slot. It flies to where it is in the bag now, and that lights up: its pocket, or while a search hides that, the tab of its kind. */
  function goesHome(item: ItemId, from: DOMRect | undefined) {
    if (!open || carry || !count(item)) return;
    const mark = home = { item, until: performance.now() + FLIES_MS + LIT_MS };
    if (page === 'items') note = listed(item) ? `${ITEMS[item].name} went back into your bag.` : `${ITEMS[item].name} went back into your bag, under ${tabs().find(tab => tab.id === tabOf(item))!.name}.`;
    draw();
    const pocket = [...main.querySelectorAll<HTMLElement>(`.pocket[data-item="${item}"]`)].at(-1);
    pocket?.scrollIntoView({ block: 'nearest' });
    if (from) fly(item, from, pocket ?? main.querySelector(`[data-group="${tabOf(item)}"]`) ?? main.querySelector('[data-page="items"]'));
    setTimeout(() => { if (home === mark) { home = null; draw(); } }, FLIES_MS + LIT_MS);
  }
  const slotBox = (slot: number | string) => [...document.querySelectorAll<HTMLElement>(typeof slot === 'number' ? `#hud [data-slot="${slot}"]` : `#hud [data-wear="${slot}"]`)].find(e => e.offsetWidth)?.getBoundingClientRect();
  /** What the recipe that someone clicked makes: its picture, what it is good for, its numbers next to what you wear, and what it needs. A click on a recipe only opens this, and never crafts or chooses anything. */
  function details(id: RecipeId) {
    const { makes } = RECIPES[id], byHands = byHand(game.gear, id), ready = canMake(id), on = chosen.includes(id), kind = game.gear ? kindLine(makes) : '';
    const missing = listItems(RECIPES[id].needs).filter(([item, wanted]) => count(item) < wanted).map(([item, wanted]) => `${wanted - count(item)} × ${ITEMS[item].name}`);
    if (!hasTool(game.bag, id)) missing.push('an axe');
    const craft = byHands ? `<button type="button" data-at="make" data-make="${id}" ${ready ? '' : 'disabled'}>${ready ? 'Craft' : `Still missing: ${missing.join(', ')}`}</button>` : `<p class="where">${ready ? 'You have everything. ' : ''}Craft it at a workbench.</p>`;
    return `<article class="makes" data-of="${id}"><button type="button" class="back" data-at="back" data-back aria-label="Back to all recipes">${CROSS}</button>
      <header>${picture(makes)}<div><h3>${ITEMS[makes].name}</h3><p>${kind ? `${kind}<br>` : ''}You have ${count(makes)}</p></div></header>
      <div class="tells">${game.gear ? `<div class="tip-text">${withWords(tipBody(makes, false))}</div>` : ''}<ul>${needs(id, game.gear)}</ul></div>${craft}
      ${ready && !on ? '' : `<button type="button" class="gather" data-at="gather" data-choose="${id}">${on ? 'Stop gathering for it' : 'Gather for this'}</button>`}</article>`;
  }
  /** Whether you have a workbench, or put one down before. */
  const hasBench = () => count('workbench') > 0 || (placed?.includes('workbench') ?? false);
  function recipes() {
    const isNew = inOrder(handOver.fresh()), hands = [...game.recipes].filter(id => byHand(game.gear, id)), rest = inOrder(game.recipes).filter(id => !isNew.includes(id) && (hasBench() || !hands.includes(id))), known = [...isNew, ...rest];
    const pocket = (id: RecipeId) => {
      const { makes } = RECIPES[id], on = chosen.includes(id), mark = isNew.includes(id), ready = canMake(id);
      return `<button type="button" class="pocket ${ready ? 'ready' : ''} ${on ? 'chosen' : ''} ${shown === id ? 'picked' : ''} ${mark ? 'new' : ''} ${mark && arriving ? 'arrives' : ''}" data-at="recipe-${id}" data-recipe="${id}" ${game.gear && shown !== id ? `data-tip="${makes}"` : ''} aria-pressed="${shown === id}">${mark ? GLOW : ''}${picture(makes, !ready)}<span>${ITEMS[makes].name}</span>${mark ? `${spray('up')}${spray('down')}<em class="fresh">New!</em>` : ''}${on ? '<em>Gathering</em>' : ''}</button>`;
    };
    return `<section class="recipes whole-names ${shown ? 'opened' : ''}"><h2>Recipes</h2><div class="pockets">${game.gear && game.recipes.size ? `${hasBench() || !hands.length ? '' : `<h3>To begin with</h3>${hands.map(pocket).join('')}`}${onShelves(rest, id => (game.recipes.has(id) ? pocket(id) : shapePocket(id, shown === id)), { name: 'New', recipes: isNew }, unlearned(game))}` : `${known.map(pocket).join('')}${empty(known.length, RECIPE_POCKETS)}`}</div>${shown ? game.recipes.has(shown) ? details(shown) : shapeDetails(shown, game.intro, CROSS) : game.recipes.size ? '<p class="makes none">Click a recipe to see what it makes.</p>' : ''}</section>`;
  }
  /** The outfit that the big picture shows, how long it has shown it, and the small pictures, made again when your look changes. */
  let seen: Clothes = null, seenFor = 0;
  const model = (): Model => game.me ?? { look: 0 }, clad = () => game.me?.wears ?? null;
  const stills = new Map<string, string>(), still = (id: Clothes) => { const { look, outfit } = model(), key = `${id} ${look} ${JSON.stringify(outfit)}`; if (!stills.has(key)) stills.set(key, studio().still({ look, outfit }, id)); return stills.get(key)!; };
  function outfits() {
    const all: Clothes[] = [null, ...game.outfits], name = (id: Clothes) => (id ? OUTFITS[id].name : 'Your own cloak'), on = clad() === seen;
    return `<section class="outfits"><h2>Outfits</h2><div class="wearing"><div class="stage"><i></i><canvas></canvas></div><h3>${name(seen)}</h3>${OUTFIT_HEALTH ? `<p>${seen ? `${HEART}+${OUTFIT_HEALTH} health` : 'No extra health'}</p>` : ''}<button type="button" data-at="put-on" data-puton ${on ? 'disabled' : ''}>${on ? 'Wearing it' : 'Wear'}</button></div>
      <div class="pockets">${all.map(id => `<button type="button" class="pocket" data-at="outfit-${id}" data-outfit="${id ?? ''}" aria-pressed="${seen === id}"><img src="${still(id)}" alt="" draggable="false"><span>${name(id)}</span>${clad() === id ? `<i class="worn" aria-label="Worn">${TICK}</i>` : ''}</button>`).join('')}${empty(all.length, 8)}</div></section>`;
  }
  /** Whether what was tapped can't go anywhere: a keepsake never, and nothing of your own into a chest. */
  const stuck = ({ item, chest: lies }: { item: ItemId; chest?: boolean }) => !lies && (isKeepsake(item) || (!!chest() && !canStore(item)));
  /** What to do with what was tapped while a chest is open, and otherwise how things move. */
  const chestWords = () => note || (!picked ? (touch ? 'Drag things across, or tap one twice.' : 'Drag things across, or click one twice. Right-click for a part of it.') : picked.chest ? `Choose a slot for ${ITEMS[picked.item].name}, or take it.` : `Choose a slot for ${ITEMS[picked.item].name}, or put it in the chest.`);
  const chestButton = () => (picked && chest() && !stuck(picked) ? `<button type="button" data-at="across" data-across>${picked.chest ? 'Take' : 'Put in'}</button>` : '');
  const words = () => !note && picked && stuck(picked) && page === 'items' ? keeps(picked.item) : chest() ? chestWords() : page === 'outfits' || page === 'board' || page === 'cooking' ? '' : note || (picked ? slotFor(picked.item) ? `Choose the lit slot to wear the ${ITEMS[picked.item].name}.` : `Choose a slot for ${ITEMS[picked.item].name}.`
    : page === 'recipes' ? (game.recipes.size ? chosen.length ? `Gathering for ${chosen.length} of ${MOST_CHOSEN} recipes` : '' : 'You don’t know any recipes yet.')
    : listItems(game.bag).length ? QUICK ? `${touch ? 'Tap' : 'Click'} a weapon or other gear to put it on.` : touch ? 'Tap an item to move or drop it.' : 'Drag an item to a slot, or out of the window to drop it.' : 'Your bag is empty.');
  /** Whether the words say why something stays. */
  const refused = () => note.startsWith(STAYS) || (picked !== null && stuck(picked));
  const hint = () => `<span class="${refused() ? 'refused' : ''}">${words()}</span>${!chest() && picked && game.gear && isFood(picked.item) && count(picked.item) ? `<button type="button" data-at="eat" data-eat="${picked.item}">Eat</button>` : ''}${chest() ? chestButton() : picked && !stuck(picked) && count(picked.item) ? `<button type="button" data-at="drop" data-drop="${picked.item}">Drop</button>` : ''}${home && page === 'items' && !listed(home.item) ? `<button type="button" data-at="find" data-find="${home.item}">Show it</button>` : ''}`;

  /** Moving things by hand, where each lies in one place (neat.ts). */
  const carry = NEAT ? carrying({
    hud, main, crate, behind, bag: () => game.bag, isOpen: () => open && parting === null, onItems: () => page === 'items', stacks: stacksOf, inSlot, stackIn, worn: () => game.worn, gear: () => game.gear, order: ORDERS.kind, shows: item => !onBoard(item),
    chest: () => { const at = chest(); return at ? { id: at.id, stacks: shelvesOf(contents(at), ORDERS.kind).map(({ item, count, nth }) => ({ item, count, nth, started: takesSpace(item) && count < stackOf(item) })) } : null; },
    move, wear, takeOff, putIn, takeOut, drop: dropFrom, wearsAtOnce: item => wearsAtOnce(app, item), say: text => { note = text; }, draw,
  }) : null;
  let showsBoard = false;
  const boards = anyBoard();
  if (boards) boards.heard = () => { if (open) draw(); };
  cookbook.heard = () => { if (open && (page === 'cooking' || page === 'items')) draw(); };
  cookbook.show = () => { if (!open) show(true); page = 'cooking'; picked = null; shown = null; dish = 'how'; draw(); };
  function draw() {
    if (carry?.moving) return;
    drawAll();
    carry?.mark();
  }
  function drawAll() {
    if (drag?.moving) return; // The finger is on something that this would replace.
    const windows = windowed(), covered = open && !windows;
    hud.classList.toggle('with-windows', open && windows);
    put(hotbar, covered ? '' : slots() + (carry && open ? '' : freshSlot()));
    dashCalls = dashCalling(); energyCalls = energyCalling();
    const round = document.getElementById('pendant');
    if (round) round.dataset.call = energyCalls ? ENERGY_TAPS[energyCalls]() : '';
    put(worn, covered ? '' : (game.gear ? toolSlots(game.bag, !open && hand === WAND, calls === WAND ? '<span class="call" style="--at: 14%"><kbd>B</kbd>Build with your wand!</span>' : '') : '') + gearSlots(game.worn, open ? picked?.item ?? null : null, open ? undefined : 'Press to open the bag', game.gear, game.gear, slot => backIn(game, slot), { ...(dashCalls && { boots: DASH_CALL }), ...(energyCalls && { pendant: ENERGY_CALLS[energyCalls] }) }));
    const isNew = fresh().length, patches = canSew(game) ? newPatches.size : 0;
    satchel.classList.toggle('has-new', isNew > 0);
    satchel.setAttribute('aria-label', `Open the bag${isNew ? `. New recipes: ${isNew}` : ''}${patches ? `. New patches: ${patches}` : ''}`);
    put(satchel, `${isNew ? HALO : ''}<img src="${SATCHEL}" alt="" draggable="false"><kbd>I</kbd>${isNew + patches ? sign(isNew + patches) : ''}`);
    put(gathering, chosen.filter(id => game.recipes.has(id)).map(id => `<section class="${canMake(id) ? 'ready' : ''}"><h2>${picture(RECIPES[id].makes, true)}<span>${ITEMS[RECIPES[id].makes].name}</span><button type="button" data-untrack="${id}" aria-label="Stop gathering for ${ITEMS[RECIPES[id].makes].name}" title="Stop gathering for this"><i class="tiny"></i></button></h2><ul>${needs(id)}</ul></section>`).join(''));
    if (!open) return;
    if (page === 'board' && !canSew(game)) page = 'items';
    if (page === 'recipes') looked = true;
    // The board is a page of its own, only where there is gear, or a window beside this one.
    const board = boardPage(), at = chest(), two = windows && roomForTwo(), own = !!board && apart && two && !at;
    if (own && page === 'board') page = 'items';
    // The patchwork takes all the width there is, for what it does.
    if (open && wide !== (page === 'board')) { wide = page === 'board'; itemsPane.place(); }
    if ((own || page === 'board') && newPatches.size) { newPatches.clear(); kept.write('new-patches', []); draw(); return; }
    const waits = (board?.waiting() ?? 0) + newPatches.size;
    const pages = at ? ['items'] as const : (['items', 'board', 'recipes', 'cooking', 'outfits'] as const).filter(id => (id !== 'board' || (board && !own)) && (id !== 'cooking' || cookbook.has)), names = { items: at ? 'Your bag' : 'Items', board: `Patchwork<kbd aria-hidden="true">P</kbd>${waits ? sign(waits) : ''}`, recipes: `Recipes${isNew ? sign(isNew) : ''}`, cooking: 'Cooking', outfits: 'Outfits' };
    const button = (what: string, label: string, icon: string) => `<button type="button" class="${what}" data-at="${what}" data-${what} aria-label="${label}" title="${label}">${icon}</button>`;
    put(itemsPane.body, `<div class="tabs ${pages.length > 3 ? 'four' : ''} ${pages.length > 4 ? 'five' : ''}" role="tablist">${pages.map(id => `<button type="button" role="tab" data-at="page-${id}" data-page="${id}" aria-selected="${page === id}">${names[id]}</button>`).join('')}</div>
      ${board && two && !own && !at ? button('pull', 'Open the patchwork in a window of its own', `${OUT}<span>Patchwork beside this</span>`) : ''}${button('shut', at ? 'Close the chest and the bag' : 'Close the bag', CROSS)}
      <div class="lining ${page === 'board' ? 'has-board' : ''}">${page === 'board' || windows ? '' : slots()}<div class="page">${page === 'items' ? carry ? neatItems(carry) : items() : page === 'board' ? '' : page === 'recipes' ? recipes() : page === 'cooking' ? cookingPage(game.bag, dish, CROSS, TICK) : outfits()}<p class="hint" role="status">${carry && page === 'items' ? neatHint(carry) : hint()}</p></div></div>`);
    crate.hidden = !at; pack.classList.toggle('with-chest', !!at);
    if (at) put(chestPane.body, `<div class="tabs"><button type="button" data-at="chest-title" aria-selected="true">Storage chest</button></div>${button('shut', 'Close the chest and the bag', CROSS)}<div class="lining"><div class="page">${carry ? neatChest(at, game.bag, bar, carry.inChest(), warning) : chestPage(at, game.bag, bar, ORDERS.kind, picked?.chest ? picked : null, warning)}</div></div>`);
    beside.hidden = !own;
    bagShut &&= own;
    main.hidden = bagShut;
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
    if (had) go.focus({ preventScroll: true });
  }

  // ---- doing ----
  function show(value: boolean) {
    if (open === value) return;
    const isNew = fresh();
    if (!value && looked && isNew.length) markOld(isNew);
    looked = false; arriving = value && isNew.length > 0 && !chest();
    if (arriving) page = 'recipes';
    // A new needle: the bag opens at the board, once.
    if (value && begins && canSew(game) && !chest()) { if (!apart || !roomForTwo()) page = 'board'; arriving = begins = false; }
    satchel.classList.remove('landed');
    if (value) gift.hide(); else { unseen.clear(); search = ''; }
    if (page === 'outfits') { seen = clad(); seenFor = 0; }
    open = value; bagShut = false; landed = null; picked = null; shown = null; note = ''; home = null; parting = falling = null; drawSplit(); drop(); carry?.let();
    pack.hidden = !open;
    if (!open && chestWindow.on !== null) { chestWindow.on = null; warning = null; itemsPane.lend(null); chestPane.lend(null); }
    if (open) { itemsPane.place(); boardPane.place(); chestPane.place(); }
    if (!open && showsBoard) anyBoard()?.show(showsBoard = false);
    // Nothing behind the bag can be reached with the Tab key.
    for (const other of hud.children) if (other !== pack && other !== split && other !== ghost && other !== leaves.front && other.id !== 'tip' && other.id !== 'write-note') (other as HTMLElement).inert = open && !(windowed() && [hotbar, worn, satchel].includes(other as HTMLElement));
    draw();
    arriving = false;
    if (open) for (const pocket of pack.querySelectorAll('.pocket.new')) { const { left, top, width, height } = pocket.getBoundingClientRect(); leaves.burst(left + width / 2, top + height / 2, { count: 26, speed: 900, unit: width / 300, from: 110, seconds: 1.7 }); }
    if (open) main.querySelector<HTMLElement>('.shut')!.focus({ preventScroll: true }); else (document.activeElement as HTMLElement | null)?.blur();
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
    const held = inSlot(hand), way = { swap, from: stack?.slot ?? null, started: stack?.started ?? false }, next = slot === FRESH ? slotted : rearrange(game.bag, slotted, item, slot, way), had = there ? slotsWith(bar, there).length : 0;
    if (!next) { if (open) note = carry ? 'Your bag is full.' : NO_ROOM; else app.say(NO_ROOM); return; }
    if (slot === FRESH) made = null;
    lay(next);
    // What you just crafted stays in your hand when it gets a place in the bar.
    if (item !== null && item === made) { made = null; if (hand === FRESH) hand = slot; }
    if (hand !== null && inSlot(hand) !== held) take(null);
    app.ask('bag', { item, slot, ...way });
    // What had this slot is only in the bag now, so show where.
    if (there && (slot === FRESH ? !bar.includes(there) : slotsWith(bar, there).length < had) && there !== made) { if (open) goesHome(there, from); else { draw(); if (from && count(there)) fly(there, from, satchel); } }
  }
  /** Takes a stack out of the bar, back into the bag. It stays when the bag is full. */
  function remove(slot: number) {
    if (drag || !inSlot(slot)) return;
    picked = null; note = '';
    move(null, slot);
    draw();
  }
  /** Takes the wand in hand to build, or puts it away. In worlds without gear it is in the bar. */
  function build(): boolean {
    const slot = game.gear ? WAND : bar.indexOf('builders_wand');
    if (!count('builders_wand') || slot < 0) return false;
    if (open) show(false);
    leaveBench();
    tip?.hide(); // It would cover the pieces to choose from.
    take(slot);
    return true;
  }
  wand.stop = () => { if (inSlot(hand) === 'builders_wand') take(null); };
  /** What you are about to take off. The rules may say no, such as in a fight, so it only flies into the bag once it is off. */
  let leaving: { item: ItemId; from: DOMRect | undefined; until: number } | null = null;
  const comesOff = (item: ItemId, slot: string) => { leaving = { item, from: slotBox(slot), until: performance.now() + 1500 }; };
  /** Empties a slot of what you wear. A weapon for both hands goes off from the off-hand's slot too, which it fills. */
  function takeOff(slot: string): boolean {
    const item = heldIn(game.worn, slot as WearSlot), from = item && slotFor(item);
    if (!from) return false;
    comesOff(item, from);
    if (!offAtOnce(app, from)) app.ask('gear', { off: from });
    return true;
  }
  /** Puts back on what was in an empty slot last. */
  function putBack(slot: WearSlot) { const item = backIn(game, slot); if (item) wear(item, slotFor(item)!); }
  /** Puts an item on, if it belongs in that slot. */
  function wear(item: ItemId, slot: string) {
    if (slotFor(item) !== slot || wearsAtOnce(app, item)) return;
    const was = game.worn[slot as keyof typeof game.worn];
    if (was && was !== item) comesOff(was, slot);
    app.ask('gear', { wear: item });
  }
  /** Puts some of an item into the open chest. The rules say what is in both afterwards. */
  function putIn(item: ItemId, some: number, stack?: Stack) {
    if (!canStore(item)) { note = keeps(item); return; }
    if (some < 1) return;
    if (stack && stack.slot !== null && some >= stack.count) lay(without(game.bag, slotted, stack.slot));
    app.ask('storage', { chest: chestWindow.on, put: item, count: some, from: stack?.slot ?? null });
  }
  /** Takes some out of it. With a slot of the bar they go there. */
  function takeOut(item: ItemId, some: number, slot: number | 'bag' | null = null) {
    if (some < 1) return;
    app.ask('storage', { chest: chestWindow.on, take: item, count: some, ...((slot === 'bag' || carry) && { bag: true }) });
    if (typeof slot === 'number' && slot !== FRESH && !toolOf(item)) app.ask('bag', { item, slot, swap: false, from: null, started: false });
  }
  /** What was tapped goes over to the other side. */
  function across() {
    if (!picked) return;
    if (picked.chest) takeOut(picked.item, shelf(picked.item, picked.nth ?? 0)); else putIn(picked.item, picked.stack?.count ?? count(picked.item), picked.stack);
    picked = null;
  }
  chestWindow.toggle = id => {
    const was = chestWindow.on;
    show(false);
    if (was === id) return;
    chestWindow.on = id; page = 'items'; group = null;
    // The chest on the left and the bag on the right, in the middle of the screen. The bag goes back to its place afterwards.
    const both = ({ x, y, w, h }: ReturnType<typeof room>) => {
      const wide = Math.min(carry ? 850 : 740, w * (carry ? 0.66 : 0.57)), left = Math.min(carry ? 420 : 500, w - wide - 10), tall = Math.min(h, 660), start = x + (w - wide - left - 10) / 2, top = y + (h - tall) / 2;
      return { left: { x: start, y: top, w: left, h: tall }, right: { x: start + left + 10, y: top, w: wide, h: tall } };
    };
    chestPane.lend(all => both(all).left); itemsPane.lend(all => both(all).right);
    show(true);
  };
  chestWindow.says = text => {
    if (!chest()) { app.say(`Wim: ${text}`); return; }
    warning = text; draw();
    setTimeout(() => { if (warning === text) { warning = null; draw(); } }, WARNS_MS);
  };
  /** Drops one of an item in front of you at once, and asks how many of a stack. */
  function dropFrom(item: ItemId, stack?: Stack) {
    const all = stack?.count ?? count(item);
    picked = null; note = '';
    if (!canPutDown(item)) note = keeps(item); else if (all > 1) parting = { item, some: 1, stack, way: 'drop' }; else if (all) letGo(item, 1, stack);
    draw(); drawSplit();
  }
  function letGo(item: ItemId, some: number, stack?: Stack) {
    falling = { item, had: count(item) };
    if (stack && stack.slot !== null && some >= stack.count) lay(without(game.bag, slotted, stack.slot));
    app.ask('bag', { drop: item, count: some, from: stack?.slot ?? null });
  }
  /** Takes a slot in hand, or puts it away if it was in hand already. */
  function take(slot: number | null) {
    const item = inSlot(slot), was = hand;
    hand = item && (slot !== hand || handed) && count(item) ? slot : null;
    handed = false; waits = null;
    if (was === FRESH) clears();
    tell();
    app.aim(hand !== null && item && itemInfo(item).use ? item : null); // This also draws.
    peek();
  }
  /** Nobody holds a weapon and something of the bar at once. Whoever takes something in hand between two swings puts the weapon away (view/features/combat.ts), until the next one. */
  function makeWay(now: number) {
    const fight = fightOf(game), drawn = game.me?.holds ? game.me.drawn : 0, swing = fight.swings.get(game.you), item = inSlot(hand);
    const comes = drawn > out || (swing !== swung && swing !== undefined && swing.weapon !== 'fists') || fight.isUp(game.you);
    out = drawn; swung = swing;
    if (comes && item && hand !== null) { const slot = hand; take(null); waits = { item, slot, bar, had: count(item) }; }
    if (waits) follow(waits);
    if (!waits || drawn > 0 || open || busy() || moments.inFight(game, now)) return;
    take(waits.slot);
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
  /** What you crafted more of and have in the bar anyway gives up the slot for new things once you put it away. */
  function clears() { if (hand !== FRESH && made && bar.includes(made)) { made = null; app.ask('bag', { item: null, slot: FRESH }); } }
  function choose(id: RecipeId) {
    const on = !chosen.includes(id);
    if (on && chosen.length >= MOST_CHOSEN) { note = `You can gather for ${MOST_CHOSEN} recipes at most. Stop one first.`; draw(); return; }
    note = '';
    chosen = on ? [...chosen, id] : chosen.filter(other => other !== id);
    app.ask('bag', { recipe: id, on });
    draw();
  }

  // ---- pressing ----
  hotbar.addEventListener('click', e => {
    if (open) { pressed(e); return; }
    if (swallow) { swallow = false; return; }
    const slot = (e.target as Element).closest<HTMLElement>('[data-slot]');
    if (slot) { leaveBench(); take(Number(slot.dataset.slot)); (document.activeElement as HTMLElement | null)?.blur(); }
  });
  satchel.addEventListener('click', () => { leaveBench(); toggle(); });
  /** Opens the bag or closes everything. While only something beside it is open, the bag comes back. */
  function toggle() { if (open && bagShut) { bagShut = false; draw(); } else show(!open); }
  // Everything you can wear is among the weapons.
  worn.addEventListener('click', e => { const on = e.target as Element, tool = on.closest<HTMLElement>('[data-tool]'); if (tool?.dataset.tool === 'wand' && build()) return; if (open && !tool) pressed(e); else if (tool || on.closest('[data-wear]')) { leaveBench(); page = 'items'; group = tool ? 'tools' : 'weapons'; picked = null; if (open) draw(); else show(true); } });
  behind.addEventListener('click', () => { if (swallow) swallow = false; else if (carry?.held) { carry.let(); draw(); } else if (picked) { picked = null; draw(); } else show(false); });
  main.addEventListener('input', e => { if ((e.target as Element).closest('.patchwork')) return; search = (e.target as HTMLInputElement).value; draw(); });
  /** Gives the patchwork its own window, or puts it back. */
  function setApart(value: boolean) { apart = value; kept.write('board-apart', value); if (value) boardPane.raise(); else { page = 'board'; if (little()) itemsPane.forget(); } draw(); }
  /** Both windows next to each other, as large as the screen allows. */
  function sideBySide() {
    const { x, y, w, h } = room(), wide = Math.max(430, Math.min(860, w * 0.56)), tall = Math.min(h, 780), left = Math.min(780, w - wide - 10), start = x + (w - wide - left - 10) / 2, top = y + (h - tall) / 2;
    itemsPane.place({ x: start, y: top, w: left, h: tall }, true); boardPane.place({ x: start + left + 10, y: top, w: wide, h: tall }, true);
  }
  // Pull the tab Patchwork out of the window, and it becomes one.
  let pulled: { id: number; x: number; y: number } | null = null;
  main.addEventListener('pointerdown', e => { if (e.button === 0 && windowed() && roomForTwo() && !apart && (e.target as Element).closest('[data-page="board"]')) pulled = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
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
  function pressed(e: Event) {
    if (swallow) { swallow = false; return; }
    if (carry && page === 'items' && carry.pressed(e as MouseEvent)) return;
    const button = (e.target as Element).closest('button'), data = button?.dataset ?? {};
    note = '';
    if (carry && (data.across !== undefined || (data.drop && carry.held))) { if (data.drop) carry.drop(); else carry.across(); draw(); return; }
    if (carry && data.tidy) { carry.tidy(data.tidy === 'chest'); return; }
    // A chest and the bag beside it close as one. Beside the patchwork, the bag closes only its own window.
    if (data.shut !== undefined) {
      if (chest() || !windowed() || beside.hidden) { show(false); return; }
      picked = null; drop(); bagShut = true; draw();
      return;
    }
    // Back to the world, to see what it does.
    if (isFood(data.eat)) { app.ask('food', { eat: data.eat }); show(false); return; }
    if (data.pull !== undefined) { page = 'items'; sideBySide(); setApart(true); return; }
    if (data.dock !== undefined) { setApart(false); return; }
    if (data.away !== undefined && bagShut) { show(false); return; }
    if (data.away !== undefined) { apart = false; kept.write('board-apart', false); draw(); return; }
    if (isItemId(data.find)) { const item = data.find; search = ''; note = ''; home = { item, until: 0 }; draw(); [...main.querySelectorAll(`.pocket[data-item="${item}"]`)].at(-1)?.scrollIntoView({ block: 'nearest' }); setTimeout(() => { if (home?.until === 0) { home = null; draw(); } }, LIT_MS); return; }
    if (data.sort && Object.hasOwn(SORTS, data.sort)) { sort = data.sort as Sort; kept.write('sort', sort); draw(); return; }
    const at = chest();
    if (at) {
      if (data.match !== undefined || data.all !== undefined) { picked = null; app.ask('storage', { chest: at.id, ...(data.all === undefined ? { match: true } : { all: true }) }); draw(); return; }
      if (data.across !== undefined) { across(); draw(); return; }
      const slot = data.slot ? Number(data.slot) : null, item = data.stored ?? data.item ?? inSlot(slot), nth = Number(data.nth) || 0, side = data.stored !== undefined;
      const same = isItemId(item) && picked?.item === item && !!picked.chest === side && (side || slot === null ? (picked.nth ?? 0) === nth && picked.from === null : picked.from === slot), other = side !== !!picked?.chest;
      // With Shift, or pressed twice, it goes over at once. Pressing the other side brings over what was pressed first.
      if (isItemId(item) && !same && (e as MouseEvent).shiftKey) { picked = side ? { item, from: null, nth, chest: true } : { item, from: slot, stack: slot === null ? stacksOf(item)[nth] : stackIn(slot), ...(slot === null && { nth }) }; across(); draw(); return; }
      if (same || (picked && other && (data.stored || data.item || (e.target as Element).closest('.pockets')))) { across(); draw(); return; }
      if (isItemId(data.stored)) { picked = { item: data.stored, from: null, nth, chest: true }; draw(); return; }
      if (picked?.chest && slot !== null) { takeOut(picked.item, shelf(picked.item, picked.nth ?? 0), slot); picked = null; draw(); return; }
      if (picked?.chest && data.wear) { if (slotFor(picked.item) === data.wear) { takeOut(picked.item, 1); wear(picked.item, data.wear); } picked = null; draw(); return; }
    }
    if (isItemId(data.drop)) { dropFrom(data.drop, picked?.item === data.drop ? picked.stack : undefined); return; }
    if (data.outfit !== undefined) { const next = game.outfits.find(id => id === data.outfit) ?? null; if (next !== seen) seenFor = 0; seen = next; }
    else if (data.puton !== undefined) { app.ask('outfits', { wear: seen }); seenFor = 0; }
    else if (data.page) { if (data.page === 'outfits') { seen = clad(); seenFor = 0; } page = data.page === 'recipes' || data.page === 'cooking' || data.page === 'outfits' || data.page === 'board' ? data.page : 'items'; picked = null; shown = dish = null; }
    else if (data.group) { group = isTab(data.group) && data.group !== group ? data.group : null; picked = null; home = null; draw(); main.querySelector('.pockets')?.scrollTo(0, 0); if (carry && group === 'seeds') main.querySelector('.seed-bag')?.scrollIntoView({ block: 'nearest' }); return; }
    else if (isRecipeId(data.make)) { app.ask('crafting', { make: data.make, count: 1 }); return; }
    else if (isRecipeId(data.choose)) { choose(data.choose); return; }
    else if (data.back !== undefined && dish) { const id = dish; dish = null; draw(); main.querySelector<HTMLElement>(`[data-dish="${id}"]`)?.focus({ preventScroll: true }); return; }
    else if (page === 'cooking' && sortClick(e.target as Element)) { dish = null; draw(); return; }
    else if (data.dish === 'how' || isDishId(data.dish)) { dish = data.dish; draw(); main.querySelector(`[data-dish="${dish}"]`)?.scrollIntoView({ block: 'nearest' }); return; }
    else if (data.back !== undefined) { const id = shown; shown = null; draw(); main.querySelector<HTMLElement>(`[data-recipe="${id}"]`)?.focus({ preventScroll: true }); return; }
    else if (isRecipeId(data.recipe)) { shown = data.recipe; draw(); main.querySelector(`[data-recipe="${shown}"]`)?.scrollIntoView({ block: 'nearest' }); return; }
    else if (isItemId(data.item) && slotFor(data.item) && !chest() && wearsAtOnce(app, data.item)) picked = null;
    else if (isItemId(data.item)) { const nth = Number(data.nth) || 0; picked = picked?.item === data.item && picked.nth === nth ? null : { item: data.item, from: null, nth, stack: stacksOf(data.item)[nth] }; }
    else if (data.wear) {
      if (picked) wear(picked.item, data.wear); else takeOff(data.wear);
      picked = null;
    } else if (data.slot) {
      const slot = Number(data.slot), item = inSlot(slot);
      if (picked) { move(picked.item, slot, picked.from !== null, picked.stack); picked = null; } else if (item && slotFor(item) && !chest() && wearsAtOnce(app, item)) picked = null; else if (item) picked = { item, from: slot, stack: stackIn(slot) };
    } else picked = null;
    draw();
  }
  main.addEventListener('click', pressed); crate.addEventListener('click', pressed); beside.addEventListener('click', e => { if ((e.target as Element).closest('[data-dock], [data-away]')) pressed(e); });
  // A right click drops, takes a stack out of the bar, or takes off what you wear. A long press on a touch screen comes here too, but there it is the start of a drag.
  const second = (e: MouseEvent) => {
    e.preventDefault();
    if (touch || drag || carry?.moving || beside.contains(e.target as Node)) return;
    carry?.let();
    const { item, slot, wear: off, nth, stored } = (e.target as Element).closest<HTMLElement>('[data-item], [data-slot], [data-wear], [data-stored]')?.dataset ?? {};
    if (off) { picked = null; if (!takeOff(off)) putBack(off as WearSlot); draw(); return; }
    // Beside an open chest it moves a part of a stack to the other side.
    if (chest()) {
      const from = slot ? Number(slot) : null, it = stored ?? item ?? inSlot(from), stack = !isItemId(it) || stored ? undefined : from === null ? stacksOf(it)[Number(nth) || 0] : stackIn(from), all = !isItemId(it) ? 0 : stored ? shelf(it, Number(nth) || 0) : stack?.count ?? 0;
      if (!isItemId(it) || !all) return;
      picked = null; note = '';
      if (!stored && !canStore(it)) note = keeps(it); else if (all > 1) parting = { item: it, some: Math.ceil(all / 2), stack: stack ?? { count: all, slot: null, started: false }, way: stored ? 'take' : 'put' }; else if (stored) takeOut(it, 1); else putIn(it, 1, stack);
      draw(); drawSplit();
      return;
    }
    if (slot) { remove(Number(slot)); return; }
    if (!open) return;
    if (isItemId(item) && count(item)) dropFrom(item, stacksOf(item)[Number(nth) || 0]);
  };
  for (const where of [pack, hotbar, worn]) where.addEventListener('contextmenu', second);
  const part = (some: number) => { if (parting) { parting.some = some; drawSplit(); } }, whole = () => { parting = null; drawSplit(); pack.querySelector<HTMLElement>('.shut')?.focus({ preventScroll: true }); };
  split.addEventListener('contextmenu', e => e.preventDefault());
  split.addEventListener('input', e => part(Number((e.target as HTMLInputElement).value)));
  split.addEventListener('click', e => {
    const on = e.target as Element;
    if (on === split || on.closest('.shut')) whole(); else if (parting && on.closest('.less')) part(parting.some - 1); else if (parting && on.closest('.more')) part(parting.some + 1);
  });
  split.addEventListener('submit', e => { e.preventDefault(); if (parting) { const { item, some, stack, way } = parting; if (way === 'take') takeOut(item, some); else if (way === 'put') putIn(item, some, stack); else letGo(item, some, stack); } whole(); draw(); });
  // Dragging, for a mouse and a finger alike: in the open bag, and out of the bar into the world.
  const press = (e: PointerEvent) => {
    touch = e.pointerType !== 'mouse'; swallow = false;
    if (carry && open) return;
    const place = (e.target as Element).closest<HTMLElement>('[data-item], [data-slot], [data-stored]'), data = place?.dataset;
    if (!data || e.button !== 0 || drag) return;
    const from = data.slot ? Number(data.slot) : null, item = from === null ? data.stored ?? data.item : inSlot(from), chest = data.stored && isItemId(item) ? shelf(item, Number(data.nth) || 0) : undefined;
    if (isItemId(item)) drag = { item, from, chest, stack: chest !== undefined ? undefined : from === null ? stacksOf(item)[Number(data.nth) || 0] : stackIn(from), id: e.pointerId, x: e.clientX, y: e.clientY, wide: place?.querySelector(':scope > :is(img, .no-picture)')?.getBoundingClientRect().width ?? 48, moving: false };
  };
  pack.addEventListener('pointerdown', press); hotbar.addEventListener('pointerdown', press);
  const slotAt = (e: PointerEvent) => document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(open ? '#hud :is([data-slot], [data-wear])' : '#hotbar [data-slot]') ?? null;
  /** Whether the pointer is over the world, with no button or panel in between. */
  const outside = (e: PointerEvent) => { const on = document.elementFromPoint(e.clientX, e.clientY); return open ? on === behind : on?.id === 'view'; };
  /** Nothing can be put into the slot for what is new, so it doesn't light up. */
  const light = (slot: HTMLElement | null) => { for (const s of hud.querySelectorAll<HTMLElement>('.slot')) s.classList.toggle('over', s === slot && s.dataset.slot !== String(FRESH)); };
  addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG) return;
      picked = null; note = ''; draw();
      drag.moving = true;
      const some = drag.chest ?? (open && !windowed() ? 0 : drag.stack?.count ?? 0);
      ghost.innerHTML = `${picture(drag.item)}${some > 1 ? `<b class="count">${some}</b>` : ''}${some && drag.chest === undefined ? '<em>Drop</em>' : ''}`; ghost.hidden = false;
      ghost.style.setProperty('--wide', `${drag.wide}px`);
      document.body.classList.add('dragging', 'grabs');
    }
    ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    ghost.classList.toggle('falls', outside(e));
    light(slotAt(e));
    if (chest()) for (const pane of [crate, main]) pane.classList.toggle('takes', (pane === main) === (drag.chest !== undefined) && (pane === main || canStore(drag.item)) && pane.contains(document.elementFromPoint(e.clientX, e.clientY)));
  });
  function drop() { drag = null; ghost.hidden = true; document.body.classList.remove('dragging', 'grabs'); light(null); for (const pane of [crate, main]) pane.classList.remove('takes'); }
  /** Puts a whole stack on the ground, for whoever takes it. One that ran out meanwhile only leaves the bar. */
  function putDown(item: ItemId, from: number, e: PointerEvent, stack?: Stack) {
    if (!count(item)) { move(null, from); return; }
    if (!canPutDown(item)) { app.say(keeps(item)); return; }
    const { x, z } = app.ground(e.clientX, e.clientY);
    // Its slot is free at once, and the other stacks stay where they are.
    if (stack && from !== FRESH) lay(without(game.bag, slotted, from));
    app.ask('bag', { drop: item, x, z, from, ...(stack && { count: stack.count }) });
  }
  addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { item, moving, chest: lies } = drag, on = document.elementFromPoint(e.clientX, e.clientY), slot = slotAt(e), falls = outside(e);
    // What you found may have gone to its place while you dragged it.
    const gone = drag.from === FRESH && made !== item, at = bar.indexOf(item), from = !gone ? drag.from : at < 0 ? null : at, stack = !gone ? drag.stack : from === null ? stacksOf(item)[0] : stackIn(from);
    drop();
    if (!moving) return;
    swallow = true; // The click that follows a drag means nothing.
    setTimeout(() => { swallow = false; });
    // Out of the chest, or into it.
    if (lies !== undefined) {
      if (slot?.dataset.wear) { if (slotFor(item) === slot.dataset.wear) { takeOut(item, 1); wear(item, slot.dataset.wear); } } else if (slot) takeOut(item, lies, Number(slot.dataset.slot)); else if (main.contains(on) || on?.closest('#satchel, #hotbar')) takeOut(item, lies);
      draw(); return;
    }
    if (chest() && crate.contains(on)) { putIn(item, stack?.count ?? count(item), stack); draw(); return; }
    const inBag = from !== null && document.elementFromPoint(e.clientX, e.clientY)?.closest('#satchel');
    if (inBag) move(null, from); else if (slot?.dataset.wear) wear(item, slot.dataset.wear); else if (slot) move(item, Number(slot.dataset.slot), from !== null, stack); else if (falls && open) dropFrom(item, stack); else if (falls && from !== null) putDown(item, from, e, stack); else if (from !== null && open) move(null, from);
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
  // While the bag is open, the keys for walking and fighting must not reach the world behind it.
  addEventListener('keydown', e => {
    if (open && e.target instanceof HTMLInputElement && e.target.closest('.patchwork .finds')) { e.stopImmediatePropagation(); if (e.code === 'Enter' || e.code === 'Escape' && !boardPage()?.clears()) e.target.blur(); return; }
    if (open && e.target instanceof HTMLInputElement && main.contains(e.target)) { e.stopImmediatePropagation(); if (e.code === 'Escape' || e.code === 'Enter') { if (e.code === 'Escape' && search) { search = ''; draw(); } else e.target.blur(); } return; }
    // By the letter, because Z and Y change places on some keyboards.
    if (open && showsBoard && (e.ctrlKey || e.metaKey) && !e.altKey && boardPage()?.control(`Key${e.key?.toUpperCase()}`, e.shiftKey)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (open && showsBoard && !(e.ctrlKey || e.metaKey || e.altKey) && boardPage()?.key(e.code, e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (chest() && e.code === 'KeyE' && !e.repeat && !parting) { e.preventDefault(); e.stopImmediatePropagation(); show(false); return; }
    if (open && !/^(KeyI|KeyP|Escape|Digit[0-9]|Tab)$/.test(e.code)) e.stopImmediatePropagation();
  }, true);

  const leaveBench = () => document.dispatchEvent(new Event('leave-bench'));
  handOver.made = (item, from) => {
    // Its place is known once the rules' answer is drawn.
    requestAnimationFrame(() => {
      const slot = slotFor(item), to = slotOf(item) ?? (slot && game.worn[slot] === item ? worn.querySelector(`[data-wear="${slot}"]`) : null) ?? satchel;
      fly(item, from, to, () => { landed = item; draw(); to.isConnected && to.animate([{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], 320); });
    });
  };
  handOver.openBoard = () => { if (!canSew(game)) return; if (!open) show(true); if (!showsBoard) { page = 'board'; picked = null; shown = null; draw(); } };
  handOver.takeUp = item => { const slot = item === 'builders_wand' && game.gear ? WAND : item === made ? FRESH : bar.indexOf(item); if (slot >= 0) { hand = null; take(slot); } };

  return {
    still: () => open,
    welcome() { lay(NO_SLOTS); made = null; before = null; arrived.clear(); unseen.clear(); arrivals = 0; settled = performance.now() + SETTLES_MS; chosen = []; placed = null; hand = null; waits = null; told = ''; handed = false; old = null; known = new Set(game.recipes); news = []; solved = null; gifts = []; cards = []; gift.hide(); card.hide(); moments.clear(); drop(); landed = null; app.hold(null); show(false); },
    changed() {
      for (const id of game.recipes) if (!known.has(id)) { known.add(id); hear({ recipe: id }, SAID_AFTER_MS); }
      for (const [id, n] of listItems(game.bag)) if (n > (before?.[id] ?? 0)) { arrived.set(id, ++arrivals); if (before && !before[id] && performance.now() > settled) { unseen.add(id); if (tabOf(id) === 'seeds' && id !== 'gem_seed' && id !== 'heirloom_seed' && !kept.read('seed-bag')) { kept.write('seed-bag', true); moments.tell({ title: 'Your seed bag', rows: [{ picture: picture(id), name: ITEMS[id].name, text: 'Seeds go in there by themselves. Choose one at an empty planter' }] }); } } if (before && isPatch(id) && performance.now() > settled && !newPatches.has(id)) { newPatches.add(id); kept.write('new-patches', [...newPatches]); } }
      for (const id of newPatches) if (!count(id)) newPatches.delete(id);
      const held = inSlot(hand);
      // The rules do the same, so that the numbers are right at once.
      lay(usedUp(game.bag, slotted, before ?? {}, hand));
      before = game.bag;
      // The stack in hand is used up, so go on with the next one.
      if (held && hand !== FRESH && inSlot(hand) !== held && bar.includes(held)) hand = bar.indexOf(held);
      const item = inSlot(hand);
      // Used up, or put away with Escape.
      if (!item || !count(item) || (itemInfo(item).use && app.aimed !== item)) { const was = hand; hand = null; handed = false; if (was === FRESH) clears(); }
      tell();
      carry?.check();
      if (picked && !(picked.chest ? shelf(picked.item, picked.nth ?? 0) : count(picked.item)) && picked.from === null) picked = null;
      // Someone packed up the chest, or raiders broke it.
      if (chestWindow.on !== null && !chest()) show(false);
      if (falling && count(falling.item) < falling.had) { note = `You dropped ${falling.had - count(falling.item)} × ${ITEMS[falling.item].name}.`; falling = null; }
      drawSplit();
      draw();
    },
    news(said) {
      const { got, soon, made: byHands, solved: by } = said as { got?: unknown; soon?: boolean; made?: boolean; solved?: unknown };
      // Whoever stood at it too, solved it too.
      if (typeof by === 'number') { solved = { by, mine: by === game.you || document.body.matches('.at-garden'), until: performance.now() + FROM_PUZZLE_MS }; return; }
      // Made in the bag: back to the world, where it goes.
      if (byHands) show(false);
      if (isItemId(got)) {
        if (got === 'needle') { begins = true; anyBoard()?.begin(); }
        hear({ item: got }, soon ? 0 : SAID_AFTER_MS); draw(); return; }
      // A page made for trying that begins at the board.
      const { opens } = said as { opens?: unknown };
      if (opens === 'board' || opens === 'items') { page = opens; show(true); return; }
      if (opens === 'none') { show(false); return; }
      // What you just crafted is in your hand at once.
      const { crafted } = said as { crafted?: unknown };
      if (isItemId(crafted)) { if (crafted === made && count(crafted)) { hand = null; take(FRESH); handed = true; } return; }
      if (!('bar' in (said as object))) return;
      const packed = said as Packed, last = made, from = slotBox(FRESH);
      ({ chosen, placed } = packed); lay({ bar: packed.bar, part: packed.part }); made = packed.fresh; found = made !== null && !packed.crafted;
      if (found && made !== last) landed = made;
      // Its time was up while you held it: it stays in your hand from its new slot, if it got one.
      if (hand === FRESH && !made && last && bar.includes(last)) hand = bar.indexOf(last);
      if (hand !== null && !inSlot(hand)) take(null);
      old = new Set(packed.old);
      news = news.filter(n => !n.recipe || !old!.has(n.recipe) || lookedAtNow.has(n.recipe));
      draw();
      // Something else took its slot, or its time was up, so show where it went.
      if (last && last !== made && count(last) && from) fly(last, from, slotOf(last) ?? satchel);
    },
    frame(now, elapsed) {
      const looks = looksNow();
      if (looks !== lookedLike) { lookedLike = looks; draw(); }
      const seconds = Math.min(0.05, elapsed / 1000);
      countCall(elapsed);
      makeWay(now);
      if (leaving && now > leaving.until) leaving = null;
      const at = chest();
      if (at && (fightOf(game).isDown || Math.hypot(at.x - game.position.x, at.z - game.position.z) > USE_REACH + 0.4)) show(false);
      if (leaving && !Object.values(game.worn).includes(leaving.item)) { const { item, from } = leaving; leaving = null; goesHome(item, from); }
      if (now - lookedAt > LOOKS_EVERY) { lookedAt = now; if (!open && (calling() !== calls || dashCalling() !== dashCalls || energyCalling() !== energyCalls)) draw(); }
      const covered = busy() || isVictory() || document.body.matches('.picking') || document.getElementById('loading') !== null;
      // All that comes while you fight is said in one go after it.
      if (news.length) { if (covered || moments.inFight(game, now)) sayAt = Math.max(sayAt, now + SAID_NEXT_MS); else if (now >= sayAt && !isArriving(now)) sayAll(); }
      frameBig(now, covered);
      // At the station they are hidden (cooking.css), so they wait until people leave it.
      moments.frame(now, game, covered || isBig() || document.body.matches('.at-pot, .at-table'));
      showing.waits = news.some(n => n.mine) || gifts.length > 0 || cards.length > 0 || moments.own;
      const stage = open && page === 'outfits' ? pack.querySelector<HTMLCanvasElement>('.wearing canvas') : null;
      if (stage) { // It turns around once when it comes up, and then only looks about.
        seenFor += seconds;
        const t = Math.min(1, seenFor / 1.7);
        studio().pose(model(), new Map([[seen, 0.12 + Math.sin(seenFor * 0.7) * 0.25 + (t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0)]]), seconds); studio().draw(seen, stage);
      }
      gift.frame(seconds); card.frame(seconds); leaves.frame(seconds);
    },
    key(code) {
      if (code === 'KeyI') { toggle(); return true; }
      if (code === 'KeyP' && boardPage() && !chest()) {
        if (open && showsBoard) show(false); else handOver.openBoard();
        return true;
      }
      if (code === 'Escape' && parting) { whole(); return true; }
      if (code === 'Escape' && carry?.held) { carry.let(); draw(); return true; }
      if (code === 'Escape' && open) { show(false); return true; }
      if (code === 'Escape' && hand !== null) { take(null); return true; }
      if (code === 'KeyB') return build();
      const digit = /^Digit([0-9])$/.exec(code)?.[1];
      if (digit === undefined) return false;
      const slot = digit === '0' ? FRESH : Number(digit) - 1;
      if (slot === FRESH && !made) return false;
      if (!open) take(slot); else if (carry) carry.toSlot(slot); else if (picked) { move(picked.item, slot, picked.from !== null, picked.stack); picked = null; draw(); }
      return true;
    },
  };
};

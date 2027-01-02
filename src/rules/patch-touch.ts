// On trial, only in the lab (`&touch`, client/alone.ts): one rule for where patches lie. A patch helps every piece of gear it touches, and does something else for each kind of gear. So the squares between two or three pieces are worth the most, and people choose what gets them.
// It takes the place of arrows, backs, the number of patches for each piece, connections for spirit energy, likes and bonuses for tags. Patches of chains set off each other and are set off by all gear that they touch.
// `useTouch` changes what patches are for the whole page, so only worlds that run in one page may call it. What follows from it is in `work` (patchwork.ts).
import { ITEMS } from './items';
import type { ItemId, WearSlot } from './items';
import { PIECES, type Change, type PieceInfo, type Tended, type Tends } from './patchwork';
import { PLACES } from './patch-places';
import { useLadders } from './patch-ladders';

/** What a patch does for one kind of gear. change: all the time. moment: each use of that gear gives the main hand something once, as the Firefly (stronger, for a few hits: `lentHits` in features/between.ts) and the Balm Leaf (mends) do, and this many times as much. A patch does one thing. "{hits}" in says: how many hits that is with the weapon. says: in a few words. costs: it is a penalty. */
export interface Gift { readonly change?: Change; readonly moment?: { readonly gives: 'stronger' | 'mends'; readonly much: number }; readonly tends?: Tends; readonly says: string; readonly costs?: true }
/** wisp, pod, bolt: for the Healing Wisp, the Seed Pod and the Spirit Bolt, if it touches them. */
export type Gifts = { readonly [S in WearSlot | Tended]?: Gift };
/** every: a dash or Shift gives something this often at most, in milliseconds. Shorter than in the game, so that faster boots bring more of it. */
export const TOUCH = { on: false, every: 1500, /** What a heart gives more for each other heart that it touches. */ heart: 6 };
/** The Healing Wisp: it flies to whoever needs it most and heals them so much, so many times. */
export const WISP = { on: false, heals: 6, times: 4, every: 1000, flies: 450 };

/** What jumps on, and the Candle: see features/jumps.ts and healed-more.ts. reach: in tiles. What jumped sets off nothing more.
 * gives: 'guards' for less damage taken, or 'stronger' for as much more damage dealt. Tobias hasn't said yet which of the two it is to be. Each source has a candle of its own that it only renews, and candles of several sources add up, to `most`. */
export const TENDS = { jumps: { part: 0.25, heals: 8, hits: 5 }, candle: { gives: 'guards' as 'guards' | 'stronger', much: 0.1, lasts: 3000, most: 0.5 } };
const jumping = (says: string): Gift => ({ tends: { jumps: TENDS.jumps.part }, says });
const lit = `${TENDS.candle.gives === 'guards' ? `takes ${TENDS.candle.much * 100}% less damage` : `hits ${TENDS.candle.much * 100}% harder`} for ${TENDS.candle.lasts / 1000} seconds`, candle: Tends = { candle: TENDS.candle.much };
const weapon = (change: Change, says: string): Gifts => ({ weapon: { change, says } });
const tougher = 'makes you take 29% less damage from hits for 3 seconds';
/** Patches that do something for gear. Whatever isn't here and has no chain or element works anywhere. */
export const GIFTS: { readonly [I in ItemId]?: Gifts } = {
  ladybird: { weapon: { change: { stronger: 0.15 }, says: '+15% damage' }, boots: { moment: { gives: 'stronger', much: 1 / 3 }, says: '+20% damage on your next {hits} after a dash' }, pendant: { moment: { gives: 'stronger', much: 1 }, says: '+60% damage on your next {hits} after Shift' } },
  // It points, see POINTS.
  quick_feather: { weapon: { says: 'attacks faster' }, boots: { says: 'dashes again sooner' }, pendant: { says: 'gives more energy, and Shift again sooner' } },
  mosquito: { weapon: { change: { steals: 0.06 }, says: 'hits heal you for 6% of their damage' }, boots: { moment: { gives: 'mends', much: 1 }, says: 'your next hit after a dash heals you' }, pendant: { moment: { gives: 'mends', much: 4 }, says: 'your next hit after Shift heals you a lot' } },
  // Strong, and it slows down whatever else it touches, so it wants to lie by itself.
  grumpy_stone: { weapon: { change: { stronger: 0.5 }, says: '+50% damage' }, boots: { change: { quicker: -0.3 }, says: 'dash again 30% later', costs: true }, pendant: { change: { quicker: -0.3 }, says: '30% less energy', costs: true } },
  // Three squares, and no other patch beside it: the middle of a patchwork with few patches and all gear around it.
  hot_coal: { weapon: { change: { stronger: 0.6 }, says: '+60% damage' }, boots: { change: { quicker: 0.5 }, says: 'dash again 50% sooner' }, pendant: { change: { quicker: 0.5 }, says: '50% more energy, and Shift again sooner' } },
  lucky_penny: weapon({ crits: 0.15 }, '15% of hits deal double damage'),
  stag_beetle: weapon({ finishes: 0.4 }, '+40% damage to enemies that are low on health'),
  // Whoever protects draws enemies by their shield, so that takes no patch.
  turtle: weapon({ plates: 0.35 }, 'each Finisher that hits brings a plate that takes 35% off one hit'),
  // Each piece of gear that it touches has its own 3 seconds, and those add up.
  red_kerchief: { weapon: { change: { dares: 40 }, says: `your Finisher ${tougher}` }, boots: { change: { dares: 40 }, says: `your dash ${tougher}` }, pendant: { change: { dares: 40 }, says: `Shift ${tougher}` } },
  honey_drop: { weapon: jumping('25% of each heal or hit jumps on to the nearest other'), wisp: jumping('25% of each heal jumps on to the nearest hurt friend'), pod: jumping('25% of each hit jumps on to the nearest other enemy'), bolt: jumping('jumps on to the nearest other enemy with 25%') },
  candle: { weapon: { tends: candle, says: `whoever it heals ${lit}` }, wisp: { tends: candle, says: `whoever it heals ${lit}, on top of other candles` } },
  garden_gnome: { weapon: { tends: { plates: 0.35 }, says: 'its Finisher on a friend gives them a plate that takes 35% off one hit' }, wisp: { tends: { plates: 0.35 }, says: 'whoever it flies to gets a plate that takes 35% off one hit' } },
};
/** The few patches that still have a front. Tobias: one side makes a thing stronger, all others make weaker what they touch, and each of those helps the front more. */
export const POINTS: { readonly [I in ItemId]?: NonNullable<PieceInfo['points']> } = { quick_feather: { quicker: 0.25, each: 0.1, gear: 0.25, patch: 0.5 } };
/** Other patches that touch these stop working. */
const CHOKES: ReadonlySet<ItemId> = new Set<ItemId>(['hot_coal']);
/** What those do that work wherever they lie. */
export const ANYWHERE: { readonly [I in ItemId]?: string } = {
  bluebell: 'You take 10% less damage', cloth_heart: '+32 health, and +6 for each heart of any kind that it touches', quilted_heart: '+44 health, and +6 for each heart of any kind that it touches', gem_heart: '+64 health, and +6 for each heart of any kind that it touches',
};
/** What sets a patch of a chain off or what it does, in a few words. */
export const CHAINED: { readonly [I in ItemId]?: string } = {
  woodpecker: 'Every 4th hit sets off the patches it touches', hedgehog: 'Each hit you take bursts around you',
  firecracker: 'Bursts around you', spirit_bolt: 'Throws a bolt at the nearest enemy', healing_patch: 'Sends a light to whoever is hurt most, which heals them 6 a second for 4 seconds',
};
/** All patches of the trial. Elements work as in the game: on everything that they touch. */
export const TOUCHING_PATCHES = [...Object.keys(GIFTS), ...Object.keys(ANYWHERE), ...Object.keys(CHAINED), 'fire_patch', 'lightning_patch', 'life_patch'] as ItemId[];

/** The Healing Wisp in place of the Healing Light, which costs no energy. It works without the rest of this rule too. Call it before anything asks what a patch does, on the server as well as in the browser. */
export function useWisp() { WISP.on = true; (ITEMS.healing_patch as { name: string }).name = 'Healing Wisp'; }
/** Call it before anything asks what a patch does. It can't be taken back on that page. */
export function useTouch() {
  if (TOUCH.on) return;
  useLadders();
  TOUCH.on = true; PLACES.on = 'off';
  useWisp();
  const all = PIECES as { [I in ItemId]?: PieceInfo };
  for (const [item, gifts] of Object.entries(GIFTS) as [ItemId, Gifts][]) all[item] = { cells: PIECES[item]!.cells, arrows: [], charm: true, gifts, ...(POINTS[item] && { points: POINTS[item]! }), ...(CHOKES.has(item) && { chokes: true as const }) };
  for (const item of Object.keys(CHAINED) as ItemId[]) all[item] = { ...PIECES[item]!, arrows: [] };
  all.hedgehog = { ...all.hedgehog!, chain: { starts: 'hurt', does: 'bursts' } };
  for (const item of ['cloth_heart', 'quilted_heart', 'gem_heart'] as const) { const { health: had = 0, ...info } = PIECES[item]!, health = item === 'cloth_heart' ? 32 : had; all[item] = { ...info, health, sewn: { spread: health, near: 0, least: health } }; }
}

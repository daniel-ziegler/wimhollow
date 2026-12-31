// The outfits that people wear over their own clothes. Whoever beats the Wartlock and has none may choose one, see ending.ts.
// Each person has their own, kept and worn here. How one looks is in client/view/outfits/.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import type { Feature } from './feature';
import { HEART_KINDS } from './health';

/** The hearts that any outfit adds while it is worn. 0 for now, so that they only change how someone looks. With 1, they give health again and the screens say so. */
const HEARTS: number = 0;
/** Their ids are saved, so never rename one. */
export const OUTFITS = {
  forest_warden: { name: 'Forest Warden' },
  mushroom_sage: { name: 'Mushroom Sage' },
  moonmoth: { name: 'Moonmoth' },
} as const;
export type OutfitId = keyof typeof OUTFITS;
export const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];
export const isOutfitId = (value: unknown): value is OutfitId => typeof value === 'string' && Object.hasOwn(OUTFITS, value);
/** The health that an outfit adds, as screens say it, and 0 for none. */
export const OUTFIT_HEALTH = HEARTS * HEART_KINDS[0].adds;
/** What the Wartlock's fall lets someone choose from. */
export const REWARD: readonly OutfitId[] = ['forest_warden', 'mushroom_sage', 'moonmoth'];

/** wears: what people wear, by number, and null for their own clothes. has: all of your own, only to you. */
export type OutfitNews = { wears: [id: number, outfit: OutfitId | null][]; has?: OutfitId[] };
interface Closet { has: readonly OutfitId[]; worn: OutfitId | null; /** They may choose one, and haven't yet. */ choose: boolean }

const noteOf = (adventure: Adventure, player: Player) => `outfits:${adventure.key(player)}`;
/** What each person has, so that the note is only read once. */
const closets = new WeakMap<Player, Closet>();
function closet(adventure: Adventure, player: Player): Closet {
  let own = closets.get(player);
  if (!own) {
    const kept = (adventure.recall(noteOf(adventure, player)) ?? {}) as { has?: unknown; worn?: unknown; choose?: unknown };
    // Skips outfits that this version of the game doesn't know.
    const has = Array.isArray(kept.has) ? OUTFIT_IDS.filter(id => (kept.has as unknown[]).includes(id)) : [];
    closets.set(player, own = { has, worn: has.find(id => id === kept.worn) ?? null, choose: kept.choose === true });
  }
  return own;
}
function keep(adventure: Adventure, player: Player, next: Closet) {
  closets.set(player, next);
  adventure.remember(noteOf(adventure, player), { has: [...next.has], worn: next.worn, choose: next.choose });
  for (const other of adventure.players.values()) adventure.news('outfits', { wears: [[player.id, next.worn]], ...(other === player && { has: [...next.has] }) } satisfies OutfitNews, other);
}

export const outfitWornBy = (adventure: Adventure, player: Player): OutfitId | null => closet(adventure, player).worn;
/** The hearts that their outfit adds. */
export const outfitHearts = (adventure: Adventure, player: Player): number => (outfitWornBy(adventure, player) ? HEARTS : 0);
/** Lets them choose one, unless they have one. Returns whether they may. */
export function offerOutfit(adventure: Adventure, player: Player): boolean {
  const own = closet(adventure, player);
  if (own.has.length) return false;
  if (!own.choose) keep(adventure, player, { ...own, choose: true });
  return true;
}
/** Whoever reaches the highest level gets every outfit, once, and may put one on right away. Returns whether they may. */
export function giveAll(adventure: Adventure, player: Player): boolean {
  const own = closet(adventure, player), note = `outfits:all:${adventure.key(player)}`;
  if (adventure.recall(note)) return false;
  adventure.remember(note, true);
  if (OUTFIT_IDS.every(id => own.has.includes(id))) return false;
  keep(adventure, player, { ...own, has: [...OUTFIT_IDS], choose: true });
  return true;
}
/** Whether what they choose from is all theirs already, so that they can also keep what they wear. */
export const hasAll = (adventure: Adventure, player: Player) => OUTFIT_IDS.every(id => closet(adventure, player).has.includes(id));
export const isChoosingOutfit = (adventure: Adventure, player: Player) => closet(adventure, player).choose;
/** For trying it out: they have all of them, and wear what they wore. */
export const giveOutfits = (adventure: Adventure, player: Player) => { keep(adventure, player, { ...closet(adventure, player), has: [...OUTFIT_IDS], choose: false }); };
/** For trying it out: they have none again. */
export const forgetOutfits = (adventure: Adventure, player: Player) => { keep(adventure, player, { has: [], worn: null, choose: false }); };

export const outfits: Feature = {
  joined(adventure, player) {
    const own = closet(adventure, player);
    adventure.news('outfits', { wears: [...adventure.players.values()].map(p => [p.id, outfitWornBy(adventure, p)]), has: [...own.has] } satisfies OutfitNews, player);
    if (own.worn) for (const other of adventure.players.values()) if (other !== player) adventure.news('outfits', { wears: [[player.id, own.worn]] } satisfies OutfitNews, other);
  },
  /** choose: the one they take as their reward, and put on, or null to keep what they wear if all are theirs. wear: one of theirs to put on, or null for their own clothes. */
  ask(adventure, player, { choose, wear }) {
    const own = closet(adventure, player);
    if (own.choose && REWARD.some(id => id === choose)) keep(adventure, player, { has: [...new Set([...own.has, choose as OutfitId])], worn: choose as OutfitId, choose: false });
    else if (own.choose && choose === null && hasAll(adventure, player)) keep(adventure, player, { ...own, choose: false });
    else if (wear !== own.worn && (wear === null || (isOutfitId(wear) && own.has.includes(wear)))) keep(adventure, player, { ...own, worn: wear });
  },
};

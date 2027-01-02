// The enemies that teach a trick of their own: the first strong one of a kind that someone beats teaches them the patch that does what it does itself.
// On trial with the leads (patch-leads.ts). When one teaches is in features/teaching.ts, and the card of an enemy shows its patch (client/hover/info.ts).
import type { ItemId, RecipeId } from './items';
import type { ImpKind } from './features/kinds';
import { isFrom } from './features/kinds/ranks';
import { RARE_KINDS } from './features/rares';

/** Each does in a fight what its patch does. All of them also come like any other patch once nothing else is left, so nobody misses one for good. */
export const TRICKS: { readonly [K in ImpKind]?: ItemId & RecipeId } = {
  thistlurk: 'spinning_top', whirl: 'whirlwind_patch', hive: 'beehive', totter: 'domino', bellstilt: 'simmering_pot',
  oompaw: 'kettle_drum', drizzlepot: 'rain_barrel', prismhorn: 'hand_mirror', huffball: 'prize_pumpkin',
};
const ALL: ReadonlySet<ItemId> = new Set(Object.values(TRICKS));
export const isTrick = (patch: ItemId): boolean => ALL.has(patch);
/** The patch that an enemy of this kind and rank can teach, or null: ordinary ones have to be a Veteran at least, and rare ones always can. */
export const teachesTrick = (kind: ImpKind, rank: number) => (isFrom('veteran', rank) || (RARE_KINDS as readonly string[]).includes(kind) ? TRICKS[kind] ?? null : null);

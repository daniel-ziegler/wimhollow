// The Helping Hand, a patch: the main hand that it points at also helps friends, and hits enemies less hard. What it does for a friend depends on the weapon. Staffs and the sickle heal, swords and shields protect, hammers make stronger, and bows and the spear make faster.
// These are its numbers and which weapons take it. The staffs do it themselves (features/healing.ts, cloud-staff.ts, storm-staff.ts), and the rest is in features/helping.ts and aid.ts.
import type { ItemId } from './items';

/** weaker: this part less damage to enemies. alone: with no friend within `near` tiles, whoever holds it gets this part of the healing, once for each combo that hits.
 * lifts: 1 and whoever has no friend near does full damage and gets nothing for themselves, 0 and they keep the cost and get `alone`. waits: a friend has to be there or gone for so long, in milliseconds, before that changes.
 * life: how many times as much a staff heals that has Life too and so could heal anyway. wide: how much further a blow or a bolt reaches for a friend, in tiles.
 * aims: a beam goes to a friend who is hurt unless an enemy is nearer to the pointer by more than this. sweep: what the last hit of the Wooden Sickle heals, for the friend who needs it most. twirl: what the last hit of the Silver Staff heals. bolt: what its bolt heals, for a quick press and for a full charge. */
export const HELPING = { weaker: 0.35, alone: 0.25, near: 8, lifts: 1, waits: 3000, life: 1.5, wide: 0.7, aims: 1, sweep: 14, twirl: 18, bolt: [6, 14] as [number, number] };
export const AID_IDS = ['guard', 'strong', 'quick'] as const;
export type AidId = (typeof AID_IDS)[number];
/** What friends get for a while. much: this part less damage taken, more damage, or more Speed. lasts: in milliseconds, long enough that whoever goes on fighting keeps it up. */
export const AIDS: Record<AidId, { much: number; lasts: number }> = { guard: { much: 0.4, lasts: 4000 }, strong: { much: 0.3, lasts: 5000 }, quick: { much: 0.25, lasts: 4000 } };
/** How far around someone their last hit helps friends, in tiles. */
export const AID_REACH = { tiles: 4 };
/** What takes it so far, and what a friend gets from it. */
const TAKES: { readonly [I in ItemId]?: AidId | 'heals' } = {
  bloom_staff: 'heals', cloud_staff: 'heals', storm_staff: 'heals',
  thorn_sword: 'guard', greatsword: 'guard', moonsliver: 'guard', frostfang: 'guard',
  acorn_maul: 'strong', bellringer: 'strong',
  willow_bow: 'quick', ramhorn_bow: 'quick', edelweiss_spear: 'quick',
  harvest_sickle: 'heals', acorn_shield: 'guard', silver_shield: 'guard',
};
export const helpOf = (item: ItemId): AidId | 'heals' | null => TAKES[item] ?? null;
/** What this weapon gives friends for a while. Null for a staff, which heals. */
export const aidFrom = (item: ItemId): AidId | null => { const help = helpOf(item); return help === 'heals' ? null : help; };
export const canHelp = (item: ItemId) => helpOf(item) !== null;
